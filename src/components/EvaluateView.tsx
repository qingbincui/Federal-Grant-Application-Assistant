'use client'

import { use, useEffect, useState } from 'react'
import Link from 'next/link'
import { useProjectStore } from '@/store/projectStore'
import { evaluateProject } from '@/lib/scoring/evaluateProject'
import { downloadDocx } from '@/lib/export/buildDocx'
import { toast } from '@/store/toastStore'
import { trackEvent } from '@/lib/analytics'
import type { Project, EvaluationResult } from '@/types/schemas'

export function EvaluateView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const project = useProjectStore((s) => (id ? s.projects.find((p) => p.id === id) : undefined))
  const updateProject = useProjectStore((s) => s.updateProject)
  const [evalResult, setEvalResult] = useState<EvaluationResult | null>(null)

  useEffect(() => {
    if (!id || !project) return
    const result = evaluateProject(project)
    setEvalResult(result)
    if (project.evaluation?.matchScore !== result.matchScore) {
      updateProject(id, { evaluation: result })
      toast.success('Evaluation saved')
      trackEvent('evaluation_saved', { projectId: id })
    }
  }, [id, project, updateProject])

  if (!id || !project) {
    return (
      <div style={styles.layout}>
        <p style={styles.error}>Project not found.</p>
        <Link href="/">← My Projects</Link>
      </div>
    )
  }

  const e = evalResult
  if (!e) {
    return (
      <div style={styles.layout}>
        <div style={styles.loading}>
          <div style={styles.spinner} />
          <p>Running evaluation…</p>
        </div>
      </div>
    )
  }

  const passCount = e.complianceChecks.filter((c) => c.pass).length
  const failCount = e.complianceChecks.length - passCount

  return (
    <div style={styles.wrapper}>
      <header style={styles.header}>
        <Link href="/" style={styles.backLink}>← My Projects</Link>
        <Link href={`/projects/${id}/build`} style={styles.buildLink}>
          ← Back to Builder
        </Link>
        <h1 style={styles.title}>Evaluation</h1>
        <p style={styles.subtitle}>{project.name}</p>
        <p style={styles.lastSaved}>Last saved: {new Date(project.updatedAt).toLocaleString()}</p>
      </header>

      <main style={styles.main}>
        {/* Big score + top reasons */}
        <section style={styles.scoreSection}>
          <div style={styles.scoreCircle}>
            <span style={styles.scoreNum}>{e.matchScore}</span>
            <span style={styles.scoreLabel}>/ 100</span>
          </div>
          <h2 style={styles.reasonsTitle}>Top reasons</h2>
          <ul style={styles.reasonsList}>
            {e.reasons.slice(0, 5).map((r, i) => (
              <li key={i} style={styles.reasonItem}>{r}</li>
            ))}
          </ul>
        </section>

        {/* Rubric table */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Rubric</h2>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Criterion</th>
                <th style={styles.th}>Weight</th>
                <th style={styles.th}>Score (0–5)</th>
                <th style={styles.th}>Evidence</th>
                <th style={styles.th}>Recommendation</th>
              </tr>
            </thead>
            <tbody>
              {e.rubricScores.map((r, i) => (
                <tr key={i}>
                  <td style={styles.td}>{r.criterion}</td>
                  <td style={styles.td}>{r.weight}%</td>
                  <td style={styles.td}>{r.score0to5}</td>
                  <td style={styles.td}>{r.evidence}</td>
                  <td style={styles.td}>{r.recommendation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Gap list with severity */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Gap analysis</h2>
          {e.gapAnalysis.length === 0 ? (
            <p style={styles.empty}>No major gaps identified.</p>
          ) : (
            <ul style={styles.gapList}>
              {e.gapAnalysis.map((g, i) => (
                <li key={i} style={styles.gapItem}>
                  <span style={{ ...styles.sev, ...styles[`sev_${g.severity}`] }}>{g.severity}</span>
                  <strong>{g.gap}</strong>
                  <p style={styles.gapRec}>{g.recommendation}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Compliance checklist */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Compliance</h2>
          <p style={styles.hint}>{passCount} pass, {failCount} need attention.</p>
          <ul style={styles.compList}>
            {e.complianceChecks.map((c, i) => (
              <li key={i} style={styles.compItem}>
                <span style={c.pass ? styles.pass : styles.fail}>{c.pass ? '✓' : '✗'}</span>
                <span style={styles.compCheck}>{c.check}</span>
                <span style={styles.compDetails}>{c.details}</span>
              </li>
            ))}
          </ul>
        </section>

        <div style={styles.actions}>
          <button
            type="button"
            onClick={async () => {
              try {
                await downloadDocx(project, { evaluation: e })
                toast.success('Export downloaded')
                trackEvent('export_docx', { projectId: id })
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Export failed')
              }
            }}
            style={styles.downloadBtn}
          >
            Download DOCX
          </button>
          <Link href={`/projects/${id}/build`} style={styles.primaryBtn}>
            Back to Builder
          </Link>
        </div>
      </main>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: { minHeight: '100vh', background: 'var(--color-bg)' },
  layout: { maxWidth: 720, margin: '0 auto', padding: '2rem 1.5rem' },
  header: {
    padding: '1rem 1.5rem',
    borderBottom: '1px solid var(--color-border)',
    background: 'var(--color-surface)',
  },
  backLink: { display: 'block', marginBottom: '0.25rem', fontSize: '0.9rem' },
  buildLink: { display: 'block', marginBottom: '0.5rem', fontSize: '0.95rem', fontWeight: 600 },
  title: { fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 700, margin: 0 },
  subtitle: { margin: '0.25rem 0 0', fontSize: '0.95rem', color: 'var(--color-text-muted)' },
  lastSaved: { margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--color-text-muted)' },
  main: { maxWidth: 800, margin: '0 auto', padding: '1.5rem' },
  loading: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', padding: '3rem', color: 'var(--color-text-muted)' },
  spinner: { width: 28, height: 28, border: '2px solid var(--color-border)', borderTopColor: 'var(--color-accent)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' },
  scoreSection: { marginBottom: '2rem', padding: '1.5rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', textAlign: 'center' },
  scoreCircle: { marginBottom: '1rem' },
  scoreNum: { fontSize: '3rem', fontWeight: 700, color: 'var(--color-accent)' },
  scoreLabel: { fontSize: '1.25rem', color: 'var(--color-text-muted)' },
  reasonsTitle: { fontSize: '1rem', fontWeight: 600, margin: '0 0 0.5rem', textAlign: 'left' },
  reasonsList: { listStyle: 'none', margin: 0, padding: 0, textAlign: 'left' },
  reasonItem: { marginBottom: '0.35rem', fontSize: '0.95rem' },
  section: { marginBottom: '2rem' },
  sectionTitle: { fontSize: '1.1rem', fontWeight: 600, margin: '0 0 0.75rem' },
  hint: { margin: '0 0 0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' },
  th: { textAlign: 'left', padding: '0.5rem 0.75rem', borderBottom: '1px solid var(--color-border)', fontWeight: 600 },
  td: { padding: '0.5rem 0.75rem', borderBottom: '1px solid var(--color-border)' },
  empty: { margin: 0, color: 'var(--color-text-muted)', fontSize: '0.95rem' },
  gapList: { listStyle: 'none', margin: 0, padding: 0 },
  gapItem: { marginBottom: '1rem', padding: '0.75rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)' },
  sev: { display: 'inline-block', padding: '0.15rem 0.5rem', marginRight: '0.5rem', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', borderRadius: 4 },
  sev_low: { background: '#e8f4ea', color: '#2d5a34' },
  sev_med: { background: '#fef3e0', color: '#8b5a00' },
  sev_high: { background: '#fae8e8', color: '#9b3b3b' },
  gapRec: { margin: '0.35rem 0 0', fontSize: '0.9rem', color: 'var(--color-text-muted)' },
  compList: { listStyle: 'none', margin: 0, padding: 0 },
  compItem: { display: 'flex', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.5rem' },
  pass: { color: 'var(--color-accent)', fontWeight: 700 },
  fail: { color: 'var(--color-danger)', fontWeight: 700 },
  compCheck: { flex: '0 0 200px', fontWeight: 500 },
  compDetails: { flex: 1, fontSize: '0.9rem', color: 'var(--color-text-muted)' },
  actions: { marginTop: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' },
  downloadBtn: { padding: '0.6rem 1.25rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', fontWeight: 600, borderRadius: 'var(--radius)', cursor: 'pointer' },
  primaryBtn: { display: 'inline-block', padding: '0.6rem 1.25rem', background: 'var(--color-accent)', color: '#fff', fontWeight: 600, borderRadius: 'var(--radius)' },
  error: { color: 'var(--color-danger)', marginBottom: '1rem' },
}
