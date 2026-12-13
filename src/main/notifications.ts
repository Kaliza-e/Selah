import { Notification, NativeImage } from 'electron'
import {
  listClasses,
  listTasks,
  getTaskById,
  getSetting,
  getPendingRemindersToTrigger,
  markReminderDelivered,
  getScheduleEvent,
  listMomentsReminders,
  upsertScheduledNotification,
  hasHandledNotification,
  markScheduledNotificationDelivered,
  markScheduledNotificationMissed,
  cancelNotificationsForEntity,
  listScheduledNotifications
} from './db'
import { getFreeTimeSuggestion, isTimeInQuietHours } from './freeTimeEngine'
import { APP_CONFIG } from '../shared/appConfig'
import { isTaskActive } from '../shared/taskDomain'

export interface DeliveredNotificationPayload {
  notificationKey: string
  entityType: 'task' | 'class' | 'schedule_event' | 'free_slot' | 'future_message'
  entityId: number
  title: string
  body: string
}

export type NotificationDeliverer = (payload: DeliveredNotificationPayload) => void

let reminderInterval: NodeJS.Timeout | null = null
let getIconResolver: (() => string | NativeImage) | null = null

function defaultDeliverer(payload: DeliveredNotificationPayload): void {
  if (!Notification.isSupported()) return
  const appIcon = getIconResolver ? getIconResolver() : undefined
  const notif = new Notification({
    title: payload.title,
    body: payload.body,
    icon: appIcon,
    silent: false
  })
  notif.show()
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function parseTimeToMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return null
  const [h, m] = timeStr.split(':').map(Number)
  if (h < 0 || h > 23 || m < 0 || m > 59) return null
  return h * 60 + m
}

/**
 * Startup reconciliation:
 * Cancels pending persisted notifications whose underlying tasks or events
 * were completed, archived, deleted, or excluded while the app was closed.
 */
export function reconcileNotificationsOnStartup(now: Date = new Date()): number {
  let cancelledCount = 0
  try {
    const pending = listScheduledNotifications('pending')
    const nowMs = now.getTime()

    for (const item of pending) {
      if (item.entity_type === 'task') {
        const task = getTaskById(item.entity_id)
        if (!task || !isTaskActive(task)) {
          cancelNotificationsForEntity('task', item.entity_id)
          cancelledCount++
          continue
        }
      } else if (item.entity_type === 'schedule_event') {
        const ev = getScheduleEvent(item.entity_id)
        if (!ev || ev.is_completed === 1 || ev.review_status === 'excluded') {
          cancelNotificationsForEntity('schedule_event', item.entity_id)
          cancelledCount++
          continue
        }
      }

      // Mark notifications older than 24h as missed rather than buzzing stale alerts
      const schedMs = new Date(item.scheduled_for).getTime()
      if (!isNaN(schedMs) && nowMs - schedMs > 24 * 60 * 60 * 1000) {
        markScheduledNotificationMissed(item.notification_key)
      }
    }
  } catch (err) {
    console.error('Error reconciling notifications on startup:', err)
  }
  return cancelledCount
}

export function initNotifications(iconResolver?: () => string | NativeImage): void {
  if (iconResolver) {
    getIconResolver = iconResolver
  }
  if (reminderInterval) {
    clearInterval(reminderInterval)
  }

  reconcileNotificationsOnStartup(new Date())

  // Check every 30 seconds for upcoming reminders
  reminderInterval = setInterval(() => checkReminders(), 30_000)
  // Run an initial check 3 seconds after launch
  setTimeout(() => checkReminders(), 3_000)
}

export function stopNotifications(): void {
  if (reminderInterval) {
    clearInterval(reminderInterval)
    reminderInterval = null
  }
}

/**
 * Evaluates all reminder sources with a strict 6-point verification gate before delivery:
 * 1. Entity still exists
 * 2. Entity is not deleted or archived
 * 3. Entity is not already completed
 * 4. Reminder is still active (and not suppressed by quiet hours / settings)
 * 5. Notification has not already been delivered or cancelled in SQLite
 * 6. Scheduled occurrence is still valid (within active delivery window)
 */
export function checkReminders(
  now: Date = new Date(),
  deliver: NotificationDeliverer = defaultDeliverer
): DeliveredNotificationPayload[] {
  const delivered: DeliveredNotificationPayload[] = []

  try {
    const notificationsEnabled = getSetting('notifications_enabled') !== 'false'
    if (!notificationsEnabled) return delivered

    const quietHoursEnabled = getSetting('quiet_hours_enabled') !== 'false'
    const inQuietHours = quietHoursEnabled
      ? isTimeInQuietHours(
          now,
          getSetting('quiet_hours_start') || '21:00',
          getSetting('quiet_hours_end') || '07:00'
        )
      : false

    const currentWeekday = now.getDay()
    const currentTotalMinutes = now.getHours() * 60 + now.getMinutes()
    const todayStr = dateKey(now)

    // 1. Class / Subject Reminders
    const leadTimeSetting = parseInt(
      getSetting('subject_reminder_minutes') || getSetting('class_reminder_minutes') || '10',
      10
    )
    const leadTime = isNaN(leadTimeSetting) ? 10 : leadTimeSetting

    const subjects = listClasses()
      .filter(c => c.weekday === currentWeekday)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))

    for (const c of subjects) {
      const startMins = parseTimeToMinutes(c.start_time)
      if (startMins === null) continue
      const diffMinutes = startMins - currentTotalMinutes

      if (diffMinutes >= 0 && diffMinutes <= leadTime) {
        const notifKey = `class:${c.id}:${todayStr}:${c.start_time}`
        if (hasHandledNotification(notifKey)) continue

        const timeText = diffMinutes === 0 ? 'Starting now' : `Starts in ${diffMinutes} min (${c.start_time})`
        const roomText = c.room ? ` • ${c.room}` : ''
        const title = `${APP_CONFIG.name} — Class Reminder`
        const body = `${c.title}${roomText}\n${timeText}`

        upsertScheduledNotification({
          notificationKey: notifKey,
          entityType: 'class',
          entityId: c.id,
          occurrenceKey: `${todayStr}T${c.start_time}`,
          title,
          body,
          scheduledFor: now.toISOString()
        })

        const payload: DeliveredNotificationPayload = {
          notificationKey: notifKey,
          entityType: 'class',
          entityId: c.id,
          title,
          body
        }
        deliver(payload)
        markScheduledNotificationDelivered(notifKey)
        delivered.push(payload)
      }
    }

    // 2. Task Reminders (checks reminder_time, due_time, and scheduled_time with live 6-point verification)
    const taskRemindersEnabled = getSetting('task_reminder_enabled') !== 'false'
    if (taskRemindersEnabled && !inQuietHours) {
      const allTasks = listTasks()
      for (const t of allTasks) {
        if (!isTaskActive(t)) continue

        const targetDate = t.scheduled_date || t.due_date || t.in_my_day_date
        if (targetDate !== todayStr) continue

        const targetTime = t.reminder_time || t.scheduled_time || t.due_time
        const taskMins = parseTimeToMinutes(targetTime)
        if (taskMins === null || !targetTime) continue

        const diffMinutes = taskMins - currentTotalMinutes
        if (diffMinutes >= 0 && diffMinutes <= 15) {
          const notifKey = `task:${t.id}:${todayStr}:${targetTime}`
          if (hasHandledNotification(notifKey)) continue

          // Re-verify live DB state right before delivery (6-point gate)
          const fresh = getTaskById(t.id)
          if (!fresh || !isTaskActive(fresh)) {
            cancelNotificationsForEntity('task', t.id)
            continue
          }
          const freshTime = fresh.reminder_time || fresh.scheduled_time || fresh.due_time
          const freshDate = fresh.scheduled_date || fresh.due_date || fresh.in_my_day_date
          if (freshDate !== todayStr || freshTime !== targetTime) {
            continue
          }

          const title = `Task Reminder: ${fresh.title}`
          const body = `Scheduled for ${targetTime}${fresh.priority === 'high' ? ' • High Priority' : ''}`

          upsertScheduledNotification({
            notificationKey: notifKey,
            entityType: 'task',
            entityId: fresh.id,
            occurrenceKey: `${todayStr}T${targetTime}`,
            title,
            body,
            scheduledFor: now.toISOString()
          })

          const payload: DeliveredNotificationPayload = {
            notificationKey: notifKey,
            entityType: 'task',
            entityId: fresh.id,
            title,
            body
          }
          deliver(payload)
          markScheduledNotificationDelivered(notifKey)
          delivered.push(payload)
        }
      }
    }

    // 3. Smart Free-Period Task Suggestions
    if (!inQuietHours) {
      const suggestion = getFreeTimeSuggestion(now)
      if (suggestion.hasFreeTime && !suggestion.isSnoozed && suggestion.slotKey) {
        const notifKey = `free_slot:${suggestion.slotKey}`
        if (!hasHandledNotification(notifKey)) {
          // Verify suggested task (if any) is still active
          const validSuggestedTask = suggestion.suggestedTask
            ? getTaskById(suggestion.suggestedTask.id)
            : null
          const activeSuggested = validSuggestedTask && isTaskActive(validSuggestedTask) ? validSuggestedTask : null

          const title = `${APP_CONFIG.name} — ${suggestion.freeMinutes} min Free Time`
          const body = activeSuggested
            ? `Free until ${suggestion.freeUntil}${suggestion.nextEventTitle ? ` (${suggestion.nextEventTitle})` : ''}. Good time to work on: "${activeSuggested.title}".`
            : suggestion.message

          upsertScheduledNotification({
            notificationKey: notifKey,
            entityType: 'free_slot',
            entityId: activeSuggested?.id ?? 0,
            occurrenceKey: suggestion.slotKey,
            title,
            body,
            scheduledFor: now.toISOString()
          })

          const payload: DeliveredNotificationPayload = {
            notificationKey: notifKey,
            entityType: 'free_slot',
            entityId: activeSuggested?.id ?? 0,
            title,
            body
          }
          deliver(payload)
          markScheduledNotificationDelivered(notifKey)
          delivered.push(payload)
        }
      }
    }

    // 4. Schedule Event Reminders
    const scheduleDelivered = checkScheduleEventReminders(now, deliver)
    delivered.push(...scheduleDelivered)

    // 5. Message to Future Self Unlock Notifications
    if (!inQuietHours) {
      const futureReminders = listMomentsReminders('Message to Future Self')
      for (const rem of futureReminders) {
        if (!rem.unlock_date || rem.unlock_date > todayStr) continue
        const notifKey = `future_message:${rem.id}:${rem.unlock_date}`
        if (hasHandledNotification(notifKey)) continue

        const title = `${APP_CONFIG.name} — A Message to Yourself is Ready`
        const body = `"${rem.title}" is now unlocked and waiting in Selah Moments.`

        upsertScheduledNotification({
          notificationKey: notifKey,
          entityType: 'future_message',
          entityId: rem.id,
          occurrenceKey: rem.unlock_date,
          title,
          body,
          scheduledFor: now.toISOString()
        })

        const payload: DeliveredNotificationPayload = {
          notificationKey: notifKey,
          entityType: 'future_message',
          entityId: rem.id,
          title,
          body
        }
        deliver(payload)
        markScheduledNotificationDelivered(notifKey)
        delivered.push(payload)
      }
    }
  } catch (err) {
    console.error('Error checking reminders:', err)
  }

  return delivered
}

export function checkScheduleEventReminders(
  now: Date = new Date(),
  deliver: NotificationDeliverer = defaultDeliverer
): DeliveredNotificationPayload[] {
  const delivered: DeliveredNotificationPayload[] = []
  try {
    const pending = getPendingRemindersToTrigger()
    if (!pending || pending.length === 0) return delivered

    const nowMs = now.getTime()

    for (const reminder of pending) {
      // Live re-verification gate against schedule_events
      const liveEvent = getScheduleEvent(reminder.event_id)
      if (!liveEvent || liveEvent.is_completed === 1 || liveEvent.review_status === 'excluded') {
        markReminderDelivered(reminder.id)
        continue
      }

      const dateParts = liveEvent.start_date.split('-').map(Number)
      if (dateParts.length !== 3) continue

      let eventHour = 8
      let eventMinute = 0

      if (liveEvent.is_all_day) {
        const delivery = reminder.all_day_delivery_time || '08:00'
        const [dH, dM] = delivery.split(':').map(Number)
        eventHour = isNaN(dH) ? 8 : dH
        eventMinute = isNaN(dM) ? 0 : dM
      } else if (liveEvent.start_time) {
        const [sH, sM] = liveEvent.start_time.split(':').map(Number)
        eventHour = isNaN(sH) ? 8 : sH
        eventMinute = isNaN(sM) ? 0 : sM
      }

      const eventTime = new Date(dateParts[0], dateParts[1] - 1, dateParts[2], eventHour, eventMinute, 0, 0)
      const targetTriggerMs = eventTime.getTime() - reminder.trigger_offset_minutes * 60 * 1000

      if (nowMs >= targetTriggerMs) {
        const notifKey = `schedule_event:${liveEvent.id}:rem:${reminder.id}:${liveEvent.start_date}`
        const isStale = nowMs - targetTriggerMs > 24 * 60 * 60 * 1000

        if (!isStale && !hasHandledNotification(notifKey)) {
          const offsetText =
            reminder.trigger_offset_minutes > 0
              ? reminder.trigger_offset_minutes >= 1440
                ? ` (in ${Math.round(reminder.trigger_offset_minutes / 1440)} day${reminder.trigger_offset_minutes >= 2880 ? 's' : ''})`
                : reminder.trigger_offset_minutes >= 60
                  ? ` (in ${Math.round(reminder.trigger_offset_minutes / 60)} hr)`
                  : ` (in ${reminder.trigger_offset_minutes} mins)`
              : ' (Now)'

          const timeDisplay = liveEvent.is_all_day
            ? `Today (${liveEvent.start_date})`
            : `${liveEvent.start_time || ''}`

          const title = `${APP_CONFIG.name} — ${liveEvent.category}: ${liveEvent.title}`
          const body = `${timeDisplay}${offsetText}${liveEvent.location ? ` • ${liveEvent.location}` : ''}${liveEvent.description ? `\n${liveEvent.description}` : ''}`

          upsertScheduledNotification({
            notificationKey: notifKey,
            entityType: 'schedule_event',
            entityId: liveEvent.id,
            occurrenceKey: `${liveEvent.start_date}:${reminder.trigger_offset_minutes}`,
            title,
            body: body.trim(),
            scheduledFor: new Date(targetTriggerMs).toISOString()
          })

          const payload: DeliveredNotificationPayload = {
            notificationKey: notifKey,
            entityType: 'schedule_event',
            entityId: liveEvent.id,
            title,
            body: body.trim()
          }
          deliver(payload)
          markScheduledNotificationDelivered(notifKey)
          delivered.push(payload)
        }

        markReminderDelivered(reminder.id)
      }
    }
  } catch (err) {
    console.error('Error checking schedule event reminders:', err)
  }

  return delivered
}
