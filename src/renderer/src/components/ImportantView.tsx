import { useEffect, useState, useCallback, useMemo } from 'react'
import { Heart, Search, Trash2, CheckSquare, Square, CheckCircle2, BookOpen, Bookmark, Target, Feather } from 'lucide-react'
import { FavoriteEntityType, UnifiedFavoriteItem } from '../types'
import { SelahSelect } from './ui/SelahSelect'
import { SelahConfirmDialog } from './ui/SelahConfirmDialog'

interface ImportantViewProps {
  onRefreshTasks: () => Promise<void>
  onShowMessage: (msg: string) => void
}

const ENTITY_LABELS: Record<FavoriteEntityType, string> = {
  task: 'Task',
  reminder: 'Personal Reminder',
  message: 'Verse & Affirmation',
  reflection: 'Reflection',
  goal: 'Goal'
}

export function ImportantView({ onRefreshTasks, onShowMessage }: ImportantViewProps) {
  const [items, setItems] = useState<UnifiedFavoriteItem[]>([])
  const [entityType, setEntityType] = useState<string>('all')
  const [category, setCategory] = useState<string>('All')
  const [search, setSearch] = useState('')
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false)

  const loadFavorites = useCallback(async () => {
    try {
      const list = await window.hello11824.listFavorites?.({
        entityType: entityType === 'all' ? undefined : entityType,
        category: category === 'All' ? undefined : category,
        search: search.trim() || undefined
      })
      setItems(list || [])
    } catch (err) {
      console.error('Failed to load favorites:', err)
    }
  }, [entityType, category, search])

  useEffect(() => {
    loadFavorites()
  }, [loadFavorites])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const item of items) {
      if (item.category) set.add(item.category)
    }
    return ['All', ...Array.from(set).sort()]
  }, [items])

  const itemKey = (item: UnifiedFavoriteItem) => `${item.entity_type}:${item.entity_id}`

  const toggleSelect = (item: UnifiedFavoriteItem) => {
    const k = itemKey(item)
    setSelectedKeys(prev => {
      const next = new Set(prev)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })
  }

  const selectAllVisible = () => {
    if (selectedKeys.size === items.length && items.length > 0) {
      setSelectedKeys(new Set())
    } else {
      setSelectedKeys(new Set(items.map(itemKey)))
    }
  }

  const handleRemoveSingle = async (item: UnifiedFavoriteItem) => {
    await window.hello11824.toggleFavorite?.(item.entity_type, item.entity_id)
    setSelectedKeys(prev => {
      const next = new Set(prev)
      next.delete(itemKey(item))
      return next
    })
    await loadFavorites()
    if (item.entity_type === 'task') await onRefreshTasks()
    onShowMessage('Removed from Important & Favorites')
  }

  const handleBulkRemove = async () => {
    const toRemove = items
      .filter(i => selectedKeys.has(itemKey(i)))
      .map(i => ({ entityType: i.entity_type, entityId: i.entity_id }))
    if (toRemove.length === 0) return
    const removed = await window.hello11824.bulkRemoveFavorites?.(toRemove)
    setSelectedKeys(new Set())
    setConfirmBulkOpen(false)
    await loadFavorites()
    await onRefreshTasks()
    onShowMessage(`Removed ${removed || toRemove.length} items from favorites`)
  }

  const renderIcon = (type: FavoriteEntityType) => {
    switch (type) {
      case 'task':
        return <CheckCircle2 size={15} color="var(--accent-purple)" />
      case 'message':
        return <BookOpen size={15} color="var(--accent-gold)" />
      case 'reminder':
        return <Bookmark size={15} color="var(--accent-purple)" />
      case 'reflection':
        return <Feather size={15} color="var(--accent-gold)" />
      case 'goal':
        return <Target size={15} color="var(--accent-purple)" />
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="view-top-header">
        <div>
          <h2 className="view-page-title">Important & Favorites</h2>
          <p style={{ fontSize: 'var(--text-secondary-desc)', color: 'var(--text-muted)', marginTop: 2 }}>
            Starred tasks, cherished verses, personal reminders, reflections, and goals in one place
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="input-field"
            style={{ paddingLeft: 32, height: 34 }}
            placeholder="Search favorites..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div style={{ width: 175 }}>
          <SelahSelect
            compact
            value={entityType}
            onChange={setEntityType}
            ariaLabel="Filter by type"
            options={[
              { value: 'all', label: 'All Types' },
              { value: 'task', label: 'Tasks' },
              { value: 'reminder', label: 'Personal Reminders' },
              { value: 'message', label: 'Verses & Affirmations' },
              { value: 'reflection', label: 'Reflections' },
              { value: 'goal', label: 'Goals' }
            ]}
          />
        </div>

        <div style={{ width: 175 }}>
          <SelahSelect
            compact
            value={category}
            onChange={setCategory}
            ariaLabel="Filter by category"
            options={categories.map(c => ({ value: c, label: c === 'All' ? 'All Categories' : c }))}
          />
        </div>

        {items.length > 0 && (
          <button type="button" className="btn btn-secondary" style={{ height: 32, fontSize: 12 }} onClick={selectAllVisible}>
            {selectedKeys.size === items.length ? 'Clear Selection' : 'Select All Visible'}
          </button>
        )}
      </div>

      {/* Bulk Toolbar */}
      {selectedKeys.size > 0 && (
        <div className="selah-bulk-bar">
          <span style={{ fontSize: 'var(--text-body)', fontWeight: 600 }}>
            {selectedKeys.size} {selectedKeys.size === 1 ? 'item' : 'items'} selected
          </span>
          <div className="selah-bulk-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setSelectedKeys(new Set())}>
              Clear
            </button>
            <button type="button" className="btn-danger" onClick={() => setConfirmBulkOpen(true)}>
              <Trash2 size={13} /> Remove from Favorites
            </button>
          </div>
        </div>
      )}

      {/* List */}
      {items.length === 0 ? (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <Heart size={28} style={{ opacity: 0.4, marginBottom: 10 }} />
          <div style={{ fontSize: 'var(--text-card-heading)', color: 'var(--text-primary)', fontWeight: 600 }}>
            No favorites match this view
          </div>
          <p style={{ fontSize: 'var(--text-secondary-desc)', marginTop: 4 }}>
            Heart any task, Bible verse, reminder, reflection, or goal to keep it close
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {items.map(item => {
            const k = itemKey(item)
            const isSelected = selectedKeys.has(k)
            return (
              <div
                key={k}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: isSelected ? 'var(--accent-purple-bg)' : 'var(--bg-card)',
                  border: `1px solid ${isSelected ? 'var(--accent-purple)' : 'var(--border-subtle)'}`
                }}
              >
                <button
                  type="button"
                  className="win-btn"
                  onClick={() => toggleSelect(item)}
                  aria-label={isSelected ? 'Deselect item' : 'Select item'}
                  style={{ marginTop: 1 }}
                >
                  {isSelected ? <CheckSquare size={16} color="var(--accent-purple)" /> : <Square size={16} />}
                </button>

                <div style={{ marginTop: 2 }}>{renderIcon(item.entity_type)}</div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 'var(--text-body)', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {item.title}
                  </div>
                  {item.subtitle && (
                    <div style={{ fontSize: 'var(--text-secondary-desc)', color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.45 }}>
                      {item.subtitle}
                    </div>
                  )}
                  <div style={{ fontSize: 'var(--text-meta)', color: 'var(--text-muted)', marginTop: 6 }}>
                    {ENTITY_LABELS[item.entity_type]}
                    {item.category ? ` • ${item.category}` : ''}
                  </div>
                </div>

                <button
                  type="button"
                  className="win-btn"
                  title="Remove from favorites"
                  aria-label="Remove from favorites"
                  onClick={() => handleRemoveSingle(item)}
                  style={{ color: 'var(--status-error)' }}
                >
                  <Heart size={15} fill="currentColor" />
                </button>
              </div>
            )
          })}
        </div>
      )}

      <SelahConfirmDialog
        isOpen={confirmBulkOpen}
        title="Remove Selected Favorites"
        message={`Remove ${selectedKeys.size} selected ${selectedKeys.size === 1 ? 'item' : 'items'} from your favorites? The underlying tasks and notes will not be deleted.`}
        confirmLabel="Remove Favorites"
        destructive
        onConfirm={handleBulkRemove}
        onCancel={() => setConfirmBulkOpen(false)}
      />
    </div>
  )
}
