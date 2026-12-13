/**
 * Shared Task Domain Logic for Selah 2.0.
 * Single source of truth for task lifecycle states, My Day filtering,
 * daily suggestions, and step progress calculation.
 */

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'archived' | 'deleted'

export interface TaskStep {
  id: string
  title: string
  done: boolean
}

export interface DomainTask {
  id: number
  title: string
  description: string | null
  due_date: string | null
  due_time: string | null
  priority: 'low' | 'normal' | 'high'
  completed: number
  status?: TaskStatus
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

export function getEffectiveTaskStatus(task: Pick<DomainTask, 'status' | 'completed'>): TaskStatus {
  if (
    task.status === 'pending' ||
    task.status === 'in_progress' ||
    task.status === 'completed' ||
    task.status === 'archived' ||
    task.status === 'deleted'
  ) {
    return task.status
  }
  return task.completed ? 'completed' : 'pending'
}

export function isTaskActive(task: Pick<DomainTask, 'status' | 'completed'>): boolean {
  const s = getEffectiveTaskStatus(task)
  return s === 'pending' || s === 'in_progress'
}

export function isTaskCompleted(task: Pick<DomainTask, 'status' | 'completed'>): boolean {
  return getEffectiveTaskStatus(task) === 'completed'
}

export function isTaskArchived(task: Pick<DomainTask, 'status' | 'completed'>): boolean {
  return getEffectiveTaskStatus(task) === 'archived'
}

export function isTaskDeleted(task: Pick<DomainTask, 'status' | 'completed'>): boolean {
  return getEffectiveTaskStatus(task) === 'deleted'
}

export function parseTaskSteps(subtasksJson: string | null | undefined): TaskStep[] {
  if (!subtasksJson) return []
  try {
    const parsed = JSON.parse(subtasksJson)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(item => item && typeof item === 'object' && typeof item.title === 'string')
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `step-${idx}`,
        title: String(item.title),
        done: Boolean(item.done)
      }))
  } catch {
    return []
  }
}

export function getStepProgress(subtasksJson: string | null | undefined): {
  completed: number
  total: number
  percent: number
} {
  const steps = parseTaskSteps(subtasksJson)
  const total = steps.length
  const completed = steps.filter(s => s.done).length
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0
  return { completed, total, percent }
}

/**
 * Returns tasks explicitly in My Day for `todayKey` or due/scheduled today.
 * Strictly excludes archived and deleted tasks, and separates active vs completed-today.
 */
export function partitionMyDayTasks<T extends DomainTask>(
  tasks: T[],
  todayKey: string
): { active: T[]; completedToday: T[] } {
  const active: T[] = []
  const completedToday: T[] = []

  for (const t of tasks) {
    const status = getEffectiveTaskStatus(t)
    if (status === 'archived' || status === 'deleted') continue

    const isPlannedToday =
      t.in_my_day_date === todayKey ||
      t.due_date === todayKey ||
      t.scheduled_date === todayKey

    if (status === 'completed') {
      // Only show in today's completed list if it was completed today OR was explicitly part of today's plan
      const completedDateKey = t.completed_at ? t.completed_at.slice(0, 10) : null
      if (completedDateKey === todayKey || (isPlannedToday && !completedDateKey)) {
        completedToday.push(t)
      }
      continue
    }

    if (isPlannedToday) {
      active.push(t)
    }
  }

  return { active, completedToday }
}

/**
 * Computes non-duplicating Daily Suggestions for My Day:
 * - Overdue active tasks
 * - Tasks previously in My Day that remain unfinished
 * - High-priority / favorited active tasks not yet in My Day
 * - Upcoming tasks due within the next 3 days
 */
export function getMyDaySuggestions<T extends DomainTask>(
  tasks: T[],
  todayKey: string,
  threeDaysAheadKey: string
): Array<{ task: T; reason: string }> {
  const suggestions: Array<{ task: T; reason: string }> = []

  for (const t of tasks) {
    if (!isTaskActive(t)) continue
    // Never suggest tasks already in My Day or already due/scheduled today
    if (t.in_my_day_date === todayKey || t.due_date === todayKey || t.scheduled_date === todayKey) {
      continue
    }

    if (t.due_date && t.due_date < todayKey) {
      suggestions.push({ task: t, reason: 'Overdue' })
    } else if (t.in_my_day_date && t.in_my_day_date < todayKey) {
      suggestions.push({ task: t, reason: 'From a previous day' })
    } else if (t.is_favorite || t.priority === 'high') {
      suggestions.push({ task: t, reason: t.is_favorite ? 'Important' : 'High priority' })
    } else if (t.due_date && t.due_date > todayKey && t.due_date <= threeDaysAheadKey) {
      suggestions.push({ task: t, reason: 'Due soon' })
    }
  }

  return suggestions.slice(0, 12)
}
