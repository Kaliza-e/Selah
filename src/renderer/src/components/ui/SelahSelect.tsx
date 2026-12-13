import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Check, Search } from 'lucide-react'

export interface SelahSelectOption {
  value: string
  label: string
  description?: string
  disabled?: boolean
}

interface SelahSelectProps {
  id?: string
  value: string
  onChange: (value: string) => void
  options: SelahSelectOption[]
  placeholder?: string
  searchable?: boolean
  disabled?: boolean
  className?: string
  ariaLabel?: string
  compact?: boolean
}

export function SelahSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  searchable = false,
  disabled = false,
  className = '',
  ariaLabel,
  compact = false
}: SelahSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean }>({
    top: 0,
    left: 0,
    width: 200,
    openUp: false
  })

  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const selectedOption = options.find(o => o.value === value)
  const filteredOptions = searchable && search.trim()
    ? options.filter(
        o =>
          o.label.toLowerCase().includes(search.trim().toLowerCase()) ||
          (o.description && o.description.toLowerCase().includes(search.trim().toLowerCase()))
      )
    : options

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const menuMaxH = 260
    const openUp = spaceBelow < menuMaxH && rect.top > spaceBelow
    setCoords({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 180) - 8)),
      width: Math.max(rect.width, 160),
      openUp
    })
  }, [])

  useEffect(() => {
    if (!isOpen) return
    updatePosition()
    const idx = filteredOptions.findIndex(o => o.value === value)
    setHighlightedIndex(idx >= 0 ? idx : 0)

    if (searchable) {
      setTimeout(() => searchRef.current?.focus(), 10)
    }

    const onPointerDown = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        menuRef.current?.contains(e.target as Node)
      ) {
        return
      }
      setIsOpen(false)
      setSearch('')
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setIsOpen(false)
        setSearch('')
        triggerRef.current?.focus()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setHighlightedIndex(prev => (prev + 1) % Math.max(1, filteredOptions.length))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlightedIndex(prev => (prev - 1 + Math.max(1, filteredOptions.length)) % Math.max(1, filteredOptions.length))
      } else if (e.key === 'Enter') {
        if (filteredOptions[highlightedIndex] && !filteredOptions[highlightedIndex].disabled) {
          e.preventDefault()
          onChange(filteredOptions[highlightedIndex].value)
          setIsOpen(false)
          setSearch('')
          triggerRef.current?.focus()
        }
      }
    }

    const onScrollOrResize = () => updatePosition()

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onScrollOrResize)
    window.addEventListener('scroll', onScrollOrResize, true)

    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onScrollOrResize)
      window.removeEventListener('scroll', onScrollOrResize, true)
    }
  }, [isOpen, filteredOptions, highlightedIndex, onChange, searchable, updatePosition, value])

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        className={`selah-select-trigger ${compact ? 'compact' : ''} ${isOpen ? 'open' : ''} ${className}`}
        onClick={() => {
          if (disabled) return
          setIsOpen(prev => !prev)
          setSearch('')
        }}
      >
        <span className={`selah-select-value ${!selectedOption ? 'placeholder' : ''}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={14} className={`selah-select-chevron ${isOpen ? 'rotated' : ''}`} />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            className="selah-popover-surface selah-select-menu"
            role="listbox"
            style={{
              position: 'fixed',
              top: coords.openUp ? undefined : coords.top,
              bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
              left: coords.left,
              minWidth: coords.width,
              maxWidth: Math.min(360, window.innerWidth - 16),
              zIndex: 2200
            }}
          >
            {searchable && (
              <div className="selah-select-search-wrap">
                <Search size={13} className="selah-select-search-icon" />
                <input
                  ref={searchRef}
                  type="text"
                  className="selah-select-search-input"
                  placeholder="Filter options..."
                  value={search}
                  onChange={e => {
                    setSearch(e.target.value)
                    setHighlightedIndex(0)
                  }}
                />
              </div>
            )}

            <div className="selah-select-options">
              {filteredOptions.length === 0 ? (
                <div className="selah-select-empty">No matching options</div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value
                  const isHighlighted = idx === highlightedIndex
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      className={`selah-select-option ${isSelected ? 'selected' : ''} ${isHighlighted ? 'highlighted' : ''}`}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => {
                        if (opt.disabled) return
                        onChange(opt.value)
                        setIsOpen(false)
                        setSearch('')
                        triggerRef.current?.focus()
                      }}
                    >
                      <span className="selah-select-option-text">
                        <span>{opt.label}</span>
                        {opt.description && <span className="selah-select-option-desc">{opt.description}</span>}
                      </span>
                      {isSelected && <Check size={14} className="selah-select-check" />}
                    </button>
                  )
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
