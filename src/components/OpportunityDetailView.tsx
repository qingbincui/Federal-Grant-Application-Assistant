'use client'

import { use, useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useProjectStore } from '@/store/projectStore'
import type { OpportunityDetail, FundingSource } from '@/types/schemas'

const SOURCES: FundingSource[] = ['grants_gov', 'sam_gov', 'federal_register']

function sourceLabel(s: FundingSource): string {
  switch (s) {
    case 'grants_gov':
      return 'Grants.gov'
    case 'sam_gov':
      return 'SAM.gov'
    case 'federal_register':
      return 'Federal Register'
    default:
      return s
  }
}

export function OpportunityDetailView({
  params,
}: {
  params: Promise<{ source: string; id: string }>
}) {
  const resolved = use(params)
  const source = resolved?.source as FundingSource | undefined
  const id = resolved?.id
  const router = useRouter()
  const { projects, createProject, setSelectedOpportunity, saveNofoText } = useProjectStore()

  const [detail, setDetail] = useState<OpportunityDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nofoText, setNofoText] = useState('')
  const [projectChoice, setProjectChoice] = useState<'new' | string>('new')
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    if (!source || !id) return
    if (!SOURCES.includes(source)) {
      setError('Invalid source')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    fetch(`/api/opportunity?source=${encodeURIComponent(source)}&id=${encodeURIComponent(id)}`)
      .then((r) => {
        if (!r.ok) throw new Error(r.status === 404 ? 'Not found' : `Error ${r.status}`)
        return r.json()
      })
      .then((d) => {
        setDetail(d as OpportunityDetail)
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [source, id])

  const handleStartApplication = () => {
    if (!source || !id || !SOURCES.includes(source)) return
    setStarting(true)
    let projectId: string
    if (projectChoice === 'new' && detail) {
      const name = `Application: ${detail.title.slice(0, 50)}${detail.title.length > 50 ? '…' : ''}`
      const p = createProject(name)
      projectId = p.id
    } else if (projectChoice !== 'new') {
      projectId = projectChoice
    } else {
      setStarting(false)
      return
    }
    setSelectedOpportunity(projectId, { source, id })
    if (nofoText.trim()) {
      saveNofoText(projectId, nofoText.trim())
    }
    router.push(`/projects/${projectId}/build`)
  }

  if (loading) {
    return (
      <div style={styles.layout}>
        <div style={styles.loading}>
          <div style={styles.spinner} />
          <p>Loading opportunity…</p>
        </div>
      </div>
    )
  }

  if (error || !detail) {
    return (
      <div style={styles.layout}>
        <p style={styles.error}>{error ?? 'Opportunity not found.'}</p>
        <Link href="/search" style={styles.link}>
          ← Back to Search
        </Link>
      </div>
    )
  }

  const hasRequirements =
    (detail.attachmentsChecklist?.length ?? 0) > 0 ||
    !!detail.eligibility?.notes
  const hasEval = (detail.evaluationCriteria?.length ?? 0) > 0

  return (
    <div style={styles.layout}>
      <header style={styles.header}>
        <Link href="/search" style={styles.backLink}>
          ← Search
        </Link>
        <h1 style={styles.title}>{detail.title}</h1>
        <p style={styles.agency}>{detail.agency}</p>
        <div style={styles.meta}>
          <span>Posted {detail.postedDate || '—'}</span>
          {detail.closeDate && (
            <>
              <span style={styles.metaSep}>·</span>
              <span>Closes {detail.closeDate}</span>
            </>
          )}
          <span style={styles.metaSep}>·</span>
          <span>{sourceLabel(detail.source)}</span>
        </div>
        <a
          href={detail.url}
          target="_blank"
          rel="noopener noreferrer"
          style={styles.extLink}
        >
          View on {sourceLabel(detail.source)} →
        </a>
      </header>

      <main style={styles.main}>
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Requirements</h2>
          {hasRequirements ? (
            <div style={styles.requirements}>
              {detail.eligibility?.notes && (
                <p style={styles.requirementsNotes}>{detail.eligibility.notes}</p>
              )}
              {detail.attachmentsChecklist?.length ? (
                <ul style={styles.checklist}>
                  {detail.attachmentsChecklist.map((a, i) => (
                    <li key={i} style={styles.checklistItem}>
                      {a.name}
                      {a.required && <span style={styles.req}> required</span>}
                      {a.notes && ` — ${a.notes}`}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : (
            <p style={styles.empty}>No requirements specified.</p>
          )}
        </section>

        {hasEval && (
          <section style={styles.section}>
            <h2 style={styles.sectionTitle}>Evaluation Criteria</h2>
            <ul style={styles.evalList}>
              {detail.evaluationCriteria!.map((c, i) => (
                <li key={i} style={styles.evalItem}>
                  <strong>{c.name}</strong>
                  {c.weight != null && (
                    <span style={styles.evalWeight}> ({c.weight}%)</span>
                  )}
                  {c.description && (
                    <p style={styles.evalDesc}>{c.description}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Paste NOFO text</h2>
          <p style={styles.hint}>
            Paste the full NOFO or key sections. This will be saved to the
            project when you Start Application.
          </p>
          <textarea
            value={nofoText}
            onChange={(e) => setNofoText(e.target.value)}
            placeholder="Paste NOFO text here…"
            rows={10}
            style={styles.textarea}
          />
        </section>

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Start Application</h2>
          <div style={styles.startRow}>
            <label style={styles.label}>Project</label>
            <select
              value={projectChoice}
              onChange={(e) => setProjectChoice(e.target.value)}
              style={styles.select}
            >
              <option value="new">
                New: Application: {detail.title.slice(0, 40)}…
              </option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleStartApplication}
            disabled={starting}
            style={styles.startBtn}
          >
            {starting ? 'Starting…' : 'Start Application'}
          </button>
          <p style={styles.startHint}>
            Creates or uses the selected project, sets this opportunity, saves
            any pasted NOFO text, and opens the application builder.
          </p>
        </section>
      </main>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  layout: {
    maxWidth: 720,
    margin: '0 auto',
    padding: '2rem 1.5rem',
  },
  header: {
    marginBottom: '2rem',
  },
  backLink: {
    display: 'inline-block',
    marginBottom: '0.75rem',
    fontSize: '0.9rem',
  },
  title: {
    fontFamily: 'var(--font-serif)',
    fontSize: '1.5rem',
    fontWeight: 700,
    margin: 0,
    lineHeight: 1.3,
  },
  agency: {
    margin: '0.35rem 0 0',
    color: 'var(--color-text-muted)',
    fontSize: '1rem',
  },
  meta: {
    margin: '0.25rem 0 0',
    fontSize: '0.9rem',
    color: 'var(--color-text-muted)',
  },
  metaSep: {
    margin: '0 0.35rem',
  },
  extLink: {
    display: 'inline-block',
    marginTop: '0.75rem',
    fontSize: '0.9rem',
  },
  main: {},
  section: {
    marginBottom: '2rem',
  },
  sectionTitle: {
    fontSize: '1rem',
    fontWeight: 600,
    margin: '0 0 0.5rem',
    color: 'var(--color-text)',
  },
  requirements: {},
  requirementsNotes: {
    margin: '0 0 0.5rem',
    fontSize: '0.95rem',
    lineHeight: 1.5,
  },
  checklist: {
    margin: 0,
    paddingLeft: '1.25rem',
  },
  checklistItem: {
    marginBottom: '0.25rem',
    fontSize: '0.9rem',
  },
  req: {
    color: 'var(--color-accent)',
    fontSize: '0.85rem',
  },
  empty: {
    margin: 0,
    color: 'var(--color-text-muted)',
    fontSize: '0.9rem',
  },
  evalList: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  evalItem: {
    marginBottom: '0.75rem',
  },
  evalWeight: {
    color: 'var(--color-text-muted)',
    fontWeight: 500,
  },
  evalDesc: {
    margin: '0.25rem 0 0',
    fontSize: '0.9rem',
    color: 'var(--color-text-muted)',
    lineHeight: 1.4,
  },
  hint: {
    margin: '0 0 0.5rem',
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
  },
  textarea: {
    width: '100%',
    minHeight: 180,
    padding: '0.75rem',
    fontFamily: 'inherit',
    fontSize: '0.9rem',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    resize: 'vertical',
  },
  startRow: {
    marginBottom: '0.75rem',
  },
  label: {
    display: 'block',
    fontSize: '0.85rem',
    fontWeight: 600,
    marginBottom: '0.35rem',
  },
  select: {
    width: '100%',
    maxWidth: 360,
    padding: '0.5rem 0.75rem',
    fontFamily: 'inherit',
    fontSize: '0.95rem',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
  },
  startBtn: {
    padding: '0.6rem 1.25rem',
    borderRadius: 'var(--radius)',
    border: 'none',
    background: 'var(--color-accent)',
    color: '#fff',
    fontWeight: 600,
    fontSize: '1rem',
  },
  startHint: {
    margin: '0.5rem 0 0',
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
  },
  loading: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '3rem 1rem',
    color: 'var(--color-text-muted)',
  },
  spinner: {
    width: 24,
    height: 24,
    border: '2px solid var(--color-border)',
    borderTopColor: 'var(--color-accent)',
    borderRadius: '50%',
    animation: 'spin 0.7s linear infinite',
  },
  error: {
    color: 'var(--color-danger)',
    marginBottom: '1rem',
  },
  link: {
    fontSize: '0.95rem',
  },
}
