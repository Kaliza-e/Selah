import { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Plus,
  Check,
  MoreHorizontal,
  Edit2,
  Trash2,
  Clock,
  Play,
  Calendar,
  AlertCircle,
  Repeat,
  CheckSquare,
  Square,
  ArrowRight,
  Heart,
  Archive,
  RotateCcw,
  Sun,
  FolderPlus
} from 'lucide-react'
import { Task, TaskList, SubtaskItem, toDateKey } from '../types'
import { TaskModal } from './TaskModal'
import { PortalMenu } from './PortalMenu'
import { SelahConfirmDialog } from './ui/SelahConfirmDialog'
import { SelahSelect } from './ui/SelahSelect'
import { formatTaskDate, isTaskOverdue } from '../lib/dateUtils'
import { formatDurationDisplay } from '../lib/durationUtils'
import { isTaskActive, isTaskArchived, isTaskCompleted } from '../../../shared/taskDomain'

interface TasksViewProps {
  tasks: Task[]
  today: Date
  onToggleTask: (task: Task) => void
  onDeleteTask: (id: number) => void
  onRefreshTasks: () => Promise<void>
  onShowMessage: (msg: string, action?: { label: string; onAction: () => void }, durationMs?: number) => void
  onOpenFocusTimer?: (task: Task) => void
  onScheduleTask?: (task: Task) => void
}

type FilterTab = 'active' | 'today' | 'tomorrow' | 'upcoming' | 'completed' | 'archived'

export function TasksView({
  tasks,
  today,
  onToggleTask,
  onDeleteTask,
  onRefreshTasks,
  onShowMessage,
  onOpenFocusTimer,
  onScheduleTask
}: TasksViewProps) {
  const [filter, setFilter] = useState<FilterTab>('today')
  const [archivedTasks, setArchivedTasks] = useState<Task[]>([])
  const [taskLists, setTaskLists] = useState<TaskList[]>([])
  const [selectedListId, setSelectedListId] = useState<string>('all')
  const [newListName, setNewListName] = useState('')
  const [showNewListInput, setShowNewListInput] = useState(false)

  const [showTaskModal, setShowTaskModal] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<{ rect: DOMRect; task: Task } | null>(null)

  // Bulk selection state
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false)

  const todayKey = toDateKey(today)
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  const tomorrowKey = toDateKey(tomorrow)

  const in7Days = new Date(today)
  in7Days.setDate(today.getDate() + 7)
  const in7DaysKey = toDateKey(in7Days)

  const loadTaskLists = useCallback(async () => {
    try {
      const lists = await window.hello11824.listTaskLists?.()
      setTaskLists(lists || [])
    } catch {}
  }, [])

  const loadArchived = useCallback(async () => {
    if (filter !== 'archived') return
    try {
      const all = await window.hello11824.listTasks(undefined, { includeArchived: true })
      setArchivedTasks((all || []).filter(isTaskArchived))
    } catch {}
  }, [filter])

  useEffect(() => {
    loadTaskLists()
  }, [loadTaskLists])

  useEffect(() => {
    loadArchived()
  }, [loadArchived, tasks])

  // Clear selection when switching tabs or lists so unrelated items are never touched
  useEffect(() => {
    setSelectedIds(new Set())
  }, [filter, selectedListId])

  const overdueCount = useMemo(() => {
    return tasks.filter(t => isTaskActive(t) && isTaskOverdue(t.due_date, t.due_time, t.completed, today)).length
  }, [tasks, today])

  async function handleRolloverOverdue() {
    const moved = await window.hello11824.rescheduleOverdueTasks(todayKey)
    await onRefreshTasks()
    onShowMessage(`Moved ${moved} overdue task${moved === 1 ? '' : 's'} to today`)
  }

  // Strictly separate active vs completed vs archived — completed tasks NEVER reappear in active lists
  const filteredTasks = useMemo(() => {
    const source = filter === 'archived' ? archivedTasks : tasks
    const list = source.filter(t => {
      if (selectedListId !== 'all' && String(t.list_id ?? '') !== selectedListId) {
        return false
      }
      if (filter === 'archived') return isTaskArchived(t)
      if (filter === 'completed') return isTaskCompleted(t)
      // All remaining tabs show ONLY active (pending / in_progress) tasks
      if (!isTaskActive(t)) return false
      if (filter === 'today') {
        return t.in_my_day_date === todayKey || t.due_date === todayKey || t.scheduled_date === todayKey || t.due_date === null
      }
      if (filter === 'tomorrow') return t.due_date === tomorrowKey || t.scheduled_date === tomorrowKey
      if (filter === 'upcoming') {
        return Boolean(t.due_date && t.due_date >= todayKey && t.due_date <= in7DaysKey)
      }
      return true
    })

    return list.sort((a, b) => {
      const aOverdue = isTaskOverdue(a.due_date, a.due_time, a.completed, today)
      const bOverdue = isTaskOverdue(b.due_date, b.due_time, b.completed, today)
      if (aOverdue && !bOverdue) return -1
      if (!aOverdue && bOverdue) return 1

      const aDate = a.due_date || '9999-99-99'
      const bDate = b.due_date || '9999-99-99'
      if (aDate !== bDate) return aDate.localeCompare(bDate)
      return (a.due_time || '').localeCompare(b.due_time || '')
    })
  }, [tasks, archivedTasks, filter, selectedListId, todayKey, tomorrowKey, in7DaysKey, today])

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAllVisible = () => {
    if (selectedIds.size === filteredTasks.length && filteredTasks.length > 0) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredTasks.map(t => t.id)))
      setSelectionMode(true)
    }
  }

  const handleBulkComplete = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    const count = await window.hello11824.bulkCompleteTasks?.(ids, true)
    setSelectedIds(new Set())
    await onRefreshTasks()
    onShowMessage(`Marked ${count || ids.length} tasks as completed`, {
      label: 'Undo',
      onAction: async () => {
        await window.hello11824.bulkCompleteTasks?.(ids, false)
        await onRefreshTasks()
      }
    }, 5000)
  }

  const handleBulkArchive = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    const count = await window.hello11824.bulkArchiveTasks?.(ids)
    setSelectedIds(new Set())
    await onRefreshTasks()
    await loadArchived()
    onShowMessage(`Archived ${count || ids.length} tasks`, {
      label: 'Undo',
      onAction: async () => {
        await window.hello11824.bulkRestoreTasks?.(ids)
        await onRefreshTasks()
        await loadArchived()
      }
    }, 5000)
  }

  const handleBulkRestore = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    const count = await window.hello11824.bulkRestoreTasks?.(ids)
    setSelectedIds(new Set())
    await onRefreshTasks()
    await loadArchived()
    onShowMessage(`Restored ${count || ids.length} tasks`)
  }

  const handleBulkFavorite = async (fav: boolean) => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    await window.hello11824.bulkFavoriteTasks?.(ids, fav)
    setSelectedIds(new Set())
    await onRefreshTasks()
    onShowMessage(fav ? `Added ${ids.length} tasks to favorites` : `Removed ${ids.length} tasks from favorites`)
  }

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    await window.hello11824.bulkDeleteTasks?.(ids, false)
    setSelectedIds(new Set())
    setBulkDeleteConfirmOpen(false)
    await onRefreshTasks()
    await loadArchived()
    onShowMessage(`Deleted ${ids.length} tasks`, {
      label: 'Undo',
      onAction: async () => {
        await window.hello11824.bulkRestoreTasks?.(ids)
        await onRefreshTasks()
        await loadArchived()
      }
    }, 6000)
  }

  const handleToggleFavorite = async (task: Task) => {
    const next = await window.hello11824.toggleFavorite?.('task', task.id)
    await onRefreshTasks()
    onShowMessage(next ? 'Added to Important & Favorites' : 'Removed from Important & Favorites')
  }

  const handleToggleMyDay = async (task: Task) => {
    const inToday = task.in_my_day_date === todayKey
    await window.hello11824.updateTask(task.id, { inMyDayDate: inToday ? null : todayKey })
    await onRefreshTasks()
    onShowMessage(inToday ? 'Removed from My Day' : 'Added to My Day')
  }

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newListName.trim()) return
    const created = await window.hello11824.createTaskList?.({ name: newListName.trim() })
    setNewListName('')
    setShowNewListInput(false)
    await loadTaskLists()
    if (created) {
      setSelectedListId(String(created.id))
      onShowMessage(`Created list "${created.name}"`)
    }
  }

  async function handleSaveTask(data: any) {
    const payload = {
      ...data,
      listId: selectedListId !== 'all' ? Number(selectedListId) : data.listId ?? null
    }
    if (editingTask) {
      await window.hello11824.updateTask(editingTask.id, payload)
      onShowMessage(`Updated "${data.title}"`)
    } else {
      await window.hello11824.addTask(payload)
      onShowMessage(`Added "${data.title}"`)
    }
    await onRefreshTasks()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Top Header */}
      <div className="view-top-header">
        <h2 className="view-page-title">Tasks</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              if (selectionMode) {
                setSelectionMode(false)
                setSelectedIds(new Set())
              } else {
                setSelectionMode(true)
              }
            }}
          >
            <CheckSquare size={14} /> {selectionMode ? 'Done Selecting' : 'Select'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingTask(null)
              setShowTaskModal(true)
            }}
          >
            <Plus size={14} /> Add Task
          </button>
        </div>
      </div>

      {/* Filter Tabs + List Selector */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div className="day-pills-row">
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'active', label: 'All Active' },
              { id: 'tomorrow', label: 'Tomorrow' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'completed', label: 'Completed' },
              { id: 'archived', label: 'Archived' }
            ] as const
          ).map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`day-pill-btn ${filter === tab.id ? 'active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 164 }}>
            <SelahSelect
              compact
              value={selectedListId}
              onChange={setSelectedListId}
              ariaLabel="Filter by list"
              options={[
                { value: 'all', label: 'All Lists' },
                ...taskLists.map(l => ({
                  value: String(l.id),
                  label: l.name,
                  description: l.group_name || undefined
                }))
              ]}
            />
          </div>
          <button
            type="button"
            className="win-btn"
            title="New list"
            aria-label="New list"
            onClick={() => setShowNewListInput(prev => !prev)}
          >
            <FolderPlus size={15} />
          </button>
        </div>
      </div>

      {showNewListInput && (
        <form onSubmit={handleCreateList} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            className="input-field"
            style={{ maxWidth: 260, height: 34 }}
            placeholder="New list name (e.g. Faith, Reading)"
            value={newListName}
            onChange={e => setNewListName(e.target.value)}
            autoFocus
          />
          <button type="submit" className="btn btn-primary" style={{ height: 34 }}>Create List</button>
          <button type="button" className="btn btn-secondary" style={{ height: 34 }} onClick={() => setShowNewListInput(false)}>Cancel</button>
        </form>
      )}

      {/* Bulk Action Bar */}
      {(selectionMode || selectedIds.size > 0) && (
        <div className="selah-bulk-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button type="button" className="btn btn-secondary" style={{ fontSize: 12 }} onClick={toggleSelectAllVisible}>
              {selectedIds.size === filteredTasks.length && filteredTasks.length > 0 ? 'Deselect All' : `Select All Visible (${filteredTasks.length})`}
            </button>
            <span style={{ fontSize: 'var(--text-secondary-desc)', fontWeight: 600 }}>
              {selectedIds.size} selected
            </span>
          </div>

          {selectedIds.size > 0 && (
            <div className="selah-bulk-actions">
              {filter !== 'completed' && filter !== 'archived' && (
                <button type="button" className="btn btn-secondary" style={{ fontSize: 12 }} onClick={handleBulkComplete}>
                  <Check size={13} /> Complete
                </button>
              )}
              {filter === 'archived' ? (
                <button type="button" className="btn btn-secondary" style={{ fontSize: 12 }} onClick={handleBulkRestore}>
                  <RotateCcw size={13} /> Restore
                </button>
              ) : (
                <button type="button" className="btn btn-secondary" style={{ fontSize: 12 }} onClick={handleBulkArchive}>
                  <Archive size={13} /> Archive
                </button>
              )}
              <button type="button" className="btn btn-secondary" style={{ fontSize: 12 }} onClick={() => handleBulkFavorite(true)}>
                <Heart size={13} /> Favorite
              </button>
              <button type="button" className="btn-danger" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => setBulkDeleteConfirmOpen(true)}>
                <Trash2 size={13} /> Delete
              </button>
            </div>
          )}
        </div>
      )}

      {/* Overdue Rollover Banner */}
      {overdueCount > 0 && filter !== 'completed' && filter !== 'archived' && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: '8px 12px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--status-error-bg)',
            border: '1px solid var(--status-error)'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--status-error)', fontWeight: 600 }}>
            <AlertCircle size={14} />
            {overdueCount} overdue task{overdueCount === 1 ? '' : 's'} from earlier dates
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleRolloverOverdue}
            style={{ fontSize: 12, padding: '4px 10px' }}
          >
            Move all to today <ArrowRight size={12} />
          </button>
        </div>
      )}

      {/* Tasks List */}
      <div className="data-table-container">
        {filteredTasks.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: 'var(--text-secondary-desc)' }}>
            No tasks in this view. Click "Add Task" to create one.
          </div>
        ) : (
          filteredTasks.map(t => {
            const timeText = formatTaskDate(t.due_date, t.due_time, today)
            const isOverdue = isTaskActive(t) && isTaskOverdue(t.due_date, t.due_time, t.completed, today)
            const isSelected = selectedIds.has(t.id)
            let parsedSubtasks: SubtaskItem[] = []
            if (t.subtasks) {
              try {
                const arr = JSON.parse(t.subtasks)
                if (Array.isArray(arr)) parsedSubtasks = arr
              } catch {
                parsedSubtasks = []
              }
            }
            const doneSubtasks = parsedSubtasks.filter(s => s.done).length

            return (
              <div
                key={t.id}
                className="table-row"
                style={{
                  gridTemplateColumns: selectionMode ? '28px auto 1fr auto auto auto 36px' : 'auto 1fr auto auto auto 36px',
                  gap: 12,
                  position: 'relative',
                  alignItems: 'center',
                  background: isSelected ? 'var(--accent-purple-bg)' : undefined
                }}
              >
                {selectionMode && (
                  <button
                    type="button"
                    className="win-btn"
                    onClick={() => toggleSelect(t.id)}
                    aria-label={isSelected ? 'Deselect task' : 'Select task'}
                  >
                    {isSelected ? <CheckSquare size={15} color="var(--accent-purple)" /> : <Square size={15} />}
                  </button>
                )}

                {/* Completion Checkbox */}
                <button
                  type="button"
                  className={`task-checkbox-btn ${t.completed ? 'checked' : ''}`}
                  onClick={() => onToggleTask(t)}
                  aria-label={t.completed ? 'Mark incomplete' : 'Mark complete'}
                >
                  {t.completed ? <Check size={12} strokeWidth={3} /> : null}
                </button>

                {/* Title and metadata */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, overflow: 'hidden' }}>
                  <span
                    style={{
                      color: t.completed ? 'var(--text-muted)' : 'var(--text-primary)',
                      textDecoration: t.completed ? 'line-through' : 'none',
                      fontWeight: 500,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {t.title}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, flexWrap: 'wrap', color: 'var(--text-muted)' }}>
                    {t.in_my_day_date === todayKey && (
                      <span style={{ color: 'var(--accent-gold)', fontWeight: 600 }}>My Day</span>
                    )}
                    {t.scheduled_date && (
                      <span style={{ color: 'var(--accent-purple)', fontWeight: 600 }}>
                        {t.scheduled_date === todayKey ? 'Today' : t.scheduled_date} {t.scheduled_time || ''}
                      </span>
                    )}
                    {t.recurrence_rule && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--accent-purple)' }}>
                        <Repeat size={10} /> {t.recurrence_rule}
                      </span>
                    )}
                    {parsedSubtasks.length > 0 && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <CheckSquare size={10} /> {doneSubtasks}/{parsedSubtasks.length} steps
                      </span>
                    )}
                    {t.estimated_minutes ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Clock size={10} /> {formatDurationDisplay(t.estimated_minutes)}
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Priority Indicator */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifySelf: 'end' }}>
                  {t.priority === 'high' ? (
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--priority-high-text)', display: 'inline-block' }} title="High Priority" />
                  ) : t.priority === 'low' ? (
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--priority-low-text)', display: 'inline-block' }} title="Low Priority" />
                  ) : null}
                </div>

                {/* Due Time */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifySelf: 'end' }}>
                  <span style={{ fontSize: 12, color: isOverdue ? 'var(--status-error)' : 'var(--text-secondary)', minWidth: 72, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {isOverdue ? `Overdue • ${timeText}` : timeText}
                  </span>
                </div>

                {/* Quick Action Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifySelf: 'end' }}>
                  <button
                    type="button"
                    className="win-btn"
                    style={{ width: 24, height: 24, color: t.is_favorite ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                    onClick={() => handleToggleFavorite(t)}
                    title={t.is_favorite ? 'Remove from Important' : 'Mark Important'}
                    aria-label={t.is_favorite ? 'Remove from Important' : 'Mark Important'}
                  >
                    <Heart size={12} fill={t.is_favorite ? 'currentColor' : 'none'} />
                  </button>
                  {isTaskActive(t) && (
                    <>
                      <button
                        type="button"
                        className="win-btn"
                        style={{ width: 24, height: 24, color: t.in_my_day_date === todayKey ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                        onClick={() => handleToggleMyDay(t)}
                        title={t.in_my_day_date === todayKey ? 'Remove from My Day' : 'Add to My Day'}
                        aria-label="Toggle My Day"
                      >
                        <Sun size={12} />
                      </button>
                      <button
                        type="button"
                        className="win-btn"
                        style={{ width: 24, height: 24, color: 'var(--accent-purple)' }}
                        onClick={() => onOpenFocusTimer?.(t)}
                        title="Start Focus Timer"
                        aria-label="Start Focus Timer"
                      >
                        <Play size={12} style={{ fill: 'currentColor' }} />
                      </button>
                      <button
                        type="button"
                        className="win-btn"
                        style={{ width: 24, height: 24 }}
                        onClick={() => onScheduleTask?.(t)}
                        title="Schedule into Slot"
                        aria-label="Schedule into Slot"
                      >
                        <Calendar size={12} />
                      </button>
                    </>
                  )}
                </div>

                {/* 3-dots Menu Button */}
                <div style={{ justifySelf: 'end' }}>
                  <button
                    type="button"
                    className="win-btn"
                    style={{ width: 24, height: 24 }}
                    onClick={(e) => {
                      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
                      setMenuAnchor(menuAnchor?.task.id === t.id ? null : { rect, task: t })
                    }}
                    title="Task options"
                    aria-label="Task options"
                  >
                    <MoreHorizontal size={14} color="var(--text-muted)" />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Task Dropdown Portal Menu */}
      <PortalMenu
        isOpen={Boolean(menuAnchor)}
        anchorRect={menuAnchor?.rect || null}
        onClose={() => setMenuAnchor(null)}
        minWidth={145}
      >
        {menuAnchor && (
          <>
            <button
              type="button"
              className="sidebar-nav-item"
              style={{ padding: '6px 10px', fontSize: 12 }}
              onClick={() => {
                const task = menuAnchor.task
                setMenuAnchor(null)
                setEditingTask(task)
                setShowTaskModal(true)
              }}
            >
              <Edit2 size={12} /> Edit
            </button>
            {isTaskArchived(menuAnchor.task) ? (
              <button
                type="button"
                className="sidebar-nav-item"
                style={{ padding: '6px 10px', fontSize: 12 }}
                onClick={async () => {
                  const id = menuAnchor.task.id
                  setMenuAnchor(null)
                  await window.hello11824.restoreTask?.(id)
                  await onRefreshTasks()
                  await loadArchived()
                  onShowMessage('Task restored')
                }}
              >
                <RotateCcw size={12} /> Restore
              </button>
            ) : (
              <button
                type="button"
                className="sidebar-nav-item"
                style={{ padding: '6px 10px', fontSize: 12 }}
                onClick={async () => {
                  const id = menuAnchor.task.id
                  setMenuAnchor(null)
                  await window.hello11824.archiveTask?.(id)
                  await onRefreshTasks()
                  onShowMessage('Task archived')
                }}
              >
                <Archive size={12} /> Archive
              </button>
            )}
            <button
              type="button"
              className="sidebar-nav-item"
              style={{ padding: '6px 10px', fontSize: 12, color: 'var(--status-error)' }}
              onClick={() => {
                const taskId = menuAnchor.task.id
                setMenuAnchor(null)
                onDeleteTask(taskId)
              }}
            >
              <Trash2 size={12} /> Delete
            </button>
          </>
        )}
      </PortalMenu>

      <TaskModal
        isOpen={showTaskModal}
        onClose={() => setShowTaskModal(false)}
        task={editingTask}
        defaultDate={todayKey}
        onSave={handleSaveTask}
      />

      <SelahConfirmDialog
        isOpen={bulkDeleteConfirmOpen}
        title="Delete Selected Tasks"
        message={`Delete ${selectedIds.size} selected ${selectedIds.size === 1 ? 'task' : 'tasks'}? You can undo this immediately from the notification banner.`}
        confirmLabel="Delete Selected"
        destructive
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteConfirmOpen(false)}
      />
    </div>
  )
}
