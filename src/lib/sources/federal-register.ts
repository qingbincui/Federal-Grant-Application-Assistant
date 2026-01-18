/**
 * Federal Register API v1 client.
 * @see https://www.federalregister.gov/developers/documentation/api/v1
 */

import type { OpportunitySummary } from '@/types/schemas'

const BASE = 'https://www.federalregister.gov/api/v1'

export interface FederalRegisterSearchParams {
  query?: string
  agency?: string
  dueDateFrom?: string
  dueDateTo?: string
  assistanceType?: string
}

export interface FederalRegisterSearchResult {
  results: OpportunitySummary[]
  nextCursor: string | undefined
}

interface FRDoc {
  document_number?: string
  title?: string
  abstract?: string
  publication_date?: string
  type?: string
  agencies?: Array<{ raw_name?: string; name?: string }>
  html_url?: string
  raw_text_url?: string
}

interface FRListResponse {
  results?: FRDoc[]
  count?: number
  total_pages?: number
  page?: number
}

function toSummary(d: FRDoc): OpportunitySummary {
  const agency = d.agencies?.[0]?.raw_name ?? d.agencies?.[0]?.name ?? 'Federal Register'
  const id = d.document_number ?? `fr-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  return {
    id,
    source: 'federal_register',
    title: d.title ?? 'Untitled',
    agency,
    postedDate: d.publication_date?.slice(0, 10) ?? '',
    url: d.html_url ?? `https://www.federalregister.gov/documents/${d.document_number}`,
    summary: d.abstract?.slice(0, 500),
    tags: d.type ? [d.type] : undefined,
  }
}

/**
 * Search Federal Register documents. Pagination uses `page` (1-based).
 * Cursor is 0-based page index; we use page = (cursor ?? 0) + 1 for the FR API.
 */
export async function searchFederalRegister(
  params: FederalRegisterSearchParams,
  cursor?: string
): Promise<FederalRegisterSearchResult> {
  const pageIndex = cursor ? Math.max(0, parseInt(cursor, 10) || 0) : 0
  const page = pageIndex + 1
  const perPage = 30

  const searchParams = new URLSearchParams()
  searchParams.set('per_page', String(perPage))
  searchParams.set('page', String(page))

  if (params.query?.trim()) {
    searchParams.set('conditions[term]', params.query.trim())
  }
  if (params.agency?.trim()) {
    searchParams.set('conditions[agency]', params.agency.trim())
  }
  if (params.dueDateFrom) {
    searchParams.set('conditions[publication_date][gte]', params.dueDateFrom)
  }
  if (params.dueDateTo) {
    searchParams.set('conditions[publication_date][lte]', params.dueDateTo)
  }

  const url = `${BASE}/documents.json?${searchParams.toString()}`
  const res = await fetch(url, { next: { revalidate: 0 } })

  if (!res.ok) {
    throw new Error(`Federal Register API error: ${res.status} ${res.statusText}`)
  }

  const data = (await res.json()) as FRListResponse
  const items = data.results ?? []
  const results = items.map(toSummary)

  const totalPages = data.total_pages ?? 1
  const hasMore = page < totalPages
  const nextCursor = hasMore ? String(pageIndex + 1) : undefined

  return { results, nextCursor }
}

/**
 * Fetch a single document by document_number for OpportunityDetail.
 */
export async function getFederalRegisterDocument(
  documentNumber: string
): Promise<{
  id: string
  source: 'federal_register'
  title: string
  agency: string
  postedDate: string
  closeDate?: string
  url: string
  summary?: string
  tags?: string[]
  fullText?: string
  attachmentsChecklist: { name: string; required: boolean; notes?: string }[]
  evaluationCriteria: { name: string; weight: number; description?: string }[]
  eligibility: { applicantTypes: string[]; geography?: string[]; notes?: string }
}> {
  const url = `${BASE}/documents/${encodeURIComponent(documentNumber)}.json`
  const res = await fetch(url, { next: { revalidate: 300 } })

  if (!res.ok) {
    if (res.status === 404) throw new Error('Document not found')
    throw new Error(`Federal Register API error: ${res.status}`)
  }

  const d = (await res.json()) as {
    document_number?: string
    title?: string
    abstract?: string
    publication_date?: string
    agencies?: Array<{ raw_name?: string; name?: string }>
    html_url?: string
    raw_text_url?: string
  }

  const agency = d.agencies?.[0]?.raw_name ?? d.agencies?.[0]?.name ?? 'Federal Register'
  return {
    id: d.document_number ?? documentNumber,
    source: 'federal_register',
    title: d.title ?? 'Untitled',
    agency,
    postedDate: d.publication_date?.slice(0, 10) ?? '',
    url: d.html_url ?? `https://www.federalregister.gov/documents/${d.document_number}`,
    summary: d.abstract,
    fullText: undefined, // could fetch d.raw_text_url for full NOFO text
    attachmentsChecklist: [],
    evaluationCriteria: [],
    eligibility: { applicantTypes: [] },
  }
}
