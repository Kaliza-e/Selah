/**
 * Selah 2.0 Cross-Platform Adapter Contracts.
 * Shared domain logic lives in `src/shared/` (recurrence, task lifecycle, schemas, background library).
 * Platform-specific services (notifications, storage, filesystem) implement these interfaces.
 */

export type RuntimePlatform = 'desktop-electron' | 'mobile-capacitor' | 'web-pwa'

export interface PlatformCapabilities {
  platform: RuntimePlatform
  os: 'win32' | 'darwin' | 'linux' | 'android' | 'ios' | 'web'
  supportsPersistentSqlite: boolean
  supportsBackgroundTrayReminders: boolean
  supportsNativeFileDialogs: boolean
  supportsSystemAutostart: boolean
  notificationLimitationsNote: string
}

export interface NotificationRequest {
  id: string
  title: string
  body: string
  scheduledAtIso: string
}

export interface NotificationAdapter {
  isSupported(): boolean
  requestPermission(): Promise<'granted' | 'denied' | 'default'>
  deliverNow(req: NotificationRequest): Promise<void>
  cancel(notificationId: string): Promise<void>
}

export interface FileSystemAdapter {
  saveTextFile(defaultName: string, content: string, mimeType: string): Promise<boolean>
  pickFile(acceptExtensions: string[]): Promise<{ name: string; bytes: Uint8Array } | null>
}

export function detectRuntimeCapabilities(): PlatformCapabilities {
  if (typeof window !== 'undefined' && (window as any).hello11824?.platform) {
    const os = (window as any).hello11824.platform as 'win32' | 'darwin' | 'linux'
    return {
      platform: 'desktop-electron',
      os,
      supportsPersistentSqlite: true,
      supportsBackgroundTrayReminders: true,
      supportsNativeFileDialogs: true,
      supportsSystemAutostart: true,
      notificationLimitationsNote:
        'Desktop reminders fire while Selah is open or running in the system tray. When the app is fully quit or the device is powered off, reminders reconcile upon next launch.'
    }
  }

  if (typeof window !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.()) {
    const capPlatform = (window as any).Capacitor.getPlatform?.() === 'ios' ? 'ios' : 'android'
    return {
      platform: 'mobile-capacitor',
      os: capPlatform,
      supportsPersistentSqlite: true,
      supportsBackgroundTrayReminders: true,
      supportsNativeFileDialogs: false,
      supportsSystemAutostart: false,
      notificationLimitationsNote:
        'Mobile reminders use OS-scheduled Local Notifications, which can fire while the app is backgrounded when notification permission is granted.'
    }
  }

  return {
    platform: 'web-pwa',
    os: 'web',
    supportsPersistentSqlite: false,
    supportsBackgroundTrayReminders: false,
    supportsNativeFileDialogs: false,
    supportsSystemAutostart: false,
    notificationLimitationsNote:
      'Web/PWA notifications require browser permission and an active browser session; background delivery when the browser is closed is not guaranteed without a push server.'
  }
}
