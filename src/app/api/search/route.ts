import { NextResponse } from 'next/server'
import { searchFederalRegister } from '@/lib/sources/federal-register'
import { searchSamGov, SamNotConfiguredError } from '@/lib/sources/sam-gov'
import { searchGrantsGov, GrantsNotConfiguredError } from '@/lib/sources/grants-gov'
import { get, set, cacheKeySearch } from '@/lib/sources/cache'
import type { OpportunitySummary } from '@/types/schemas'

export interface SearchBody {
  query?: string
  filters?: {
    agency?: string
    dueDateFrom?: string
    dueDateTo?: string
    assistanceType?: string
    location?: string
    sources?: { grantsGov?: boolean; samGov?: boolean; federalRegister?: boolean }
  }
  cursor?: string
}

export interface SearchResponse {
  results: OpportunitySummary[]
  nextCursor?: string
  sourceErrors?: { grantsGov?: string; samGov?: string; federalRegister?: string }
}

function defaultSources() {
  return { grantsGov: true, samGov: true, federalRegister: true }
}

export async function POST(req: Request) {
  let body: SearchBody
  try {
    body = (await req.json()) as SearchBody
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400 }
    )
  }

  const query = typeof body.query === 'string' ? body.query : ''
  const filters = body.filters && typeof body.filters === 'object' ? body.filters : {}
  const sources = { ...defaultSources(), ...filters.sources }
  const cursor = typeof body.cursor === 'string' ? body.cursor : undefined

  const cacheKey = cacheKeySearch(query, { ...filters, sources }, cursor)
  const cached = get<SearchResponse>(cacheKey)
  if (cached) {
    return NextResponse.json(cached)
  }

  const all: OpportunitySummary[] = []
  const sourceErrors: SearchResponse['sourceErrors'] = {}

  // Cursor is 0-based page index; pass to each source
  const pageCursor = cursor ?? undefined

  if (sources.federalRegister) {
    try {
      const { results } = await searchFederalRegister(
        {
          query: query || undefined,
          agency: filters.agency,
          dueDateFrom: filters.dueDateFrom,
          dueDateTo: filters.dueDateTo,
          assistanceType: filters.assistanceType,
        },
        pageCursor
      )
      all.push(...results)
    } catch (e) {
      sourceErrors.federalRegister = e instanceof Error ? e.message : 'Federal Register error'
    }
  }

  if (sources.samGov) {
    try {
      const { results } = await searchSamGov(
        {
          query: query || undefined,
          agency: filters.agency,
          dueDateFrom: filters.dueDateFrom,
          dueDateTo: filters.dueDateTo,
          assistanceType: filters.assistanceType,
          location: filters.location,
        },
        pageCursor
      )
      all.push(...results)
    } catch (e) {
      if (e instanceof SamNotConfiguredError) {
        sourceErrors.samGov = 'Source not configured'
      } else {
        sourceErrors.samGov = e instanceof Error ? e.message : 'SAM.gov error'
      }
    }
  }

  if (sources.grantsGov) {
    try {
      const { results } = await searchGrantsGov(
        {
          query: query || undefined,
          agency: filters.agency,
          dueDateFrom: filters.dueDateFrom,
          dueDateTo: filters.dueDateTo,
          assistanceType: filters.assistanceType,
          location: filters.location,
        },
        pageCursor
      )
      all.push(...results)
    } catch (e) {
      if (e instanceof GrantsNotConfiguredError) {
        sourceErrors.grantsGov = 'Source not configured'
      } else {
        sourceErrors.grantsGov = e instanceof Error ? e.message : 'Grants.gov error'
      }
    }
  }

  const byDate = (a: OpportunitySummary, b: OpportunitySummary) =>
    (b.postedDate || '').localeCompare(a.postedDate || '')
  all.sort(byDate)
  const results = all.slice(0, 30)

  const nextPage = cursor ? Math.max(0, parseInt(cursor, 10) || 0) + 1 : 1
  const nextCursor = results.length > 0 ? String(nextPage) : undefined

  const payload: SearchResponse = {
    results,
    nextCursor,
    ...(Object.keys(sourceErrors).length > 0 ? { sourceErrors } : {}),
  }

  set(cacheKey, payload)
  return NextResponse.json(payload)
}
