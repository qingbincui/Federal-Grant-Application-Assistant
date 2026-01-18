/**
 * Helpers for the build wizard: completeness, NOFO→section hints.
 */

import type { ProjectProfile, ApplicationDraft, ExtractedRequirements } from '@/types/schemas'

const PROFILE_KEYS: (keyof ProjectProfile)[] = [
  'mission',
  'goals',
  'geography',
  'targetPopulation',
  'partners',
  'budgetRange',
]

const NARRATIVE_KEYS: (keyof Omit<ApplicationDraft, 'attachmentsNotes'>)[] = [
  'abstract',
  'needStatement',
  'projectDesign',
  'workPlan',
  'evaluationPlan',
  'budgetNarrative',
  'orgCapacity',
  'equityJustice',
  'sustainability',
]

/** NOFO keyword (or phrase) → draft section key for contextual hints. */
const NOFO_TO_SECTION: { pattern: RegExp; key: (keyof ApplicationDraft) }[] = [
  { pattern: /\bequit(y|able|arian)\b/i, key: 'equityJustice' },
  { pattern: /\b(justice|inclusive|inclusion)\b/i, key: 'equityJustice' },
  { pattern: /\bbudget\b/i, key: 'budgetNarrative' },
  { pattern: /\b(funding|cost|financial)\b/i, key: 'budgetNarrative' },
  { pattern: /\bevaluat(e|ion|ing)\b/i, key: 'evaluationPlan' },
  { pattern: /\b(assess|outcome|metric)\b/i, key: 'evaluationPlan' },
  { pattern: /\bsustain(able|ability|ing)\b/i, key: 'sustainability' },
  { pattern: /\babstract\b/i, key: 'abstract' },
  { pattern: /\bsummary\b/i, key: 'abstract' },
  { pattern: /\bneed\b/i, key: 'needStatement' },
  { pattern: /\b(gap|problem statement)\b/i, key: 'needStatement' },
  { pattern: /\b(project design|approach|methodology)\b/i, key: 'projectDesign' },
  { pattern: /\b(work plan|timeline|activities)\b/i, key: 'workPlan' },
  { pattern: /\b(capacity|organizational|experience)\b/i, key: 'orgCapacity' },
  { pattern: /\bpartners?\b/i, key: 'orgCapacity' },
]

export function isProfileComplete(p: ProjectProfile): boolean {
  return PROFILE_KEYS.every((k) => (p[k] ?? '').trim().length > 0)
}

export function isRequirementsComplete(ex: ExtractedRequirements | undefined): boolean {
  if (!ex) return false
  const a = ex.attachmentsChecklist.every((x) => x.completed === true)
  const c = ex.evaluationCriteria.every((x) => x.completed === true)
  const co = ex.complianceChecks.every((x) => x.completed === true)
  const total = ex.attachmentsChecklist.length + ex.evaluationCriteria.length + ex.complianceChecks.length
  if (total === 0) return true
  return a && c && co
}

export function isNarrativeComplete(d: ApplicationDraft): boolean {
  return NARRATIVE_KEYS.every((k) => (d[k] ?? '').trim().length > 0)
}

export function isAttachmentsNotesComplete(d: ApplicationDraft): boolean {
  return (d.attachmentsNotes ?? '').trim().length > 0
}

export function sectionsMentionedInNofo(nofoText: string | undefined): Set<keyof ApplicationDraft> {
  const set = new Set<keyof ApplicationDraft>()
  if (!nofoText) return set
  for (const { pattern, key } of NOFO_TO_SECTION) {
    if (nofoText.match(pattern) !== null) set.add(key)
  }
  return set
}

export const NARRATIVE_LABELS: Record<keyof Omit<ApplicationDraft, 'attachmentsNotes'>, string> = {
  abstract: 'Abstract / Summary',
  needStatement: 'Need Statement',
  projectDesign: 'Project Design',
  workPlan: 'Work Plan',
  evaluationPlan: 'Evaluation Plan',
  budgetNarrative: 'Budget Narrative',
  orgCapacity: 'Organizational Capacity',
  equityJustice: 'Equity & Justice',
  sustainability: 'Sustainability',
}

export { NARRATIVE_KEYS, PROFILE_KEYS }
