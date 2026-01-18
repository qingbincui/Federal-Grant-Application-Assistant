'use client'

import { use, useState } from 'react'
import Link from 'next/link'
import { useProjectStore } from '@/store/projectStore'
import { extractRequirements } from '@/lib/nofo/extractRequirements'
import {
  isProfileComplete,
  isRequirementsComplete,
  isNarrativeComplete,
  isAttachmentsNotesComplete,
  sectionsMentionedInNofo,
  NARRATIVE_KEYS,
  NARRATIVE_LABELS,
} from '@/lib/build-wizard'
import { downloadDocx } from '@/lib/export/buildDocx'
import { toast } from '@/store/toastStore'
import { trackEvent } from '@/lib/analytics'
import type {
  ExtractedRequirements,
  ExtractedAttachment,
  ExtractedCriterion,
  ExtractedCompliance,
  ApplicationDraft,
  ProjectProfile,
} from '@/types/schemas'

const STEPS = [
  'Project Profile',
  'Requirements Checklist',
  'Narrative Draft',
  'Attachments Notes',
  'Review Summary',
] as const

function sourceLabel(s: string): string {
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

const emptyExtracted = (): ExtractedRequirements => ({
  attachmentsChecklist: [],
  evaluationCriteria: [],
  complianceChecks: [],
})

// ─── Step 1: Project Profile ─────────────────────────────────────────────────
function StepProfile({
  profile,
  onSave,
}: {
  profile: ProjectProfile
  onSave: (p: Partial<ProjectProfile>) => void
}) {
  const fields: { key: keyof ProjectProfile; label: string }[] = [
    { key: 'mission', label: 'Mission' },
    { key: 'goals', label: 'Goals' },
    { key: 'geography', label: 'Geography' },
    { key: 'targetPopulation', label: 'Target population' },
    { key: 'partners', label: 'Partners' },
    { key: 'budgetRange', label: 'Budget range' },
  ]
  return (
    <div>
      <p style={styles.hint}>Autosave is on. Changes are stored as you type.</p>
      {fields.map(({ key, label }) => (
        <div key={key} style={styles.field}>
          <label htmlFor={`profile-${key}`} style={styles.label}>{label}</label>
          <textarea
            id={`profile-${key}`}
            value={profile[key] ?? ''}
            onChange={(e) => onSave({ [key]: e.target.value })}
            rows={key === 'mission' || key === 'goals' ? 3 : 2}
            placeholder={`Enter ${label.toLowerCase()}…`}
            style={styles.textarea}
          />
        </div>
      ))}
    </div>
  )
}

// ─── Step 2: Requirements Checklist ──────────────────────────────────────────
function StepRequirements({
  ex,
  setExtracted,
  hasNofo,
  extracting,
  onExtract,
}: {
  ex: ExtractedRequirements
  setExtracted: (n: ExtractedRequirements) => void
  hasNofo: boolean
  extracting: boolean
  onExtract: () => void
}) {
  const updateAttachment = (i: number, patch: Partial<ExtractedAttachment>) => {
    const list = [...ex.attachmentsChecklist]
    list[i] = { ...list[i], ...patch }
    setExtracted({ ...ex, attachmentsChecklist: list })
  }
  const updateCriterion = (i: number, patch: Partial<ExtractedCriterion>) => {
    const list = [...ex.evaluationCriteria]
    list[i] = { ...list[i], ...patch }
    setExtracted({ ...ex, evaluationCriteria: list })
  }
  const updateCompliance = (i: number, patch: Partial<ExtractedCompliance>) => {
    const list = [...ex.complianceChecks]
    list[i] = { ...list[i], ...patch }
    setExtracted({ ...ex, complianceChecks: list })
  }
  const completed = (v: boolean | undefined) => v === true

  return (
    <div>
      {hasNofo && !ex.attachmentsChecklist.length && !ex.evaluationCriteria.length && !ex.complianceChecks.length && (
        <div style={styles.extractBlock}>
          <p style={styles.hint}>Extract a checklist from your pasted NOFO, then edit and mark items complete.</p>
          <button type="button" onClick={onExtract} disabled={extracting} style={styles.extractBtn}>
            {extracting ? 'Extracting…' : 'Extract Requirements from NOFO Text'}
          </button>
        </div>
      )}
      <p style={styles.hint}>Mark items when done. Autosave is on.</p>

      <h3 style={styles.subSection}>Attachments</h3>
      <ul style={styles.list}>
        {ex.attachmentsChecklist.map((a, i) => (
          <li key={i} style={styles.checkRow}>
            <input
              type="checkbox"
              checked={completed(a.completed)}
              onChange={(e) => updateAttachment(i, { completed: e.target.checked })}
              title="Mark complete"
              style={styles.doneCheck}
            />
            <input value={a.name} onChange={(e) => updateAttachment(i, { name: e.target.value })} placeholder="Name" style={styles.inp} />
            <label style={styles.smCheck}><input type="checkbox" checked={a.required} onChange={(e) => updateAttachment(i, { required: e.target.checked })} /> Req.</label>
            <button type="button" onClick={() => setExtracted({ ...ex, attachmentsChecklist: ex.attachmentsChecklist.filter((_, j) => j !== i) })} style={styles.del} aria-label="Remove attachment">×</button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setExtracted({ ...ex, attachmentsChecklist: [...ex.attachmentsChecklist, { name: '', required: true }] })} style={styles.addBtn}>+ Add</button>

      <h3 style={styles.subSection}>Evaluation criteria</h3>
      <ul style={styles.list}>
        {ex.evaluationCriteria.map((c, i) => (
          <li key={i} style={styles.checkRow}>
            <input type="checkbox" checked={completed(c.completed)} onChange={(e) => updateCriterion(i, { completed: e.target.checked })} style={styles.doneCheck} />
            <input value={c.name} onChange={(e) => updateCriterion(i, { name: e.target.value })} placeholder="Criterion" style={styles.inp} />
            <input type="number" min={0} max={100} value={c.weight} onChange={(e) => updateCriterion(i, { weight: Number(e.target.value) || 0 })} style={styles.weightInp} aria-label="Weight" />
            <button type="button" onClick={() => setExtracted({ ...ex, evaluationCriteria: ex.evaluationCriteria.filter((_, j) => j !== i) })} style={styles.del} aria-label="Remove criterion">×</button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setExtracted({ ...ex, evaluationCriteria: [...ex.evaluationCriteria, { name: '', weight: 0 }] })} style={styles.addBtn}>+ Add</button>

      <h3 style={styles.subSection}>Compliance</h3>
      <ul style={styles.list}>
        {ex.complianceChecks.map((c, i) => (
          <li key={i} style={styles.checkRow}>
            <input type="checkbox" checked={completed(c.completed)} onChange={(e) => updateCompliance(i, { completed: e.target.checked })} style={styles.doneCheck} />
            <input value={c.check} onChange={(e) => updateCompliance(i, { check: e.target.value })} placeholder="Check" style={styles.inp} />
            <button type="button" onClick={() => setExtracted({ ...ex, complianceChecks: ex.complianceChecks.filter((_, j) => j !== i) })} style={styles.del} aria-label="Remove compliance check">×</button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setExtracted({ ...ex, complianceChecks: [...ex.complianceChecks, { check: '' }] })} style={styles.addBtn}>+ Add</button>
    </div>
  )
}

// ─── Step 3: Narrative Draft ─────────────────────────────────────────────────
function StepNarrative({
  draft,
  onSave,
  mentioned,
}: {
  draft: ApplicationDraft
  onSave: (d: Partial<ApplicationDraft>) => void
  mentioned: Set<keyof ApplicationDraft>
}) {
  return (
    <div>
      <p style={styles.hint}>Sections mentioned in your NOFO are highlighted. Autosave is on.</p>
      {NARRATIVE_KEYS.map((key) => (
        <div key={key} style={styles.field}>
          <label htmlFor={`narrative-${key}`} style={styles.label}>
            {NARRATIVE_LABELS[key]}
            {mentioned.has(key) && <span style={styles.nofoBadge}>Mentioned in NOFO</span>}
          </label>
          <textarea
            id={`narrative-${key}`}
            value={draft[key] ?? ''}
            onChange={(e) => onSave({ [key]: e.target.value })}
            rows={4}
            placeholder={`Enter ${NARRATIVE_LABELS[key].toLowerCase()}…`}
            style={{ ...styles.textarea, ...(mentioned.has(key) ? styles.textareaHighlight : {}) }}
          />
        </div>
      ))}
    </div>
  )
}

// ─── Step 4: Attachments Notes ───────────────────────────────────────────────
function StepAttachmentsNotes({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor="attachments-notes" style={styles.label}>Attachments notes</label>
      <p id="attachments-notes-hint" style={styles.hint}>List the files you will attach (e.g., budget worksheet, letters of support). Autosave is on.</p>
      <textarea
        id="attachments-notes"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={8}
        placeholder="e.g.&#10;- Budget detail (Excel)&#10;- Letters of support (PDF)&#10;- Staff résumés"
        style={styles.textarea}
        aria-describedby="attachments-notes-hint"
      />
    </div>
  )
}

// ─── Step 5: Review Summary ──────────────────────────────────────────────────
function StepReview({ profile, draft, ex }: { profile: ProjectProfile; draft: ApplicationDraft; ex: ExtractedRequirements }) {
  const ac = ex.attachmentsChecklist.filter((a) => a.completed).length
  const at = ex.attachmentsChecklist.length
  const cc = ex.evaluationCriteria.filter((c) => c.completed).length
  const ct = ex.evaluationCriteria.length
  const coc = ex.complianceChecks.filter((c) => c.completed).length
  const cot = ex.complianceChecks.length

  return (
    <div>
      <h3 style={styles.subSection}>Project profile</h3>
      <dl style={styles.dl}>
        {(['mission', 'goals', 'geography', 'targetPopulation', 'partners', 'budgetRange'] as const).map((k) => (
          <div key={k} style={styles.dlRow}>
            <dt style={styles.dt}>{k === 'targetPopulation' ? 'Population' : k.replace(/([A-Z])/g, ' $1').trim()}</dt>
            <dd style={styles.dd}>{(profile[k] ?? '').trim() || '—'}</dd>
          </div>
        ))}
      </dl>
      <h3 style={styles.subSection}>Requirements</h3>
      <p style={styles.reviewP}>Attachments: {ac}/{at} complete. Criteria: {cc}/{ct}. Compliance: {coc}/{cot}.</p>
      <h3 style={styles.subSection}>Narrative sections</h3>
      {NARRATIVE_KEYS.map((k) => (
        <div key={k} style={styles.reviewBlock}>
          <strong>{NARRATIVE_LABELS[k]}</strong>
          <p style={styles.reviewP}>{(draft[k] ?? '').trim() ? `${(draft[k] as string).slice(0, 120)}…` : '—'}</p>
        </div>
      ))}
      <h3 style={styles.subSection}>Attachments notes</h3>
      <p style={styles.reviewP}>{(draft.attachmentsNotes ?? '').trim() || '—'}</p>
    </div>
  )
}

// ─── BuildView ───────────────────────────────────────────────────────────────
export function BuildView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const project = useProjectStore((s) => (id ? s.projects.find((p) => p.id === id) : undefined))
  const updateProject = useProjectStore((s) => s.updateProject)
  const updateProfile = useProjectStore((s) => s.updateProfile)
  const updateDraft = useProjectStore((s) => s.updateDraft)

  const [step, setStep] = useState(0)
  const [extracting, setExtracting] = useState(false)

  if (!id || !project) {
    return (
      <div style={styles.layout}>
        <p style={styles.error}>Project not found.</p>
        <Link href="/">← My Projects</Link>
      </div>
    )
  }

  const opp = project.selectedOpportunity
  const hasNofo = !!project.nofoTextInput?.trim()
  const ex = project.extractedRequirements ?? emptyExtracted()
  const mentioned = sectionsMentionedInNofo(project.nofoTextInput)

  const setExtracted = (next: ExtractedRequirements) => {
    updateProject(id, { extractedRequirements: next })
  }

  const runExtract = () => {
    if (!hasNofo || !project.nofoTextInput) return
    setExtracting(true)
    try {
      setExtracted(extractRequirements(project.nofoTextInput))
      toast.success('Requirements extracted')
      trackEvent('requirements_extracted', { projectId: id })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Extract failed')
    } finally {
      setExtracting(false)
    }
  }

  const compl = [
    isProfileComplete(project.projectProfile),
    isRequirementsComplete(project.extractedRequirements),
    isNarrativeComplete(project.draft),
    isAttachmentsNotesComplete(project.draft),
    true,
  ]

  return (
    <div style={styles.wrapper}>
      <header style={styles.header}>
        <Link href="/" style={styles.backLink}>← My Projects</Link>
        <Link href={`/projects/${id}`} style={styles.backLink}>← {project.name}</Link>
        <h1 style={styles.title}>Build application</h1>
        {opp && <p style={styles.opp}>{sourceLabel(opp.source)} — {opp.id}</p>}
        <p style={styles.lastSaved}>Last saved: {new Date(project.updatedAt).toLocaleString()}</p>
        <Link href={`/projects/${id}/evaluate`} style={styles.evalLink}>Evaluate →</Link>
      </header>

      <div style={styles.wizard}>
        <aside style={styles.sidebar} role="navigation" aria-label="Build steps">
          {STEPS.map((label, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setStep(i)}
              aria-current={step === i ? 'step' : undefined}
              aria-label={`${label}${compl[i] ? ', complete' : ''}${step === i ? ', current' : ''}`}
              style={{ ...styles.stepBtn, ...(step === i ? styles.stepBtnActive : {}) }}
            >
              <span style={{ ...styles.stepIcon, color: compl[i] ? 'var(--color-accent)' : 'var(--color-text-muted)' }}>
                {compl[i] ? '●' : '○'}
              </span>
              <span>{label}</span>
            </button>
          ))}
        </aside>
        <main style={styles.main}>
          {step === 0 && (
            <StepProfile
              profile={project.projectProfile}
              onSave={(p) => updateProfile(id, p)}
            />
          )}
          {step === 1 && (
            <StepRequirements
              ex={ex}
              setExtracted={setExtracted}
              hasNofo={hasNofo}
              extracting={extracting}
              onExtract={runExtract}
            />
          )}
          {step === 2 && (
            <StepNarrative
              draft={project.draft}
              onSave={(d) => updateDraft(id, d)}
              mentioned={mentioned}
            />
          )}
          {step === 3 && (
            <StepAttachmentsNotes
              value={project.draft.attachmentsNotes ?? ''}
              onChange={(v) => updateDraft(id, { attachmentsNotes: v })}
            />
          )}
          {step === 4 && (
            <>
              <StepReview profile={project.projectProfile} draft={project.draft} ex={ex} />
              <div style={styles.reviewActions}>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await downloadDocx(project, { evaluation: project.evaluation })
                      toast.success('Export downloaded')
                      trackEvent('export_docx', { projectId: id })
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : 'Export failed')
                    }
                  }}
                  style={styles.downloadBtn}
                >
                  Download DOCX
                </button>
              </div>
            </>
          )}

          <nav style={styles.stepNav}>
            {step > 0 && (
              <button type="button" onClick={() => setStep(step - 1)} style={styles.navBtn} aria-label="Previous step">
                ← Previous
              </button>
            )}
            <span style={styles.stepCount} aria-live="polite">{step + 1} of {STEPS.length}</span>
            {step < STEPS.length - 1 && (
              <button type="button" onClick={() => setStep(step + 1)} style={styles.navBtn} aria-label="Next step">
                Next →
              </button>
            )}
          </nav>
        </main>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: { minHeight: '100vh', background: 'var(--color-bg)' },
  header: {
    padding: '1rem 1.5rem',
    borderBottom: '1px solid var(--color-border)',
    background: 'var(--color-surface)',
  },
  backLink: { display: 'block', marginBottom: '0.25rem', fontSize: '0.9rem' },
  title: { fontFamily: 'var(--font-serif)', fontSize: '1.25rem', fontWeight: 700, margin: 0 },
  opp: { margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--color-text-muted)' },
  lastSaved: { margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--color-text-muted)' },
  evalLink: { display: 'inline-block', marginTop: '0.5rem', fontSize: '0.9rem', fontWeight: 600 },
  wizard: { display: 'flex', minHeight: 'calc(100vh - 120px)' },
  sidebar: {
    width: 220,
    flexShrink: 0,
    borderRight: '1px solid var(--color-border)',
    background: 'var(--color-surface)',
    padding: '1rem 0',
  },
  stepBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    width: '100%',
    padding: '0.5rem 1rem',
    border: 'none',
    background: 'none',
    textAlign: 'left',
    fontSize: '0.9rem',
    cursor: 'pointer',
    color: 'var(--color-text)',
  },
  stepBtnActive: { background: 'var(--color-accent-subtle)', fontWeight: 600, color: 'var(--color-accent)' },
  stepIcon: { fontSize: '0.7rem', color: 'var(--color-accent)' },
  main: { flex: 1, minWidth: 0, padding: '1.5rem', overflow: 'auto' },
  hint: { margin: '0 0 0.75rem', fontSize: '0.85rem', color: 'var(--color-text-muted)' },
  field: { marginBottom: '1rem' },
  label: { display: 'block', fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.35rem' },
  textarea: {
    width: '100%',
    minHeight: 80,
    padding: '0.5rem 0.75rem',
    fontFamily: 'inherit',
    fontSize: '0.95rem',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    resize: 'vertical',
  },
  textareaHighlight: { borderColor: 'var(--color-accent)', background: 'var(--color-accent-subtle)' },
  nofoBadge: { marginLeft: '0.5rem', fontSize: '0.75rem', fontWeight: 500, color: 'var(--color-accent)' },
  extractBlock: { marginBottom: '1rem' },
  extractBtn: {
    padding: '0.5rem 1rem',
    borderRadius: 'var(--radius)',
    border: 'none',
    background: 'var(--color-accent)',
    color: '#fff',
    fontWeight: 600,
    fontSize: '0.9rem',
  },
  subSection: { fontSize: '0.95rem', fontWeight: 600, margin: '1rem 0 0.5rem' },
  list: { listStyle: 'none', margin: 0, padding: 0 },
  checkRow: { display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' },
  doneCheck: { flexShrink: 0 },
  inp: { flex: '1 1 120px', minWidth: 0, padding: '0.35rem 0.5rem', fontSize: '0.9rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)' },
  weightInp: { width: 52, padding: '0.35rem 0.5rem', fontSize: '0.9rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)' },
  smCheck: { display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.8rem', whiteSpace: 'nowrap' },
  del: { padding: '0.2rem 0.5rem', border: 'none', background: 'none', color: 'var(--color-text-muted)', fontSize: '1.1rem' },
  addBtn: { marginTop: '0.25rem', padding: '0.35rem 0.75rem', border: '1px dashed var(--color-border)', background: 'none', color: 'var(--color-accent)', fontSize: '0.85rem' },
  stepNav: { display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '2rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' },
  navBtn: { padding: '0.5rem 1rem', border: '1px solid var(--color-accent)', background: 'none', color: 'var(--color-accent)', fontWeight: 600, fontSize: '0.9rem' },
  stepCount: { fontSize: '0.9rem', color: 'var(--color-text-muted)' },
  dl: { margin: 0 },
  dlRow: { marginBottom: '0.5rem' },
  dt: { fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text-muted)', margin: 0 },
  dd: { margin: '0.15rem 0 0', fontSize: '0.95rem' },
  reviewBlock: { marginBottom: '0.75rem' },
  reviewP: { margin: '0.15rem 0 0', fontSize: '0.9rem', color: 'var(--color-text-muted)' },
  reviewActions: { marginTop: '1.25rem' },
  downloadBtn: { padding: '0.6rem 1.25rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', fontWeight: 600, borderRadius: 'var(--radius)', cursor: 'pointer' },
  layout: { maxWidth: 720, margin: '0 auto', padding: '2rem 1.5rem' },
  error: { color: 'var(--color-danger)', marginBottom: '1rem' },
}
