import type { OpportunitySummary } from '@/types/schemas'
import type { SearchParams, SearchAllSourcesResult } from './types'
import {
  stubGrantsGovClient,
  stubSamGovClient,
  stubFederalRegisterClient,
} from './stubClients'

const sourceClients = [
  { key: 'grantsGov' as const, client: stubGrantsGovClient },
  { key: 'samGov' as const, client: stubSamGovClient },
  { key: 'federalRegister' as const, client: stubFederalRegisterClient },
]

/**
 * Unified search across enabled sources. Returns 30 results per page and an
 * optional nextCursor for "Load 30 more". Source toggles in params determine
 * which clients are queried.
 */
export async function searchAllSources(
  params: SearchParams,
  pageCursor?: number
): Promise<SearchAllSourcesResult> {
  const { sources, ...sourceParams } = params
  const page = pageCursor ?? 0
  const token = String(page)

  const enabled = sourceClients.filter(({ key }) => sources[key])
  if (enabled.length === 0) {
    return { results: [] }
  }

  const arrays = await Promise.all(
    enabled.map(({ client }) => client.search(sourceParams, token))
  )
  const combined = arrays.flatMap((a) => a.results)
  const byDate = (a: OpportunitySummary, b: OpportunitySummary) =>
    (b.postedDate || '').localeCompare(a.postedDate || '')
  combined.sort(byDate)
  const results = combined.slice(0, 30)

  return {
    results,
    nextCursor: page + 1,
  }
}
