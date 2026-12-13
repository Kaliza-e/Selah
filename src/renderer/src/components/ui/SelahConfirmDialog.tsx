import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, X } from 'lucide-react'

interface SelahConfirmDialogProps {
  isOpen: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function SelahConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel
}: SelahConfirmDialogProps) {
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen, onCancel])

  if (!isOpen) return null

  return createPortal(
    <div className="modal-overlay" onClick={onCancel} style={{ zIndex: 2500 }}>
      <div
        className="modal-content selah-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="selah-confirm-title"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: 420 }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {destructive && <AlertTriangle size={16} color="var(--status-error)" />}
            <h3 id="selah-confirm-title" className="modal-title">
              {title}
            </h3>
          </div>
          <button type="button" className="win-btn" onClick={onCancel} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ fontSize: 'var(--text-body)', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            {message}
          </p>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${destructive ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            autoFocus
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
