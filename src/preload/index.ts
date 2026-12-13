import { contextBridge, ipcRenderer } from 'electron'

export interface TaskPayload {
  title: string
  description?: string
  dueDate?: string
  dueTime?: string
  priority?: 'low' | 'normal' | 'high'
  status?: 'pending' | 'in_progress' | 'completed' | 'archived' | 'deleted'
  isFavorite?: boolean
  inMyDayDate?: string | null
  listId?: number | null
  reminderTime?: string | null
  notes?: string | null
  attachments?: string | null
  category?: string
  classId?: number
  estimatedMinutes?: number | null
  scheduledDate?: string | null
  scheduledTime?: string | null
  recurrenceRule?: string | null
  subtasks?: string | null
}

export interface TaskUpdatePayload {
  title?: string
  description?: string | null
  dueDate?: string | null
  dueTime?: string | null
  priority?: 'low' | 'normal' | 'high'
  completed?: boolean
  status?: 'pending' | 'in_progress' | 'completed' | 'archived' | 'deleted'
  isFavorite?: boolean
  inMyDayDate?: string | null
  listId?: number | null
  reminderTime?: string | null
  notes?: string | null
  attachments?: string | null
  category?: string | null
  classId?: number | null
  estimatedMinutes?: number | null
  scheduledDate?: string | null
  scheduledTime?: string | null
  recurrenceRule?: string | null
  subtasks?: string | null
}

export interface ClassPayload {
  title: string
  weekday: number
  startTime: string
  endTime?: string
  room?: string
  notes?: string
  color?: string
}

export interface ClassUpdatePayload {
  title?: string
  weekday?: number
  startTime?: string
  endTime?: string | null
  room?: string | null
  notes?: string | null
  color?: string | null
}

export interface DailyPlanPayload {
  notes?: string
  materialsChecked?: string[]
}

const api = {
  // Platform
  platform: process.platform as 'win32' | 'darwin' | 'linux',

  // Window
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  hide: () => ipcRenderer.invoke('window:close'),
  togglePin: (pinned: boolean) => ipcRenderer.invoke('window:toggle-pin', pinned),
  setMode: (mode: 'compact' | 'standard') => ipcRenderer.invoke('window:set-mode', mode),
  openExternal: (url: string) => ipcRenderer.invoke('window:open-external', url),
  onModeChanged: (callback: (mode?: 'compact' | 'standard') => void) => {
    const handler = (_event: any, mode: any) => callback(mode)
    ipcRenderer.on('widget:mode-changed', handler)
    return () => ipcRenderer.removeListener('widget:mode-changed', handler)
  },
  onPinnedChanged: (callback: (pinned: boolean) => void) => {
    const handler = (_event: any, pinned: boolean) => callback(pinned)
    ipcRenderer.on('window:pinned-changed', handler)
    return () => ipcRenderer.removeListener('window:pinned-changed', handler)
  },
  onMaximizeChanged: (callback: (isMax: boolean) => void) => {
    const handler = (_event: any, isMax: boolean) => callback(isMax)
    ipcRenderer.on('window:maximize-changed', handler)
    return () => ipcRenderer.removeListener('window:maximize-changed', handler)
  },
  onShortcutQuickAdd: (callback: () => void) => {
    const handler = () => callback()
    ipcRenderer.on('shortcut:quick-add', handler)
    return () => ipcRenderer.removeListener('shortcut:quick-add', handler)
  },
  onShortcutStartFocus: (callback: () => void) => {
    const handler = () => callback()
    ipcRenderer.on('shortcut:start-focus', handler)
    return () => ipcRenderer.removeListener('shortcut:start-focus', handler)
  },

  // Settings
  getSetting: (key: string) => ipcRenderer.invoke('settings:get', key),
  setSetting: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),
  getAllSettings: () => ipcRenderer.invoke('settings:get-all'),
  updateStartup: (openAtLogin: boolean, openAsHidden: boolean) => ipcRenderer.invoke('settings:update-startup', openAtLogin, openAsHidden),
  getStartupStatus: () => ipcRenderer.invoke('settings:get-startup-status'),

  // Tasks
  listTasks: (date?: string, options?: { includeArchived?: boolean; includeDeleted?: boolean }) =>
    ipcRenderer.invoke('tasks:list', date, options),
  addTask: (task: TaskPayload) => ipcRenderer.invoke('tasks:add', task),
  updateTask: (id: number, payload: TaskUpdatePayload) => ipcRenderer.invoke('tasks:update', id, payload),
  toggleTask: (id: number, completed: boolean) => ipcRenderer.invoke('tasks:toggle', id, completed),
  setTaskStatus: (id: number, status: 'pending' | 'in_progress' | 'completed' | 'archived' | 'deleted') =>
    ipcRenderer.invoke('tasks:set-status', id, status),
  archiveTask: (id: number) => ipcRenderer.invoke('tasks:archive', id),
  restoreTask: (id: number) => ipcRenderer.invoke('tasks:restore', id),
  deleteTask: (id: number) => ipcRenderer.invoke('tasks:delete', id),
  rolloverTasks: (fromDate: string, toDate: string) => ipcRenderer.invoke('tasks:rollover', fromDate, toDate),
  rescheduleOverdueTasks: (todayKey: string) => ipcRenderer.invoke('tasks:reschedule-overdue', todayKey),
  scheduleTask: (taskId: number, date: string, time?: string, durationMinutes?: number) =>
    ipcRenderer.invoke('tasks:schedule', taskId, date, time, durationMinutes),
  bulkCompleteTasks: (ids: number[], completed?: boolean) => ipcRenderer.invoke('tasks:bulk-complete', ids, completed),
  bulkArchiveTasks: (ids: number[]) => ipcRenderer.invoke('tasks:bulk-archive', ids),
  bulkDeleteTasks: (ids: number[], permanent?: boolean) => ipcRenderer.invoke('tasks:bulk-delete', ids, permanent),
  bulkRestoreTasks: (ids: number[]) => ipcRenderer.invoke('tasks:bulk-restore', ids),
  bulkMoveTasks: (ids: number[], category: string | null, listId?: number | null) =>
    ipcRenderer.invoke('tasks:bulk-move', ids, category, listId),
  bulkFavoriteTasks: (ids: number[], isFavorite: boolean) => ipcRenderer.invoke('tasks:bulk-favorite', ids, isFavorite),

  // Focus View & Timer
  getActiveTimer: () => ipcRenderer.invoke('timer:get-active'),
  startTimer: (taskId: number, options?: { isPomodoro?: boolean; workDuration?: number; breakDuration?: number }) =>
    ipcRenderer.invoke('timer:start', taskId, options),
  pauseTimer: () => ipcRenderer.invoke('timer:pause'),
  resumeTimer: () => ipcRenderer.invoke('timer:resume'),
  stopTimer: () => ipcRenderer.invoke('timer:stop'),
  markTaskDoneWithTimer: (taskId: number) => ipcRenderer.invoke('timer:mark-done', taskId),
  undoMarkTaskDone: (taskId: number) => ipcRenderer.invoke('timer:undo-done', taskId),
  listTaskSessions: (taskId: number) => ipcRenderer.invoke('timer:list-sessions', taskId),
  getWeeklyStudyStats: (startDate: string, endDate: string) => ipcRenderer.invoke('analytics:get-weekly-study', startDate, endDate),

  // Smart Free Time Task Suggestions
  getFreeTimeSuggestion: () => ipcRenderer.invoke('free-time:get-suggestion'),
  snoozeFreeTimeReminder: (minutes?: number) => ipcRenderer.invoke('free-time:snooze', minutes),
  dismissFreeTimeReminder: (slotKey: string) => ipcRenderer.invoke('free-time:dismiss', slotKey),
  completeSuggestedTask: (taskId: number) => ipcRenderer.invoke('free-time:complete-task', taskId),

  // Subjects / Classes
  listSubjects: () => ipcRenderer.invoke('subjects:list'),
  addSubject: (item: ClassPayload) => ipcRenderer.invoke('subjects:add', item),
  updateSubject: (id: number, payload: ClassUpdatePayload) => ipcRenderer.invoke('subjects:update', id, payload),
  deleteSubject: (id: number) => ipcRenderer.invoke('subjects:delete', id),
  replaceSubjects: (subjects: ClassPayload[], sourceFileName?: string) => ipcRenderer.invoke('subjects:replace', subjects, sourceFileName),
  appendSubjects: (subjects: ClassPayload[], sourceFileName?: string) => ipcRenderer.invoke('subjects:append', subjects, sourceFileName),

  listClasses: () => ipcRenderer.invoke('classes:list'),
  addClass: (cls: ClassPayload) => ipcRenderer.invoke('classes:add', cls),
  updateClass: (id: number, payload: ClassUpdatePayload) => ipcRenderer.invoke('classes:update', id, payload),
  deleteClass: (id: number) => ipcRenderer.invoke('classes:delete', id),
  replaceClasses: (classes: ClassPayload[], sourceFileName?: string) => ipcRenderer.invoke('classes:replace', classes, sourceFileName),
  appendClasses: (classes: ClassPayload[], sourceFileName?: string) => ipcRenderer.invoke('classes:append', classes, sourceFileName),

  // Daily Plans
  getDailyPlan: (date: string) => ipcRenderer.invoke('daily-plans:get', date),
  saveDailyPlan: (date: string, payload: DailyPlanPayload) => ipcRenderer.invoke('daily-plans:save', date, payload),

  // Document extraction
  pickAndExtract: () => ipcRenderer.invoke('files:pick-and-extract'),
  parseText: (text: string) => ipcRenderer.invoke('files:parse-text', text),

  // Backup & Storage
  exportData: () => ipcRenderer.invoke('data:export'),
  importData: (mode: 'replace' | 'merge' = 'replace') =>
    mode === 'merge' ? ipcRenderer.invoke('data:import-mode', 'merge') : ipcRenderer.invoke('data:import'),
  exportEncryptedData: (passphrase: string) => ipcRenderer.invoke('data:export-encrypted', passphrase),
  importEncryptedData: (passphrase: string) => ipcRenderer.invoke('data:import-encrypted', passphrase),
  clearData: (options: { tasks?: boolean; classes?: boolean; plans?: boolean; schedules?: boolean }) => ipcRenderer.invoke('data:clear', options),

  // PIN Lock
  isPinSet: () => ipcRenderer.invoke('pin:is-set'),
  verifyPin: (pin: string) => ipcRenderer.invoke('pin:verify', pin),
  setPin: (pin: string) => ipcRenderer.invoke('pin:set', pin),
  removePin: (currentPin: string) => ipcRenderer.invoke('pin:remove', currentPin),

  // Schedules & Ingestion
  pickAndIngestSchedule: () => ipcRenderer.invoke('schedules:pick-and-ingest'),
  parseScheduleText: (text: string) => ipcRenderer.invoke('schedules:parse-text', text),
  runScheduleOcr: (images: string[]) => ipcRenderer.invoke('schedules:run-ocr', images),
  listScheduleEvents: (filters?: any) => ipcRenderer.invoke('schedules:list-events', filters),
  getScheduleEvent: (id: number) => ipcRenderer.invoke('schedules:get-event', id),
  addScheduleEvent: (payload: any, reminders?: any[]) => ipcRenderer.invoke('schedules:add-event', payload, reminders),
  updateScheduleEvent: (id: number, updates: any, reminders?: any[]) => ipcRenderer.invoke('schedules:update-event', id, updates, reminders),
  deleteScheduleEvent: (id: number) => ipcRenderer.invoke('schedules:delete-event', id),
  toggleScheduleEventCompleted: (id: number) => ipcRenderer.invoke('schedules:toggle-completed', id),
  batchSaveScheduleEvents: (payload: any) => ipcRenderer.invoke('schedules:batch-save', payload),
  listSourceDocuments: () => ipcRenderer.invoke('schedules:list-source-docs'),
  deleteSourceDocument: (id: number, deleteEvents?: boolean) => ipcRenderer.invoke('schedules:delete-source-doc', id, deleteEvents),
  setEventReminders: (eventId: number, reminders: any[]) => ipcRenderer.invoke('schedules:set-reminders', eventId, reminders),
  exportSchedulePdf: (customEvents?: any[]) => ipcRenderer.invoke('schedules:export-pdf', customEvents),
  exportScheduleExcel: (customEvents?: any[]) => ipcRenderer.invoke('schedules:export-xlsx', customEvents),
  exportScheduleCsv: (customEvents?: any[]) => ipcRenderer.invoke('schedules:export-csv', customEvents),
  exportScheduleIcs: (customEvents?: any[]) => ipcRenderer.invoke('schedules:export-ics', customEvents),

  // Journal & Reflections
  getJournalEntry: (date: string, type: 'morning' | 'evening') => ipcRenderer.invoke('journal:get', date, type),
  saveJournalEntry: (date: string, type: 'morning' | 'evening', payload: any) => ipcRenderer.invoke('journal:save', date, type, payload),
  getWeeklyReflectionReport: (startDate: string, endDate: string) => ipcRenderer.invoke('analytics:get-reflection-report', startDate, endDate),
  getUserStreakAndBadges: () => ipcRenderer.invoke('analytics:get-streaks-and-badges'),

  // Selah Moments
  listMomentsMessages: (category?: string, onlyFavorites?: boolean) => ipcRenderer.invoke('moments:list-messages', category, onlyFavorites),
  toggleMomentsMessageFavorite: (id: number) => ipcRenderer.invoke('moments:toggle-favorite-message', id),
  getDailyMomentsMessage: () => ipcRenderer.invoke('moments:get-daily-message'),
  getRandomMomentsMessage: (category?: string) => ipcRenderer.invoke('moments:get-random-message', category),
  listMomentsPrompts: (category?: string) => ipcRenderer.invoke('moments:list-prompts', category),
  getWeeklyMomentsPrompt: (weekKey?: string, dayOfWeek?: number) => ipcRenderer.invoke('moments:get-weekly-prompt', weekKey, dayOfWeek),
  listMomentsReflections: (weekKey?: string) => ipcRenderer.invoke('moments:list-reflections', weekKey),
  saveMomentsReflection: (payload: any) => ipcRenderer.invoke('moments:save-reflection', payload),
  deleteMomentsReflection: (id: number) => ipcRenderer.invoke('moments:delete-reflection', id),
  listMomentsReminders: (category?: string, search?: string) => ipcRenderer.invoke('moments:list-reminders', category, search),
  saveMomentsReminder: (payload: any) => ipcRenderer.invoke('moments:save-reminder', payload),
  deleteMomentsReminder: (id: number) => ipcRenderer.invoke('moments:delete-reminder', id),
  toggleMomentsReminderPinned: (id: number) => ipcRenderer.invoke('moments:toggle-reminder-pinned', id),
  toggleMomentsReminderFavorite: (id: number) => ipcRenderer.invoke('moments:toggle-reminder-favorite', id),
  toggleMomentsReflectionFavorite: (id: number) => ipcRenderer.invoke('moments:toggle-reflection-favorite', id),
  bulkDeleteMomentsReminders: (ids: number[]) => ipcRenderer.invoke('moments:bulk-delete-reminders', ids),
  bulkDeleteScheduleEvents: (ids: number[]) => ipcRenderer.invoke('schedules:bulk-delete', ids),

  // Unified Favorites
  listFavorites: (filters?: { entityType?: string; search?: string; category?: string }) =>
    ipcRenderer.invoke('favorites:list', filters),
  toggleFavorite: (entityType: 'task' | 'message' | 'reminder' | 'reflection' | 'goal', entityId: number) =>
    ipcRenderer.invoke('favorites:toggle', entityType, entityId),
  bulkRemoveFavorites: (items: Array<{ entityType: string; entityId: number }>) =>
    ipcRenderer.invoke('favorites:bulk-remove', items),

  // Task Lists
  listTaskLists: () => ipcRenderer.invoke('lists:list'),
  createTaskList: (payload: { name: string; groupName?: string | null; color?: string | null; icon?: string | null }) =>
    ipcRenderer.invoke('lists:create', payload),
  deleteTaskList: (id: number) => ipcRenderer.invoke('lists:delete', id),

  // Goals & Intentions
  listGoals: (status?: 'active' | 'completed' | 'archived') => ipcRenderer.invoke('goals:list', status),
  saveGoal: (payload: any) => ipcRenderer.invoke('goals:save', payload),
  deleteGoal: (id: number) => ipcRenderer.invoke('goals:delete', id),

  // Backgrounds & Personalization
  listCustomBackgrounds: () => ipcRenderer.invoke('backgrounds:list'),
  pickAndImportBackground: () => ipcRenderer.invoke('backgrounds:pick-and-import'),
  readBackgroundDataUrl: (filePath: string) => ipcRenderer.invoke('backgrounds:read-data-url', filePath),
  deleteCustomBackground: (id: number) => ipcRenderer.invoke('backgrounds:delete', id),

  // Application Info
  getAppVersion: () => ipcRenderer.invoke('app:get-version'),
  checkForUpdates: () => ipcRenderer.invoke('app:check-updates')
}

contextBridge.exposeInMainWorld('hello11824', api)
// Also alias daylight for backward compatibility
contextBridge.exposeInMainWorld('daylight', api)
