/**
 * Text-only NOFO parser. Uses heuristics and regex to extract:
 * - attachmentsChecklist (from Required Attachments, Submission Requirements, etc.)
 * - evaluationCriteria (with inferred weights or equal weights)
 * - complianceChecks (page limits, required sections, formatting, deadlines)
 *
 * No PDFs, no backend. Confidence and "Verify in NOFO" for uncertain extractions.
 */

import type {
  ExtractedRequirements,
  ExtractedAttachment,
  ExtractedCriterion,
  ExtractedCompliance,
} from '@/types/schemas'

const VERIFY = 'Verify in NOFO'

// ─── Section heading patterns (case-insensitive) ─────────────────────────────
const ATTACHMENT_HEADINGS = [
  /required\s+attachments?/i,
  /submission\s+requirements?/i,
  /application\s+(contents?|materials?|package|submission)/i,
  /documents?\s+to\s+submit/i,
  /attachments?/i,
  /supporting\s+documents?/i,
  /application\s+and\s+submission\s+information/i,
]

const CRITERIA_HEADINGS = [
  /evaluation\s+criteria/i,
  /merit\s+review/i,
  /review\s+criteria/i,
  /selection\s+criteria/i,
  /scoring\s+(criteria|factors?)/i,
  /review\s+(and\s+)?selection\s+process/i,
  /rating\s+factors?/i,
]

// ─── List item patterns: bullet, number, letter ─────────────────────────────
const BULLET = /^[\s]*[-*•·▪⁃◦]\s+/
const NUMBER = /^[\s]*\d+[.)]\s+/
const LETTER = /^[\s]*[a-zA-Z][.)]\s+/
const PAREN_NUM = /^[\s]*\(\d+\)\s+/
const DASH_NUM = /^[\s]*\d+[-–—]\s+/

function isListLine(line: string): boolean {
  return !!(line.match(BULLET) || line.match(NUMBER) || line.match(LETTER) || line.match(PAREN_NUM) || line.match(DASH_NUM))
}

function trimListPrefix(line: string): string {
  return line
    .replace(BULLET, '')
    .replace(NUMBER, '')
    .replace(LETTER, '')
    .replace(PAREN_NUM, '')
    .replace(DASH_NUM, '')
    .trim()
}

function isHeadingLike(line: string): boolean {
  const t = line.trim()
  if (t.length > 120) return false
  if (/^[A-Z][A-Z\s]{3,}$/.test(t)) return true
  if (/^[IVX\d]+[.)]\s+[A-Z]/.test(t)) return true
  if (/^[A-Z][a-z].*[:：]$/.test(t)) return true
  return false
}

function findSection(text: string, patterns: RegExp[]): string | null {
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    for (const p of patterns) {
      if (p.test(line)) {
        const restLines = lines.slice(i + 1)
        let end = restLines.length
        for (let k = 0; k < restLines.length; k++) {
          const t = restLines[k].trim()
          if (t && isHeadingLike(t) && t.length < 100) {
            end = k
            break
          }
        }
        return restLines.slice(0, end).join('\n').trim().slice(0, 8000)
      }
    }
  }
  return null
}

/** Simpler: collect lines until we hit another all-caps or "X. " heading. */
function extractSectionLines(text: string, patterns: RegExp[]): string[] {
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    for (const p of patterns) {
      if (p.test(line)) {
        const out: string[] = []
        for (let j = i + 1; j < lines.length; j++) {
          const l = lines[j]
          const t = l.trim()
          if (!t) continue
          if (isHeadingLike(t) && t.length < 100) break
          out.push(l)
        }
        return out
      }
    }
  }
  return []
}

function isRequired(text: string): boolean {
  const lower = text.toLowerCase()
  if (/\b(required|must|shall)\b/.test(lower)) return true
  if (/\b(optional|if\s+applicable|as\s+appropriate)\b/.test(lower)) return false
  return true
}

function confidenceFromKeywords(text: string, inAttachmentSection: boolean): number {
  let c = 0.5
  if (inAttachmentSection) c += 0.2
  if (/\b(attachment|document|form|letter|budget|narrative|résumé|resume)\b/i.test(text)) c += 0.15
  if (/\b(required|optional|must|include)\b/i.test(text)) c += 0.1
  if (text.length >= 10 && text.length <= 200) c += 0.05
  return Math.min(1, c)
}

// ─── Attachments ────────────────────────────────────────────────────────────
function extractAttachments(rawText: string): ExtractedAttachment[] {
  const out: ExtractedAttachment[] = []
  const seen = new Set<string>()

  for (const pattern of ATTACHMENT_HEADINGS) {
    const lines = extractSectionLines(rawText, [pattern])
    for (const line of lines) {
      if (!isListLine(line)) continue
      const name = trimListPrefix(line)
      if (!name || name.length < 3) continue
      const key = name.slice(0, 80).toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      const required = isRequired(name)
      const conf = confidenceFromKeywords(name, true)
      out.push({
        name,
        required,
        confidence: Math.round(conf * 100) / 100,
        verifyNote: conf < 0.7 ? VERIFY : undefined,
      })
    }
  }

  if (out.length === 0) {
    const fallback = rawText.split(/\n/).filter((l) => isListLine(l) && /attachment|document|form|letter|budget|narrative|résumé|resume/i.test(l))
    for (const line of fallback.slice(0, 15)) {
      const name = trimListPrefix(line)
      if (!name || name.length < 5) continue
      const key = name.slice(0, 80).toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      out.push({
        name,
        required: isRequired(name),
        confidence: 0.4,
        verifyNote: VERIFY,
      })
    }
  }

  return out
}

// ─── Evaluation criteria ────────────────────────────────────────────────────
const WEIGHT_PAT = /(\d{1,3})\s*(%|percent|points?)\b/i
const CRITERION_PAT = /(?:criteria|criterion|factor)\s*[#:]?\s*\d*\s*[.:-]?\s*([^.\n]{10,120})/gi
const CRIT_ALT = /^[\s]*[IVX\d]+[.)]\s+([^\n]{10,150})/gm

function extractEvaluationCriteria(rawText: string): ExtractedCriterion[] {
  const out: ExtractedCriterion[] = []
  const seen = new Set<string>()

  const section = findSection(rawText, CRITERIA_HEADINGS) || rawText

  const weights: number[] = []
  let m: RegExpExecArray | null
  const wp = new RegExp(WEIGHT_PAT.source, 'gi')
  while ((m = wp.exec(section)) !== null) {
    const n = parseInt(m[1], 10)
    if (n >= 1 && n <= 100) weights.push(n)
  }

  const names: string[] = []

  let mm: RegExpExecArray | null
  const cp = new RegExp(CRITERION_PAT.source, 'g')
  while ((mm = cp.exec(section)) !== null) {
    const n = (mm[1] || '').trim()
    if (n.length >= 10 && n.length <= 200) names.push(n)
  }

  if (names.length === 0) {
    const lines = extractSectionLines(rawText, CRITERIA_HEADINGS)
    for (const line of lines) {
      if (isListLine(line)) {
        const n = trimListPrefix(line)
        if (n.length >= 10 && n.length <= 200) names.push(n)
      } else if (/^[IVX\d]+[.)]\s+/.test(line) || /^[A-Z][a-z].{8,}$/.test(line.trim())) {
        const n = line.replace(/^[\s]*[IVX\d]+[.)]\s+/, '').trim()
        if (n.length >= 10) names.push(n)
      }
    }
  }

  if (names.length === 0) {
    const alt = [...section.matchAll(CRIT_ALT)]
    for (const a of alt) {
      const n = (a[1] || '').trim()
      if (n.length >= 10) names.push(n)
    }
  }

  const totalWeight = weights.reduce((a, b) => a + b, 0)
  const equalW = names.length > 0 ? Math.round((100 / names.length) * 100) / 100 : 0

  names.forEach((name, i) => {
    const key = name.slice(0, 60).toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    const weight = (weights[i] ?? (totalWeight >= 80 ? 0 : equalW)) || equalW
    const hasWeight = weights[i] != null
    const conf = hasWeight ? 0.85 : (names.length >= 2 ? 0.75 : 0.6)
    out.push({
      name,
      weight: weight || equalW || 1,
      confidence: Math.round(conf * 100) / 100,
      verifyNote: conf < 0.75 ? VERIFY : undefined,
    })
  })

  if (out.length > 1 && totalWeight === 0) {
    const per = 100 / out.length
    out.forEach((o, i) => {
      o.weight = i === out.length - 1 ? Math.round((100 - per * (out.length - 1)) * 100) / 100 : Math.round(per * 100) / 100
    })
  }

  return out
}

// ─── Compliance checks (templates) ───────────────────────────────────────────
const PAGE_LIMIT = /(\d+)\s*page|page\s*limit\s*(:|\s+of\s+)?\s*(\d+)|not\s+to\s+exceed\s+(\d+)\s*page|maximum\s+of\s+(\d+)\s*page|(\d+)\s*page\s+maximum/gi
const DEADLINE = /(due\s+(?:by|date|no\s+later\s+than)|deadline|closing\s+date|application\s+deadline|must\s+be\s+received\s+by|postmark\s+by)\s*[:\s]*([^\n.]{5,80})/gi
const FORMAT = /(?:font\s*(?:size)?|typeface|margin|double[- ]?space|single[- ]?space|(\d{1,2})[- ]?point|one[- ]?inch|1\s*"|letter\s+size|8\.5\s*[x×]\s*11|one[- ]?inch\s+margins?)/gi
const SECTIONS = /(?:required\s+sections?|application\s+must\s+include|the\s+following\s+sections?|applicants?\s+must\s+submit)\s*[:\s]*/gi

function extractComplianceChecks(rawText: string): ExtractedCompliance[] {
  const out: ExtractedCompliance[] = []
  const seen = new Set<string>()

  let m: RegExpExecArray | null

  const pageRegex = new RegExp(PAGE_LIMIT.source, 'gi')
  while ((m = pageRegex.exec(rawText)) !== null) {
    const n = m[1] || m[3] || m[4] || m[5] || m[6]
    if (n) {
      const check = `Page limit: ${n} pages`
      if (seen.has(check)) continue
      seen.add(check)
      out.push({ check, details: m[0].trim().slice(0, 120), confidence: 0.8, verifyNote: VERIFY })
    }
  }

  const deadRegex = new RegExp(DEADLINE.source, 'gi')
  while ((m = deadRegex.exec(rawText)) !== null) {
    const check = 'Deadline / due date'
    const details = (m[1] + ' ' + (m[2] || '')).trim().slice(0, 150)
    const key = details.slice(0, 50)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ check, details, confidence: 0.85, verifyNote: VERIFY })
  }

  if (/\d{1,2}\s*[- ]?point\s+font|font\s+size|double[- ]?space|margin|one[- ]?inch/i.test(rawText)) {
    const checks: string[] = []
    if (/\d{1,2}\s*[- ]?point\s+font|font\s+size/i.test(rawText)) checks.push('Font size (e.g., 12 pt)')
    if (/double[- ]?space|single[- ]?space/i.test(rawText)) checks.push('Line spacing (double/single)')
    if (/margin|one[- ]?inch|1\s*"|letter\s+size|8\.5\s*[x×]\s*11/i.test(rawText)) checks.push('Margins and page size')
    for (const c of checks) {
      if (seen.has(c)) continue
      seen.add(c)
      out.push({ check: c, details: 'Formatting requirement from NOFO', confidence: 0.7, verifyNote: VERIFY })
    }
  }

  const secRegex = new RegExp(SECTIONS.source, 'gi')
  if (secRegex.test(rawText)) {
    const check = 'Required sections'
    if (!seen.has(check)) {
      seen.add(check)
      out.push({ check, details: 'Application must include specified sections', confidence: 0.65, verifyNote: VERIFY })
    }
  }

  return out
}

// ─── Public API ──────────────────────────────────────────────────────────────

export function extractRequirements(rawText: string): ExtractedRequirements {
  if (!rawText || typeof rawText !== 'string') {
    return {
      attachmentsChecklist: [],
      evaluationCriteria: [],
      complianceChecks: [],
    }
  }

  const attachmentsChecklist = extractAttachments(rawText)
  const evaluationCriteria = extractEvaluationCriteria(rawText)
  const complianceChecks = extractComplianceChecks(rawText)

  return {
    attachmentsChecklist,
    evaluationCriteria,
    complianceChecks,
  }
}
