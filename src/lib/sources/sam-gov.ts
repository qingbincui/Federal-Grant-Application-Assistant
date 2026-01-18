/**
 * SAM.gov Get Opportunities Public API v2.
 * @see https://open.gsa.gov/api/get-opportunities-public-api/
 * Requires SAM_API_KEY (server-only, from env).
 */

import type { OpportunitySummary } from '@/types/schemas'

const BASE = 'https://api.sam.gov/opportunities/v2/search'

export class SamNotConfiguredError extends Error {
  constructor() {
    super('Source not configured')
    this.name = 'SamNotConfiguredError'
  }
}

export interface SamSearchParams {
  query?: string
  agency?: string
  dueDateFrom?: string
  dueDateTo?: string
  assistanceType?: string
  location?: string
}

export interface SamSearchResult {
  results: OpportunitySummary[]
  nextCursor: string | undefined
}

interface SamOpportunity {
  noticeId?: string
  title?: string
  solicitationNumber?: string
  postedDate?: string
  responseDeadLine?: string
  type?: string
  baseType?: string
  uiLink?: string
  additionalInfoLink?: string
  [key: string]: unknown
}

interface SamResponse {
  totalRecords?: number
  limit?: number
  offset?: number
  opportunitiesData?: SamOpportunity[]
}

function fmtDate(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const y = d.getFullYear()
  return `${m}/${day}/${y}`
}

/** Cursor is 0-based page index; we compute offset = page * 30. */
function parseCursor(cursor: string | undefined): { limit: number; offset: number } {
  const page = cursor ? Math.max(0, parseInt(cursor, 10) || 0) : 0
  const limit = 30
  return { limit, offset: page * limit }
}

/**
 * Search SAM.gov opportunities. Requires SAM_API_KEY in env.
 * If not set, throws SamNotConfiguredError (API route should map to sourceErrors.samGov).
 * postedFrom/postedTo are required by the API; we use a 1-year window if not provided.
 */
export async function searchSamGov(
  params: SamSearchParams,
  cursor?: string
): Promise<SamSearchResult> {
  const key = process.env.SAM_API_KEY
  if (!key?.trim()) {
    throw new SamNotConfiguredError()
  }

  const { limit, offset } = parseCursor(cursor)
  const now = new Date()
  const oneYearAgo = new Date(now)
  oneYearAgo.setFullYear(now.getFullYear() - 1)

  const from = params.dueDateFrom
    ? fmtDate(params.dueDateFrom)
    : fmtDate(oneYearAgo.toISOString())
  const to = params.dueDateTo ? fmtDate(params.dueDateTo) : fmtDate(now.toISOString())

  const searchParams = new URLSearchParams()
  searchParams.set('api_key', key)
  searchParams.set('postedFrom', from)
  searchParams.set('postedTo', to)
  searchParams.set('limit', String(limit))
  searchParams.set('offset', String(offset))

  if (params.query?.trim()) {
    searchParams.set('title', params.query.trim())
  }

  const url = `${BASE}?${searchParams.toString()}`
  const res = await fetch(url, { next: { revalidate: 0 } })

  if (!res.ok) {
    throw new Error(`SAM.gov API error: ${res.status} ${res.statusText}`)
  }

  const data = (await res.json()) as SamResponse
  const items = data.opportunitiesData ?? []

  const results: OpportunitySummary[] = items.map((o) => ({
    id: o.noticeId ?? `sam-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    source: 'sam_gov',
    title: o.title ?? 'Untitled',
    agency: (o as { department?: string; subTier?: string }).department ?? 'SAM.gov',
    postedDate: o.postedDate?.slice(0, 10) ?? '',
    closeDate: o.responseDeadLine?.slice(0, 10),
    url: o.uiLink ?? o.additionalInfoLink ?? `https://sam.gov/opp/${o.noticeId}/view`,
    summary: undefined,
    tags: o.type ? [o.type] : undefined,
  }))

  const total = data.totalRecords ?? 0
  const hasMore = offset + items.length < total
  const nextPage = Math.floor(offset / limit) + 1
  const nextCursor = hasMore ? String(nextPage) : undefined

  return { results, nextCursor }
}
