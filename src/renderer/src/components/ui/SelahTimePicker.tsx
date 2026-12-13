import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Clock, X } from 'lucide-react'

interface SelahTimePickerProps {
  id?: string
  value: string // "HH:mm" (24-hour storage format) or ""
  onChange: (value: string) => void
  use24Hour?: boolean
  placeholder?: string
  disabled?: boolean
  clearable?: boolean
  className?: string
  ariaLabel?: string
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatTimeDisplay(value: string, use24Hour: boolean): string {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return ''
  const [h, m] = value.split(':').map(Number)
  if (use24Hour) return `${pad2(h)}:${pad2(m)}`
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${pad2(m)} ${period}`
}

export function SelahTimePicker({
  id,
  value,
  onChange,
  use24Hour: propUse24Hour,
  placeholder = 'Select time',
  disabled = false,
  clearable = true,
  className = '',
  ariaLabel
}: SelahTimePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [use24Hour, setUse24Hour] = useState<boolean>(Boolean(propUse24Hour))
  const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean }>({
    top: 0,
    left: 0,
    openUp: false
  })

  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (propUse24Hour !== undefined) {
      setUse24Hour(propUse24Hour)
      return
    }
    window.hello11824?.getSetting?.('time_format').then(fmt => {
      if (fmt === '24h') setUse24Hour(true)
      else if (fmt === '12h') setUse24Hour(false)
    }).catch(() => {})
  }, [propUse24Hour])

  const parsed = /^\d{2}:\d{2}$/.test(value) ? value.split(':').map(Number) : [9, 0]
  const currentHour24 = parsed[0]
  const currentMinute = parsed[1]
  const currentPeriod: 'AM' | 'PM' = currentHour24 >= 12 ? 'PM' : 'AM'
  const currentHour12 = currentHour24 % 12 === 0 ? 12 : currentHour24 % 12

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    const popoverH = 264
    const popoverW = 248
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

  const selectHour = (h: number) => {
    let nextH24 = h
    if (!use24Hour) {
      if (currentPeriod === 'AM') {
        nextH24 = h === 12 ? 0 : h
      } else {
        nextH24 = h === 12 ? 12 : h + 12
      }
    }
    onChange(`${pad2(nextH24)}:${pad2(currentMinute)}`)
  }

  const selectMinute = (m: number) => {
    onChange(`${pad2(currentHour24)}:${pad2(m)}`)
  }

  const selectPeriod = (period: 'AM' | 'PM') => {
    let nextH24 = currentHour24
    if (period === 'AM' && currentHour24 >= 12) nextH24 -= 12
    if (period === 'PM' && currentHour24 < 12) nextH24 += 12
    onChange(`${pad2(nextH24)}:${pad2(currentMinute)}`)
  }

  const hours = use24Hour
    ? Array.from({ length: 24 }, (_, i) => i)
    : [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

  const minutes = Array.from({ length: 12 }, (_, i) => i * 5)

  const displayText = formatTimeDisplay(value, use24Hour)

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || placeholder}
        aria-expanded={isOpen}
        className={`selah-select-trigger selah-time-trigger ${isOpen ? 'open' : ''} ${className}`}
        onClick={() => !disabled && setIsOpen(prev => !prev)}
      >
        <span className="selah-picker-trigger-inner">
          <Clock size={14} className="selah-picker-icon" />
          <span className={`selah-select-value ${!displayText ? 'placeholder' : ''}`} style={{ fontVariantNumeric: 'tabular-nums' }}>
            {displayText || placeholder}
          </span>
        </span>
        {clearable && value && !disabled ? (
          <span
            role="button"
            tabIndex={0}
            className="selah-picker-clear"
            aria-label="Clear time"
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
            className="selah-popover-surface selah-time-popover"
            role="dialog"
            aria-label="Choose time"
            style={{
              position: 'fixed',
              top: coords.openUp ? undefined : coords.top,
              bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
              left: coords.left,
              width: 248,
              zIndex: 2200
            }}
          >
            <div className="selah-time-header">
              <span className="selah-time-readout" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {displayText || formatTimeDisplay(`${pad2(currentHour24)}:${pad2(currentMinute)}`, use24Hour)}
              </span>
              <button
                type="button"
                className="selah-time-format-toggle"
                onClick={() => {
                  const next = !use24Hour
                  setUse24Hour(next)
                  window.hello11824?.setSetting?.('time_format', next ? '24h' : '12h')
                }}
              >
                {use24Hour ? '24h' : '12h'}
              </button>
            </div>

            <div className="selah-time-columns">
              <div className="selah-time-col" role="listbox" aria-label="Hours">
                <div className="selah-time-col-label">Hour</div>
                <div className="selah-time-scroll">
                  {hours.map(h => {
                    const active = use24Hour ? h === currentHour24 : h === currentHour12
                    return (
                      <button
                        key={h}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={`selah-time-cell ${active ? 'active' : ''}`}
                        onClick={() => selectHour(h)}
                      >
                        {use24Hour ? pad2(h) : h}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="selah-time-col" role="listbox" aria-label="Minutes">
                <div className="selah-time-col-label">Min</div>
                <div className="selah-time-scroll">
                  {minutes.map(m => {
                    const active = m === currentMinute
                    return (
                      <button
                        key={m}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={`selah-time-cell ${active ? 'active' : ''}`}
                        onClick={() => selectMinute(m)}
                      >
                        {pad2(m)}
                      </button>
                    )
                  })}
                </div>
              </div>

              {!use24Hour && (
                <div className="selah-time-col selah-time-period-col" role="listbox" aria-label="AM or PM">
                  <div className="selah-time-col-label">Period</div>
                  <div className="selah-time-period-stack">
                    {(['AM', 'PM'] as const).map(p => (
                      <button
                        key={p}
                        type="button"
                        role="option"
                        aria-selected={currentPeriod === p}
                        className={`selah-time-cell ${currentPeriod === p ? 'active' : ''}`}
                        onClick={() => selectPeriod(p)}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="selah-picker-footer">
              {clearable ? (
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
              ) : (
                <span />
              )}
              <button
                type="button"
                className="selah-picker-footer-btn primary"
                onClick={() => {
                  if (!value) {
                    onChange(`${pad2(currentHour24)}:${pad2(currentMinute)}`)
                  }
                  setIsOpen(false)
                }}
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
