/**
 * Local project evaluation (no external calls).
 * Inputs: Project + optional opportunity context (title, summary, eligibility, closeDate).
 * Outputs: EvaluationResult (matchScore, reasons, gapAnalysis, rubricScores, complianceChecks).
 */

import type {
  Project,
  ProjectProfile,
  ApplicationDraft,
  ExtractedRequirements,
  EvaluationResult,
  GapAnalysisItem,
  RubricScoreItem,
  ComplianceCheckItem,
} from '@/types/schemas'

export interface OpportunityContext {
  title?: string
  summary?: string
  eligibility?: { applicantTypes?: string[]; geography?: string[] }
  closeDate?: string
}

const STOP = new Set(
  'a an the and or but in on at to for of with by is are was were be been being have has had do does did will would can could should may might must shall'.split(' ')
)

function tokenize(s: string): string[] {
  return (s || '')
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
}

function projectText(p: ProjectProfile): string {
  return [p.mission, p.goals, p.geography, p.targetPopulation, p.partners, p.budgetRange]
    .filter(Boolean)
    .join(' ')
}

function draftSection(d: ApplicationDraft, k: keyof ApplicationDraft): string {
  return (d[k] ?? '').trim()
}

const NARRATIVE_KEYS: (keyof ApplicationDraft)[] = [
  'abstract', 'needStatement', 'projectDesign', 'workPlan', 'evaluationPlan',
  'budgetNarrative', 'orgCapacity', 'equityJustice', 'sustainability',
]

function criterionToSection(name: string): keyof ApplicationDraft | null {
  const n = name.toLowerCase()
  if (/budget|cost|funding|financial/.test(n)) return 'budgetNarrative'
  if (/evaluat|outcome|metric|assess/.test(n)) return 'evaluationPlan'
  if (/need|gap|problem/.test(n)) return 'needStatement'
  if (/design|approach|methodology/.test(n)) return 'projectDesign'
  if (/work|timeline|activities|milestone/.test(n)) return 'workPlan'
  if (/capacity|organiz|experience|partner/.test(n)) return 'orgCapacity'
  if (/equit|justice|inclus/.test(n)) return 'equityJustice'
  if (/sustain/.test(n)) return 'sustainability'
  if (/abstract|summary/.test(n)) return 'abstract'
  return 'abstract'
}

function hasSignal(text: string, signals: RegExp[]): string[] {
  const found: string[] = []
  for (const r of signals) {
    const m = text.match(r)
    if (m) found.push(m[0].slice(0, 30))
  }
  return found
}

const SIGNALS = {
  outcomes: /\b(outcome|result|impact|objective|goal|target)\b/i,
  metrics: /\b(metric|measure|percent|%\d|number|data|indicator|baseline)\b/i,
  timeline: /\b(month|quarter|year|phase|timeline|schedule|quarterly|annual)\b/i,
  partners: /\b(partner|collaborat|consortium|subcontract|moa|mou)\b/i,
}

function scoreSection(text: string): { score: number; evidence: string; recommendation: string } {
  const len = text.length
  const outs = hasSignal(text, [SIGNALS.outcomes])
  const mets = hasSignal(text, [SIGNALS.metrics])
  const time = hasSignal(text, [SIGNALS.timeline])
  const part = hasSignal(text, [SIGNALS.partners])
  const signals = [...outs, ...mets, ...time, ...part]

  if (len === 0) return { score: 0, evidence: 'Section is empty.', recommendation: 'Draft this section with concrete details.' }
  if (len < 50) return { score: 1, evidence: `Very brief (${len} chars).`, recommendation: 'Expand with specific content; add outcomes or examples.' }
  if (len < 150) return { score: 2, evidence: `Short (${len} chars).`, recommendation: 'Add more detail, measurable outcomes, or a timeline.' }
  if (len < 400) {
    const rec = signals.length === 0 ? 'Consider adding outcomes, metrics, a timeline, or partner roles.' : 'Good start; expand on key points.'
    return { score: 3, evidence: `Adequate length (${len} chars). ${signals.length ? `Mentions: ${signals.slice(0, 3).join(', ')}.` : ''}`, recommendation: rec }
  }
  if (signals.length >= 2) {
    return { score: 5, evidence: `Strong (${len} chars). Mentions: ${signals.slice(0, 4).join(', ')}.`, recommendation: 'Maintain clarity and alignment with NOFO.' }
  }
  return { score: 4, evidence: `Good length (${len} chars). ${signals.length ? `Mentions: ${signals.join(', ')}.` : 'Add outcomes or metrics.'}`, recommendation: 'Add 1–2 measurable outcomes or a timeline to strengthen.' }
}

function parseCloseDate(nofo: string, ctx?: OpportunityContext): string | undefined {
  if (ctx?.closeDate) return ctx.closeDate
  const m = nofo.match(/(?:due|deadline|closing|receive[ds]? by|postmark)[:\s]+(\w+\s+\d{1,2},?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{2,4})/i)
  if (m) return m[1]
  const m2 = nofo.match(/(\d{1,2}\/\d{1,2}\/\d{2,4})/g)
  return m2?.[m2.length - 1]
}

function daysFromToday(dateStr: string): number | null {
  const d = new Date(dateStr.replace(/(\d+)\/(\d+)\/(\d+)/, (_, m, d, y) => `${y.length === 2 ? '20' + y : y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`))
  if (isNaN(d.getTime())) return null
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  d.setHours(0, 0, 0, 0)
  return Math.ceil((d.getTime() - now.getTime()) / 86400000)
}

// ─── Match score + reasons ───────────────────────────────────────────────────
function computeMatchScore(
  project: Project,
  ctx: OpportunityContext | undefined
): { matchScore: number; reasons: string[] } {
  const reasons: string[] = []
  let score = 50

  const profileTxt = projectText(project.projectProfile)
  const nofoTxt = (ctx?.title ? ctx.title + ' ' : '') + (ctx?.summary ?? '') + (project.nofoTextInput ?? '').slice(0, 4000)
  const nofoWords = tokenize(nofoTxt)
  const projWords = tokenize(profileTxt)
  if (nofoWords.length > 0 && projWords.length > 0) {
    const overlap = new Set([...projWords].filter((w) => nofoWords.includes(w)))
    const jaccard = overlap.size / Math.max(1, new Set([...projWords, ...nofoWords]).size)
    const add = Math.round(Math.min(40, jaccard * 50))
    score = 40 + add
    if (add >= 25) reasons.push('Strong keyword alignment between project and opportunity.')
    else if (add >= 10) reasons.push('Moderate keyword overlap with NOFO.')
    else reasons.push('Limited keyword overlap; consider refining mission/goals to match NOFO language.')
  } else {
    reasons.push('Insufficient text to compute overlap; complete project profile and add NOFO.')
  }

  if (ctx?.eligibility?.applicantTypes?.length || ctx?.eligibility?.geography?.length) {
    const p = (project.projectProfile.geography ?? '') + ' ' + (project.projectProfile.partners ?? '')
    const hasGeo = !!(ctx.eligibility.geography?.length && p.length > 5)
    const hasApplicant = !!(ctx.eligibility.applicantTypes?.length)
    if (hasApplicant || hasGeo) {
      score += 10
      reasons.push('Eligibility context present; verify applicant type and geography against NOFO.')
    }
  } else {
    reasons.push('Eligibility not assessed (no opportunity data).')
  }

  const close = parseCloseDate(project.nofoTextInput ?? '', ctx)
  if (close) {
    const days = daysFromToday(close)
    if (days != null) {
      if (days < 0) {
        score = Math.max(0, score - 15)
        reasons.push('Deadline may have passed; confirm dates.')
      } else if (days <= 7) {
        score = Math.max(0, score - 10)
        reasons.push(`Deadline in ${days} days—prioritize submission.`)
      } else if (days <= 30) {
        reasons.push(`Deadline in ${days} days; plan for on-time submission.`)
      }
    }
  }

  return { matchScore: Math.min(100, Math.max(0, score)), reasons }
}

// ─── Gap analysis ────────────────────────────────────────────────────────────
function computeGapAnalysis(project: Project, nofoMentionsEquity: boolean): GapAnalysisItem[] {
  const d = project.draft
  const gaps: GapAnalysisItem[] = []

  if (draftSection(d, 'abstract').length < 150)
    gaps.push({ gap: 'Abstract/summary is brief', severity: 'med', recommendation: 'Expand to 150+ characters with clear objectives and approach.' })
  if (draftSection(d, 'budgetNarrative').length < 100)
    gaps.push({ gap: 'Budget narrative is short', severity: 'med', recommendation: 'Add line-item rationale, cost justification, and alignment with activities.' })
  if (draftSection(d, 'evaluationPlan').length > 0 && !SIGNALS.metrics.test(draftSection(d, 'evaluationPlan')))
    gaps.push({ gap: 'Evaluation plan lacks measurable outcomes', severity: 'med', recommendation: 'Include specific metrics, targets, and data collection methods.' })
  if (draftSection(d, 'workPlan').length < 80)
    gaps.push({ gap: 'Work plan or timeline underdeveloped', severity: 'low', recommendation: 'Add phases, milestones, or a timeline with dates or quarters.' })
  if (draftSection(d, 'orgCapacity').length < 80)
    gaps.push({ gap: 'Organizational capacity underdeveloped', severity: 'low', recommendation: 'Describe staff, relevant experience, and organizational capacity.' })
  if (nofoMentionsEquity && draftSection(d, 'equityJustice').length < 50)
    gaps.push({ gap: 'Equity section empty or minimal', severity: 'high', recommendation: 'Address equity and inclusion as required or highlighted in the NOFO.' })
  if (draftSection(d, 'needStatement').length < 80)
    gaps.push({ gap: 'Need statement could be stronger', severity: 'low', recommendation: 'Quantify the need, cite data, and link to NOFO priorities.' })

  return gaps
}

// ─── Rubric scores ───────────────────────────────────────────────────────────
function computeRubricScores(project: Project, ex: ExtractedRequirements | undefined): RubricScoreItem[] {
  const d = project.draft
  const items: RubricScoreItem[] = []

  if (ex?.evaluationCriteria?.length) {
    for (const c of ex.evaluationCriteria) {
      const sec = criterionToSection(c.name)
      const text = sec ? draftSection(d, sec) : [d.abstract, d.needStatement, d.projectDesign].join(' ')
      const { score, evidence, recommendation } = scoreSection(text)
      items.push({
        criterion: c.name,
        weight: c.weight || 0,
        score0to5: score,
        evidence,
        recommendation,
      })
    }
  } else {
    for (const k of NARRATIVE_KEYS) {
      const text = draftSection(d, k)
      const { score, evidence, recommendation } = scoreSection(text)
      const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())
      items.push({ criterion: label, weight: 100 / NARRATIVE_KEYS.length, score0to5: score, evidence, recommendation })
    }
  }

  return items
}

// ─── Compliance checks ───────────────────────────────────────────────────────
function computeComplianceChecks(project: Project, ex: ExtractedRequirements | undefined): ComplianceCheckItem[] {
  const d = project.draft
  const out: ComplianceCheckItem[] = []
  const attNotes = (d.attachmentsNotes ?? '').toLowerCase()
  const allSectionsFull = NARRATIVE_KEYS.every((k) => draftSection(d, k).length > 0)

  if (ex?.complianceChecks?.length) {
    for (const c of ex.complianceChecks) {
      const check = c.check || 'Compliance item'
      if (/page\s*limit|page\s*count|\d+\s*page/i.test(check))
        out.push({ check, pass: true, details: 'Verify total page count in your final document before submission.' })
      else if (/deadline|due\s*date|closing/i.test(check))
        out.push({ check, pass: true, details: 'Confirm submission deadline and allow time for upload.' })
      else if (/font|margin|format|spacing/i.test(check))
        out.push({ check, pass: true, details: 'Apply required font, margins, and spacing in the final PDF.' })
      else if (/section|required\s+section/i.test(check))
        out.push({ check, pass: allSectionsFull, details: allSectionsFull ? 'All required narrative sections have content.' : 'Complete all required narrative sections in the builder.' })
      else
        out.push({ check, pass: true, details: 'Verify against NOFO before submission.' })
    }
  }

  out.push({
    check: 'Required sections present',
    pass: allSectionsFull,
    details: allSectionsFull ? 'All 9 narrative sections have content.' : `Missing or empty: ${NARRATIVE_KEYS.filter((k) => draftSection(d, k).length === 0).join(', ')}.`,
  })

  const required = ex?.attachmentsChecklist?.filter((a) => a.required && a.name) ?? []
  const missing: string[] = []
  for (const a of required) {
    const stem = a.name.split(/\s/)[0].toLowerCase().slice(0, 10)
    if (stem && !attNotes.includes(stem) && !attNotes.includes(a.name.toLowerCase().slice(0, 15))) missing.push(a.name)
  }
  out.push({
    check: 'Required attachments addressed',
    pass: missing.length === 0,
    details: missing.length === 0
      ? 'Attachments notes reference required items or you have none extracted.'
      : `Address in Attachments Notes: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}.`,
  })

  return out
}

// ─── Public API ──────────────────────────────────────────────────────────────

export function evaluateProject(project: Project, opportunityContext?: OpportunityContext): EvaluationResult {
  const ex = project.extractedRequirements
  const nofo = project.nofoTextInput ?? ''
  const nofoMentionsEquity = /\bequit(y|able|arian)|justice|inclus/i.test(nofo)

  const { matchScore, reasons } = computeMatchScore(project, opportunityContext)
  const gapAnalysis = computeGapAnalysis(project, nofoMentionsEquity)
  const rubricScores = computeRubricScores(project, ex)
  const complianceChecks = computeComplianceChecks(project, ex)

  return {
    matchScore,
    reasons,
    gapAnalysis,
    rubricScores,
    complianceChecks,
  }
}
