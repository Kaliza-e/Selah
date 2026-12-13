import { useState, useEffect } from 'react'
import { APP_CONFIG } from '../../../shared/appConfig'
import {
  ChevronRight,
  Sunset,
  Sun,
  Moon,
  Monitor,
  X,
  KeyRound,
  Upload,
  RefreshCw,
  ExternalLink,
  Download,
  CheckCircle2
} from 'lucide-react'
import { SelahSelect } from './ui/SelahSelect'
import { SelahTimePicker } from './ui/SelahTimePicker'
import { BackgroundPersonalizationPanel, BackgroundPreferences } from './BackgroundPersonalizationPanel'

export type AccentColorId = 'violet' | 'indigo' | 'blue' | 'emerald' | 'rose' | 'amber'

export const ACCENT_PRESETS: Array<{ id: AccentColorId; label: string; color: string; hover: string }> = [
  { id: 'violet', label: 'Violet', color: '#7c3aed', hover: '#8b5cf6' },
  { id: 'indigo', label: 'Indigo', color: '#4f46e5', hover: '#6366f1' },
  { id: 'blue', label: 'Blue', color: '#2563eb', hover: '#3b82f6' },
  { id: 'emerald', label: 'Emerald', color: '#059669', hover: '#10b981' },
  { id: 'rose', label: 'Rose', color: '#e11d48', hover: '#f43f5e' },
  { id: 'amber', label: 'Amber', color: '#d97706', hover: '#f59e0b' }
]

interface SettingsViewProps {
  pinned: boolean
  onTogglePin: () => void
  widgetMode: 'compact' | 'standard'
  onToggleMode: () => void
  theme: 'dark' | 'light' | 'system'
  onThemeChange: (theme: 'dark' | 'light' | 'system') => void
  accentColor: AccentColorId
  onAccentColorChange: (accent: AccentColorId) => void
  uiScale: '90' | '100' | '115' | '130'
  onUiScaleChange: (scale: '90' | '100' | '115' | '130') => void
  userName: string
  onUserNameChange: (name: string) => void
  bgPrefs?: BackgroundPreferences
  onChangeBgPrefs?: (next: BackgroundPreferences) => Promise<void>
  onRefreshAll: () => Promise<void>
  onShowMessage: (msg: string) => void
}

export function SettingsView({
  pinned,
  onTogglePin,
  widgetMode,
  onToggleMode,
  theme,
  onThemeChange,
  accentColor,
  onAccentColorChange,
  uiScale,
  onUiScaleChange,
  userName,
  onUserNameChange,
  bgPrefs,
  onChangeBgPrefs,
  onRefreshAll,
  onShowMessage
}: SettingsViewProps) {
  const [launchAtLogin, setLaunchAtLogin] = useState(true)
  const [showWidgetOnStartup, setShowWidgetOnStartup] = useState(true)
  const [startMinimized, setStartMinimized] = useState(false)
  const [widgetSize, setWidgetSize] = useState<'Small' | 'Medium' | 'Large'>('Medium')
  const [notificationsEnabled, setNotificationsEnabled] = useState(true)
  const [freePeriodRemindersEnabled, setFreePeriodRemindersEnabled] = useState(true)
  const [reminderInterval, setReminderInterval] = useState('10 minutes')

  // Free Time Task Reminders Extended Settings
  const [minFreeMinutes, setMinFreeMinutes] = useState('20')
  const [reminderDays, setReminderDays] = useState<'all' | 'weekdays'>('all')
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(true)
  const [quietHoursStart, setQuietHoursStart] = useState('21:00')
  const [quietHoursEnd, setQuietHoursEnd] = useState('07:00')

  // App Information & Updates
  const [appVersion, setAppVersion] = useState<string>(APP_CONFIG.version)
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const [updateInfo, setUpdateInfo] = useState<{
    ok: boolean
    currentVersion: string
    latestVersion: string
    latestTag: string
    hasUpdate: boolean
    releaseName?: string
    releaseNotes?: string
    downloadUrl: string
    error?: string
  } | null>(null)
  const [isPinConfigured, setIsPinConfigured] = useState(false)
  const [showPinModal, setShowPinModal] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [showJsonImportModal, setShowJsonImportModal] = useState(false)

  // Faith & Encouragement Settings
  const [faithEnabled, setFaithEnabled] = useState(true)
  const [bibleTranslation, setBibleTranslation] = useState<'KJV' | 'NIV' | 'ESV' | 'NLT'>('KJV')
  const [journalEnabled, setJournalEnabled] = useState(true)

  useEffect(() => {
    // Load app version and pin status
    window.hello11824?.getAppVersion?.().then(ver => {
      if (ver) setAppVersion(ver)
    })
    window.hello11824?.isPinSet?.().then(set => {
      setIsPinConfigured(Boolean(set))
    })

    window.hello11824.getAllSettings().then(s => {
      if (s.launch_on_startup !== undefined) setLaunchAtLogin(s.launch_on_startup !== 'false')
      if (s.start_minimized !== undefined) {
        const min = s.start_minimized === 'true'
        setStartMinimized(min)
        setShowWidgetOnStartup(!min)
      }
      if (s.notifications_enabled !== undefined) setNotificationsEnabled(s.notifications_enabled !== 'false')
      if (s.free_period_reminders_enabled !== undefined) setFreePeriodRemindersEnabled(s.free_period_reminders_enabled !== 'false')
      if (s.class_reminder_minutes !== undefined) setReminderInterval(`${s.class_reminder_minutes} minutes`)
      if (s.free_reminder_min_minutes !== undefined) setMinFreeMinutes(s.free_reminder_min_minutes)
      if (s.free_reminder_days === 'all' || s.free_reminder_days === 'weekdays') setReminderDays(s.free_reminder_days)
      if (s.quiet_hours_enabled !== undefined) setQuietHoursEnabled(s.quiet_hours_enabled !== 'false')
      if (s.quiet_hours_start !== undefined) setQuietHoursStart(s.quiet_hours_start)
      if (s.quiet_hours_end !== undefined) setQuietHoursEnd(s.quiet_hours_end)
      if (s.faith_enabled !== undefined) setFaithEnabled(s.faith_enabled !== 'false')
      if (s.journal_enabled !== undefined) setJournalEnabled(s.journal_enabled !== 'false')
      if (s.bible_translation && ['KJV', 'NIV', 'ESV', 'NLT'].includes(s.bible_translation)) {
        setBibleTranslation(s.bible_translation as any)
      }
    })
  }, [])

  const platform = window.hello11824?.platform || 'win32'
  const isMac = platform === 'darwin'
  const isLinux = platform === 'linux'
  const startupLabel = isMac ? 'Launch at Mac login' : isLinux ? 'Launch on system startup' : 'Launch on Windows login'

  async function handleToggleStartup(login: boolean, minimized: boolean) {
    setLaunchAtLogin(login)
    setStartMinimized(minimized)
    setShowWidgetOnStartup(!minimized)
    await window.hello11824.updateStartup(login, minimized)
    const msg = login
      ? isMac
        ? 'Set to launch at Mac login.'
        : isLinux
          ? 'Set to launch on system startup.'
          : 'Set to launch at Windows login.'
      : isMac
        ? 'Disabled launch at Mac login.'
        : isLinux
          ? 'Disabled launch on system startup.'
          : 'Disabled launch at Windows login.'
    onShowMessage(msg)
  }

  async function handleToggleShowWidgetOnStartup(showWidget: boolean) {
    setShowWidgetOnStartup(showWidget)
    const minimized = !showWidget
    setStartMinimized(minimized)
    await window.hello11824.updateStartup(launchAtLogin, minimized)
    onShowMessage(showWidget ? 'Widget will appear automatically on startup.' : 'Widget will start minimized to tray.')
  }

  async function handleToggleNotifications(enabled: boolean) {
    setNotificationsEnabled(enabled)
    await window.hello11824.setSetting('notifications_enabled', String(enabled))
  }

  async function handleToggleFreePeriodReminders(enabled: boolean) {
    setFreePeriodRemindersEnabled(enabled)
    await window.hello11824.setSetting('free_period_reminders_enabled', String(enabled))
    onShowMessage(enabled ? 'Free time task reminders enabled.' : 'Free time task reminders disabled.')
  }

  async function handleMinMinutesChange(val: string) {
    setMinFreeMinutes(val)
    await window.hello11824.setSetting('free_reminder_min_minutes', val)
    onShowMessage(`Minimum free duration set to ${val} minutes.`)
  }

  async function handleReminderDaysChange(val: 'all' | 'weekdays') {
    setReminderDays(val)
    await window.hello11824.setSetting('free_reminder_days', val)
    onShowMessage(val === 'weekdays' ? 'Reminders active on weekdays only.' : 'Reminders active all days.')
  }

  async function handleToggleQuietHours(enabled: boolean) {
    setQuietHoursEnabled(enabled)
    await window.hello11824.setSetting('quiet_hours_enabled', String(enabled))
    onShowMessage(enabled ? 'Quiet hours enabled.' : 'Quiet hours disabled.')
  }

  async function handleQuietHoursTimeChange(start: string, end: string) {
    setQuietHoursStart(start)
    setQuietHoursEnd(end)
    await Promise.all([
      window.hello11824.setSetting('quiet_hours_start', start),
      window.hello11824.setSetting('quiet_hours_end', end)
    ])
  }

  async function handleIntervalChange(val: string) {
    setReminderInterval(val)
    const minutes = val.replace(/\D/g, '') || '10'
    await window.hello11824.setSetting('class_reminder_minutes', minutes)
  }

  async function handleToggleFaith(enabled: boolean) {
    setFaithEnabled(enabled)
    await window.hello11824.setSetting('faith_enabled', String(enabled))
    onShowMessage(enabled ? 'Daily scripture & encouragement enabled.' : 'Scripture cards hidden.')
  }

  async function handleBibleTranslationChange(tr: 'KJV' | 'NIV' | 'ESV' | 'NLT') {
    setBibleTranslation(tr)
    await window.hello11824.setSetting('bible_translation', tr)
    onShowMessage(`Bible translation set to ${tr}.`)
  }

  async function handleToggleJournal(enabled: boolean) {
    setJournalEnabled(enabled)
    await window.hello11824.setSetting('journal_enabled', String(enabled))
    onShowMessage(enabled ? 'Daily reflection journal enabled.' : 'Daily journal disabled.')
  }

  async function handleBackupExport() {
    try {
      const ok = await window.hello11824.exportData()
      if (ok) onShowMessage('Backup exported successfully.')
    } catch (err) {
      onShowMessage(`Export error: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  async function handleBackupImport(mode: 'merge' | 'replace') {
    setShowJsonImportModal(false)
    try {
      const ok = await window.hello11824.importData(mode)
      if (ok) {
        await onRefreshAll()
        onShowMessage(mode === 'merge' ? 'Backup merged into your workspace.' : 'Backup restored successfully.')
      }
    } catch (err) {
      onShowMessage(`Import error: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  async function handleEncryptedExport() {
    const passphrase = window.prompt('Enter a password to encrypt your backup file (min 4 characters):')
    if (!passphrase) return
    if (passphrase.length < 4) {
      onShowMessage('Passphrase must be at least 4 characters long.')
      return
    }
    try {
      const ok = await window.hello11824.exportEncryptedData(passphrase)
      if (ok) onShowMessage('Encrypted backup (.enc) saved successfully.')
    } catch (err) {
      onShowMessage(`Encrypted export failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  async function handleEncryptedImport() {
    const passphrase = window.prompt('Enter the password for your encrypted backup file:')
    if (!passphrase) return
    try {
      const ok = await window.hello11824.importEncryptedData(passphrase)
      if (ok) {
        await onRefreshAll()
        onShowMessage('Encrypted backup restored successfully.')
      }
    } catch (err) {
      onShowMessage(`Encrypted restore failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  async function handleSavePin() {
    if (!/^\d{4,8}$/.test(pinInput)) {
      onShowMessage('PIN must be 4 to 8 digits.')
      return
    }
    try {
      await window.hello11824.setPin(pinInput)
      setIsPinConfigured(true)
      setShowPinModal(false)
      setPinInput('')
      onShowMessage('App Lock PIN enabled successfully.')
    } catch (err) {
      onShowMessage(`Error setting PIN: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  async function handleRemovePin() {
    const current = window.prompt('Enter your current PIN to disable App Lock:')
    if (!current) return
    try {
      await window.hello11824.removePin(current)
      setIsPinConfigured(false)
      onShowMessage('App Lock disabled.')
    } catch (err) {
      onShowMessage(`Failed to remove PIN: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  async function handleCheckForUpdates() {
    if (!window.hello11824?.checkForUpdates) return
    setCheckingUpdate(true)
    try {
      const result = await window.hello11824.checkForUpdates()
      setUpdateInfo(result)
      if (result.ok) {
        onShowMessage(
          result.hasUpdate
            ? `Selah ${result.latestTag} is available on the website!`
            : `Selah v${result.currentVersion} is up to date.`
        )
      } else {
        onShowMessage(result.error || 'Could not check for updates right now.')
      }
    } finally {
      setCheckingUpdate(false)
    }
  }

  return (
    <div className="settings-grid-layout">
      {/* ================= LEFT COLUMN ================= */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Profile & Greeting Group */}
        <div className="settings-group">
          <span className="section-sublabel" style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>
            Profile &amp; Greeting
          </span>

          <div className="setting-toggle-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="setting-title">Your Name</span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Used for your personalized Home greeting
              </span>
            </div>
            <input
              type="text"
              className="input-field"
              style={{ width: 160, padding: '5px 10px', fontSize: 12 }}
              placeholder="e.g. Esther"
              value={userName}
              onChange={e => onUserNameChange(e.target.value)}
              aria-label="Your name"
            />
          </div>
        </div>

        {/* Appearance Group */}
        <div className="settings-group" style={{ paddingTop: 4, borderTop: '1px solid var(--border-subtle)' }}>
          <span className="section-sublabel" style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>
            Appearance & Theme
          </span>

          <div className="setting-toggle-row">
            <span className="setting-title">Theme mode</span>
            <div className="theme-toggle-group">
              <button
                type="button"
                className={`theme-pill-btn ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => onThemeChange('dark')}
              >
                <Moon size={12} /> Dark
              </button>
              <button
                type="button"
                className={`theme-pill-btn ${theme === 'light' ? 'active' : ''}`}
                onClick={() => onThemeChange('light')}
              >
                <Sun size={12} /> Light
              </button>
              <button
                type="button"
                className={`theme-pill-btn ${theme === 'system' ? 'active' : ''}`}
                onClick={() => onThemeChange('system')}
              >
                <Monitor size={12} /> System
              </button>
            </div>
          </div>

          <div className="setting-toggle-row">
            <span className="setting-title">Accent color</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} role="group" aria-label="Accent color">
              {ACCENT_PRESETS.map(preset => {
                const selected = accentColor === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onAccentColorChange(preset.id)}
                    title={preset.label}
                    aria-label={`${preset.label} accent`}
                    aria-pressed={selected}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: preset.color,
                      border: selected ? '2px solid var(--text-primary)' : '2px solid transparent',
                      boxShadow: selected ? `0 0 0 2px ${preset.color}` : 'none',
                      cursor: 'pointer',
                      padding: 0
                    }}
                  />
                )
              })}
            </div>
          </div>

          <div className="setting-toggle-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="setting-title">Interface scale</span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Adjust text and control zoom
              </span>
            </div>
            <div className="theme-toggle-group" role="group" aria-label="Interface scale">
              {(['90', '100', '115', '130'] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  className={`theme-pill-btn ${uiScale === s ? 'active' : ''}`}
                  onClick={() => onUiScaleChange(s)}
                >
                  {s}%
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Settings Group */}
        <div className="settings-group" style={{ paddingTop: 4, borderTop: '1px solid var(--border-subtle)' }}>
          <span className="section-sublabel" style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>
            System & Window
          </span>

          <div className="setting-toggle-row">
            <span className="setting-title">{startupLabel}</span>
            <label className="switch">
              <input
                type="checkbox"
                checked={launchAtLogin}
                onChange={e => handleToggleStartup(e.target.checked, startMinimized)}
              />
              <span className="slider" />
            </label>
          </div>

          <div className="setting-toggle-row">
            <span className="setting-title">Show widget on startup</span>
            <label className="switch">
              <input
                type="checkbox"
                checked={showWidgetOnStartup}
                onChange={e => handleToggleShowWidgetOnStartup(e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>

          <div className="setting-toggle-row">
            <span className="setting-title">Always on top</span>
            <label className="switch">
              <input
                type="checkbox"
                checked={pinned}
                onChange={onTogglePin}
              />
              <span className="slider" />
            </label>
          </div>

          <div className="setting-toggle-row">
            <span className="setting-title">Start minimized</span>
            <label className="switch">
              <input
                type="checkbox"
                checked={startMinimized}
                disabled={!launchAtLogin}
                onChange={e => handleToggleStartup(launchAtLogin, e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>

          <div className="setting-toggle-row">
            <span className="setting-title">Default widget size</span>
            <div style={{ width: 130 }}>
              <SelahSelect
                compact
                value={widgetSize}
                onChange={val => setWidgetSize(val as any)}
                ariaLabel="Default widget size"
                options={[
                  { value: 'Small', label: 'Small' },
                  { value: 'Medium', label: 'Medium' },
                  { value: 'Large', label: 'Large' }
                ]}
              />
            </div>
          </div>
        </div>

        {/* Background & Personalization Group */}
        {bgPrefs && onChangeBgPrefs && (
          <div className="settings-group" style={{ paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
            <BackgroundPersonalizationPanel
              prefs={bgPrefs}
              onChangePrefs={onChangeBgPrefs}
              onShowMessage={onShowMessage}
            />
          </div>
        )}

        {/* Notifications Group */}
        <div className="settings-group" style={{ paddingTop: 4, borderTop: '1px solid var(--border-subtle)' }}>
          <span className="section-sublabel" style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600, marginTop: 4 }}>
            Notifications
          </span>

          <div className="setting-toggle-row">
            <span className="setting-title">Enable notifications</span>
            <label className="switch">
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={e => handleToggleNotifications(e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>

          <div className="setting-toggle-row">
            <span className="setting-title">Reminder interval</span>
            <div style={{ width: 140 }}>
              <SelahSelect
                compact
                value={reminderInterval}
                disabled={!notificationsEnabled}
                onChange={handleIntervalChange}
                ariaLabel="Reminder interval"
                options={[
                  { value: '5 minutes', label: '5 minutes' },
                  { value: '10 minutes', label: '10 minutes' },
                  { value: '15 minutes', label: '15 minutes' },
                  { value: '30 minutes', label: '30 minutes' }
                ]}
              />
            </div>
          </div>

        </div>

        {/* Free Time Task Reminders Group */}
        <div className="settings-group" style={{ paddingTop: 4, borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 2 }}>
            <span className="section-sublabel" style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>
              Free Time Task Reminders
            </span>
            <span className={`free-time-indicator-pill ${notificationsEnabled && freePeriodRemindersEnabled ? 'active' : 'inactive'}`}>
              <span className="indicator-dot" />
              {notificationsEnabled && freePeriodRemindersEnabled ? 'Active' : 'Disabled'}
            </span>
          </div>

          <div className="setting-toggle-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="setting-title">Enable task reminders</span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Suggests pending tasks during gaps between classes
              </span>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={freePeriodRemindersEnabled}
                disabled={!notificationsEnabled}
                onChange={e => handleToggleFreePeriodReminders(e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>

          {freePeriodRemindersEnabled && notificationsEnabled && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4, paddingLeft: 4 }}>
              <div className="setting-toggle-row">
                <span className="setting-title">Minimum free duration</span>
                <div style={{ width: 165 }}>
                  <SelahSelect
                    compact
                    value={minFreeMinutes}
                    onChange={handleMinMinutesChange}
                    ariaLabel="Minimum free duration"
                    options={[
                      { value: '15', label: '15 minutes' },
                      { value: '20', label: '20 minutes (Default)' },
                      { value: '30', label: '30 minutes' },
                      { value: '45', label: '45 minutes' },
                      { value: '60', label: '60 minutes' }
                    ]}
                  />
                </div>
              </div>

              <div className="setting-toggle-row">
                <span className="setting-title">Active reminder days</span>
                <div style={{ width: 185 }}>
                  <SelahSelect
                    compact
                    value={reminderDays}
                    onChange={val => handleReminderDaysChange(val as 'all' | 'weekdays')}
                    ariaLabel="Active reminder days"
                    options={[
                      { value: 'all', label: 'All Days (incl. weekends)' },
                      { value: 'weekdays', label: 'Weekdays Only (Mon–Fri)' }
                    ]}
                  />
                </div>
              </div>

              <div className="setting-toggle-row">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span className="setting-title">Quiet hours (Do not disturb)</span>
                  <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    Mutes reminders overnight and quiet study hours
                  </span>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={quietHoursEnabled}
                    onChange={e => handleToggleQuietHours(e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              {quietHoursEnabled && (
                <div className="setting-toggle-row" style={{ paddingLeft: 8 }}>
                  <span className="setting-title" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    Quiet hours window
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 116 }}>
                      <SelahTimePicker
                        value={quietHoursStart}
                        onChange={val => handleQuietHoursTimeChange(val, quietHoursEnd)}
                        clearable={false}
                        ariaLabel="Quiet hours start"
                      />
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>to</span>
                    <div style={{ width: 116 }}>
                      <SelahTimePicker
                        value={quietHoursEnd}
                        onChange={val => handleQuietHoursTimeChange(quietHoursStart, val)}
                        clearable={false}
                        ariaLabel="Quiet hours end"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Faith & Encouragement Group */}
        <div className="settings-group" style={{ paddingTop: 4, borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 2 }}>
            <span className="section-sublabel" style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>
              Faith & Encouragement
            </span>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 999,
                background: faithEnabled ? 'rgba(124, 58, 237, 0.15)' : 'var(--border-subtle)',
                color: faithEnabled ? 'var(--accent-purple)' : 'var(--text-muted)'
              }}
            >
              {faithEnabled ? 'Psalm 118:24 Active' : 'Disabled'}
            </span>
          </div>

          <div className="setting-toggle-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="setting-title">Daily scripture & encouragement</span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Rotating daily verse and uplifting scriptures on Home
              </span>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={faithEnabled}
                onChange={e => handleToggleFaith(e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>

          {faithEnabled && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4, paddingLeft: 4 }}>
              <div className="setting-toggle-row">
                <span className="setting-title">Preferred Bible translation</span>
                <div style={{ width: 175 }}>
                  <SelahSelect
                    compact
                    value={bibleTranslation}
                    onChange={val => handleBibleTranslationChange(val as any)}
                    ariaLabel="Preferred Bible translation"
                    options={[
                      { value: 'KJV', label: 'KJV (King James)' },
                      { value: 'NIV', label: 'NIV (New Int\'l)' },
                      { value: 'ESV', label: 'ESV (English Standard)' },
                      { value: 'NLT', label: 'NLT (New Living)' }
                    ]}
                  />
                </div>
              </div>

              <div className="setting-toggle-row">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span className="setting-title">Morning & evening journal</span>
                  <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    Private check-in with gratitude and intentions (encrypted at rest)
                  </span>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={journalEnabled}
                    onChange={e => handleToggleJournal(e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Security & App Lock Group */}
        <div className="settings-group" style={{ paddingTop: 4, borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 2 }}>
            <span className="section-sublabel" style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>
              Security & Privacy
            </span>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 999,
                background: isPinConfigured ? 'rgba(34, 197, 94, 0.15)' : 'var(--border-subtle)',
                color: isPinConfigured ? '#4ade80' : 'var(--text-muted)'
              }}
            >
              {isPinConfigured ? 'PIN Lock Active' : 'No Lock'}
            </span>
          </div>

          <div className="setting-toggle-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="setting-title">App Lock PIN</span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Protects private notes, daily journal, and plans
              </span>
            </div>
            {isPinConfigured ? (
              <button
                type="button"
                className="btn-secondary-pill"
                style={{ fontSize: 11, padding: '4px 10px' }}
                onClick={handleRemovePin}
              >
                Disable PIN
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary-pill"
                style={{ fontSize: 11, padding: '4px 12px' }}
                onClick={() => setShowPinModal(true)}
              >
                Set PIN
              </button>
            )}
          </div>
        </div>

        {/* Data & Backups Group */}
        <div className="settings-group" style={{ paddingTop: 4, borderTop: '1px solid var(--border-subtle)' }}>
          <span className="section-sublabel" style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600, marginTop: 4 }}>
            Data & Backup
          </span>

          <div
            className="setting-toggle-row"
            style={{ cursor: 'pointer' }}
            onClick={handleEncryptedExport}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="setting-title">Encrypted Backup (.enc)</span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Password-protected export of all tasks, timetable & plans
              </span>
            </div>
            <ChevronRight size={14} color="var(--accent-purple)" />
          </div>

          <div
            className="setting-toggle-row"
            style={{ cursor: 'pointer' }}
            onClick={handleEncryptedImport}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="setting-title">Restore Encrypted Backup</span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Import password-protected .enc backup file
              </span>
            </div>
            <ChevronRight size={14} color="var(--text-muted)" />
          </div>

          <div
            className="setting-toggle-row"
            style={{ cursor: 'pointer' }}
            onClick={handleBackupExport}
          >
            <span className="setting-title">Standard JSON Export</span>
            <ChevronRight size={14} color="var(--text-muted)" />
          </div>

          <div
            className="setting-toggle-row"
            style={{ cursor: 'pointer' }}
            onClick={() => setShowJsonImportModal(true)}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="setting-title">Import / Restore JSON Backup</span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Merge with existing data or restore full snapshot
              </span>
            </div>
            <ChevronRight size={14} color="var(--text-muted)" />
          </div>
        </div>
      </div>

      {/* ================= RIGHT COLUMN: ABOUT & UPDATES ================= */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* About App Card */}
        <div className="about-card">
          <div className="about-app-icon">
            <Sunset size={28} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{APP_CONFIG.name}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Version {appVersion}</span>
          </div>

          <p className="about-scripture-quote">
            “This is the day which the LORD hath made; we will rejoice and be glad in it.”
            <br />
            <strong style={{ fontStyle: 'normal', color: 'var(--accent-cyan)', fontSize: 10.5, display: 'block', marginTop: 4 }}>
              Psalm 118:24 (KJV)
            </strong>
          </p>
        </div>

        {/* Updates & Website Sync Card */}
        <div className="settings-card">
          <div className="settings-card-header">
            <span className="settings-card-title">Updates &amp; Releases</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              Installed build: <strong style={{ color: 'var(--text-primary)' }}>v{appVersion}</strong>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-secondary-pill"
                onClick={handleCheckForUpdates}
                disabled={checkingUpdate}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5 }}
              >
                <RefreshCw size={12} className={checkingUpdate ? 'spin-icon' : ''} />
                {checkingUpdate ? 'Checking...' : 'Check for Updates'}
              </button>

              <button
                type="button"
                className="btn-secondary-pill"
                onClick={() => window.hello11824?.openExternal?.(`${APP_CONFIG.websiteUrl}/#download`)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5 }}
              >
                <ExternalLink size={12} /> Download Page
              </button>
            </div>

            {updateInfo && (
              <div
                style={{
                  background: 'var(--bg-card-inner)',
                  border: `1px solid ${updateInfo.hasUpdate ? 'var(--accent-purple)' : 'var(--border-subtle)'}`,
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  fontSize: 11.5
                }}
              >
                {updateInfo.ok ? (
                  updateInfo.hasUpdate ? (
                    <>
                      <div style={{ fontWeight: 600, color: 'var(--accent-purple)' }}>
                        New update available: {updateInfo.latestTag}
                      </div>
                      {updateInfo.releaseNotes && (
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)', whiteSpace: 'pre-line', maxHeight: 90, overflowY: 'auto' }}>
                          {updateInfo.releaseNotes}
                        </div>
                      )}
                      <button
                        type="button"
                        className="btn-primary-pill"
                        onClick={() => window.hello11824?.openExternal?.(updateInfo.downloadUrl)}
                        style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, marginTop: 2 }}
                      >
                        <Download size={12} /> Get {updateInfo.latestTag}
                      </button>
                    </>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--accent-cyan)' }}>
                      <CheckCircle2 size={13} />
                      <span>You are running the latest release (v{updateInfo.currentVersion}).</span>
                    </div>
                  )
                ) : (
                  <div style={{ color: 'var(--priority-high-text)' }}>
                    {updateInfo.error || 'Unable to check for updates right now.'}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Set PIN Modal */}
      {showPinModal && (
        <div className="modal-backdrop" onClick={() => setShowPinModal(false)}>
          <div
            className="modal-content"
            style={{ maxWidth: 360 }}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <KeyRound size={16} color="var(--accent-purple)" />
                <h3 className="modal-title">Set App Lock PIN</h3>
              </div>
              <button className="win-btn" onClick={() => setShowPinModal(false)} aria-label="Close">
                <X size={15} />
              </button>
            </div>

            <div className="modal-body" style={{ gap: 14 }}>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                Enter a 4 to 8 digit PIN to secure your private notes and study journal. Your PIN is protected with salted scrypt encryption.
              </p>

              <div className="input-group">
                <label className="input-label">New PIN (4-8 digits)</label>
                <input
                  type="password"
                  autoFocus
                  maxLength={8}
                  className="input-field"
                  placeholder="••••"
                  value={pinInput}
                  onChange={e => setPinInput(e.target.value.replace(/\D/g, ''))}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleSavePin()
                  }}
                  style={{ textAlign: 'center', letterSpacing: '4px', fontSize: 18 }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn-secondary-pill"
                  onClick={() => setShowPinModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary-pill"
                  onClick={handleSavePin}
                  disabled={pinInput.length < 4}
                >
                  Save PIN
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* JSON Import Merge / Replace Choice Modal */}
      {showJsonImportModal && (
        <div className="modal-backdrop" onClick={() => setShowJsonImportModal(false)} role="dialog" aria-modal="true" aria-label="Import JSON Backup">
          <div className="modal-content" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Upload size={16} color="var(--accent-purple)" />
                <h3 className="modal-title">Import JSON Backup</h3>
              </div>
              <button type="button" className="win-btn" onClick={() => setShowJsonImportModal(false)} aria-label="Close">
                <X size={15} />
              </button>
            </div>
            <div className="modal-body" style={{ gap: 12 }}>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45, margin: 0 }}>
                Choose how to restore data from your JSON backup file:
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  type="button"
                  className="btn-primary-pill"
                  style={{ width: '100%', justifyContent: 'center', padding: '10px 14px', background: 'var(--accent-purple-btn)' }}
                  onClick={() => handleBackupImport('merge')}
                >
                  Merge with existing data (recommended)
                </button>
                <button
                  type="button"
                  className="btn-secondary-pill"
                  style={{ width: '100%', justifyContent: 'center', padding: '10px 14px', borderColor: 'rgba(244, 63, 94, 0.45)', color: '#fda4af' }}
                  onClick={() => handleBackupImport('replace')}
                >
                  Replace all existing data
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
