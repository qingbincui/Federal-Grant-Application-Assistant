'use client'

import { useState, useCallback } from 'react'
import Link from 'next/link'
import type { SourceToggles, AssistanceType } from '@/search/types'
import type { OpportunitySummary } from '@/types/schemas'
import { withAssistanceType } from '@/search/types'
import { toast } from '@/store/toastStore'
import { trackEvent } from '@/lib/analytics'

const DEFAULT_SOURCES: SourceToggles = {
  grantsGov: true,
  samGov: true,
  federalRegister: true,
}

function sourceLabel(key: keyof SourceToggles): string {
  switch (key) {
    case 'grantsGov':
      return 'Grants.gov'
    case 'samGov':
      return 'SAM.gov'
    case 'federalRegister':
      return 'Federal Register'
    default:
      return key
  }
}

function sourceBadgeClass(source: OpportunitySummary['source']): string {
  switch (source) {
    case 'grants_gov':
      return 'badge-grants'
    case 'sam_gov':
      return 'badge-sam'
    case 'federal_register':
      return 'badge-fr'
    default:
      return 'badge-default'
  }
}

function sourceBadgeText(source: OpportunitySummary['source']): string {
  switch (source) {
    case 'grants_gov':
      return 'Grants.gov'
    case 'sam_gov':
      return 'SAM.gov'
    case 'federal_register':
      return 'Federal Register'
    default:
      return source
  }
}

export function Search() {
  const [keywords, setKeywords] = useState('')
  const [agency, setAgency] = useState('')
  const [dueDateFrom, setDueDateFrom] = useState('')
  const [dueDateTo, setDueDateTo] = useState('')
  const [assistanceType, setAssistanceType] = useState<AssistanceType>('')
  const [location, setLocation] = useState('')
  const [sources, setSources] = useState<SourceToggles>(DEFAULT_SOURCES)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const [results, setResults] = useState<OpportunitySummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | undefined>(undefined)
  const [sourceErrors, setSourceErrors] = useState<{
    grantsGov?: string
    samGov?: string
    federalRegister?: string
  }>({})
  const [loading, setLoading] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)

  const buildBody = useCallback(
    (sourceOverrides?: SourceToggles) => ({
      query: keywords.trim() || '',
      filters: {
        agency: agency.trim() || undefined,
        dueDateFrom: dueDateFrom.trim() || undefined,
        dueDateTo: dueDateTo.trim() || undefined,
        assistanceType: assistanceType || undefined,
        location: location.trim() || undefined,
        sources: sourceOverrides ?? sources,
      },
    }),
    [keywords, agency, dueDateFrom, dueDateTo, assistanceType, location, sources]
  )

  const doSearch = useCallback(
    async (reset: boolean, overrideSources?: SourceToggles) => {
      const body = buildBody(overrideSources)
      if (reset) {
        setResults([])
        setNextCursor(undefined)
        setSourceErrors({})
      }
      setLoading(true)
      setHasSearched(true)
      try {
        const res = await fetch('/api/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...body,
            cursor: reset ? undefined : nextCursor,
          }),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          const msg = (err as { error?: string }).error ?? 'Search failed'
          setSourceErrors({ federalRegister: msg })
          toast.error(msg)
          return
        }
        const data = (await res.json()) as {
          results: OpportunitySummary[]
          nextCursor?: string
          sourceErrors?: { grantsGov?: string; samGov?: string; federalRegister?: string }
        }
        setResults((r) => (reset ? data.results : [...r, ...data.results]))
        setNextCursor(data.nextCursor)
        setSourceErrors(data.sourceErrors ?? {})
        if (reset && data.results.length > 0) trackEvent('search', { resultCount: data.results.length })
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Search failed'
        toast.error(msg)
        setSourceErrors({ federalRegister: msg })
      } finally {
        setLoading(false)
      }
    },
    [buildBody, nextCursor]
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    doSearch(true)
  }

  const handleSourceToggle = (key: keyof SourceToggles) => {
    const next: SourceToggles = { ...sources, [key]: !sources[key] }
    setSources(next)
    doSearch(true, next)
  }

  const showLoadMore = !loading && nextCursor != null && results.length > 0
  const hasSourceErrors = Object.keys(sourceErrors).some((k) => sourceErrors[k as keyof typeof sourceErrors])

  return (
    <div style={styles.layout}>
      <header style={styles.header}>
        <nav style={styles.nav}>
          <Link href="/">My Projects</Link>
          <span style={styles.navSep}>·</span>
          <span style={styles.navActive}>Search</span>
          <span style={styles.navSep}>·</span>
          <Link href="/settings">Settings</Link>
        </nav>
        <h1 style={styles.title}>Search opportunities</h1>
      </header>

      <div style={styles.body}>
        <aside
          style={{
            ...styles.sidebar,
            ...(sidebarCollapsed ? styles.sidebarCollapsed : {}),
          }}
        >
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            style={styles.sidebarToggle}
            aria-expanded={!sidebarCollapsed}
          >
            <span>Filters</span>
            <span style={styles.chevron}>
              {sidebarCollapsed ? '▶' : '▼'}
            </span>
          </button>
          {!sidebarCollapsed && (
            <div style={styles.sidebarContent}>
              <p style={styles.sidebarLabel}>Sources</p>
              {(Object.keys(sources) as (keyof SourceToggles)[]).map((key) => (
                <label key={key} style={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={sources[key]}
                    onChange={() => handleSourceToggle(key)}
                  />
                  {sourceLabel(key)}
                  {sourceErrors[key] && (
                    <span style={styles.sourceErr} title={sourceErrors[key]}>
                      (not configured)
                    </span>
                  )}
                </label>
              ))}
            </div>
          )}
        </aside>

        <main style={styles.main}>
          {hasSourceErrors && (
            <div style={styles.sourceErrorsBanner}>
              {sourceErrors.grantsGov && (
                <span>Grants.gov: {sourceErrors.grantsGov}. </span>
              )}
              {sourceErrors.samGov && (
                <span>SAM.gov: {sourceErrors.samGov}. </span>
              )}
              {sourceErrors.federalRegister && (
                <span>Federal Register: {sourceErrors.federalRegister}. </span>
              )}
              Other sources still return results.
            </div>
          )}

          <form onSubmit={handleSubmit} style={styles.form} aria-label="Search opportunities">
            <div style={styles.formRow}>
              <input
                id="search-keywords"
                type="text"
                placeholder="Keywords"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                style={styles.input}
                aria-label="Keywords"
              />
              <input
                id="search-agency"
                type="text"
                placeholder="Agency"
                value={agency}
                onChange={(e) => setAgency(e.target.value)}
                style={styles.input}
                aria-label="Agency"
              />
            </div>
            <div style={styles.formRow}>
              <input
                type="date"
                placeholder="Due from"
                value={dueDateFrom}
                onChange={(e) => setDueDateFrom(e.target.value)}
                style={styles.input}
                aria-label="Due date from"
              />
              <input
                type="date"
                placeholder="Due to"
                value={dueDateTo}
                onChange={(e) => setDueDateTo(e.target.value)}
                style={styles.input}
                aria-label="Due date to"
              />
              <select
                value={assistanceType}
                onChange={(e) =>
                  setAssistanceType(withAssistanceType(e.target.value))
                }
                style={styles.select}
                aria-label="Assistance type"
              >
                <option value="">Assistance: any</option>
                <option value="grant">Grant</option>
                <option value="contract">Contract</option>
                <option value="reg notice">Reg notice</option>
              </select>
              <input
                type="text"
                placeholder="Location (optional)"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                style={styles.input}
                aria-label="Location (optional)"
              />
            </div>
            <div style={styles.formRow}>
              <button type="submit" style={styles.searchBtn} disabled={loading} aria-busy={loading}>
                {loading && !results.length ? 'Searching…' : 'Search'}
              </button>
            </div>
          </form>

          {loading && !results.length && (
            <div style={styles.skeletonWrap} aria-busy="true" aria-label="Loading results">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} style={styles.skeletonCard}>
                  <div style={styles.skeletonLine} />
                  <div style={{ ...styles.skeletonLine, width: '70%' }} />
                  <div style={{ ...styles.skeletonLine, width: '90%', marginTop: 8 }} />
                  <div style={{ ...styles.skeletonLine, width: '50%', marginTop: 4 }} />
                </div>
              ))}
              <p style={styles.skeletonHint}>Searching…</p>
            </div>
          )}

          {!loading && hasSearched && results.length === 0 && (
            <div style={styles.empty}>
              <p style={styles.emptyTitle}>No opportunities found</p>
              <p style={styles.emptyHint}>
                Try different keywords, broaden filters, or turn on more sources
                in the sidebar. Federal Register works without API keys.
              </p>
            </div>
          )}

          {results.length > 0 && (
            <>
              <ul style={styles.list}>
                {results.map((o) => (
                  <li key={`${o.source}-${o.id}`} style={styles.card}>
                    <div style={styles.cardHeader}>
                      <span
                        className={sourceBadgeClass(o.source)}
                        style={styles.badge}
                      >
                        {sourceBadgeText(o.source)}
                      </span>
                      <span style={styles.cardAgency}>{o.agency}</span>
                    </div>
                    <h3 style={styles.cardTitle}>
                      <Link
                        href={`/opportunity/${o.source}/${o.id}`}
                        className="card-title-link"
                        style={styles.cardTitleLink}
                      >
                        {o.title}
                      </Link>
                    </h3>
                    <p style={styles.cardSnippet}>
                      {o.summary ?? 'No summary.'}
                    </p>
                    <div style={styles.cardMeta}>
                      <span>Posted {o.postedDate || '—'}</span>
                      {o.closeDate && (
                        <>
                          <span style={styles.metaSep}>·</span>
                          <span>Closes {o.closeDate}</span>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {loading && results.length > 0 && (
                <div style={styles.loadingMore}>
                  <div style={styles.spinner} />
                  <span>Loading more…</span>
                </div>
              )}
              {showLoadMore && (
                <div style={styles.loadMoreWrap}>
                  <button
                    type="button"
                    onClick={() => doSearch(false)}
                    style={styles.loadMoreBtn}
                    disabled={loading}
                  >
                    Load 30 more
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  layout: {
    minHeight: '100vh',
    background: 'var(--color-bg)',
  },
  header: {
    padding: '1.25rem 1.5rem',
    borderBottom: '1px solid var(--color-border)',
    background: 'var(--color-surface)',
  },
  nav: {
    fontSize: '0.9rem',
    marginBottom: '0.5rem',
  },
  navSep: {
    margin: '0 0.5rem',
    color: 'var(--color-text-muted)',
  },
  navActive: {
    color: 'var(--color-text-muted)',
    fontWeight: 600,
  },
  title: {
    fontFamily: 'var(--font-serif)',
    fontSize: '1.5rem',
    fontWeight: 700,
    margin: 0,
  },
  body: {
    display: 'flex',
    gap: 0,
  },
  sidebar: {
    width: 200,
    flexShrink: 0,
    borderRight: '1px solid var(--color-border)',
    background: 'var(--color-surface)',
    padding: '1rem 0',
  },
  sidebarCollapsed: {
    width: 52,
    padding: '1rem 0.5rem',
  },
  sidebarToggle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    padding: '0.5rem 0.75rem',
    border: 'none',
    background: 'none',
    fontSize: '0.95rem',
    fontWeight: 600,
    cursor: 'pointer',
    color: 'var(--color-text)',
  },
  chevron: {
    fontSize: '0.7rem',
    color: 'var(--color-text-muted)',
  },
  sidebarContent: {
    padding: '0.5rem 0.75rem 0',
  },
  sidebarLabel: {
    fontSize: '0.75rem',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    color: 'var(--color-text-muted)',
    margin: '0 0 0.5rem',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.9rem',
    cursor: 'pointer',
    marginBottom: '0.35rem',
    flexWrap: 'wrap',
  },
  sourceErr: {
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
    fontStyle: 'italic',
  },
  sourceErrorsBanner: {
    padding: '0.6rem 0.75rem',
    marginBottom: '1rem',
    background: 'var(--color-accent-subtle)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    fontSize: '0.85rem',
    color: 'var(--color-text)',
  },
  main: {
    flex: 1,
    minWidth: 0,
    padding: '1.5rem',
    maxWidth: 720,
  },
  form: {
    marginBottom: '1.5rem',
  },
  formRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.75rem',
    marginBottom: '0.75rem',
  },
  input: {
    flex: '1 1 160px',
    minWidth: 0,
    padding: '0.5rem 0.75rem',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
  },
  select: {
    flex: '0 1 auto',
    minWidth: 140,
    padding: '0.5rem 0.75rem',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    background: 'var(--color-surface)',
  },
  searchBtn: {
    padding: '0.5rem 1.25rem',
    borderRadius: 'var(--radius)',
    border: 'none',
    background: 'var(--color-accent)',
    color: '#fff',
    fontWeight: 600,
  },
  loading: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '3rem 1rem',
    color: 'var(--color-text-muted)',
  },
  skeletonWrap: { marginBottom: '1rem' },
  skeletonCard: {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    padding: '1rem 1.25rem',
    marginBottom: '0.75rem',
    boxShadow: 'var(--shadow)',
  },
  skeletonLine: {
    height: 12,
    background: 'var(--color-border)',
    borderRadius: 4,
  },
  skeletonHint: { textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.9rem', marginTop: '0.5rem' },
  loadingMore: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    justifyContent: 'center',
    padding: '1rem',
    color: 'var(--color-text-muted)',
    fontSize: '0.9rem',
  },
  spinner: {
    width: 20,
    height: 20,
    border: '2px solid var(--color-border)',
    borderTopColor: 'var(--color-accent)',
    borderRadius: '50%',
    animation: 'spin 0.7s linear infinite',
  },
  empty: {
    textAlign: 'center',
    padding: '3rem 1rem',
    color: 'var(--color-text-muted)',
  },
  emptyTitle: {
    fontSize: '1.1rem',
    fontWeight: 600,
    color: 'var(--color-text)',
    margin: 0,
  },
  emptyHint: {
    margin: '0.5rem 0 0',
    fontSize: '0.9rem',
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  card: {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    padding: '1rem 1.25rem',
    marginBottom: '0.75rem',
    boxShadow: 'var(--shadow)',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '0.35rem',
  },
  badge: {
    fontSize: '0.7rem',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.03em',
    padding: '0.2rem 0.5rem',
    borderRadius: 4,
  },
  cardAgency: {
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
  },
  cardTitle: {
    fontSize: '1rem',
    fontWeight: 600,
    margin: '0 0 0.35rem',
    lineHeight: 1.3,
  },
  cardTitleLink: {
    color: 'inherit',
    textDecoration: 'none',
  },
  cardSnippet: {
    fontSize: '0.9rem',
    color: 'var(--color-text-muted)',
    margin: '0 0 0.5rem',
    lineHeight: 1.4,
  },
  cardMeta: {
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
  },
  metaSep: {
    margin: '0 0.35rem',
  },
  loadMoreWrap: {
    display: 'flex',
    justifyContent: 'center',
    padding: '1.25rem 0',
  },
  loadMoreBtn: {
    padding: '0.5rem 1.25rem',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--color-accent)',
    background: 'transparent',
    color: 'var(--color-accent)',
    fontWeight: 600,
  },
}
