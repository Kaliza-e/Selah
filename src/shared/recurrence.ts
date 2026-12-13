/**
 * Cross-platform recurrence engine for Selah 2.0.
 * Handles daily, weekdays, weekly, monthly (month-end safe), yearly (leap-year safe),
 * and custom recurrence rules without DST or month-overflow drift.
 */

export type StandardRecurrenceRule = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly'

export interface ParsedRecurrenceRule {
  type: StandardRecurrenceRule | 'custom_interval' | 'custom_weekdays'
  interval?: number
  unit?: 'days' | 'weeks' | 'months'
  weekdays?: number[] // 0 (Sun) - 6 (Sat)
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatLocalDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`
}

export function parseLocalDate(dateStr: string): { year: number; monthIndex: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim())
  if (!m) return null
  const year = Number(m[1])
  const monthIndex = Number(m[2]) - 1
  const day = Number(m[3])
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) return null
  const check = new Date(year, monthIndex, day)
  if (check.getFullYear() !== year || check.getMonth() !== monthIndex || check.getDate() !== day) {
    return null
  }
  return { year, monthIndex, day }
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate()
}

export function addDaysSafe(year: number, monthIndex: number, day: number, deltaDays: number): string {
  // Use noon local time to avoid any DST midnight shift issues
  const dt = new Date(year, monthIndex, day, 12, 0, 0, 0)
  dt.setDate(dt.getDate() + deltaDays)
  return formatLocalDate(dt.getFullYear(), dt.getMonth(), dt.getDate())
}

export function addMonthsClamped(year: number, monthIndex: number, day: number, deltaMonths: number): string {
  const totalMonths = year * 12 + monthIndex + deltaMonths
  const targetYear = Math.floor(totalMonths / 12)
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12
  const maxDay = daysInMonth(targetYear, targetMonthIndex)
  const clampedDay = Math.min(day, maxDay)
  return formatLocalDate(targetYear, targetMonthIndex, clampedDay)
}

export function addYearsClamped(year: number, monthIndex: number, day: number, deltaYears: number): string {
  const targetYear = year + deltaYears
  const maxDay = daysInMonth(targetYear, monthIndex)
  const clampedDay = Math.min(day, maxDay)
  return formatLocalDate(targetYear, monthIndex, clampedDay)
}

export function parseRecurrenceRule(rule: string | null | undefined): ParsedRecurrenceRule | null {
  if (!rule || typeof rule !== 'string') return null
  const trimmed = rule.trim().toLowerCase()
  if (
    trimmed === 'daily' ||
    trimmed === 'weekdays' ||
    trimmed === 'weekly' ||
    trimmed === 'monthly' ||
    trimmed === 'yearly'
  ) {
    return { type: trimmed }
  }

  // Custom interval: "every:3:days", "every:2:weeks", "every:2:months"
  const intervalMatch = /^every:(\d+):(days|weeks|months)$/.exec(trimmed)
  if (intervalMatch) {
    const interval = Math.max(1, Math.min(365, parseInt(intervalMatch[1], 10)))
    return {
      type: 'custom_interval',
      interval,
      unit: intervalMatch[2] as 'days' | 'weeks' | 'months'
    }
  }

  // Custom weekdays: "weekdays:1,3,5" (0=Sun..6=Sat)
  const weekdaysMatch = /^weekdays:([0-6](?:,[0-6])*)$/.exec(trimmed)
  if (weekdaysMatch) {
    const weekdays = Array.from(
      new Set(weekdaysMatch[1].split(',').map(n => parseInt(n, 10)))
    ).sort((a, b) => a - b)
    if (weekdays.length > 0) {
      return { type: 'custom_weekdays', weekdays }
    }
  }

  return null
}

export function isValidRecurrenceRule(rule: string | null | undefined): boolean {
  return parseRecurrenceRule(rule) !== null
}

export function formatRecurrenceLabel(rule: string | null | undefined): string {
  const parsed = parseRecurrenceRule(rule)
  if (!parsed) return 'Does not repeat'
  switch (parsed.type) {
    case 'daily':
      return 'Daily'
    case 'weekdays':
      return 'Weekdays (Mon–Fri)'
    case 'weekly':
      return 'Weekly'
    case 'monthly':
      return 'Monthly'
    case 'yearly':
      return 'Yearly'
    case 'custom_interval': {
      const n = parsed.interval || 1
      const unit = parsed.unit || 'days'
      const singular = unit.slice(0, -1)
      return n === 1 ? `Every ${singular}` : `Every ${n} ${unit}`
    }
    case 'custom_weekdays': {
      const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      return `Every ${(parsed.weekdays || []).map(d => names[d]).join(', ')}`
    }
  }
}

/**
 * Computes the next occurrence date (YYYY-MM-DD) for a recurring task.
 * Advances past `referenceDate` (defaults to today) so missed occurrences never
 * spawn stale dates in the past.
 */
export function computeNextRecurrenceDate(
  currentDueDate: string | null | undefined,
  rule: string,
  referenceDate: Date = new Date()
): string {
  const parsedRule = parseRecurrenceRule(rule)
  const refStr = formatLocalDate(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  )
  const baseParsed = currentDueDate ? parseLocalDate(currentDueDate) : null
  const refParsed = parseLocalDate(refStr)!

  // Choose the later of currentDueDate or referenceDate as the anchor,
  // preserving the original day-of-month for monthly/yearly when anchored on currentDueDate
  const useBase = baseParsed !== null && currentDueDate! >= refStr
  const anchor = useBase ? baseParsed! : refParsed

  if (!parsedRule) {
    return addDaysSafe(anchor.year, anchor.monthIndex, anchor.day, 1)
  }

  switch (parsedRule.type) {
    case 'daily':
      return addDaysSafe(anchor.year, anchor.monthIndex, anchor.day, 1)

    case 'weekdays': {
      let nextStr = addDaysSafe(anchor.year, anchor.monthIndex, anchor.day, 1)
      for (let i = 0; i < 7; i++) {
        const p = parseLocalDate(nextStr)!
        const dow = new Date(p.year, p.monthIndex, p.day, 12, 0, 0).getDay()
        if (dow !== 0 && dow !== 6) return nextStr
        nextStr = addDaysSafe(p.year, p.monthIndex, p.day, 1)
      }
      return nextStr
    }

    case 'weekly':
      return addDaysSafe(anchor.year, anchor.monthIndex, anchor.day, 7)

    case 'monthly':
      return addMonthsClamped(anchor.year, anchor.monthIndex, anchor.day, 1)

    case 'yearly':
      return addYearsClamped(anchor.year, anchor.monthIndex, anchor.day, 1)

    case 'custom_interval': {
      const interval = parsedRule.interval || 1
      if (parsedRule.unit === 'weeks') {
        return addDaysSafe(anchor.year, anchor.monthIndex, anchor.day, interval * 7)
      }
      if (parsedRule.unit === 'months') {
        return addMonthsClamped(anchor.year, anchor.monthIndex, anchor.day, interval)
      }
      return addDaysSafe(anchor.year, anchor.monthIndex, anchor.day, interval)
    }

    case 'custom_weekdays': {
      const targetDays = new Set(parsedRule.weekdays || [1])
      let nextStr = addDaysSafe(anchor.year, anchor.monthIndex, anchor.day, 1)
      for (let i = 0; i < 8; i++) {
        const p = parseLocalDate(nextStr)!
        const dow = new Date(p.year, p.monthIndex, p.day, 12, 0, 0).getDay()
        if (targetDays.has(dow)) return nextStr
        nextStr = addDaysSafe(p.year, p.monthIndex, p.day, 1)
      }
      return nextStr
    }
  }
}

/**
 * Resets all subtasks/steps on a newly spawned recurring occurrence.
 * Handles both `done` (current schema) and legacy `completed` properties.
 */
export function resetSubtasksForRecurrence(subtasksJson: string | null | undefined): string | null {
  if (!subtasksJson) return null
  try {
    const parsed = JSON.parse(subtasksJson)
    if (!Array.isArray(parsed)) return subtasksJson
    return JSON.stringify(
      parsed.map((step: Record<string, unknown>) => ({
        ...step,
        done: false,
        completed: undefined
      }))
    )
  } catch {
    return subtasksJson
  }
}
