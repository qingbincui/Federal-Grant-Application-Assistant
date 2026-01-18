'use client'

import React from 'react'

interface Props {
  children: React.ReactNode
  fallback?: React.ReactNode
  onRetry?: () => void
}

interface State {
  error: Error | null
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      // eslint-disable-next-line no-console
      console.error('ErrorBoundary caught:', error, info.componentStack)
    }
  }

  render() {
    if (this.state.error) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div style={styles.wrap}>
          <div style={styles.card}>
            <h2 style={styles.title}>Something went wrong</h2>
            <p style={styles.msg}>{this.state.error.message || 'An unexpected error occurred.'}</p>
            <div style={styles.actions}>
              <button
                type="button"
                onClick={() => { this.props.onRetry?.(); this.setState({ error: null }) }}
                style={styles.btn}
              >
                Try again
              </button>
              <button
                type="button"
                onClick={() => this.setState({ error: null })}
                style={styles.btnSecondary}
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

const styles: Record<string, React.CSSProperties> = {
  wrap: { padding: '2rem 1.5rem', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', minHeight: 200 },
  card: { maxWidth: 420, padding: '1.5rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)' },
  title: { margin: '0 0 0.5rem', fontSize: '1.1rem', fontWeight: 600, color: 'var(--color-text)' },
  msg: { margin: '0 0 1rem', fontSize: '0.95rem', color: 'var(--color-text-muted)' },
  actions: { display: 'flex', gap: '0.75rem', flexWrap: 'wrap' },
  btn: { padding: '0.5rem 1rem', background: 'var(--color-accent)', color: '#fff', border: 'none', borderRadius: 'var(--radius)', fontWeight: 600, cursor: 'pointer' },
  btnSecondary: { padding: '0.5rem 1rem', background: 'transparent', color: 'var(--color-text)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', cursor: 'pointer' },
}
