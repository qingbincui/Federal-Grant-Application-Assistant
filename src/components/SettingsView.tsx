'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSettingsStore } from '@/store/settingsStore'

interface SourcesStatus {
  federalRegister: boolean
  sam: boolean
  grants: boolean
}

const ENV_HINT = 'For local development, add the variable to .env.local. Never commit .env.local or share the key.'

export function SettingsView() {
  const [sources, setSources] = useState<SourcesStatus | null>(null)
  const [sourcesError, setSourcesError] = useState<string | null>(null)

  const {
    clientAiKey,
    clientAiKeyEnabled = false,
    setClientAiKey,
    setClientAiKeyEnabled,
  } = useSettingsStore()

  useEffect(() => {
    let done = false
    fetch('/api/settings/sources')
      .then((r) => r.json())
      .then((d) => {
        if (!done) setSources(d as SourcesStatus)
      })
      .catch((e) => {
        if (!done) setSourcesError(e instanceof Error ? e.message : 'Failed to load')
      })
    return () => { done = true }
  }, [])

  return (
    <div style={styles.layout}>
      <header style={styles.header}>
        <Link href="/" style={styles.backLink}>← My Projects</Link>
        <h1 style={styles.title}>Settings</h1>
      </header>

      <main style={styles.main}>
        {/* Search sources */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Search sources</h2>
          <p style={styles.hint}>Federal Register works without any keys. SAM.gov and Grants.gov require server environment variables.</p>

          {sourcesError && (
            <p style={styles.error}>Could not load source status: {sourcesError}</p>
          )}

          {sources && (
            <ul style={styles.sourceList}>
              <li style={styles.sourceItem}>
                <span style={styles.sourceName}>Federal Register</span>
                <span style={styles.badgeOn}>Always on</span>
                <p style={styles.sourceDesc}>No API key required.</p>
              </li>
              <li style={styles.sourceItem}>
                <span style={styles.sourceName}>SAM.gov</span>
                {sources.sam ? (
                  <span style={styles.badgeOn}>Enabled</span>
                ) : (
                  <span style={styles.badgeOff}>Not configured</span>
                )}
                {!sources.sam && (
                  <>
                    <p style={styles.sourceDesc}>Requires server env <code style={styles.code}>SAM_API_KEY</code>.</p>
                    <p style={styles.envHint}>{ENV_HINT}</p>
                  </>
                )}
              </li>
              <li style={styles.sourceItem}>
                <span style={styles.sourceName}>Grants.gov</span>
                {sources.grants ? (
                  <span style={styles.badgeOn}>Enabled</span>
                ) : (
                  <span style={styles.badgeOff}>Not configured</span>
                )}
                {!sources.grants && (
                  <>
                    <p style={styles.sourceDesc}>Requires server env <code style={styles.code}>GRANTS_API_KEY</code>.</p>
                    <p style={styles.envHint}>{ENV_HINT}</p>
                  </>
                )}
              </li>
            </ul>
          )}

          {!sources && !sourcesError && (
            <p style={styles.loading}>Loading source status…</p>
          )}
        </section>

        {/* Client-only AI key (feature-flagged off by default) */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Client-only AI key</h2>
          <label style={styles.checkLabel}>
            <input
              type="checkbox"
              checked={clientAiKeyEnabled}
              onChange={(e) => setClientAiKeyEnabled(e.target.checked)}
              style={styles.checkbox}
            />
            Enable client-only AI key
          </label>
          {clientAiKeyEnabled && (
            <>
              <p style={styles.warning}>Stored locally; don&apos;t use on shared computers.</p>
              <input
                type="password"
                value={clientAiKey ?? ''}
                onChange={(e) => setClientAiKey(e.target.value || undefined)}
                placeholder="Optional API key (stored in this browser only)"
                style={styles.input}
                autoComplete="off"
              />
            </>
          )}
        </section>
      </main>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  layout: { maxWidth: 560, margin: '0 auto', padding: '2rem 1.5rem' },
  header: { marginBottom: '1.5rem' },
  backLink: { display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem' },
  title: { fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 700, margin: 0 },
  main: {},
  section: { marginBottom: '2rem' },
  sectionTitle: { fontSize: '1rem', fontWeight: 600, margin: '0 0 0.5rem' },
  hint: { fontSize: '0.9rem', color: 'var(--color-text-muted)', margin: '0 0 0.75rem' },
  error: { color: 'var(--color-danger)', fontSize: '0.9rem', margin: '0 0 0.5rem' },
  loading: { color: 'var(--color-text-muted)', fontSize: '0.9rem', margin: 0 },
  sourceList: { listStyle: 'none', margin: 0, padding: 0 },
  sourceItem: {
    padding: '0.75rem 0',
    borderBottom: '1px solid var(--color-border)',
  },
  sourceName: { fontWeight: 600, marginRight: '0.5rem' },
  sourceDesc: { margin: '0.25rem 0 0', fontSize: '0.9rem', color: 'var(--color-text-muted)' },
  envHint: { margin: '0.35rem 0 0', fontSize: '0.85rem', color: 'var(--color-text-muted)', fontStyle: 'italic' },
  code: { fontFamily: 'monospace', fontSize: '0.85em', background: 'var(--color-surface)', padding: '0.1em 0.35em', borderRadius: 4 },
  badgeOn: { fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-accent)', marginLeft: '0.5rem' },
  badgeOff: { fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)', marginLeft: '0.5rem' },
  checkLabel: { display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.95rem', marginBottom: '0.5rem' },
  checkbox: { width: 18, height: 18 },
  warning: { fontSize: '0.85rem', color: 'var(--color-text-muted)', margin: '0 0 0.5rem' },
  input: { width: '100%', maxWidth: 360, padding: '0.5rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontFamily: 'inherit' },
}
