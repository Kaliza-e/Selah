# Selah 2.0 — Cross-Platform Architecture & Distribution Guide

## Architecture Overview

Selah 2.0 separates pure business logic from platform-specific runtime adapters:

- **Shared Domain Layer (`src/shared/`)**:
  - `recurrence.ts` — Month-end safe, leap-year safe, DST-safe recurrence engine (`daily`, `weekdays`, `weekly`, `monthly`, `yearly`, `custom`).
  - `taskDomain.ts` — Task lifecycle states (`pending`, `in_progress`, `completed`, `archived`, `deleted`), My Day partitioning, daily suggestions, and step progress.
  - `schemas.ts` — Zod validation and CSV/formula injection sanitization.
  - `backgroundLibrary.ts` — Offline-ready curated backgrounds and verified public-domain KJV/WEB Bible verse collection.
- **Platform Adapter Contracts (`src/platform/adapters.ts`)**:
  - `detectRuntimeCapabilities()` reports exact runtime capabilities for Desktop Electron, Mobile Capacitor, and Web/PWA without promising unsupported OS features.

---

## Target Platforms & Honest Status

### 1. Desktop (Electron + SQLite)
- **Windows (`x64`)**: NSIS installer + Portable `.exe`, multi-resolution `build/icon.ico` (16/32/48/256px), Start Menu & Desktop shortcuts, AppUserModelId notifications, system tray background reminders.
- **macOS (`x64` & `arm64`)**: `.dmg` + `.zip` bundle, hardened runtime entitlements (`build/entitlements.mac.plist`), native macOS menu bar, Login Item autostart. Built on `macos-latest` in GitHub Actions.
- **Linux (`x64`)**: `AppImage`, `.deb`, and `.rpm` packages with desktop entry, `libnotify4` notifications, XDG autostart, and multi-size icons in `build/icons/`. Built on `ubuntu-latest` in GitHub Actions.

**Background Reminder Transparency**:
- On Windows, macOS, and Linux, Selah delivers scheduled notifications while open or minimized to the system tray.
- If the app is completely quit or the computer is asleep/powered off, notifications cannot be delivered until Selah launches again, at which point `reconcileNotificationsOnStartup()` checks pending schedules, cancels completed/deleted items, and marks stale (>24h) notifications as missed without buzzing old alerts.

### 2. Mobile (Android & iOS via Capacitor)
- Electron does **not** run on phones. Instead, Selah shares its React renderer (`out/renderer`) and `src/shared/*` domain layer with **Capacitor** (`capacitor.config.ts`).
- To initialize native Android/iOS projects on a machine with Android Studio / Xcode:
  ```bash
  npm run build
  npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios @capacitor/local-notifications @capacitor-community/sqlite
  npx cap add android
  npx cap add ios
  npx cap sync
  ```
- **Current Verification Status**: Capacitor configuration and adapter contracts are prepared; native APK/AAB and IPA binaries require Android Studio (Linux/Windows/macOS) and Xcode (macOS) to compile and test on physical/emulated devices.

### 3. Web / Installable PWA
- `src/renderer/public/manifest.webmanifest` and responsive styles enable installing Selah's renderer as a PWA when served over HTTPS.
- Browser storage fallback (`src/renderer/src/lib/browserMock.ts`) runs in-browser without Electron IPC. Native SQLite files and background tray reminders are desktop-only capabilities.

---

## Code Signing & Notarization

- **Windows**: Supply `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` secrets in GitHub Actions for Authenticode signing. Without them, `.github/workflows/release.yml` produces clearly identified unsigned builds (`CSC_IDENTITY_AUTO_DISCOVERY=false`).
- **macOS**: Supply Apple Developer ID certificate (`CSC_LINK`, `CSC_KEY_PASSWORD`) and notarization credentials (`APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`) in GitHub Actions. Without them, macOS Gatekeeper will warn on unsigned development builds.
