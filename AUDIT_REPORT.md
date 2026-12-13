# Selah 2.0 — Technical Audit Report

## Repository Overview

Selah is currently structured under `daylight-desktop/` using:
- **Runtime**: Electron 33.2.1 with `electron-vite` 3.0.0
- **Frontend**: React 18.3.1, TypeScript 5.7.2, `lucide-react` 0.468.0, custom CSS (`src/renderer/src/styles.css`)
- **Database**: `better-sqlite3` 11.8.1 (SQLite in WAL mode, schema v8)
- **Validation**: Zod 4.6.7 (`src/shared/schemas.ts`)
- **Importers**: `pdf-parse`, `mammoth`, `xlsx`, `tesseract.js`, custom `.ics` parser
- **Packaging**: `electron-builder` 25.1.8
- **Tests**: Node built-in test runner (`node test/runner.mjs`, 108 baseline tests passing)

---

## Root-Cause Audit Findings

### 1. Completed Tasks Reappearing and Weak Task Lifecycle State

1. **Issue discovered**: Completed tasks remain visible in active "Today" lists (especially tasks with no due date), and completing a task from the Focus Timer bypasses recurrence creation and notification invalidation. There is no distinction between `pending`, `in_progress`, `completed`, `archived`, and `deleted` states.
2. **Where the issue originates**:
   - `src/main/db.ts` (`tasks` schema lines 314–325, `listTasks` lines 724–744, `updateTask` lines 795–842, `toggleTask` lines 870–911)
   - `src/renderer/src/components/TodayView.tsx` (lines 156–158)
   - `src/renderer/src/components/TasksView.tsx` (lines 70–79)
   - `src/renderer/src/App.tsx` (`handleTaskCompleted` line 385)
3. **Why it happens**:
   - `tasks` only stores a boolean integer `completed` (0 or 1), with no `status`, `completed_at`, `archived_at`, or `deleted_at` columns.
   - `TodayView.tsx` filters `t.due_date === todayKey || t.scheduled_date === todayKey || t.due_date === null` without excluding completed or archived tasks, so any completed task without a due date reappears in Today forever.
   - `TasksView.tsx` `today` filter similarly includes completed tasks with `due_date === null`.
   - `App.tsx:385` calls `updateTask(task.id, { completed: true })` instead of `toggleTask(task.id, true)`, bypassing recurring task spawning and notification cancellation.
4. **Effect on the user**: Users check off tasks and still see them reappearing in Today/Active views, eroding trust in the planner.
5. **Proposed correction**:
   - Add migration v9 introducing explicit `status` (`'pending' | 'in_progress' | 'completed' | 'archived' | 'deleted'`), `completed_at`, `archived_at`, `deleted_at`, `is_favorite`, `in_my_day_date`, `list_id`, `reminder_time`, `notes`, `attachments`, and `recurrence_parent_id` columns on `tasks`, while keeping `completed` synchronized (`status === 'completed' ? 1 : 0`) for backward compatibility.
   - Route all completion transitions through a single unified `completeTask` / `setTaskStatus` transaction that persists `completed_at`, cancels pending notifications, and spawns the next recurring occurrence idempotently.
   - Filter active lists strictly to `status IN ('pending', 'in_progress')`, keeping completed tasks in a dedicated collapsible Completed section or Completed view.
6. **Tests needed**:
   - Create, start, complete, uncomplete, archive, soft-delete, and restore tasks; verify persistence across DB reopen.
   - Verify completed/archived/deleted tasks never appear in active pending lists.
   - Verify completing from Focus Timer triggers the same completion lifecycle and cancels pending notifications.

---

### 2. Unreliable Notification Engine and Duplicate/Stale Notifications

1. **Issue discovered**: Notifications fire for tasks/events that were already completed, edited, or deleted, and duplicate notifications fire after app restarts or hourly cache clears.
2. **Where the issue originates**:
   - `src/main/notifications.ts` (lines 7–15, 35–217)
   - `src/main/db.ts` (`event_reminders` and `toggleScheduleEventCompleted`, lines 1876–2003)
3. **Why it happens**:
   - `sentNotificationKeys` is an in-memory `Set<string>` lost on every restart and cleared every hour when `size > 200`.
   - There is no persistent `notification_schedule` / `notification_deliveries` table in SQLite for task reminders, class reminders, or free-time reminders.
   - Completing, editing, or deleting a task does not invalidate any pending notification record.
   - `checkReminders()` checks `listTasks(todayStr)` only for `due_time`, ignoring `scheduled_time`, custom `reminder_time`, quiet hours for task reminders, and task `status`.
   - Editing a schedule event's date/time does not reset or reconcile its `event_reminders` delivery state.
4. **Effect on the user**: Users receive annoying reminders for tasks they already finished or deleted, or receive the same notification multiple times after restarting Selah.
5. **Proposed correction**:
   - Create a persistent `scheduled_notifications` table in SQLite keyed by unique `notification_key` (`entity_type`, `entity_id`, `occurrence_key`, `scheduled_for`, `status: 'pending' | 'delivered' | 'cancelled' | 'missed'`, `delivered_at`, `cancelled_at`).
   - Implement a 6-point pre-delivery verification gate before firing any notification: (1) entity exists, (2) not deleted/archived, (3) not completed, (4) reminder still active, (5) not already delivered, (6) occurrence still valid.
   - Invalidate/cancel pending notifications immediately on task completion, archival, deletion, or edit; reschedule cleanly on edit.
   - On startup, reconcile persisted notification schedules with the live DB without blindly rescheduling delivered or stale items.
6. **Tests needed**:
   - Schedule reminder -> complete task -> verify notification is cancelled and never fires.
   - Schedule reminder -> delete task -> verify notification is cancelled.
   - Schedule reminder -> edit task time -> verify old notification is invalidated and new time is scheduled.
   - Deliver notification -> restart notification engine -> verify no duplicate delivery.
   - Test timezone offset changes and missed/stale notification handling.

---

### 3. Recurrence Logic Defects

1. **Issue discovered**: Monthly recurrence drifts on month-end dates (e.g., Jan 31 becomes Mar 3), yearly/custom recurrences are unsupported, subtask reset uses the wrong property name (`completed` instead of `done`), and undoing a completed recurring task leaves a duplicate next occurrence.
2. **Where the issue originates**:
   - `src/main/db.ts` (`computeNextRecurrenceDate` lines 844–868, `toggleTask` lines 876–908, `undoMarkTaskDone` lines 1088–1092)
3. **Why it happens**:
   - `next.setMonth(next.getMonth() + 1)` overflows in JavaScript `Date` when the target month has fewer days.
   - Subtasks in `types.ts` use `{ id, title, done }`, while `toggleTask` resets `{ ...s, completed: false }`, leaving `done: true` on the next occurrence!
   - `undoMarkTaskDone` sets `completed = 0` without checking if a child occurrence was spawned.
4. **Effect on the user**: Monthly tasks jump to wrong dates, recurring subtasks appear already checked off, and undoing completion creates duplicate tasks.
5. **Proposed correction**:
   - Extract a dedicated, pure, cross-platform recurrence engine in `src/shared/recurrence.ts` supporting `daily`, `weekdays`, `weekly`, `monthly` (clamping to month-end safely), `yearly` (handling Feb 29 -> Feb 28), and `custom` (`every N days/weeks/months` or specific weekdays).
   - Fix subtask reset to reset `done: false` consistently.
   - Link spawned occurrences via `recurrence_parent_id` and make spawning idempotent across restarts and undo operations.
6. **Tests needed**:
   - Unit tests for Jan 31 -> Feb 28/29, leap year yearly recurrence, DST transitions, custom intervals, subtask reset (`done: false`), and idempotency on restart/undo.

---

### 4. Unreliable Favorites System

1. **Issue discovered**: Favorites are fragmented across separate tables, unsupported for tasks and reflections, and `WordsForSoulSection` / `SelahMomentsWidget` fall back to hardcoded arrays or stale local state that drifts from SQLite.
2. **Where the issue originates**:
   - `src/main/db.ts` (no `is_favorite` on `tasks` or `selah_moments_reflections`, no unified `favorites` query/bulk API)
   - `src/renderer/src/components/moments/WordsForSoulSection.tsx` (lines 12–77)
   - `src/renderer/src/components/moments/SelahMomentsWidget.tsx` (lines 18, 63–73)
3. **Why it happens**:
   - Each view maintains its own local boolean state instead of reading from a unified favorites store backed by SQLite.
   - Tasks have no favorite/important flag at all, so there is no unified "Important / Favorites" experience.
4. **Effect on the user**: Favoriting a verse in one view does not reflect in another; users cannot favorite tasks or reflections or manage favorites in one place.
5. **Proposed correction**:
   - Create a unified `favorites` table (with unique `(entity_type, entity_id)` constraint preventing duplicates) AND keep `is_favorite` columns synchronized on `tasks`, `selah_moments_messages`, `selah_moments_reminders`, and `selah_moments_reflections`.
   - Expose unified IPC & domain methods: `listFavorites(filter)`, `toggleFavorite(entityType, entityId)`, `bulkRemoveFavorites(items)`.
   - Provide a dedicated **Important & Favorites** view with search, category/type filtering, and bulk removal, and synchronize visual state across all views.
6. **Tests needed**:
   - Toggle favorite on tasks, reminders, verses, and reflections; restart DB and verify persistence.
   - Verify duplicate favorite insertion is impossible.
   - Verify editing an item preserves favorite state.
   - Verify search, category filter, and bulk removal.

---

### 5. Native Browser Controls Inside Custom UI

1. **Issue discovered**: 17+ native `<select>` dropdowns and 29+ native `<input type="time">` / `<input type="date">` controls render white OS-native browser popups inside Selah's dark Midnight Lavender interface.
2. **Where the issue originates**:
   - `TaskModal.tsx`, `SubjectModal.tsx`, `ScheduleEventModal.tsx`, `ScheduleCreatorModal.tsx`, `ScheduleReviewModal.tsx`, `SchedulesView.tsx`, `ScheduleTaskModal.tsx`, `SettingsView.tsx`, `ReminderModal.tsx`.
3. **Why it happens**: Standard HTML `<select>`, `<input type="date">`, and `<input type="time">` rely on Chromium's native popup widgets, which cannot be reliably styled across Windows, macOS, and Linux.
4. **Effect on the user**: Jarring white popups break immersion, clip values, and behave inconsistently across platforms.
5. **Proposed correction**:
   - Build centralized reusable UI primitives in `src/renderer/src/components/ui/`:
     - `SelahSelect` (custom dropdown with portal positioning, keyboard navigation, optional search, outside-click & Escape dismissal, Light & Dark theme support)
     - `SelahTimePicker` (custom hour/minute/AM-PM popover with 12h/24h preference, keyboard & touch support, clean scrolling, no OS popup)
     - `SelahDatePicker` (custom calendar popover with month navigation, keyboard support, today shortcut, clear button)
     - `SelahButton`, `SelahCheckbox`, `SelahSwitch`, `SelahModal`, `SelahConfirmDialog`, `SelahInput`, `SelahTextarea`, `SelahEmptyState`
   - Replace EVERY native `<select>`, `<input type="time">`, and `<input type="date">` across the entire application.
6. **Tests needed**:
   - Static audit test verifying zero `<select`, `type="time"`, or `type="date"` elements remain in renderer components.
   - Component/logic tests for 12h/24h time conversion, keyboard navigation, and date formatting.

---

### 6. Design System, Typography, and CSS Violations

1. **Issue discovered**: `styles.css` contains 14 `linear-gradient` backgrounds, 7 negative `letter-spacing` rules, inconsistent inline font sizes (`10px`–`34px`), pill/tag clutter, and mismatched Midnight Lavender color tokens.
2. **Where the issue originates**:
   - `src/renderer/src/styles.css`
   - `src/renderer/src/lib/designTokens.ts`
   - Inline styles across `TodayView.tsx`, `TasksView.tsx`, `SchedulesView.tsx`, `SettingsView.tsx`, and `moments/*`.
3. **Why it happens**: Features were added incrementally over multiple phases without enforcing a single token sheet or design rules document.
4. **Effect on the user**: The app feels visually fragmented rather than one calm, cohesive product.
5. **Proposed correction**:
   - Overhaul CSS custom properties around the refined Midnight Lavender palette (Deep Plum, Midnight Purple, Soft Lavender, Muted Violet, Warm Ivory, Gentle Cream, Restrained Warm Gold) for both Dark and Light themes.
   - Define and apply consistent typography tokens.
   - Remove all gradients, negative letter-spacing, all-caps subtitles, eyebrow labels, excessive pills, and full stops in titles per `rules.md`.
6. **Tests needed**:
   - Automated CSS/source lint test enforcing `rules.md` (zero gradients, zero negative letter-spacing, zero Instrument Serif, zero native select/date/time controls).

---

### 7. Schedule Import & Export Reliability

1. **Issue discovered**: ICS import strips timezone information and treats UTC (`Z`) timestamps as local wall-clock time; CSV import breaks on quoted commas (`csv.replace(/,/g, ' | ')`); there is no duplicate comparison against existing database records during preview; invalid rows are silently dropped; and there is no unified preview-and-confirm workflow for ICS/CSV/JSON.
2. **Where the issue originates**:
   - `src/main/scheduleExport.ts` (`parseIcsDate` lines 13–49)
   - `src/main/importers/schedulePipeline.ts` (lines 653–668)
   - `src/renderer/src/components/ScheduleReviewModal.tsx`
3. **Why it happens**:
   - `parseIcsDate` regex matches `Z?` but ignores the `Z` flag and doesn't convert UTC to local time or record `TZID`.
   - Spreadsheet CSV extraction replaces every comma with `|` regardless of quotes.
   - `batchCreateScheduleEvents` inserts without duplicate checking or returning skipped/invalid row diagnostics.
4. **Effect on the user**: Imported calendar events shift by hours, commas in titles corrupt columns, duplicate events pile up, and malformed rows vanish silently.
5. **Proposed correction**:
   - Upgrade ICS parser to convert UTC (`Z`) timestamps accurately to local time, preserve/display detected `TZID`, handle RFC 5545 `DTEND` exclusive dates for all-day events, and report malformed entries instead of silently discarding them.
   - Parse CSV properly respecting RFC 4180 quotes and varied date/time formats (AM/PM and 24-hour).
   - Add duplicate detection against existing DB events (`title + start_date + start_time`) with user-selectable resolution (`skip`, `overwrite`, `import_anyway`) in the preview modal.
   - Wrap imports in SQLite transactions so failures roll back cleanly and return a clear summary report.
6. **Tests needed**:
   - ICS with UTC `Z`, `TZID`, all-day multi-day events, recurring `RRULE`, and malformed `VEVENT`.
   - CSV with quoted commas, AM/PM times, 24h times, and invalid rows.
   - Duplicate detection and resolution modes; transactional rollback on error; export-then-reimport roundtrip.

---

### 8. Missing Bulk Management

1. **Issue discovered**: Users must select, complete, archive, or delete tasks, schedule events, and personal reminders one by one.
2. **Where the issue originates**: `TasksView.tsx`, `SchedulesView.tsx`, `LittleRemindersSection.tsx`, `src/main/db.ts`.
3. **Why it happens**: No multi-select state, no bulk action toolbar, and no transactional bulk DB operations exist.
4. **Effect on the user**: Managing more than a handful of items is tedious and frustrating.
5. **Proposed correction**:
   - Add transactional bulk endpoints in `db.ts`: `bulkUpdateTasks`, `bulkDeleteTasks`, `bulkArchiveTasks`, `bulkCompleteTasks`, `bulkToggleFavorites`, `bulkDeleteScheduleEvents`, `bulkDeleteMomentsReminders`.
   - Add clean selection mode UI with Select All Visible, Select Category/Filtered, Clear Selection, selected item count, confirmation dialog for destructive actions, and Undo support.
6. **Tests needed**:
   - Bulk select subset -> bulk complete/archive/delete -> verify only selected IDs are affected and unrelated records are untouched.
   - Verify transactional atomicity and Undo restoration.

---

### 9. Logo, Personalization, Productivity & Cross-Platform Readiness

1. **Issues discovered**:
   - Existing logo does not match the Selah 2.0 vision (open Bible + rising sun + subtle cross in negative space in Midnight Lavender, Ivory, Deep Plum, and Warm Gold).
   - No background personalization library, Bible verse backgrounds, or custom user image import with dimming/contrast/crop controls.
   - Missing Microsoft To Do-inspired views (**My Day** with daily suggestions, **Important**, **Planned**, **Lists & Groups**, task **Steps** & **Notes/Attachments**) and deeper Christian reflection features (**Daily Selah Moment**, **Goals & Intentions**, **Message to Future Self** with locked future open dates).
   - Domain logic is coupled to Electron's `db.ts`, and mobile/web delivery targets are not yet structured with platform adapters and PWA/Capacitor configuration.
2. **Proposed correction**:
   - Generate and package the new Selah 2.0 logo across SVG, PNG (16–1024px), ICO, ICNS-ready assets, favicon, and splash artwork.
   - Implement backgrounds & personalization stored persistently in `userData/backgrounds/` and SQLite settings.
   - Implement My Day, Important, Planned, Lists, Steps, Notes, Goals, Reflection Journal, Daily Selah Moment, and date-locked Messages to Future Self.
   - Extract shared domain modules (`src/shared/`) and platform adapter interfaces (`src/platform/`), add responsive web/PWA manifest & service worker, document/scaffold Capacitor mobile integration, and harden GitHub Actions multi-OS build matrix (Windows x64/arm64, macOS x64/arm64, Linux x64/arm64).
