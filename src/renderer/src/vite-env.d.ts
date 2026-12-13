/// <reference types="vite/client" />

export interface SubtaskItem {
  id: string
  title: string
  done: boolean
}

export interface Task {
  id: number
  title: string
  description: string | null
  due_date: string | null
  due_time: string | null
  priority: 'low' | 'normal' | 'high'
  completed: number
  status?: 'pending' | 'in_progress' | 'completed' | 'archived' | 'deleted'
  completed_at?: string | null
  archived_at?: string | null
  deleted_at?: string | null
  is_favorite?: number
  in_my_day_date?: string | null
  list_id?: number | null
  reminder_time?: string | null
  notes?: string | null
  attachments?: string | null
  recurrence_parent_id?: number | null
  category: string | null
  class_id: number | null
  estimated_minutes?: number | null
  scheduled_date?: string | null
  scheduled_time?: string | null
  scheduled_duration_minutes?: number | null
  total_time_spent_seconds?: number
  recurrence_rule?: string | null
  subtasks?: string | null
  created_at: string
}

export interface TaskSession {
  id: number
  task_id: number
  start_time: string
  end_time: string | null
  duration_seconds: number
  is_pomodoro: number
  created_at: string
}

export interface ActiveTimer {
  id: number
  task_id: number
  status: 'idle' | 'running' | 'paused'
  start_time: string | null
  accumulated_seconds: number
  is_pomodoro: number
  pomodoro_phase: 'work' | 'break'
  pomodoro_work_duration: number
  pomodoro_break_duration: number
  last_heartbeat: string | null
  task_title?: string
  total_time_spent_seconds?: number
  elapsed_seconds: number
}

export interface WeeklyStudyStats {
  dailyStudiedSeconds: Record<string, number>
  totalStudiedSeconds: number
  plannedMinutes: number
  actualMinutes: number
}

export interface FreeTimeSuggestion {
  hasFreeTime: boolean
  freeMinutes: number
  freeUntil: string
  nextEventTitle?: string
  slotKey: string
  suggestedTask?: Task | null
  message: string
  isSnoozed?: boolean
}

export interface SubjectItem {
  id: number
  title: string
  weekday: number
  start_time: string
  end_time: string | null
  room: string | null
  notes: string | null
  color?: string | null
  created_at?: string
}

export type ClassItem = SubjectItem

export interface CandidateSubject {
  title: string
  weekday: number
  startTime: string
  endTime: string
  room: string
  notes: string
  confidence?: 'high' | 'medium' | 'low'
  warning?: string
}

export type CandidateClass = CandidateSubject

export interface DailyPlan {
  plan_date: string
  notes: string | null
  materials_checked: string | null
  created_at: string
  updated_at: string
}

export interface ImportResult {
  fileName: string
  filePath: string
  fileType: string
  text: string
  needsOcr: boolean
  imageData?: string
  candidates: CandidateSubject[]
}

export interface HelloAPI {
  // Platform
  platform?: 'win32' | 'darwin' | 'linux'

  // Window
  minimize(): Promise<void>
  maximize(): Promise<boolean>
  isMaximized(): Promise<boolean>
  hide(): Promise<void>
  togglePin(pinned: boolean): Promise<boolean>
  setMode(mode: 'compact' | 'standard'): Promise<string>
  openExternal(url: string): Promise<void>
  onModeChanged(callback: (mode?: 'compact' | 'standard') => void): () => void
  onPinnedChanged(callback: (pinned: boolean) => void): () => void
  onMaximizeChanged(callback: (isMax: boolean) => void): () => void
  onShortcutQuickAdd?(callback: () => void): () => void
  onShortcutStartFocus?(callback: () => void): () => void

  // Settings
  getSetting(key: string): Promise<string | null>
  setSetting(key: string, value: string): Promise<boolean>
  getAllSettings(): Promise<Record<string, string>>
  updateStartup(openAtLogin: boolean, openAsHidden: boolean): Promise<any>
  getStartupStatus(): Promise<any>

  // Tasks
  listTasks(date?: string, options?: { includeArchived?: boolean; includeDeleted?: boolean }): Promise<Task[]>
  addTask(task: {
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
  }): Promise<Task>
  updateTask(id: number, payload: {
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
  }): Promise<Task>
  toggleTask(id: number, completed: boolean): Promise<boolean>
  deleteTask(id: number): Promise<boolean>
  rolloverTasks(fromDate: string, toDate: string): Promise<number>
  rescheduleOverdueTasks(todayKey: string): Promise<number>
  scheduleTask(taskId: number, date: string, time?: string, durationMinutes?: number): Promise<Task>

  // Focus View & Timer
  getActiveTimer(): Promise<ActiveTimer | null>
  startTimer(taskId: number, options?: { isPomodoro?: boolean; workDuration?: number; breakDuration?: number }): Promise<ActiveTimer>
  pauseTimer(): Promise<ActiveTimer | null>
  resumeTimer(): Promise<ActiveTimer | null>
  stopTimer(): Promise<{ taskId: number; sessionDurationSeconds: number; totalSpentSeconds: number } | null>
  markTaskDoneWithTimer(taskId: number): Promise<{ task: Task; timeSpentSeconds: number }>
  undoMarkTaskDone(taskId: number): Promise<Task>
  listTaskSessions(taskId: number): Promise<TaskSession[]>
  getWeeklyStudyStats(startDate: string, endDate: string): Promise<WeeklyStudyStats>

  // Smart Free Time Task Suggestions
  getFreeTimeSuggestion(): Promise<FreeTimeSuggestion>
  snoozeFreeTimeReminder(minutes?: number): Promise<boolean>
  dismissFreeTimeReminder(slotKey: string): Promise<boolean>
  completeSuggestedTask(taskId: number): Promise<boolean>

  // Subjects / Classes
  listSubjects(): Promise<SubjectItem[]>
  addSubject(item: {
    title: string
    weekday: number
    startTime: string
    endTime?: string
    room?: string
    notes?: string
    color?: string
  }): Promise<SubjectItem>
  updateSubject(id: number, payload: {
    title?: string
    weekday?: number
    startTime?: string
    endTime?: string | null
    room?: string | null
    notes?: string | null
    color?: string | null
  }): Promise<SubjectItem>
  deleteSubject(id: number): Promise<boolean>
  replaceSubjects(subjects: Array<{
    title: string
    weekday: number
    startTime: string
    endTime?: string
    room?: string
    notes?: string
    color?: string
  }>, sourceFileName?: string): Promise<SubjectItem[]>
  appendSubjects(subjects: Array<{
    title: string
    weekday: number
    startTime: string
    endTime?: string
    room?: string
    notes?: string
    color?: string
  }>, sourceFileName?: string): Promise<SubjectItem[]>

  listClasses(): Promise<ClassItem[]>
  addClass(cls: {
    title: string
    weekday: number
    startTime: string
    endTime?: string
    room?: string
    notes?: string
    color?: string
  }): Promise<ClassItem>
  updateClass(id: number, payload: {
    title?: string
    weekday?: number
    startTime?: string
    endTime?: string | null
    room?: string | null
    notes?: string | null
    color?: string | null
  }): Promise<ClassItem>
  deleteClass(id: number): Promise<boolean>
  replaceClasses(classes: Array<{
    title: string
    weekday: number
    startTime: string
    endTime?: string
    room?: string
    notes?: string
    color?: string
  }>, sourceFileName?: string): Promise<ClassItem[]>
  appendClasses(classes: Array<{
    title: string
    weekday: number
    startTime: string
    endTime?: string
    room?: string
    notes?: string
    color?: string
  }>, sourceFileName?: string): Promise<ClassItem[]>

  // Daily Plans
  getDailyPlan(date: string): Promise<DailyPlan | null>
  saveDailyPlan(date: string, payload: { notes?: string; materialsChecked?: string[] }): Promise<DailyPlan>

  // Document extraction
  pickAndExtract(): Promise<ImportResult | null>
  parseText(text: string): Promise<CandidateSubject[]>

  // Backup & Storage
  exportData(): Promise<boolean>
  importData(mode?: 'replace' | 'merge'): Promise<boolean>
  exportEncryptedData(passphrase: string): Promise<boolean>
  importEncryptedData(passphrase: string): Promise<boolean>
  clearData(options: { tasks?: boolean; classes?: boolean; plans?: boolean; schedules?: boolean }): Promise<boolean>

  // PIN Lock
  isPinSet(): Promise<boolean>
  verifyPin(pin: string): Promise<boolean>
  setPin(pin: string): Promise<boolean>
  removePin(currentPin: string): Promise<boolean>

  // Schedules & Ingestion
  pickAndIngestSchedule(): Promise<import('./types').ScheduleIngestionResult | null>
  parseScheduleText(text: string): Promise<import('./types').CandidateScheduleEvent[]>
  runScheduleOcr(images: string[]): Promise<{ text: string; candidates: import('./types').CandidateScheduleEvent[] }>
  listScheduleEvents(filters?: import('./types').ScheduleEventFilters): Promise<import('./types').ScheduleEvent[]>
  getScheduleEvent(id: number): Promise<import('./types').ScheduleEvent | null>
  addScheduleEvent(payload: Partial<import('./types').ScheduleEvent>, reminders?: Array<{ trigger_offset_minutes: number; all_day_delivery_time?: string }>): Promise<import('./types').ScheduleEvent>
  updateScheduleEvent(id: number, updates: Partial<import('./types').ScheduleEvent>, reminders?: Array<{ trigger_offset_minutes: number; all_day_delivery_time?: string }>): Promise<import('./types').ScheduleEvent | null>
  deleteScheduleEvent(id: number): Promise<boolean>
  toggleScheduleEventCompleted(id: number): Promise<boolean>
  batchSaveScheduleEvents(payload: {
    documentMeta?: {
      fileName: string
      fileHash: string
      fileType: string
      fileSize: number
      rawText?: string
    }
    events: import('./types').CandidateScheduleEvent[]
  }): Promise<{ savedCount: number; docId?: number }>
  listSourceDocuments(): Promise<import('./types').SourceDocument[]>
  deleteSourceDocument(id: number, deleteEvents?: boolean): Promise<boolean>
  setEventReminders(eventId: number, reminders: Array<{ trigger_offset_minutes: number; all_day_delivery_time?: string }>): Promise<boolean>
  exportSchedulePdf(customEvents?: import('./types').ScheduleEvent[]): Promise<{ canceled: boolean; filePath?: string }>
  exportScheduleExcel(customEvents?: import('./types').ScheduleEvent[]): Promise<{ canceled: boolean; filePath?: string }>
  exportScheduleCsv(customEvents?: import('./types').ScheduleEvent[]): Promise<{ canceled: boolean; filePath?: string }>
  exportScheduleIcs(customEvents?: import('./types').ScheduleEvent[]): Promise<{ canceled: boolean; filePath?: string }>
  getJournalEntry(date: string, type: 'morning' | 'evening'): Promise<import('./types').JournalEntry | null>
  saveJournalEntry(date: string, type: 'morning' | 'evening', payload: { gratitude?: string; intention?: string; reflection?: string; mood?: string }): Promise<void>
  getWeeklyReflectionReport(startDate: string, endDate: string): Promise<import('./types').WeeklyReflectionReport>
  getUserStreakAndBadges(): Promise<import('./types').UserStreakAndBadges>

  // Selah Moments
  listMomentsMessages(category?: string, onlyFavorites?: boolean): Promise<import('./types').SelahMessage[]>
  toggleMomentsMessageFavorite(id: number): Promise<boolean>
  getDailyMomentsMessage(): Promise<import('./types').SelahMessage | null>
  getRandomMomentsMessage(category?: string): Promise<import('./types').SelahMessage | null>
  listMomentsPrompts(category?: string): Promise<import('./types').SelahPrompt[]>
  getWeeklyMomentsPrompt(weekKey?: string, dayOfWeek?: number): Promise<import('./types').SelahPrompt | null>
  listMomentsReflections(weekKey?: string): Promise<import('./types').SelahReflection[]>
  saveMomentsReflection(payload: {
    id?: number
    weekKey: string
    dateKey: string
    promptId?: number | null
    promptQuestion: string
    category: string
    responseText: string
  }): Promise<import('./types').SelahReflection>
  deleteMomentsReflection(id: number): Promise<boolean>
  listMomentsReminders(category?: string, search?: string): Promise<import('./types').SelahReminder[]>
  saveMomentsReminder(payload: {
    id?: number
    title: string
    content: string
    category?: string
    isPinned?: boolean
    isFavorite?: boolean
    unlockDate?: string | null
  }): Promise<import('./types').SelahReminder>
  deleteMomentsReminder(id: number): Promise<boolean>
  toggleMomentsReminderPinned(id: number): Promise<boolean>
  toggleMomentsReminderFavorite(id: number): Promise<boolean>
  toggleMomentsReflectionFavorite?(id: number): Promise<boolean>
  bulkDeleteMomentsReminders?(ids: number[]): Promise<number>
  bulkDeleteScheduleEvents?(ids: number[]): Promise<number>

  // Task Lifecycle & Bulk Actions (Selah 2.0)
  setTaskStatus?(id: number, status: 'pending' | 'in_progress' | 'completed' | 'archived' | 'deleted'): Promise<Task>
  archiveTask?(id: number): Promise<Task>
  restoreTask?(id: number): Promise<Task>
  bulkCompleteTasks?(ids: number[], completed?: boolean): Promise<number>
  bulkArchiveTasks?(ids: number[]): Promise<number>
  bulkDeleteTasks?(ids: number[], permanent?: boolean): Promise<number>
  bulkRestoreTasks?(ids: number[]): Promise<number>
  bulkMoveTasks?(ids: number[], category: string | null, listId?: number | null): Promise<number>
  bulkFavoriteTasks?(ids: number[], isFavorite: boolean): Promise<number>

  // Unified Favorites
  listFavorites?(filters?: { entityType?: string; search?: string; category?: string }): Promise<import('./types').UnifiedFavoriteItem[]>
  toggleFavorite?(entityType: import('./types').FavoriteEntityType, entityId: number): Promise<boolean>
  bulkRemoveFavorites?(items: Array<{ entityType: import('./types').FavoriteEntityType; entityId: number }>): Promise<number>

  // Task Lists
  listTaskLists?(): Promise<import('./types').TaskList[]>
  createTaskList?(payload: { name: string; groupName?: string | null; color?: string | null; icon?: string | null }): Promise<import('./types').TaskList>
  deleteTaskList?(id: number): Promise<boolean>

  // Goals & Intentions
  listGoals?(status?: 'active' | 'completed' | 'archived'): Promise<import('./types').GoalItem[]>
  saveGoal?(payload: {
    id?: number
    title: string
    description?: string | null
    targetDate?: string | null
    category?: string
    milestones?: string | null
    reflectionNotes?: string | null
    progress?: number
    status?: 'active' | 'completed' | 'archived'
    isFavorite?: boolean
  }): Promise<import('./types').GoalItem>
  deleteGoal?(id: number): Promise<boolean>

  // Backgrounds & Personalization
  listCustomBackgrounds?(): Promise<import('./types').BackgroundAsset[]>
  pickAndImportBackground?(): Promise<{ record: import('./types').BackgroundAsset; dataUrl: string } | null>
  readBackgroundDataUrl?(filePath: string): Promise<string | null>
  deleteCustomBackground?(id: number): Promise<boolean>

  // Application Info
  getAppVersion(): Promise<string>
  checkForUpdates(): Promise<{
    ok: boolean
    currentVersion: string
    latestVersion: string
    latestTag: string
    hasUpdate: boolean
    releaseName?: string
    publishedAt?: string | null
    releaseNotes?: string
    downloadUrl: string
    releaseUrl?: string
    error?: string
  }>
}

declare global {
  interface Window {
    hello11824: HelloAPI
    daylight: HelloAPI
  }
}

export {}
