import { useMemo, useEffect, useState } from 'react'
import { Calendar, Check, Clock, AlertCircle, Heart, Plus } from 'lucide-react'
import { Task, ScheduleEvent, toDateKey } from '../types'
import { isTaskActive } from '../../../shared/taskDomain'
import { formatTaskDate, isTaskOverdue } from '../lib/dateUtils'

interface PlannedViewProps {
  tasks: Task[]
  today: Date
  onToggleTask: (task: Task) => void
  onOpenTaskModal: () => void
  onOpenTaskDetails: (task: Task) => void
  onToggleFavorite: (task: Task) => void
}

export function PlannedView({
  tasks,
  today,
  onToggleTask,
  onOpenTaskModal,
  onOpenTaskDetails,
  onToggleFavorite
}: PlannedViewProps) {
  const [upcomingEvents, setUpcomingEvents] = useState<ScheduleEvent[]>([])

  const todayKey = toDateKey(today)
  const tomorrow = useMemo(() => {
    const d = new Date(today)
    d.setDate(d.getDate() + 1)
    return d
  }, [today])
  const tomorrowKey = toDateKey(tomorrow)

  useEffect(() => {
    window.hello11824
      .listScheduleEvents?.({ startDate: todayKey, isCompleted: false })
      .then(evts => setUpcomingEvents((evts || []).slice(0, 12)))
      .catch(() => {})
  }, [todayKey])

  const sections = useMemo(() => {
    const active = tasks.filter(isTaskActive)
    const overdue: Task[] = []
    const dueToday: Task[] = []
    const dueTomorrow: Task[] = []
    const upcoming: Task[] = []

    for (const t of active) {
      const effectiveDate = t.due_date || t.scheduled_date
      if (!effectiveDate) continue
      if (isTaskOverdue(t.due_date, t.due_time, t.completed, today)) {
        overdue.push(t)
      } else if (effectiveDate === todayKey) {
        dueToday.push(t)
      } else if (effectiveDate === tomorrowKey) {
        dueTomorrow.push(t)
      } else if (effectiveDate > tomorrowKey) {
        upcoming.push(t)
      }
    }

    const byDate = (a: Task, b: Task) =>
      (a.due_date || a.scheduled_date || '').localeCompare(b.due_date || b.scheduled_date || '') ||
      (a.due_time || a.scheduled_time || '').localeCompare(b.due_time || b.scheduled_time || '')

    return {
      overdue: overdue.sort(byDate),
      dueToday: dueToday.sort(byDate),
      dueTomorrow: dueTomorrow.sort(byDate),
      upcoming: upcoming.sort(byDate)
    }
  }, [tasks, today, todayKey, tomorrowKey])

  const renderGroup = (title: string, list: Task[], accent?: string) => {
    if (list.length === 0) return null
    return (
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 style={{ fontSize: 'var(--text-section-heading)', fontWeight: 600, color: accent || 'var(--text-primary)' }}>
            {title} ({list.length})
          </h3>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {list.map(t => (
            <div
              key={t.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)'
              }}
            >
              <button
                type="button"
                className={`task-checkbox-btn ${t.completed ? 'checked' : ''}`}
                onClick={() => onToggleTask(t)}
                aria-label="Mark task complete"
              >
                {t.completed ? <Check size={12} strokeWidth={3} /> : null}
              </button>

              <div
                style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                onClick={() => onOpenTaskDetails(t)}
              >
                <div style={{ fontSize: 'var(--text-body)', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {t.title}
                </div>
                <div style={{ fontSize: 'var(--text-meta)', color: 'var(--text-muted)', display: 'flex', gap: 10, marginTop: 2 }}>
                  <span>{formatTaskDate(t.due_date || t.scheduled_date || null, t.due_time || t.scheduled_time || null, today)}</span>
                  {t.category && <span>{t.category}</span>}
                </div>
              </div>

              <button
                type="button"
                className="win-btn"
                onClick={() => onToggleFavorite(t)}
                aria-label={t.is_favorite ? 'Remove from important' : 'Mark important'}
                style={{ color: t.is_favorite ? 'var(--accent-gold)' : 'var(--text-muted)' }}
              >
                <Heart size={14} fill={t.is_favorite ? 'currentColor' : 'none'} />
              </button>
            </div>
          ))}
        </div>
      </section>
    )
  }

  const totalPlanned =
    sections.overdue.length +
    sections.dueToday.length +
    sections.dueTomorrow.length +
    sections.upcoming.length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="view-top-header">
        <div>
          <h2 className="view-page-title">Planned</h2>
          <p style={{ fontSize: 'var(--text-secondary-desc)', color: 'var(--text-muted)', marginTop: 2 }}>
            Overdue items, upcoming tasks, and scheduled reminders in chronological order
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onOpenTaskModal}>
          <Plus size={14} /> Add Planned Task
        </button>
      </div>

      {totalPlanned === 0 && upcomingEvents.length === 0 ? (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <Calendar size={28} style={{ opacity: 0.4, marginBottom: 10 }} />
          <div style={{ fontSize: 'var(--text-card-heading)', color: 'var(--text-primary)', fontWeight: 600 }}>
            Your upcoming schedule is clear
          </div>
          <p style={{ fontSize: 'var(--text-secondary-desc)', marginTop: 4 }}>
            Add due dates to tasks or import a calendar to see them organized here
          </p>
        </div>
      ) : (
        <>
          {sections.overdue.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-error)', fontSize: 'var(--text-secondary-desc)' }}>
              <AlertCircle size={15} />
              <span>{sections.overdue.length} overdue {sections.overdue.length === 1 ? 'task needs' : 'tasks need'} attention</span>
            </div>
          )}

          {renderGroup('Overdue', sections.overdue, 'var(--status-error)')}
          {renderGroup('Today', sections.dueToday, 'var(--accent-purple)')}
          {renderGroup('Tomorrow', sections.dueTomorrow)}
          {renderGroup('Upcoming', sections.upcoming)}

          {upcomingEvents.length > 0 && (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h3 style={{ fontSize: 'var(--text-section-heading)', fontWeight: 600, color: 'var(--text-primary)' }}>
                Scheduled Events & Reminders ({upcomingEvents.length})
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {upcomingEvents.map(ev => (
                  <div
                    key={ev.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 'var(--text-body)', fontWeight: 500, color: 'var(--text-primary)' }}>
                        {ev.title}
                      </div>
                      <div style={{ fontSize: 'var(--text-meta)', color: 'var(--text-muted)', marginTop: 2 }}>
                        {ev.category}
                        {ev.location ? ` • ${ev.location}` : ''}
                      </div>
                    </div>
                    <div style={{ fontSize: 'var(--text-datetime)', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 5, fontVariantNumeric: 'tabular-nums' }}>
                      <Clock size={12} />
                      <span>{ev.start_date}{ev.start_time ? ` ${ev.start_time}` : ''}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
