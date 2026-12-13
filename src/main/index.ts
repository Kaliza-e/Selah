import { app, BrowserWindow, ipcMain, dialog, shell, Tray, Menu, nativeImage, screen, session, globalShortcut } from 'electron'
import { join } from 'node:path'
import { existsSync, readFileSync, writeFileSync, mkdirSync, unlinkSync, statSync } from 'node:fs'
import pdfParse from 'pdf-parse'
import mammoth from 'mammoth'
import {
  initDatabase,
  getSetting,
  setSetting,
  getAllSettings,
  listTasks,
  addTask,
  updateTask,
  toggleTask,
  deleteTask,
  rolloverTasks,
  rescheduleOverdueTasksToToday,
  listClasses,
  addClass,
  updateClass,
  deleteClass,
  replaceClasses,
  appendClasses,
  getDailyPlan,
  saveDailyPlan,
  exportAllData,
  importAllData,
  clearAllData,
  listScheduleEvents,
  getScheduleEvent,
  addScheduleEvent,
  updateScheduleEvent,
  deleteScheduleEvent,
  toggleScheduleEventCompleted,
  batchCreateScheduleEvents,
  listSourceDocuments,
  deleteSourceDocument,
  getSourceDocumentByHash,
  addSourceDocument,
  setEventReminders,
  getActiveTimer,
  startTimer,
  pauseTimer,
  resumeTimer,
  stopTimer,
  markTaskDoneWithTimer,
  undoMarkTaskDone,
  listTaskSessions,
  scheduleTask,
  getWeeklyStudyStats,
  getJournalEntry,
  saveJournalEntry,
  getWeeklyReflectionReport,
  getUserStreakAndBadges,
  listMomentsMessages,
  toggleMomentsMessageFavorite,
  getRandomMomentsMessage,
  getDailyMomentsMessage,
  listMomentsPrompts,
  getWeeklyMomentsPrompt,
  listMomentsReflections,
  saveMomentsReflection,
  deleteMomentsReflection,
  listMomentsReminders,
  saveMomentsReminder,
  deleteMomentsReminder,
  toggleMomentsReminderPinned,
  toggleMomentsReminderFavorite,
  toggleMomentsReflectionFavorite,
  setTaskStatus,
  archiveTask,
  restoreTask,
  listAllFavorites,
  toggleFavoriteEntity,
  bulkRemoveFavorites,
  bulkCompleteTasks,
  bulkArchiveTasks,
  bulkDeleteTasks,
  bulkRestoreTasks,
  bulkMoveTasksCategory,
  bulkFavoriteTasks,
  bulkDeleteScheduleEvents,
  bulkDeleteMomentsReminders,
  listTaskLists,
  createTaskList,
  deleteTaskList,
  listGoals,
  saveGoal,
  deleteGoal,
  listCustomBackgrounds,
  addCustomBackground,
  deleteCustomBackground
} from './db'
import { parseTimetableText } from './importers/parser'
import { ingestScheduleDocument, parseScheduleText, performNodeOcr, markDuplicateCandidates } from './importers/schedulePipeline'
import { initNotifications } from './notifications'
import {
  getFreeTimeSuggestion,
  snoozeFreeTimeReminder,
  dismissFreeTimeReminder,
  completeSuggestedTask
} from './freeTimeEngine'
import { initLogger, logInfo, logWarn, logError } from './logger'
import {
  TaskCreateSchema,
  TaskUpdateSchema,
  ClassCreateSchema,
  ClassUpdateSchema,
  DailyPlanSchema,
  ScheduleEventCreateSchema,
  PinSchema
} from '../shared/schemas'
import {
  hashPin,
  verifyPin,
  exportEncryptedFile,
  importEncryptedFile
} from './security'
import {
  generateIcs,
  generateCsv,
  generateExcelBuffer,
  generatePrintableHtml
} from './scheduleExport'
import { APP_CONFIG } from '../shared/appConfig'

// Set application name without illegal filesystem characters
app.name = APP_CONFIG.name
if (process.platform === 'win32') {
  app.setAppUserModelId(APP_CONFIG.appId)
}

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isAppQuitting = false
const isDev = !app.isPackaged

// Always set an explicit, valid userData path before requesting single-instance lock
const userDataPath = join(app.getPath('appData'), isDev ? APP_CONFIG.userDataDevDir : APP_CONFIG.userDataDir)
app.setPath('userData', userDataPath)

// Initialize diagnostic logger early
initLogger(userDataPath)
logInfo(`[Startup] ${APP_CONFIG.name} v${app.getVersion()} starting... (isDev=${isDev}, platform=${process.platform}, arch=${process.arch})`)
logInfo(`[Startup] Executable: ${process.execPath}`)
logInfo(`[Startup] UserData: ${userDataPath}`)

const gotSingleInstanceLock = isDev ? true : app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  logWarn('[Startup] Another instance is already running. Quitting this instance.')
  app.quit()
}

export function getWindowIcon(): Electron.NativeImage | string {
  // 1. Try loading high-res PNG via nativeImage - works reliably across Windows, macOS, Linux, and from within ASAR archives
  const candidatePngs = [
    join(process.resourcesPath, 'icon.png'),
    join(__dirname, '../../build/icon.png'),
    join(__dirname, '../build/icon.png'),
    join(app.getAppPath(), 'build/icon.png'),
    join(__dirname, '../../src/renderer/public/icon.png')
  ]

  for (const p of candidatePngs) {
    if (existsSync(p)) {
      try {
        const img = nativeImage.createFromPath(p)
        if (!img.isEmpty()) return img
      } catch {}
    }
  }

  // 2. Try loading standalone ICO if present outside ASAR or in dev
  const candidateIcos = [
    join(process.resourcesPath, 'icon.ico'),
    join(__dirname, '../../build/icon.ico'),
    join(app.getAppPath(), 'build/icon.ico')
  ]

  for (const p of candidateIcos) {
    if (existsSync(p) && !p.includes('.asar')) {
      return p
    }
  }

  return process.execPath
}

// Ensures a Start Menu shortcut exists with the app's AppUserModelId on Windows
// so notifications display the real app name and branding instead of electron.app.Electron.
export function ensureWindowsShortcut(): void {
  if (process.platform !== 'win32') return
  try {
    const programsPath = join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')
    if (!existsSync(programsPath)) return
    const shortcutPath = join(programsPath, APP_CONFIG.shortcutName)

    // For packaged Windows installs, the shortcut icon MUST point to the actual EXE (which has the ICO embedded)
    // or an uncompressed .ico file. Pointing to paths inside app.asar causes Windows to display a blank document icon!
    const icoPath = isDev ? join(__dirname, '../../build/icon.ico') : process.execPath

    shell.writeShortcutLink(shortcutPath, existsSync(shortcutPath) ? 'update' : 'create', {
      target: process.execPath,
      args: isDev ? `"${app.getAppPath()}"` : '',
      cwd: app.getAppPath(),
      description: APP_CONFIG.description,
      appUserModelId: APP_CONFIG.appId,
      icon: icoPath,
      iconIndex: 0
    })
  } catch (err) {
    console.error('Failed to create/update Windows shortcut:', err)
  }
}

// Creates an SVG or native icon for the system tray
function createTrayIcon(): Electron.NativeImage {
  const pngPath = join(__dirname, '../../build/icon.png')
  if (existsSync(pngPath)) {
    const img = nativeImage.createFromPath(pngPath).resize({ width: 16, height: 16 })
    if (process.platform === 'darwin') {
      img.setTemplateImage(true)
    }
    return img
  }
  const icoPath = join(__dirname, '../../build/icon.ico')
  if (existsSync(icoPath) && process.platform === 'win32') {
    return nativeImage.createFromPath(icoPath).resize({ width: 16, height: 16 })
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <rect width="32" height="32" rx="8" fill="#141a2e"/>
    <circle cx="16" cy="16" r="10" stroke="#818cf8" stroke-width="2.5" fill="none"/>
    <path d="M16 10v6l4 2.5" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="16" cy="16" r="2.5" fill="#a855f7"/>
  </svg>`
  const img = nativeImage.createFromBuffer(Buffer.from(svg), { width: 16, height: 16 })
  if (process.platform === 'darwin') {
    img.setTemplateImage(true)
  }
  return img
}

// Cross-platform autostart management (Windows registry, macOS login items, Linux XDG autostart)
export function updateAutoStart(openAtLogin: boolean, openAsHidden: boolean): void {
  try {
    app.setLoginItemSettings({ openAtLogin, openAsHidden })
  } catch (err) {
    console.error('Failed to set login item settings:', err)
  }

  // Linux XDG Autostart support
  if (process.platform === 'linux') {
    try {
      const autostartDir = join(app.getPath('home'), '.config', 'autostart')
      const desktopFilePath = join(autostartDir, 'selah.desktop')
      if (openAtLogin) {
        if (!existsSync(autostartDir)) {
          mkdirSync(autostartDir, { recursive: true })
        }
        const execPath = app.getPath('exe')
        const content = `[Desktop Entry]
Type=Application
Version=1.0
Name=${APP_CONFIG.name}
Comment=${APP_CONFIG.description}
Exec="${execPath}"${openAsHidden ? ' --hidden' : ''}
Icon=icon
Terminal=false
Categories=Education;Utility;
X-GNOME-Autostart-enabled=true
`
        writeFileSync(desktopFilePath, content, 'utf8')
      } else {
        if (existsSync(desktopFilePath)) {
          unlinkSync(desktopFilePath)
        }
      }
    } catch (err) {
      console.error('Failed to update Linux autostart:', err)
    }
  }
}

// Configures standard native application menus on macOS (ensuring Cmd+C, Cmd+V, Cmd+Q work)
function setupApplicationMenu(): void {
  if (process.platform === 'darwin') {
    const template: Electron.MenuItemConstructorOptions[] = [
      {
        label: APP_CONFIG.name,
        submenu: [
          { role: 'about' },
          { type: 'separator' },
          { role: 'services' },
          { type: 'separator' },
          { role: 'hide' },
          { role: 'hideOthers' },
          { role: 'unhide' },
          { type: 'separator' },
          {
            label: `Quit ${APP_CONFIG.name}`,
            accelerator: 'Command+Q',
            click: () => {
              isAppQuitting = true
              app.quit()
            }
          }
        ]
      },
      {
        label: 'Edit',
        submenu: [
          { role: 'undo' },
          { role: 'redo' },
          { type: 'separator' },
          { role: 'cut' },
          { role: 'copy' },
          { role: 'paste' },
          { role: 'selectAll' }
        ]
      },
      {
        label: 'View',
        submenu: [
          {
            label: 'Toggle View Mode',
            accelerator: 'Command+Shift+M',
            click: () => {
              if (mainWindow) {
                const bounds = mainWindow.getBounds()
                if (bounds.width < 800) {
                  mainWindow.setBounds({ width: 940, height: 600, x: Math.max(40, bounds.x - 110), y: bounds.y })
                  setSetting('widget_mode', 'standard')
                } else {
                  mainWindow.setBounds({ width: 720, height: 470, x: bounds.x, y: bounds.y })
                  setSetting('widget_mode', 'compact')
                }
                mainWindow.webContents.send('widget:mode-changed')
              }
            }
          },
          { type: 'separator' },
          { role: 'reload' },
          { role: 'forceReload' },
          { role: 'toggleDevTools' }
        ]
      },
      {
        label: 'Window',
        submenu: [
          { role: 'minimize' },
          { role: 'zoom' },
          { type: 'separator' },
          { role: 'front' }
        ]
      }
    ]
    const menu = Menu.buildFromTemplate(template)
    Menu.setApplicationMenu(menu)
  } else {
    // Keep window menu hidden on Windows and Linux so the custom frameless titlebar stays clean
    Menu.setApplicationMenu(null)
  }
}

function ensureWindowWithinDisplayBounds(x: number, y: number, width: number, height: number): { x: number; y: number; width: number; height: number } {
  const displays = screen.getAllDisplays()
  const windowRect = { x, y, width, height }

  // Check if window center point is inside any visible display
  const centerX = x + width / 2
  const centerY = y + height / 2

  const isVisible = displays.some(display => {
    const { x: dx, y: dy, width: dw, height: dh } = display.bounds
    return centerX >= dx && centerX <= dx + dw && centerY >= dy && centerY <= dy + dh
  })

  if (isVisible) {
    return windowRect
  }

  // Fallback to primary display workArea
  const primary = screen.getPrimaryDisplay()
  const { x: px, y: py, width: pw, height: ph } = primary.workArea
  return {
    x: Math.max(px, px + Math.round((pw - width) / 2)),
    y: Math.max(py, py + Math.round((ph - height) / 2)),
    width,
    height
  }
}

function applyPinnedState(pinned: boolean) {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.setAlwaysOnTop(pinned, 'floating')
  mainWindow.setContentProtection(false)
  if (pinned) {
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  }
}

const SAFE_EXTERNAL_HOSTS = new Set([
  'github.com',
  'raw.githubusercontent.com',
  'api.github.com',
  'selah-release.vercel.app',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
])

export function isSafeExternalUrl(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl)
    if (parsed.protocol !== 'https:') return false
    const hostname = parsed.hostname.toLowerCase()
    if (SAFE_EXTERNAL_HOSTS.has(hostname)) return true
    for (const allowed of SAFE_EXTERNAL_HOSTS) {
      if (hostname.endsWith(`.${allowed}`)) return true
    }
    return false
  } catch {
    return false
  }
}

export function setupSecurityHeaders(): void {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const connectSrc = isDev
      ? "connect-src 'self' blob: data: ws://127.0.0.1:* ws://localhost:* http://127.0.0.1:* http://localhost:*"
      : "connect-src 'self' blob: data:"

    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' blob:",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' data: blob:",
      "worker-src 'self' blob:",
      connectSrc,
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'"
    ].join('; ')

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
        'X-Content-Type-Options': ['nosniff'],
        'X-Frame-Options': ['DENY']
      }
    })
  })
}

export function isAuthorizedSender(event: Electron.IpcMainInvokeEvent): boolean {
  if (!mainWindow || mainWindow.isDestroyed()) return false
  return event.senderFrame === mainWindow.webContents.mainFrame
}

export function assertAuthorizedSender(event: Electron.IpcMainInvokeEvent): void {
  if (!isAuthorizedSender(event)) {
    throw new Error('Unauthorized IPC sender: frame origin does not match application window.')
  }
}

function createWindow() {
  const savedMode = getSetting('widget_mode') || 'compact'
  const isCompact = savedMode === 'compact'
  const defaultWidth = isCompact ? 720 : 940
  const defaultHeight = isCompact ? 470 : 600
  const savedWidth = parseInt(getSetting('window_width') || String(defaultWidth), 10)
  const savedHeight = parseInt(getSetting('window_height') || String(defaultHeight), 10)
  const savedX = parseInt(getSetting('window_x') || '-9999', 10)
  const savedY = parseInt(getSetting('window_y') || '-9999', 10)
  const isPinned = getSetting('pinned') === 'true'

  const hasSavedPos = !isNaN(savedX) && !isNaN(savedY) && savedX !== -9999 && savedY !== -9999

  let initialBounds = {
    width: isNaN(savedWidth) || savedWidth < 480 ? defaultWidth : savedWidth,
    height: isNaN(savedHeight) || savedHeight < 420 ? defaultHeight : savedHeight,
    x: savedX,
    y: savedY
  }

  if (hasSavedPos) {
    initialBounds = ensureWindowWithinDisplayBounds(initialBounds.x, initialBounds.y, initialBounds.width, initialBounds.height)
  }

  const appIcon = getWindowIcon()

  mainWindow = new BrowserWindow({
    width: initialBounds.width,
    height: initialBounds.height,
    x: hasSavedPos ? initialBounds.x : undefined,
    y: hasSavedPos ? initialBounds.y : undefined,
    minWidth: 360,
    minHeight: 400,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: isPinned,
    resizable: true,
    show: false,
    title: APP_CONFIG.name,
    icon: appIcon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  })

  // Ensure content protection is explicitly off so screenshot tools can capture the window
  mainWindow.setContentProtection(false)

  if (typeof appIcon !== 'string' && !appIcon.isEmpty()) {
    try {
      mainWindow.setIcon(appIcon)
    } catch {}
  }

  // Prevent creation of untrusted popup windows; open safe external links in browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url).catch(console.error)
    }
    return { action: 'deny' }
  })

  // Restrict navigation away from the packaged renderer app
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    if (isDev && process.env.ELECTRON_RENDERER_URL) {
      if (navigationUrl.startsWith(process.env.ELECTRON_RENDERER_URL)) return
    }
    if (navigationUrl.startsWith('file://')) return
    event.preventDefault()
    if (isSafeExternalUrl(navigationUrl)) {
      shell.openExternal(navigationUrl).catch(console.error)
    }
  })

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    logError(`[Renderer] Failed to load ${validatedURL}: [${errorCode}] ${errorDescription}`)
    if (isDev && process.env.ELECTRON_RENDERER_URL) {
      const fallbackHtml = join(__dirname, '../renderer/index.html')
      if (existsSync(fallbackHtml)) {
        mainWindow?.loadFile(fallbackHtml).catch((e) => logError('[Renderer] Fallback loadFile failed:', e))
      }
    } else {
      dialog.showErrorBox(
        `${APP_CONFIG.name} - Startup Load Error`,
        `The application interface failed to load (${errorDescription} [${errorCode}]).\n\nPlease review the logs at:\n${userDataPath}\\logs\\app.log`
      )
    }
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    logError(`[Renderer] Process gone: reason=${details.reason}, exitCode=${details.exitCode}`)
  })

  mainWindow.webContents.on('did-finish-load', () => {
    logInfo(`[${APP_CONFIG.name}] Renderer loaded successfully.`)
  })

  mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    if (isDev || level >= 2) {
      logInfo(`[Renderer Console] [level=${level}] ${message} (${sourceId}:${line})`)
    }
  })

  const showMainWindow = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    const wasOpenedAsHidden = app.getLoginItemSettings().wasOpenedAsHidden || process.argv.includes('--hidden')
    const startMinimized = getSetting('start_minimized') === 'true'

    // If opened directly by user (or in dev), always show the widget immediately
    if (!startMinimized || !wasOpenedAsHidden || isDev) {
      if (!mainWindow.isVisible()) {
        mainWindow.show()
      }
      mainWindow.focus()
      if (isPinned) {
        applyPinnedState(true)
      }
      const b = mainWindow.getBounds()
      logInfo(`[${APP_CONFIG.name}] Window displayed: isVisible=${mainWindow.isVisible()} (${b.width}x${b.height} at x=${b.x}, y=${b.y})`)
    } else {
      logInfo(`[${APP_CONFIG.name}] Started minimized to system tray.`)
    }
  }

  mainWindow.once('ready-to-show', showMainWindow)

  // Safety fallback: ensure window is revealed even if ready-to-show event was delayed or missed
  setTimeout(showMainWindow, 800)

  // Ensure pinned topmost status sticks on Windows show without stealing focus on blur
  mainWindow.on('show', () => {
    const pinned = getSetting('pinned') === 'true'
    if (pinned) {
      applyPinnedState(true)
    }
  })

  // Save window bounds on move / resize
  const saveBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    const bounds = mainWindow.getBounds()
    setSetting('window_x', String(bounds.x))
    setSetting('window_y', String(bounds.y))
    setSetting('window_width', String(bounds.width))
    setSetting('window_height', String(bounds.height))
  }

  mainWindow.on('moved', saveBounds)
  mainWindow.on('resized', saveBounds)

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximize-changed', true)
  })

  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximize-changed', false)
  })

  mainWindow.on('close', (event) => {
    if (isDev) {
      isAppQuitting = true
      app.quit()
      return
    }
    if (!isAppQuitting) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })

  const loadPromise = isDev && process.env.ELECTRON_RENDERER_URL
    ? mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
    : mainWindow.loadFile(join(__dirname, '../renderer/index.html'))

  loadPromise.catch((err) => {
    logError('[MainWindow] Failed to load renderer URL or file:', err)
  })
}

function updateTrayMenu() {
  if (!tray) return

  const isPinned = getSetting('pinned') === 'true'
  const startupSetting = app.getLoginItemSettings()
  let pendingCount = 0
  try {
    pendingCount = listTasks().filter(t => !t.completed).length
  } catch {
    pendingCount = 0
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: `${pendingCount} pending ${pendingCount === 1 ? 'task' : 'tasks'}`,
      enabled: false
    },
    { type: 'separator' },
    {
      label: `Open ${APP_CONFIG.name}`,
      click: () => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore()
          mainWindow.show()
          mainWindow.focus()
          const pinned = getSetting('pinned') === 'true'
          if (pinned) {
            applyPinnedState(true)
          }
        }
      }
    },
    {
      label: 'Add Task (Quick Capture)',
      click: () => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore()
          mainWindow.show()
          mainWindow.focus()
          mainWindow.webContents.send('shortcut:quick-add')
        }
      }
    },
    {
      label: 'Start Focus Session',
      click: () => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore()
          mainWindow.show()
          mainWindow.focus()
          mainWindow.webContents.send('shortcut:start-focus')
        }
      }
    },
    {
      label: 'Toggle Compact / Expanded View',
      click: () => {
        if (mainWindow) {
          const bounds = mainWindow.getBounds()
          if (bounds.width < 800) {
            mainWindow.setBounds({ width: 940, height: 600, x: Math.max(40, bounds.x - 110), y: bounds.y })
            setSetting('widget_mode', 'standard')
          } else {
            mainWindow.setBounds({ width: 720, height: 470, x: bounds.x, y: bounds.y })
            setSetting('widget_mode', 'compact')
          }
          mainWindow.webContents.send('widget:mode-changed')
        }
      }
    },
    {
      label: 'Always on Top',
      type: 'checkbox',
      checked: isPinned,
      click: (item) => {
        const next = item.checked
        setSetting('pinned', String(next))
        applyPinnedState(next)
        mainWindow?.webContents.send('window:pinned-changed', next)
      }
    },
    { type: 'separator' },
    {
      label: process.platform === 'darwin' ? 'Launch at Login' : 'Launch at Startup',
      type: 'checkbox',
      checked: startupSetting.openAtLogin,
      click: (item) => {
        const next = item.checked
        updateAutoStart(next, getSetting('start_minimized') === 'true')
        setSetting('launch_on_startup', String(next))
      }
    },
    { type: 'separator' },
    {
      label: `Quit ${APP_CONFIG.name}`,
      click: () => {
        isAppQuitting = true
        app.quit()
      }
    }
  ])

  tray.setContextMenu(contextMenu)
}

if (gotSingleInstanceLock) {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      if (!mainWindow.isVisible()) mainWindow.show()
      mainWindow.focus()
      const pinned = getSetting('pinned') === 'true'
      if (pinned) {
        applyPinnedState(true)
      }
    }
  })

  app.whenReady().then(() => {
    logInfo('[App] app.whenReady fired. Initializing subsystems...')
    try {
      setupSecurityHeaders()

      if (process.platform === 'win32') {
        app.setAppUserModelId(APP_CONFIG.appId)
        ensureWindowsShortcut()
      }

      setupApplicationMenu()

      logInfo('[Database] Initializing SQLite database...')
      initDatabase()
      logInfo('[Database] SQLite database initialized successfully.')

      initNotifications(getWindowIcon)
      logInfo('[Notifications] Notifications system initialized.')

      // Configure startup setting based on database
      const launchOnStartup = getSetting('launch_on_startup') !== 'false'
      const startMinimized = getSetting('start_minimized') === 'true'
      updateAutoStart(launchOnStartup, startMinimized)

      // System Tray setup
      try {
        const icon = createTrayIcon()
        tray = new Tray(icon)
        tray.setToolTip(`${APP_CONFIG.name} — Desktop Planner & Companion`)
        updateTrayMenu()
        tray.on('click', () => {
          if (mainWindow) {
            if (mainWindow.isVisible()) {
              mainWindow.focus()
            } else {
              mainWindow.show()
              mainWindow.focus()
              const pinned = getSetting('pinned') === 'true'
              if (pinned) {
                applyPinnedState(true)
              }
            }
          }
        })
        logInfo('[Tray] System tray initialized.')
      } catch (err) {
        logError('[Tray] Failed to initialize tray:', err)
      }

      logInfo('[Window] Creating main application window...')
      createWindow()
      logInfo('[Window] Main application window created.')
    } catch (err) {
      logError('[App] Critical error during app.whenReady initialization:', err)
      if (app.isPackaged) {
        dialog.showErrorBox(
          `${APP_CONFIG.name} - Startup Initialization Failed`,
          `A critical error occurred while starting the application:\n\n${err instanceof Error ? err.stack || err.message : String(err)}\n\nPlease check the logs in:\n${join(userDataPath, 'logs', 'app.log')}`
        )
      }
    }

    try {
      globalShortcut.register('CommandOrControl+Shift+Space', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          if (mainWindow.isMinimized()) mainWindow.restore()
          mainWindow.show()
          mainWindow.focus()
          mainWindow.webContents.send('shortcut:quick-add')
        }
      })
    } catch (err) {
      logWarn('[App] Global shortcut registration skipped:', err)
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
      } else {
        mainWindow?.show()
        mainWindow?.focus()
        const pinned = getSetting('pinned') === 'true'
        if (pinned) {
          applyPinnedState(true)
        }
      }
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isAppQuitting) {
    app.quit()
  }
})

app.on('child-process-gone', (_event, details) => {
  logWarn(`[ChildProcess] Process gone: type=${details.type}, reason=${details.reason}, exitCode=${details.exitCode}`)
})

app.on('before-quit', () => {
  isAppQuitting = true
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

// ----------------- IPC Channel Handlers -----------------

// Application Info
ipcMain.handle('app:get-version', (event) => {
  assertAuthorizedSender(event)
  return app.getVersion()
})

function compareSemverStrings(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split(/[-+]/)[0].split('.').map(n => parseInt(n, 10) || 0)
  const pb = b.replace(/^v/i, '').split(/[-+]/)[0].split('.').map(n => parseInt(n, 10) || 0)
  const len = Math.max(pa.length, pb.length, 3)
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

ipcMain.handle('app:check-updates', async (event) => {
  assertAuthorizedSender(event)
  const currentVersion = app.getVersion()
  try {
    let rawRelease: {
      tag_name?: string
      name?: string
      published_at?: string
      body?: string
      html_url?: string
    } | null = null

    try {
      const res = await fetch('https://api.github.com/repos/Kaliza-e/Selah/releases/latest', {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': `Selah/${currentVersion}`
        }
      })
      if (res.ok) {
        rawRelease = await res.json()
      }
    } catch {
      // Fall back to release-manifest.json on raw.githubusercontent.com
    }

    if (!rawRelease) {
      const manifestRes = await fetch(APP_CONFIG.releaseManifestUrl, {
        headers: { 'User-Agent': `Selah/${currentVersion}` }
      })
      if (!manifestRes.ok) {
        throw new Error(`Update check returned HTTP ${manifestRes.status}`)
      }
      rawRelease = await manifestRes.json()
    }

    const latestTag = (rawRelease?.tag_name || `v${currentVersion}`).trim()
    const latestVersion = latestTag.replace(/^v/i, '')
    const hasUpdate = compareSemverStrings(latestVersion, currentVersion) > 0

    return {
      ok: true,
      currentVersion,
      latestVersion,
      latestTag,
      hasUpdate,
      releaseName: rawRelease?.name || `Selah ${latestVersion}`,
      publishedAt: rawRelease?.published_at || null,
      releaseNotes: (rawRelease?.body || '').trim().slice(0, 600),
      downloadUrl: `${APP_CONFIG.websiteUrl}/#download`,
      releaseUrl: rawRelease?.html_url || `${APP_CONFIG.repoUrl}/releases`
    }
  } catch (err) {
    return {
      ok: false,
      currentVersion,
      latestVersion: currentVersion,
      latestTag: `v${currentVersion}`,
      hasUpdate: false,
      error: err instanceof Error ? err.message : 'Unable to reach update server',
      downloadUrl: `${APP_CONFIG.websiteUrl}/#download`,
      releaseUrl: `${APP_CONFIG.repoUrl}/releases`
    }
  }
})

const MAX_DOC_SIZE_BYTES = 25 * 1024 * 1024 // 25 MB max for PDF / Word documents
const MAX_IMG_SIZE_BYTES = 15 * 1024 * 1024 // 15 MB max for images
const MAX_BACKUP_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB max for JSON backups
const ALLOWED_IMPORT_EXTENSIONS = new Set(['pdf', 'docx', 'xlsx', 'xls', 'csv', 'ics', 'png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif'])

// Window Management
ipcMain.handle('window:minimize', (event) => {
  assertAuthorizedSender(event)
  return mainWindow?.minimize()
})

ipcMain.handle('window:maximize', (event) => {
  assertAuthorizedSender(event)
  if (!mainWindow) return false
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize()
    return false
  } else {
    mainWindow.maximize()
    return true
  }
})

ipcMain.handle('window:is-maximized', (event) => {
  assertAuthorizedSender(event)
  return mainWindow?.isMaximized() ?? false
})

ipcMain.handle('window:close', (event) => {
  assertAuthorizedSender(event)
  return mainWindow?.hide()
})

ipcMain.handle('window:toggle-pin', (event, pinned: boolean) => {
  assertAuthorizedSender(event)
  const next = Boolean(pinned)
  applyPinnedState(next)
  setSetting('pinned', String(next))
  updateTrayMenu()
  return next
})

ipcMain.handle('window:set-mode', (event, mode: 'compact' | 'standard') => {
  assertAuthorizedSender(event)
  if (!mainWindow) return
  const bounds = mainWindow.getBounds()
  if (mode === 'compact') {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize()
    }
    mainWindow.setBounds({ width: 720, height: 470, x: bounds.x, y: bounds.y })
    setSetting('widget_mode', 'compact')
  } else {
    mainWindow.setBounds({ width: 940, height: 600, x: Math.max(40, bounds.x - 110), y: bounds.y })
    setSetting('widget_mode', 'standard')
  }
  mainWindow.webContents.send('widget:mode-changed', mode)
  return mode
})

ipcMain.handle('window:open-external', async (event, url: string) => {
  assertAuthorizedSender(event)
  if (typeof url === 'string' && isSafeExternalUrl(url)) {
    await shell.openExternal(url)
    return true
  }
  console.warn(`[Security] Blocked attempt to open unauthorized external URL: ${url}`)
  return false
})

// Settings
ipcMain.handle('settings:get', (event, key: string) => {
  assertAuthorizedSender(event)
  return getSetting(String(key))
})

ipcMain.handle('settings:set', (event, key: string, value: string) => {
  assertAuthorizedSender(event)
  setSetting(String(key), String(value))
  updateTrayMenu()
  return true
})

ipcMain.handle('settings:get-all', (event) => {
  assertAuthorizedSender(event)
  return getAllSettings()
})

ipcMain.handle('settings:update-startup', (event, openAtLogin: boolean, openAsHidden: boolean) => {
  assertAuthorizedSender(event)
  updateAutoStart(Boolean(openAtLogin), Boolean(openAsHidden))
  setSetting('launch_on_startup', String(openAtLogin))
  setSetting('start_minimized', String(openAsHidden))
  updateTrayMenu()
  return app.getLoginItemSettings()
})

ipcMain.handle('settings:get-startup-status', (event) => {
  assertAuthorizedSender(event)
  return app.getLoginItemSettings()
})

// Tasks
ipcMain.handle('tasks:list', (event, date?: string, options?: { includeArchived?: boolean; includeDeleted?: boolean }) => {
  assertAuthorizedSender(event)
  return listTasks(date ? String(date) : undefined, options)
})

ipcMain.handle('tasks:add', (event, payload) => {
  assertAuthorizedSender(event)
  const validated = TaskCreateSchema.parse(payload)
  const created = addTask({
    title: validated.title,
    description: validated.description ?? undefined,
    dueDate: validated.dueDate ?? undefined,
    dueTime: validated.dueTime ?? undefined,
    priority: validated.priority,
    status: validated.status,
    isFavorite: validated.isFavorite,
    inMyDayDate: validated.inMyDayDate ?? null,
    listId: validated.listId ?? null,
    reminderTime: validated.reminderTime ?? null,
    notes: validated.notes ?? null,
    attachments: validated.attachments ?? null,
    category: validated.category ?? undefined,
    classId: validated.classId ?? undefined,
    estimatedMinutes: validated.estimatedMinutes ?? undefined,
    scheduledDate: validated.scheduledDate ?? null,
    scheduledTime: validated.scheduledTime ?? null,
    recurrenceRule: validated.recurrenceRule ?? undefined,
    subtasks: validated.subtasks ?? undefined
  })
  updateTrayMenu()
  return created
})

ipcMain.handle('tasks:set-status', (event, id: number, status: 'pending' | 'in_progress' | 'completed' | 'archived' | 'deleted') => {
  assertAuthorizedSender(event)
  const res = setTaskStatus(Number(id), status)
  updateTrayMenu()
  return res
})

ipcMain.handle('tasks:archive', (event, id: number) => {
  assertAuthorizedSender(event)
  const res = archiveTask(Number(id))
  updateTrayMenu()
  return res
})

ipcMain.handle('tasks:restore', (event, id: number) => {
  assertAuthorizedSender(event)
  const res = restoreTask(Number(id))
  updateTrayMenu()
  return res
})

// Bulk task actions
ipcMain.handle('tasks:bulk-complete', (event, ids: number[], completed: boolean = true) => {
  assertAuthorizedSender(event)
  const count = bulkCompleteTasks(Array.isArray(ids) ? ids.map(Number) : [], Boolean(completed))
  updateTrayMenu()
  return count
})

ipcMain.handle('tasks:bulk-archive', (event, ids: number[]) => {
  assertAuthorizedSender(event)
  const count = bulkArchiveTasks(Array.isArray(ids) ? ids.map(Number) : [])
  updateTrayMenu()
  return count
})

ipcMain.handle('tasks:bulk-delete', (event, ids: number[], permanent: boolean = false) => {
  assertAuthorizedSender(event)
  const count = bulkDeleteTasks(Array.isArray(ids) ? ids.map(Number) : [], Boolean(permanent))
  updateTrayMenu()
  return count
})

ipcMain.handle('tasks:bulk-restore', (event, ids: number[]) => {
  assertAuthorizedSender(event)
  const count = bulkRestoreTasks(Array.isArray(ids) ? ids.map(Number) : [])
  updateTrayMenu()
  return count
})

ipcMain.handle('tasks:bulk-move', (event, ids: number[], category: string | null, listId?: number | null) => {
  assertAuthorizedSender(event)
  return bulkMoveTasksCategory(Array.isArray(ids) ? ids.map(Number) : [], category, listId)
})

ipcMain.handle('tasks:bulk-favorite', (event, ids: number[], isFavorite: boolean) => {
  assertAuthorizedSender(event)
  return bulkFavoriteTasks(Array.isArray(ids) ? ids.map(Number) : [], Boolean(isFavorite))
})

ipcMain.handle('tasks:update', (event, id: number, payload) => {
  assertAuthorizedSender(event)
  const validated = TaskUpdateSchema.parse(payload)
  const updated = updateTask(Number(id), validated)
  updateTrayMenu()
  return updated
})

ipcMain.handle('tasks:toggle', (event, id: number, completed: boolean) => {
  assertAuthorizedSender(event)
  const res = toggleTask(Number(id), Boolean(completed))
  updateTrayMenu()
  return res
})

ipcMain.handle('tasks:delete', (event, id: number) => {
  assertAuthorizedSender(event)
  const res = deleteTask(Number(id))
  updateTrayMenu()
  return res
})

ipcMain.handle('tasks:rollover', (event, fromDate: string, toDate: string) => {
  assertAuthorizedSender(event)
  return rolloverTasks(String(fromDate), String(toDate))
})

ipcMain.handle('tasks:reschedule-overdue', (event, todayKey: string) => {
  assertAuthorizedSender(event)
  return rescheduleOverdueTasksToToday(String(todayKey))
})

ipcMain.handle('tasks:schedule', (event, taskId: number, date: string, time?: string, durationMinutes?: number) => {
  assertAuthorizedSender(event)
  return scheduleTask(Number(taskId), String(date), time ? String(time) : null, durationMinutes ? Number(durationMinutes) : null)
})

// Focus View & Timer Operations
ipcMain.handle('timer:get-active', (event) => {
  assertAuthorizedSender(event)
  return getActiveTimer()
})

ipcMain.handle('timer:start', (event, taskId: number, options?: { isPomodoro?: boolean; workDuration?: number; breakDuration?: number }) => {
  assertAuthorizedSender(event)
  return startTimer(Number(taskId), options)
})

ipcMain.handle('timer:pause', (event) => {
  assertAuthorizedSender(event)
  return pauseTimer()
})

ipcMain.handle('timer:resume', (event) => {
  assertAuthorizedSender(event)
  return resumeTimer()
})

ipcMain.handle('timer:stop', (event) => {
  assertAuthorizedSender(event)
  return stopTimer()
})

ipcMain.handle('timer:mark-done', (event, taskId: number) => {
  assertAuthorizedSender(event)
  return markTaskDoneWithTimer(Number(taskId))
})

ipcMain.handle('timer:undo-done', (event, taskId: number) => {
  assertAuthorizedSender(event)
  return undoMarkTaskDone(Number(taskId))
})

ipcMain.handle('timer:list-sessions', (event, taskId: number) => {
  assertAuthorizedSender(event)
  return listTaskSessions(Number(taskId))
})

ipcMain.handle('analytics:get-weekly-study', (event, startDate: string, endDate: string) => {
  assertAuthorizedSender(event)
  return getWeeklyStudyStats(String(startDate), String(endDate))
})

// Journal & Private Reflections (Encrypted at Rest)
ipcMain.handle('journal:get', (event, date: string, checkInType: 'morning' | 'evening') => {
  assertAuthorizedSender(event)
  return getJournalEntry(String(date), checkInType)
})

ipcMain.handle('journal:save', (event, date: string, checkInType: 'morning' | 'evening', payload: any) => {
  assertAuthorizedSender(event)
  return saveJournalEntry(String(date), checkInType, payload || {})
})

// Weekly Reflection Report & Encouraging Streaks
ipcMain.handle('analytics:get-reflection-report', (event, startDate: string, endDate: string) => {
  assertAuthorizedSender(event)
  return getWeeklyReflectionReport(String(startDate), String(endDate))
})

ipcMain.handle('analytics:get-streaks-and-badges', (event) => {
  assertAuthorizedSender(event)
  return getUserStreakAndBadges()
})

// ----------------- Selah Moments IPC Handlers -----------------

ipcMain.handle('moments:list-messages', (event, category?: string, onlyFavorites?: boolean) => {
  assertAuthorizedSender(event)
  return listMomentsMessages(category ? String(category) : undefined, Boolean(onlyFavorites))
})

ipcMain.handle('moments:toggle-favorite-message', (event, id: number) => {
  assertAuthorizedSender(event)
  return toggleMomentsMessageFavorite(Number(id))
})

ipcMain.handle('moments:get-daily-message', (event) => {
  assertAuthorizedSender(event)
  return getDailyMomentsMessage()
})

ipcMain.handle('moments:get-random-message', (event, category?: string) => {
  assertAuthorizedSender(event)
  return getRandomMomentsMessage(category ? String(category) : undefined)
})

ipcMain.handle('moments:list-prompts', (event, category?: string) => {
  assertAuthorizedSender(event)
  return listMomentsPrompts(category ? String(category) : undefined)
})

ipcMain.handle('moments:get-weekly-prompt', (event, weekKey?: string, dayOfWeek?: number) => {
  assertAuthorizedSender(event)
  return getWeeklyMomentsPrompt(
    weekKey ? String(weekKey) : undefined,
    typeof dayOfWeek === 'number' ? dayOfWeek : undefined
  )
})

ipcMain.handle('moments:list-reflections', (event, weekKey?: string) => {
  assertAuthorizedSender(event)
  return listMomentsReflections(weekKey ? String(weekKey) : undefined)
})

ipcMain.handle('moments:save-reflection', (event, payload: any) => {
  assertAuthorizedSender(event)
  if (!payload || !payload.responseText || !payload.promptQuestion) {
    throw new Error('Reflection text and prompt question are required.')
  }
  return saveMomentsReflection({
    id: payload.id ? Number(payload.id) : undefined,
    weekKey: String(payload.weekKey),
    dateKey: String(payload.dateKey),
    promptId: payload.promptId ? Number(payload.promptId) : null,
    promptQuestion: String(payload.promptQuestion).slice(0, 500),
    category: String(payload.category || 'General').slice(0, 100),
    responseText: String(payload.responseText).slice(0, 10000)
  })
})

ipcMain.handle('moments:delete-reflection', (event, id: number) => {
  assertAuthorizedSender(event)
  return deleteMomentsReflection(Number(id))
})

ipcMain.handle('moments:list-reminders', (event, category?: string, search?: string) => {
  assertAuthorizedSender(event)
  return listMomentsReminders(
    category ? String(category) : undefined,
    search ? String(search) : undefined
  )
})

ipcMain.handle('moments:save-reminder', (event, payload: any) => {
  assertAuthorizedSender(event)
  if (!payload || !payload.title || !payload.content) {
    throw new Error('Title and content are required for a reminder.')
  }
  return saveMomentsReminder({
    id: payload.id ? Number(payload.id) : undefined,
    title: String(payload.title).slice(0, 240),
    content: String(payload.content).slice(0, 5000),
    category: payload.category ? String(payload.category).slice(0, 100) : 'General',
    isPinned: payload.isPinned !== undefined ? Boolean(payload.isPinned) : undefined,
    isFavorite: payload.isFavorite !== undefined ? Boolean(payload.isFavorite) : undefined
  })
})

ipcMain.handle('moments:delete-reminder', (event, id: number) => {
  assertAuthorizedSender(event)
  return deleteMomentsReminder(Number(id))
})

ipcMain.handle('moments:toggle-reminder-pinned', (event, id: number) => {
  assertAuthorizedSender(event)
  return toggleMomentsReminderPinned(Number(id))
})

ipcMain.handle('moments:toggle-reminder-favorite', (event, id: number) => {
  assertAuthorizedSender(event)
  return toggleMomentsReminderFavorite(Number(id))
})

// Smart Free Time Task Suggestions
ipcMain.handle('free-time:get-suggestion', (event) => {
  assertAuthorizedSender(event)
  return getFreeTimeSuggestion()
})

ipcMain.handle('free-time:snooze', (event, minutes?: number) => {
  assertAuthorizedSender(event)
  snoozeFreeTimeReminder(minutes ? Number(minutes) : undefined)
  return true
})

ipcMain.handle('free-time:dismiss', (event, slotKey: string) => {
  assertAuthorizedSender(event)
  dismissFreeTimeReminder(String(slotKey))
  return true
})

ipcMain.handle('free-time:complete-task', (event, taskId: number) => {
  assertAuthorizedSender(event)
  return completeSuggestedTask(Number(taskId))
})

// Subjects / Timetable
ipcMain.handle('subjects:list', (event) => {
  assertAuthorizedSender(event)
  return listClasses()
})

ipcMain.handle('subjects:add', (event, payload) => {
  assertAuthorizedSender(event)
  const validated = ClassCreateSchema.parse(payload)
  return addClass({
    title: validated.title,
    weekday: validated.weekday,
    startTime: validated.startTime,
    endTime: validated.endTime ?? undefined,
    room: validated.room ?? undefined,
    notes: validated.notes ?? undefined,
    color: validated.color ?? undefined
  })
})

ipcMain.handle('subjects:update', (event, id: number, payload) => {
  assertAuthorizedSender(event)
  const validated = ClassUpdateSchema.parse(payload)
  return updateClass(Number(id), validated)
})

ipcMain.handle('subjects:delete', (event, id: number) => {
  assertAuthorizedSender(event)
  return deleteClass(Number(id))
})

ipcMain.handle('subjects:replace', (event, items, sourceFileName?: string) => {
  assertAuthorizedSender(event)
  return replaceClasses(items, sourceFileName ? String(sourceFileName) : undefined)
})

ipcMain.handle('subjects:append', (event, items, sourceFileName?: string) => {
  assertAuthorizedSender(event)
  return appendClasses(items, sourceFileName ? String(sourceFileName) : undefined)
})

// Classes / Timetable (backward compatibility)
ipcMain.handle('classes:list', (event) => {
  assertAuthorizedSender(event)
  return listClasses()
})

ipcMain.handle('classes:add', (event, payload) => {
  assertAuthorizedSender(event)
  const validated = ClassCreateSchema.parse(payload)
  return addClass({
    title: validated.title,
    weekday: validated.weekday,
    startTime: validated.startTime,
    endTime: validated.endTime ?? undefined,
    room: validated.room ?? undefined,
    notes: validated.notes ?? undefined,
    color: validated.color ?? undefined
  })
})

ipcMain.handle('classes:update', (event, id: number, payload) => {
  assertAuthorizedSender(event)
  const validated = ClassUpdateSchema.parse(payload)
  return updateClass(Number(id), validated)
})

ipcMain.handle('classes:delete', (event, id: number) => {
  assertAuthorizedSender(event)
  return deleteClass(Number(id))
})

ipcMain.handle('classes:replace', (event, classes, sourceFileName?: string) => {
  assertAuthorizedSender(event)
  return replaceClasses(classes, sourceFileName ? String(sourceFileName) : undefined)
})

ipcMain.handle('classes:append', (event, classes, sourceFileName?: string) => {
  assertAuthorizedSender(event)
  return appendClasses(classes, sourceFileName ? String(sourceFileName) : undefined)
})

// Daily Plans
ipcMain.handle('daily-plans:get', (event, date: string) => {
  assertAuthorizedSender(event)
  return getDailyPlan(String(date))
})

ipcMain.handle('daily-plans:save', (event, date: string, payload) => {
  assertAuthorizedSender(event)
  const validated = DailyPlanSchema.parse(payload)
  return saveDailyPlan(String(date), {
    notes: validated.notes ?? undefined,
    materialsChecked: validated.materialsChecked ?? undefined
  })
})

// Timetable Document Extraction
ipcMain.handle('files:pick-and-extract', async (event) => {
  assertAuthorizedSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return null

  // Pass mainWindow as parent so native file dialog opens in front of always-on-top window
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Timetable Document',
    properties: ['openFile'],
    filters: [
      { name: 'All Supported Formats', extensions: ['pdf', 'docx', 'png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif'] },
      { name: 'PDF Documents (*.pdf)', extensions: ['pdf'] },
      { name: 'Word Documents (*.docx)', extensions: ['docx'] },
      { name: 'Images & Screenshots (*.png, *.jpg, *.jpeg)', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff'] }
    ]
  })

  if (result.canceled || !result.filePaths[0]) {
    return null
  }

  const filePath = result.filePaths[0]
  if (!existsSync(filePath)) {
    throw new Error('Selected file does not exist on disk.')
  }

  const ext = (filePath.split('.').pop() || '').toLowerCase()
  if (!ALLOWED_IMPORT_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported file type (.${ext}). Allowed formats: PDF, DOCX, PNG, JPG, WEBP, BMP, TIFF.`)
  }

  const stats = statSync(filePath)
  const isImage = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif'].includes(ext)
  const maxSize = isImage ? MAX_IMG_SIZE_BYTES : MAX_DOC_SIZE_BYTES
  if (stats.size > maxSize) {
    const limitMb = Math.round(maxSize / (1024 * 1024))
    const actualMb = (stats.size / (1024 * 1024)).toFixed(1)
    throw new Error(`File is too large (${actualMb} MB). Maximum allowed size is ${limitMb} MB.`)
  }

  const fileName = filePath.split(/[\\/]/).pop() || 'document'

  let rawText = ''
  let needsOcr = false
  let imageData: string | undefined = undefined

  try {
    if (ext === 'pdf') {
      const buffer = readFileSync(filePath)
      const parsed = await pdfParse(buffer)
      rawText = parsed.text || ''

      // If PDF text is very short (e.g. scanned image PDF with < 50 chars), indicate that OCR may be helpful
      if (rawText.trim().length < 50) {
        needsOcr = true
      }
    } else if (ext === 'docx') {
      const parsed = await mammoth.extractRawText({ path: filePath })
      rawText = parsed.value || ''
    } else {
      // Images: load image base64 data so renderer can run Tesseract.js with real-time UI progress
      const buffer = readFileSync(filePath)
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`
      imageData = `data:${mime};base64,${buffer.toString('base64')}`
      needsOcr = true
    }

    // Try parsing candidate class rows from any text extracted so far
    const candidates = rawText ? parseTimetableText(rawText) : []

    return {
      fileName,
      filePath,
      fileType: ext,
      text: rawText,
      needsOcr,
      imageData,
      candidates
    }
  } catch (error) {
    throw new Error(`Failed to read file: ${error instanceof Error ? error.message : String(error)}`)
  }
})

// Parse arbitrary text (e.g. after OCR finishes or when user edits raw text)
ipcMain.handle('files:parse-text', (event, text: string) => {
  assertAuthorizedSender(event)
  if (typeof text !== 'string') return []
  return parseTimetableText(text)
})

// ----------------- Schedules Ingestion & Management -----------------

ipcMain.handle('schedules:pick-and-ingest', async (event) => {
  assertAuthorizedSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return null

  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Schedule, Timetable, or Academic Calendar Document',
    properties: ['openFile'],
    filters: [
      {
        name: 'All Supported Formats (*.pdf, *.docx, *.xlsx, *.csv, *.ics, *.png, *.jpg)',
        extensions: ['pdf', 'docx', 'xlsx', 'xls', 'csv', 'ics', 'png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif']
      },
      { name: 'iCalendar (*.ics)', extensions: ['ics'] },
      { name: 'Spreadsheets (*.xlsx, *.csv)', extensions: ['xlsx', 'xls', 'csv'] },
      { name: 'PDF Documents (*.pdf)', extensions: ['pdf'] },
      { name: 'Word Documents (*.docx)', extensions: ['docx'] },
      { name: 'Images & Scans (*.png, *.jpg, *.jpeg)', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff'] }
    ]
  })

  if (result.canceled || !result.filePaths[0]) {
    return null
  }

  const filePath = result.filePaths[0]
  if (!existsSync(filePath)) {
    throw new Error('Selected file does not exist on disk.')
  }

  const ext = (filePath.split('.').pop() || '').toLowerCase()
  if (!ALLOWED_IMPORT_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported file type (.${ext}).`)
  }

  const stats = statSync(filePath)
  if (stats.size > MAX_DOC_SIZE_BYTES) {
    throw new Error('File exceeds the 25 MB size limit.')
  }

  const fileName = filePath.split(/[\\/]/).pop() || 'document'
  const buffer = readFileSync(filePath)

  const ingestion = await ingestScheduleDocument(buffer, fileName, ext)

  // Flag potential duplicates against existing database events
  const existingEvents = listScheduleEvents()
  ingestion.candidates = markDuplicateCandidates(ingestion.candidates, existingEvents)

  // Check for duplicate source document by SHA-256
  const existing = getSourceDocumentByHash(ingestion.fileHash)
  if (existing) {
    ingestion.isDuplicate = true
    ingestion.existingDocId = existing.id
  }

  return ingestion
})

ipcMain.handle('schedules:parse-text', (event, text: string) => {
  assertAuthorizedSender(event)
  if (typeof text !== 'string') return []
  return parseScheduleText(text)
})

ipcMain.handle('schedules:run-ocr', async (event, images: string[]) => {
  assertAuthorizedSender(event)
  if (!Array.isArray(images) || images.length === 0) return { text: '', candidates: [] }
  const text = await performNodeOcr(images)
  const candidates = text.trim().length > 0 ? parseScheduleText(text) : []
  return { text, candidates }
})

ipcMain.handle('schedules:list-events', (event, filters) => {
  assertAuthorizedSender(event)
  return listScheduleEvents(filters || {})
})

ipcMain.handle('schedules:get-event', (event, id: number) => {
  assertAuthorizedSender(event)
  return getScheduleEvent(id)
})

ipcMain.handle('schedules:add-event', (event, payload, reminders) => {
  assertAuthorizedSender(event)
  return addScheduleEvent(payload, reminders)
})

ipcMain.handle('schedules:update-event', (event, id: number, updates, reminders) => {
  assertAuthorizedSender(event)
  return updateScheduleEvent(id, updates, reminders)
})

ipcMain.handle('schedules:delete-event', (event, id: number) => {
  assertAuthorizedSender(event)
  return deleteScheduleEvent(id)
})

ipcMain.handle('schedules:toggle-completed', (event, id: number) => {
  assertAuthorizedSender(event)
  return toggleScheduleEventCompleted(id)
})

ipcMain.handle('schedules:batch-save', (event, payload: {
  documentMeta?: {
    fileName: string
    fileHash: string
    fileType: string
    fileSize: number
    rawText?: string
  }
  events: Array<any>
}) => {
  assertAuthorizedSender(event)
  let docId: number | undefined = undefined

  if (payload.documentMeta) {
    const doc = addSourceDocument({
      file_hash: payload.documentMeta.fileHash,
      file_name: payload.documentMeta.fileName,
      file_type: payload.documentMeta.fileType,
      file_size: payload.documentMeta.fileSize,
      raw_text: payload.documentMeta.rawText || null,
      event_count: payload.events.length
    })
    docId = doc.id
  }

  const eventsToInsert = payload.events.map(ev => ({
    source_doc_id: docId ?? ev.source_doc_id ?? null,
    title: ev.title,
    description: ev.description || null,
    category: ev.category || 'Other',
    tags: ev.tags || null,
    start_date: ev.startDate || ev.start_date,
    start_time: ev.startTime || ev.start_time || null,
    end_date: ev.endDate || ev.end_date || null,
    end_time: ev.endTime || ev.end_time || null,
    is_all_day: ev.isAllDay !== undefined ? (ev.isAllDay ? 1 : 0) : (ev.is_all_day ? 1 : 0),
    location: ev.location || null,
    recurrence_rule: ev.recurrenceRule || ev.recurrence_rule || null,
    source_excerpt: ev.sourceExcerpt || ev.source_excerpt || null,
    source_page: ev.sourcePage || ev.source_page || null,
    confidence: ev.confidence || 'high',
    review_status: ev.reviewStatus || ev.review_status || 'confirmed',
    is_completed: ev.isCompleted ? 1 : 0,
    user_edited: ev.userEdited ? 1 : 0,
    reminders: ev.reminders
  }))

  const count = batchCreateScheduleEvents(eventsToInsert)
  return { savedCount: count, docId }
})

ipcMain.handle('schedules:list-source-docs', (event) => {
  assertAuthorizedSender(event)
  return listSourceDocuments()
})

ipcMain.handle('schedules:delete-source-doc', (event, id: number, deleteEvents?: boolean) => {
  assertAuthorizedSender(event)
  return deleteSourceDocument(id, deleteEvents !== false)
})

ipcMain.handle('schedules:set-reminders', (event, eventId: number, reminders: any[]) => {
  assertAuthorizedSender(event)
  setEventReminders(eventId, reminders)
  return true
})

// Schedule Exports (PDF, XLSX, CSV, ICS)
ipcMain.handle('schedules:export-pdf', async (event, customEvents?: any[]) => {
  assertAuthorizedSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return { canceled: true }

  const events = customEvents && customEvents.length > 0 ? customEvents : listScheduleEvents({})
  const saveResult = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Schedule to Printable PDF',
    defaultPath: `selah-schedule-${new Date().toISOString().slice(0, 10)}.pdf`,
    filters: [{ name: 'PDF Documents (*.pdf)', extensions: ['pdf'] }]
  })

  if (saveResult.canceled || !saveResult.filePath) {
    return { canceled: true }
  }

  const html = generatePrintableHtml(events)

  const printWin = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true
    }
  })

  try {
    await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    const pdfBuffer = await printWin.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: {
        top: 0.4,
        bottom: 0.4,
        left: 0.4,
        right: 0.4
      }
    })
    writeFileSync(saveResult.filePath, pdfBuffer)
    return { canceled: false, filePath: saveResult.filePath }
  } finally {
    printWin.destroy()
  }
})

ipcMain.handle('schedules:export-xlsx', async (event, customEvents?: any[]) => {
  assertAuthorizedSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return { canceled: true }

  const events = customEvents && customEvents.length > 0 ? customEvents : listScheduleEvents({})
  const saveResult = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Schedule to Excel Spreadsheet',
    defaultPath: `selah-schedule-${new Date().toISOString().slice(0, 10)}.xlsx`,
    filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }]
  })

  if (saveResult.canceled || !saveResult.filePath) {
    return { canceled: true }
  }

  const buf = generateExcelBuffer(events)
  writeFileSync(saveResult.filePath, buf)
  return { canceled: false, filePath: saveResult.filePath }
})

ipcMain.handle('schedules:export-csv', async (event, customEvents?: any[]) => {
  assertAuthorizedSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return { canceled: true }

  const events = customEvents && customEvents.length > 0 ? customEvents : listScheduleEvents({})
  const saveResult = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Schedule to CSV',
    defaultPath: `selah-schedule-${new Date().toISOString().slice(0, 10)}.csv`,
    filters: [{ name: 'CSV File (*.csv)', extensions: ['csv'] }]
  })

  if (saveResult.canceled || !saveResult.filePath) {
    return { canceled: true }
  }

  const csv = generateCsv(events)
  writeFileSync(saveResult.filePath, csv, 'utf-8')
  return { canceled: false, filePath: saveResult.filePath }
})

ipcMain.handle('schedules:export-ics', async (event, customEvents?: any[]) => {
  assertAuthorizedSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return { canceled: true }

  const events = customEvents && customEvents.length > 0 ? customEvents : listScheduleEvents({})
  const saveResult = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Schedule to iCalendar (.ics)',
    defaultPath: `selah-schedule-${new Date().toISOString().slice(0, 10)}.ics`,
    filters: [{ name: 'iCalendar (*.ics)', extensions: ['ics'] }]
  })

  if (saveResult.canceled || !saveResult.filePath) {
    return { canceled: true }
  }

  const ics = generateIcs(events)
  writeFileSync(saveResult.filePath, ics, 'utf-8')
  return { canceled: false, filePath: saveResult.filePath }
})

// Data Backup & Export / Import
ipcMain.handle('data:export', async (event) => {
  assertAuthorizedSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return false
  const data = exportAllData()
  const saveResult = await dialog.showSaveDialog(mainWindow, {
    title: `Export ${APP_CONFIG.name} Data Backup`,
    defaultPath: `selah-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON Backup (*.json)', extensions: ['json'] }]
  })

  if (saveResult.canceled || !saveResult.filePath) {
    return false
  }

  writeFileSync(saveResult.filePath, JSON.stringify(data, null, 2), 'utf-8')
  return true
})

async function runBackupImportDialog(mode: 'replace' | 'merge'): Promise<boolean> {
  if (!mainWindow || mainWindow.isDestroyed()) return false
  const openResult = await dialog.showOpenDialog(mainWindow, {
    title: `Restore ${APP_CONFIG.name} Backup`,
    properties: ['openFile'],
    filters: [{ name: 'JSON Backup (*.json)', extensions: ['json'] }]
  })

  if (openResult.canceled || !openResult.filePaths[0]) {
    return false
  }

  const filePath = openResult.filePaths[0]
  if (!existsSync(filePath)) {
    throw new Error('Backup file not found on disk.')
  }

  const stats = statSync(filePath)
  if (stats.size > MAX_BACKUP_SIZE_BYTES) {
    throw new Error('Backup file exceeds the 10 MB maximum allowed size.')
  }

  const raw = readFileSync(filePath, 'utf-8')
  const json = JSON.parse(raw)
  return importAllData(json, mode === 'merge' ? 'merge' : 'replace')
}

ipcMain.handle('data:import', async (event) => {
  assertAuthorizedSender(event)
  return runBackupImportDialog('replace')
})

ipcMain.handle('data:import-mode', async (event, mode: 'replace' | 'merge' = 'replace') => {
  assertAuthorizedSender(event)
  return runBackupImportDialog(mode)
})

ipcMain.handle('data:clear', (event, options: { tasks?: boolean; classes?: boolean; plans?: boolean }) => {
  assertAuthorizedSender(event)
  clearAllData(options)
  return true
})

// PIN Lock Security
ipcMain.handle('pin:is-set', (event) => {
  assertAuthorizedSender(event)
  const hash = getSetting('app_pin_hash')
  const salt = getSetting('app_pin_salt')
  return Boolean(hash && salt && getSetting('app_lock_enabled') === 'true')
})

ipcMain.handle('pin:verify', (event, pin: string) => {
  assertAuthorizedSender(event)
  const storedHash = getSetting('app_pin_hash')
  const storedSalt = getSetting('app_pin_salt')
  if (!storedHash || !storedSalt || getSetting('app_lock_enabled') !== 'true') {
    return true // No active PIN set
  }
  return verifyPin(String(pin), storedHash, storedSalt)
})

ipcMain.handle('pin:set', (event, pin: string) => {
  assertAuthorizedSender(event)
  const validatedPin = PinSchema.parse(String(pin))
  const { hashHex, saltHex } = hashPin(validatedPin)
  setSetting('app_pin_hash', hashHex)
  setSetting('app_pin_salt', saltHex)
  setSetting('app_lock_enabled', 'true')
  return true
})

ipcMain.handle('pin:remove', (event, currentPin: string) => {
  assertAuthorizedSender(event)
  const storedHash = getSetting('app_pin_hash')
  const storedSalt = getSetting('app_pin_salt')
  if (storedHash && storedSalt) {
    if (!verifyPin(String(currentPin), storedHash, storedSalt)) {
      throw new Error('Incorrect PIN.')
    }
  }
  setSetting('app_pin_hash', '')
  setSetting('app_pin_salt', '')
  setSetting('app_lock_enabled', 'false')
  return true
})

// Encrypted Backup Export / Import
ipcMain.handle('data:export-encrypted', async (event, passphrase: string) => {
  assertAuthorizedSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return false
  if (!passphrase || typeof passphrase !== 'string' || passphrase.length < 4) {
    throw new Error('Passphrase must be at least 4 characters')
  }

  const data = exportAllData()
  const saveResult = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Encrypted Backup',
    defaultPath: `selah-encrypted-${new Date().toISOString().slice(0, 10)}.enc`,
    filters: [{ name: 'Encrypted Backup (*.enc)', extensions: ['enc'] }]
  })

  if (saveResult.canceled || !saveResult.filePath) {
    return false
  }

  exportEncryptedFile(data, passphrase, saveResult.filePath)
  return true
})

ipcMain.handle('data:import-encrypted', async (event, passphrase: string) => {
  assertAuthorizedSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return false
  if (!passphrase || typeof passphrase !== 'string') {
    throw new Error('Passphrase is required to restore encrypted backup')
  }

  const openResult = await dialog.showOpenDialog(mainWindow, {
    title: 'Restore Encrypted Backup',
    properties: ['openFile'],
    filters: [{ name: 'Encrypted Backup (*.enc)', extensions: ['enc'] }]
  })

  if (openResult.canceled || !openResult.filePaths[0]) {
    return false
  }

  const data = importEncryptedFile(openResult.filePaths[0], passphrase)
  return importAllData(data)
})

// ----------------- Selah 2.0 IPC Handlers: Favorites, Lists, Goals, Bulk & Backgrounds -----------------

ipcMain.handle('favorites:list', (event, filters?: any) => {
  assertAuthorizedSender(event)
  return listAllFavorites(filters)
})

ipcMain.handle('favorites:toggle', (event, entityType: any, entityId: number) => {
  assertAuthorizedSender(event)
  return toggleFavoriteEntity(entityType, Number(entityId))
})

ipcMain.handle('favorites:bulk-remove', (event, items: Array<{ entityType: any; entityId: number }>) => {
  assertAuthorizedSender(event)
  return bulkRemoveFavorites(Array.isArray(items) ? items : [])
})

ipcMain.handle('moments:toggle-reflection-favorite', (event, id: number) => {
  assertAuthorizedSender(event)
  return toggleMomentsReflectionFavorite(Number(id))
})

ipcMain.handle('schedules:bulk-delete', (event, ids: number[]) => {
  assertAuthorizedSender(event)
  return bulkDeleteScheduleEvents(Array.isArray(ids) ? ids.map(Number) : [])
})

ipcMain.handle('moments:bulk-delete-reminders', (event, ids: number[]) => {
  assertAuthorizedSender(event)
  return bulkDeleteMomentsReminders(Array.isArray(ids) ? ids.map(Number) : [])
})

ipcMain.handle('lists:list', (event) => {
  assertAuthorizedSender(event)
  return listTaskLists()
})

ipcMain.handle('lists:create', (event, payload: { name: string; groupName?: string | null; color?: string | null; icon?: string | null }) => {
  assertAuthorizedSender(event)
  return createTaskList(payload)
})

ipcMain.handle('lists:delete', (event, id: number) => {
  assertAuthorizedSender(event)
  return deleteTaskList(Number(id))
})

ipcMain.handle('goals:list', (event, status?: 'active' | 'completed' | 'archived') => {
  assertAuthorizedSender(event)
  return listGoals(status)
})

ipcMain.handle('goals:save', (event, payload: any) => {
  assertAuthorizedSender(event)
  return saveGoal(payload)
})

ipcMain.handle('goals:delete', (event, id: number) => {
  assertAuthorizedSender(event)
  return deleteGoal(Number(id))
})

ipcMain.handle('backgrounds:list', (event) => {
  assertAuthorizedSender(event)
  return listCustomBackgrounds()
})

ipcMain.handle('backgrounds:pick-and-import', async (event) => {
  assertAuthorizedSender(event)
  if (!mainWindow || mainWindow.isDestroyed()) return null

  const openResult = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose a Background Image',
    properties: ['openFile'],
    filters: [{ name: 'Images (*.png, *.jpg, *.jpeg, *.webp)', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
  })

  if (openResult.canceled || !openResult.filePaths[0]) return null

  const sourcePath = openResult.filePaths[0]
  if (!existsSync(sourcePath)) throw new Error('Selected image file was not found.')

  const stats = statSync(sourcePath)
  if (stats.size > 15 * 1024 * 1024) {
    throw new Error('Background image must be 15 MB or smaller.')
  }

  const ext = (sourcePath.split('.').pop() || 'png').toLowerCase()
  const bgDir = join(app.getPath('userData'), 'backgrounds')
  if (!existsSync(bgDir)) {
    mkdirSync(bgDir, { recursive: true })
  }

  const safeFileName = `bg-${Date.now()}.${ext}`
  const destPath = join(bgDir, safeFileName)
  const buf = readFileSync(sourcePath)
  writeFileSync(destPath, buf)

  const originalName = (sourcePath.split(/[\\/]/).pop() || 'Personal Background').replace(/\.[^.]+$/, '')
  const record = addCustomBackground({
    name: originalName,
    filePath: destPath,
    category: 'Personal'
  })

  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png'
  return {
    record,
    dataUrl: `data:${mime};base64,${buf.toString('base64')}`
  }
})

ipcMain.handle('backgrounds:read-data-url', (event, filePath: string) => {
  assertAuthorizedSender(event)
  if (!filePath || typeof filePath !== 'string') return null
  const bgDir = join(app.getPath('userData'), 'backgrounds')
  if (!filePath.startsWith(bgDir) || !existsSync(filePath)) return null
  const ext = (filePath.split('.').pop() || 'png').toLowerCase()
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png'
  const buf = readFileSync(filePath)
  return `data:${mime};base64,${buf.toString('base64')}`
})

ipcMain.handle('backgrounds:delete', (event, id: number) => {
  assertAuthorizedSender(event)
  const removed = deleteCustomBackground(Number(id))
  if (removed && removed.file_path && existsSync(removed.file_path)) {
    try {
      unlinkSync(removed.file_path)
    } catch {}
  }
  return Boolean(removed)
})
