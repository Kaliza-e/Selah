import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react'

interface SelahDatePickerProps {
  id?: string
  value: string // "YYYY-MM-DD" or ""
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  clearable?: boolean
  minDate?: string
  className?: string
  ariaLabel?: string
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function toKey(y: number, m: number, d: number): string {
  return `${y}-${pad2(m + 1)}-${pad2(d)}`
}

function formatReadableDate(value: string): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return ''
  const [y, m, d] = value.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function SelahDatePicker({
  id,
  value,
  onChange,
  placeholder = 'Select date',
  disabled = false,
  clearable = true,
  minDate,
  className = '',
  ariaLabel
}: SelahDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const now = new Date()
  const initialYear = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? Number(value.slice(0, 4)) : now.getFullYear()
  const initialMonth = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? Number(value.slice(5, 7)) - 1 : now.getMonth()

  const [viewYear, setViewYear] = useState(initialYear)
  const [viewMonth, setViewMonth] = useState(initialMonth)
  const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean }>({
    top: 0,
    left: 0,
    openUp: false
  })

  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      setViewYear(Number(value.slice(0, 4)))
      setViewMonth(Number(value.slice(5, 7)) - 1)
    }
  }, [value])

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    const popoverH = 300
    const popoverW = 264
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < popoverH && rect.top > spaceBelow
    setCoords({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - popoverW - 8)),
      openUp
    })
  }, [])

  useEffect(() => {
    if (!isOpen) return
    updatePosition()

    const onMouseDown = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        popoverRef.current?.contains(e.target as Node)
      ) {
        return
      }
      setIsOpen(false)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen, updatePosition])

  const todayKey = toKey(now.getFullYear(), now.getMonth(), now.getDate())
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay()
  const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate()

  const cells: Array<{ key: string; day: number | null; disabled?: boolean }> = []
  for (let i = 0; i < firstDayOfMonth; i++) {
    cells.push({ key: `empty-${i}`, day: null })
  }
  for (let d = 1; d <= totalDays; d++) {
    const k = toKey(viewYear, viewMonth, d)
    cells.push({ key: k, day: d, disabled: Boolean(minDate && k < minDate) })
  }

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear(y => y - 1)
    } else {
      setViewMonth(m => m - 1)
    }
  }

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear(y => y + 1)
    } else {
      setViewMonth(m => m + 1)
    }
  }

  const displayText = formatReadableDate(value)

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || placeholder}
        aria-expanded={isOpen}
        className={`selah-select-trigger selah-date-trigger ${isOpen ? 'open' : ''} ${className}`}
        onClick={() => !disabled && setIsOpen(prev => !prev)}
      >
        <span className="selah-picker-trigger-inner">
          <CalendarIcon size={14} className="selah-picker-icon" />
          <span className={`selah-select-value ${!displayText ? 'placeholder' : ''}`} style={{ fontVariantNumeric: 'tabular-nums' }}>
            {displayText || placeholder}
          </span>
        </span>
        {clearable && value && !disabled ? (
          <span
            role="button"
            tabIndex={0}
            className="selah-picker-clear"
            aria-label="Clear date"
            onClick={e => {
              e.stopPropagation()
              onChange('')
            }}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation()
                onChange('')
              }
            }}
          >
            <X size={12} />
          </span>
        ) : null}
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={popoverRef}
            className="selah-popover-surface selah-date-popover"
            role="dialog"
            aria-label="Choose date"
            style={{
              position: 'fixed',
              top: coords.openUp ? undefined : coords.top,
              bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
              left: coords.left,
              width: 264,
              zIndex: 2200
            }}
          >
            <div className="selah-date-header">
              <button type="button" className="selah-date-nav-btn" onClick={goPrevMonth} aria-label="Previous month">
                <ChevronLeft size={15} />
              </button>
              <span className="selah-date-month-label">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </span>
              <button type="button" className="selah-date-nav-btn" onClick={goNextMonth} aria-label="Next month">
                <ChevronRight size={15} />
              </button>
            </div>

            <div className="selah-date-weekdays">
              {WEEKDAYS.map(w => (
                <span key={w} className="selah-date-weekday">
                  {w}
                </span>
              ))}
            </div>

            <div className="selah-date-grid">
              {cells.map(cell => {
                if (cell.day === null) {
                  return <span key={cell.key} className="selah-date-empty" />
                }
                const isSelected = cell.key === value
                const isToday = cell.key === todayKey
                return (
                  <button
                    key={cell.key}
                    type="button"
                    disabled={cell.disabled}
                    className={`selah-date-day ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}`}
                    onClick={() => {
                      onChange(cell.key)
                      setIsOpen(false)
                    }}
                  >
                    {cell.day}
                  </button>
                )
              })}
            </div>

            <div className="selah-picker-footer">
              <button
                type="button"
                className="selah-picker-footer-btn"
                onClick={() => {
                  onChange(todayKey)
                  setIsOpen(false)
                }}
              >
                Today
              </button>
              {clearable && (
                <button
                  type="button"
                  className="selah-picker-footer-btn"
                  onClick={() => {
                    onChange('')
                    setIsOpen(false)
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
