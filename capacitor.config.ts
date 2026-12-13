/**
 * Capacitor Mobile Configuration for Selah 2.0 (Android & iOS).
 * Shares the React + TypeScript UI (`out/renderer`) and shared domain logic (`src/shared/*`).
 * Electron itself does NOT run on mobile; mobile builds wrap the built web bundle via Capacitor
 * with native SQLite (@capacitor-community/sqlite) and Local Notifications (@capacitor/local-notifications).
 */
const config = {
  appId: 'com.selah.app',
  appName: 'Selah',
  webDir: 'out/renderer',
  bundledWebRuntime: false,
  backgroundColor: '#120e1c',
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_selah',
      iconColor: '#b89cf8'
    },
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#120e1c',
      showSpinner: false
    }
  }
}

export default config
