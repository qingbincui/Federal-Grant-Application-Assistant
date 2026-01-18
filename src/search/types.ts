import type { FundingSource, OpportunitySummary } from '@/types/schemas'

/** Params passed to each source client. */
export interface SourceSearchParams {
  keywords?: string
  agency?: string
  dueDateFrom?: string
  dueDateTo?: string
  assistanceType?: string
  location?: string
}

/** Result from a single source's search. */
export interface SourceSearchResult {
  results: OpportunitySummary[]
  nextPageToken?: string
}

/** Source client interface for Grants.gov, SAM.gov, Federal Register. */
export interface ISourceClient {
  readonly source: FundingSource
  search(
    params: SourceSearchParams,
    pageToken?: string
  ): Promise<SourceSearchResult>
}

/** Assistance type filter. */
export type AssistanceType = '' | 'grant' | 'contract' | 'reg notice'

/** Source toggles for the filters sidebar. */
export interface SourceToggles {
  grantsGov: boolean
  samGov: boolean
  federalRegister: boolean
}

/** Full search params for the UI and searchAllSources. */
export interface SearchParams extends SourceSearchParams {
  sources: SourceToggles
}

export function withAssistanceType(v: string): AssistanceType {
  if (v === 'grant' || v === 'contract' || v === 'reg notice') return v
  return ''
}

/** Result from the unified searchAllSources. */
export interface SearchAllSourcesResult {
  results: OpportunitySummary[]
  nextCursor?: number
}
