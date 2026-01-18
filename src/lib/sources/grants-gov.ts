/**
 * Grants.gov API (search2, fetchOpportunity).
 * @see https://www.grants.gov/api/
 * Requires GRANTS_API_KEY (server-only, from env). If not set, throws GrantsNotConfiguredError.
 */

import type { OpportunitySummary } from '@/types/schemas'

const BASE = 'https://api.grants.gov/v1/api'

export class GrantsNotConfiguredError extends Error {
  constructor() {
    super('Source not configured')
    this.name = 'GrantsNotConfiguredError'
  }
}

export interface GrantsSearchParams {
  query?: string
  agency?: string
  dueDateFrom?: string
  dueDateTo?: string
  assistanceType?: string
  location?: string
}

export interface GrantsSearchResult {
  results: OpportunitySummary[]
  nextCursor: string | undefined
}

interface GrantsHit {
  id?: string
  number?: string
  title?: string
  agencyCode?: string
  agency?: string
  openDate?: string
  closeDate?: string
  oppStatus?: string
  synopsis?: string
  [key: string]: unknown
}

interface GrantsSearchResponse {
  hitCount?: number
  oppHits?: GrantsHit[]
  data?: { hitCount?: number; oppHits?: GrantsHit[] }
}

function normDate(s: string | undefined): string {
  if (!s) return ''
  const d = new Date(s)
  return isNaN(d.getTime()) ? s : d.toISOString().slice(0, 10)
}

/**
 * Search Grants.gov via search2. Requires GRANTS_API_KEY in env.
 * If not set, throws GrantsNotConfiguredError (API route should map to sourceErrors.grantsGov).
 * Cursor is 0-based page index; startRecordNum = page * 30.
 */
export async function searchGrantsGov(
  params: GrantsSearchParams,
  cursor?: string
): Promise<GrantsSearchResult> {
  const key = process.env.GRANTS_API_KEY
  if (!key?.trim()) {
    throw new GrantsNotConfiguredError()
  }

  const pageIndex = cursor ? Math.max(0, parseInt(cursor, 10) || 0) : 0
  const start = pageIndex * 30
  const rows = 30

  const body: Record<string, string | number> = {
    rows,
    startRecordNum: start,
    oppStatuses: 'posted|forecasted',
  }

  if (params.query?.trim()) {
    body.keyword = params.query.trim()
  }
  if (params.agency?.trim()) {
    body.agencies = params.agency.trim()
  }

  const res = await fetch(`${BASE}/search2`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    next: { revalidate: 0 },
  })

  if (!res.ok) {
    throw new Error(`Grants.gov API error: ${res.status} ${res.statusText}`)
  }

  const data = (await res.json()) as GrantsSearchResponse
  const raw = data.oppHits ?? data.data?.oppHits ?? []
  const hitCount = data.hitCount ?? data.data?.hitCount ?? 0

  const results: OpportunitySummary[] = raw.map((h) => ({
    id: String(h.id ?? h.number ?? `grants-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`),
    source: 'grants_gov',
    title: h.title ?? 'Untitled',
    agency: h.agency ?? h.agencyCode ?? 'Grants.gov',
    postedDate: normDate(h.openDate),
    closeDate: normDate(h.closeDate),
    url: `https://www.grants.gov/search-results-detail/${h.id}`,
    summary: (h.synopsis as string)?.slice(0, 500),
    tags: undefined,
  }))

  const hasMore = start + results.length < hitCount
  const nextCursor = hasMore ? String(pageIndex + 1) : undefined

  return { results, nextCursor }
}
