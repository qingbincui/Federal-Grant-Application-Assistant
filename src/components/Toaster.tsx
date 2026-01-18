'use client'

import { useToastStore } from '@/store/toastStore'

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  const remove = useToastStore((s) => s.remove)

  if (toasts.length === 0) return null

  return (
    <div
      role="region"
      aria-label="Notifications"
      style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        maxWidth: 'min(400px, calc(100vw - 48px))',
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="alert"
          style={{
            ...toastBase,
            ...(t.type === 'success' ? toastSuccess : t.type === 'error' ? toastError : toastInfo),
          }}
        >
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => remove(t.id)}
            aria-label="Dismiss"
            style={dismissBtn}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  )
}

const toastBase: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  padding: '12px 16px',
  borderRadius: 'var(--radius)',
  boxShadow: 'var(--shadow-md)',
  fontSize: '0.95rem',
}
const toastSuccess: React.CSSProperties = { background: 'var(--color-accent-subtle)', color: 'var(--color-accent)', border: '1px solid var(--color-accent)' }
const toastError: React.CSSProperties = { background: 'var(--color-danger-subtle)', color: 'var(--color-danger)', border: '1px solid var(--color-danger)' }
const toastInfo: React.CSSProperties = { background: 'var(--color-surface)', color: 'var(--color-text)', border: '1px solid var(--color-border)' }
const dismissBtn: React.CSSProperties = { background: 'none', border: 'none', fontSize: '1.25rem', lineHeight: 1, padding: '0 0 2px', opacity: 0.7, cursor: 'pointer' }
