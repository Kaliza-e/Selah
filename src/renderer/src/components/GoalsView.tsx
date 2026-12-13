import { useEffect, useState, useCallback } from 'react'
import { Target, Plus, Heart, Trash2, Check, Edit2, X, Save } from 'lucide-react'
import { GoalItem } from '../types'
import { SelahDatePicker } from './ui/SelahDatePicker'
import { SelahSelect } from './ui/SelahSelect'
import { SelahConfirmDialog } from './ui/SelahConfirmDialog'

interface Milestone {
  id: string
  title: string
  done: boolean
}

const GOAL_CATEGORIES = ['Faith', 'Studies', 'Personal', 'Projects', 'Reading', 'Health & Rest', 'Relationships']

interface GoalsViewProps {
  onShowMessage: (msg: string) => void
}

export function GoalsView({ onShowMessage }: GoalsViewProps) {
  const [goals, setGoals] = useState<GoalItem[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<GoalItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<GoalItem | null>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [category, setCategory] = useState('Personal')
  const [reflectionNotes, setReflectionNotes] = useState('')
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [newMilestone, setNewMilestone] = useState('')

  const loadGoals = useCallback(async () => {
    const list = await window.hello11824.listGoals?.()
    setGoals(list || [])
  }, [])

  useEffect(() => {
    loadGoals()
  }, [loadGoals])

  const openModal = (goal?: GoalItem) => {
    if (goal) {
      setEditing(goal)
      setTitle(goal.title)
      setDescription(goal.description || '')
      setTargetDate(goal.target_date || '')
      setCategory(goal.category || 'Personal')
      setReflectionNotes(goal.reflection_notes || '')
      try {
        setMilestones(goal.milestones ? JSON.parse(goal.milestones) : [])
      } catch {
        setMilestones([])
      }
    } else {
      setEditing(null)
      setTitle('')
      setDescription('')
      setTargetDate('')
      setCategory('Personal')
      setReflectionNotes('')
      setMilestones([])
    }
    setNewMilestone('')
    setModalOpen(true)
  }

  const computeProgress = (ms: Milestone[]) => {
    if (ms.length === 0) return 0
    return Math.round((ms.filter(m => m.done).length / ms.length) * 100)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const progress = computeProgress(milestones)
    await window.hello11824.saveGoal?.({
      id: editing?.id,
      title: title.trim(),
      description: description.trim() || null,
      targetDate: targetDate || null,
      category,
      milestones: JSON.stringify(milestones),
      reflectionNotes: reflectionNotes.trim() || null,
      progress,
      status: progress === 100 && milestones.length > 0 ? 'completed' : 'active',
      isFavorite: editing ? Boolean(editing.is_favorite) : false
    })
    setModalOpen(false)
    await loadGoals()
    onShowMessage(editing ? 'Goal updated' : 'Goal created')
  }

  const toggleMilestoneInline = async (goal: GoalItem, milestoneId: string) => {
    let parsed: Milestone[] = []
    try {
      parsed = goal.milestones ? JSON.parse(goal.milestones) : []
    } catch {
      parsed = []
    }
    const next = parsed.map(m => (m.id === milestoneId ? { ...m, done: !m.done } : m))
    const progress = computeProgress(next)
    await window.hello11824.saveGoal?.({
      id: goal.id,
      title: goal.title,
      description: goal.description,
      targetDate: goal.target_date,
      category: goal.category,
      milestones: JSON.stringify(next),
      reflectionNotes: goal.reflection_notes,
      progress,
      status: progress === 100 && next.length > 0 ? 'completed' : 'active',
      isFavorite: Boolean(goal.is_favorite)
    })
    await loadGoals()
  }

  const handleToggleFav = async (goal: GoalItem) => {
    const next = await window.hello11824.toggleFavorite?.('goal', goal.id)
    await loadGoals()
    onShowMessage(next ? 'Goal added to favorites' : 'Goal removed from favorites')
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    await window.hello11824.deleteGoal?.(deleteTarget.id)
    setDeleteTarget(null)
    await loadGoals()
    onShowMessage('Goal deleted')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="view-top-header">
        <div>
          <h2 className="view-page-title">Goals & Intentions</h2>
          <p style={{ fontSize: 'var(--text-secondary-desc)', color: 'var(--text-muted)', marginTop: 2 }}>
            Set meaningful goals with steady milestones and quiet reflection notes
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => openModal()}>
          <Plus size={14} /> New Goal
        </button>
      </div>

      {goals.length === 0 ? (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <Target size={28} style={{ opacity: 0.4, marginBottom: 10 }} />
          <div style={{ fontSize: 'var(--text-card-heading)', color: 'var(--text-primary)', fontWeight: 600 }}>
            No goals set yet
          </div>
          <p style={{ fontSize: 'var(--text-secondary-desc)', marginTop: 4 }}>
            Commit your plans and break them into calm, achievable milestones
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {goals.map(goal => {
            let ms: Milestone[] = []
            try {
              ms = goal.milestones ? JSON.parse(goal.milestones) : []
            } catch {
              ms = []
            }
            return (
              <div
                key={goal.id}
                style={{
                  padding: 16,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <h3 style={{ fontSize: 'var(--text-card-heading)', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {goal.title}
                    </h3>
                    <div style={{ fontSize: 'var(--text-meta)', color: 'var(--text-muted)', marginTop: 2 }}>
                      {goal.category}
                      {goal.target_date ? ` • Target ${goal.target_date}` : ''}
                      {` • ${goal.progress}% complete`}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="win-btn"
                      onClick={() => handleToggleFav(goal)}
                      style={{ color: goal.is_favorite ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                      aria-label="Toggle favorite"
                    >
                      <Heart size={14} fill={goal.is_favorite ? 'currentColor' : 'none'} />
                    </button>
                    <button type="button" className="win-btn" onClick={() => openModal(goal)} aria-label="Edit goal">
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      className="win-btn"
                      onClick={() => setDeleteTarget(goal)}
                      style={{ color: 'var(--status-error)' }}
                      aria-label="Delete goal"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {goal.description && (
                  <p style={{ fontSize: 'var(--text-secondary-desc)', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {goal.description}
                  </p>
                )}

                {/* Progress Bar */}
                <div style={{ height: 6, borderRadius: 4, background: 'var(--bg-card-inner)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${goal.progress}%`,
                      height: '100%',
                      background: goal.progress === 100 ? 'var(--status-success)' : 'var(--accent-purple)',
                      transition: 'width 0.2s ease'
                    }}
                  />
                </div>

                {ms.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 }}>
                    {ms.map(step => (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => toggleMilestoneInline(goal, step.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          background: 'transparent',
                          border: 'none',
                          textAlign: 'left',
                          padding: '2px 0',
                          color: step.done ? 'var(--text-muted)' : 'var(--text-primary)',
                          textDecoration: step.done ? 'line-through' : 'none',
                          fontSize: 'var(--text-secondary-desc)'
                        }}
                      >
                        <span
                          style={{
                            width: 16,
                            height: 16,
                            borderRadius: 4,
                            border: `1.5px solid ${step.done ? 'var(--accent-purple)' : 'var(--border-card)'}`,
                            background: step.done ? 'var(--accent-purple)' : 'transparent',
                            color: 'var(--text-on-accent)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          {step.done && <Check size={11} strokeWidth={3} />}
                        </span>
                        <span>{step.title}</span>
                      </button>
                    ))}
                  </div>
                )}

                {goal.reflection_notes && (
                  <div style={{ padding: '8px 12px', borderLeft: '2px solid var(--accent-gold)', background: 'var(--bg-card-inner)', fontSize: 'var(--text-meta)', color: 'var(--text-secondary)' }}>
                    {goal.reflection_notes}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Goal Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <h3 className="modal-title">{editing ? 'Edit Goal' : 'New Goal & Intention'}</h3>
              <button type="button" className="win-btn" onClick={() => setModalOpen(false)} aria-label="Close">
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body" style={{ gap: 12 }}>
                <div className="input-group">
                  <label className="input-label">Goal Title *</label>
                  <input
                    className="input-field"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Read through the Gospel of John"
                    required
                    autoFocus
                  />
                </div>

                <div className="form-grid-2">
                  <div className="input-group">
                    <label className="input-label">Category</label>
                    <SelahSelect
                      value={category}
                      onChange={setCategory}
                      options={GOAL_CATEGORIES.map(c => ({ value: c, label: c }))}
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Target Date</label>
                    <SelahDatePicker value={targetDate} onChange={setTargetDate} placeholder="Optional target date" />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Description</label>
                  <textarea
                    className="textarea-field"
                    rows={2}
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Why does this goal matter?"
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Milestones</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="input-field"
                      value={newMilestone}
                      onChange={e => setNewMilestone(e.target.value)}
                      placeholder="Add a milestone step..."
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          if (newMilestone.trim()) {
                            setMilestones(prev => [...prev, { id: `m-${Date.now()}`, title: newMilestone.trim(), done: false }])
                            setNewMilestone('')
                          }
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        if (newMilestone.trim()) {
                          setMilestones(prev => [...prev, { id: `m-${Date.now()}`, title: newMilestone.trim(), done: false }])
                          setNewMilestone('')
                        }
                      }}
                    >
                      Add
                    </button>
                  </div>
                  {milestones.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                      {milestones.map(m => (
                        <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px', background: 'var(--bg-card-inner)', borderRadius: 6 }}>
                          <span style={{ fontSize: 13 }}>{m.title}</span>
                          <button
                            type="button"
                            className="win-btn"
                            onClick={() => setMilestones(prev => prev.filter(x => x.id !== m.id))}
                            aria-label="Remove milestone"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="input-group">
                  <label className="input-label">Reflection Notes</label>
                  <textarea
                    className="textarea-field"
                    rows={2}
                    value={reflectionNotes}
                    onChange={e => setReflectionNotes(e.target.value)}
                    placeholder="Prayers, lessons, or encouragement along the way..."
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">
                  <Save size={14} /> {editing ? 'Update Goal' : 'Save Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SelahConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Goal"
        message={`Delete "${deleteTarget?.title || ''}"? This cannot be undone.`}
        confirmLabel="Delete Goal"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
