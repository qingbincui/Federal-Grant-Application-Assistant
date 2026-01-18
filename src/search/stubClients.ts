import type { FundingSource, OpportunitySummary } from '@/types/schemas'
import type { ISourceClient, SourceSearchParams } from './types'

const AGENCIES = [
  'Department of Health and Human Services',
  'National Science Foundation',
  'Department of Education',
  'Environmental Protection Agency',
  'Department of Energy',
  'Department of Justice',
  'National Institutes of Health',
  'Department of Housing and Urban Development',
]

const TITLES = [
  'Community Health Initiative Grant',
  'STEM Education and Workforce Development',
  'Climate Resilience and Adaptation',
  'Rural Broadband Deployment',
  'Youth Mentorship and Violence Prevention',
  'Clean Energy Innovation Program',
  'Affordable Housing Preservation',
  'Evidence-Based Home Visiting',
  'Opioid Crisis Response',
  'Tribal Justice and Safety',
]

const SNIPPETS = [
  'Funding to support local programs that improve health outcomes in underserved communities.',
  'Grants for K-12 and higher education initiatives to strengthen the STEM pipeline.',
  'Programs to help communities prepare for and respond to climate-related risks.',
  'Expansion of high-speed internet in rural and tribal areas.',
  'Partnerships to reduce violence and support at-risk youth through mentoring.',
  'Research and deployment of renewable energy and grid modernization.',
  'Rehabilitation and preservation of affordable housing units.',
  'Voluntary home visiting services for expectant families and young children.',
  'Prevention, treatment, and recovery services for substance use disorder.',
  'Tribal courts, law enforcement, and victim services.',
]

const ASSISTANCE_TAGS = ['grant', 'contract', 'reg notice'] as const
const LOCATION_TAGS = ['Northeast', 'Southeast', 'Midwest', 'Southwest', 'West', 'National']

function makeMockSummary(
  source: FundingSource,
  page: number,
  index: number,
  base: number
): OpportunitySummary {
  const i = (base + index) % TITLES.length
  const j = (base + index + 3) % AGENCIES.length
  const k = (base + index + 7) % SNIPPETS.length
  const tag = ASSISTANCE_TAGS[(page + index) % 3]
  const loc = LOCATION_TAGS[(page + index) % LOCATION_TAGS.length]
  const daysAgo = 10 + (page * 30) + index
  const closeDays = 60 + (page * 20) + index * 2
  const posted = new Date()
  posted.setDate(posted.getDate() - daysAgo)
  const close = new Date(posted)
  close.setDate(close.getDate() + closeDays)
  const id = `${source}_p${page}_${index}`
  return {
    id,
    source,
    title: `${TITLES[i]} – FY${new Date().getFullYear()}`,
    agency: AGENCIES[j],
    postedDate: posted.toISOString().slice(0, 10),
    closeDate: close.toISOString().slice(0, 10),
    url: `https://example.gov/opportunity/${id}`,
    summary: SNIPPETS[k],
    tags: [tag, `loc:${loc}`],
  }
}

function fitsFilters(
  o: OpportunitySummary,
  params: SourceSearchParams
): boolean {
  if (params.keywords) {
    const k = params.keywords.toLowerCase()
    const inTitle = o.title.toLowerCase().includes(k)
    const inSummary = (o.summary ?? '').toLowerCase().includes(k)
    const inAgency = o.agency.toLowerCase().includes(k)
    if (!inTitle && !inSummary && !inAgency) return false
  }
  if (params.agency) {
    if (!o.agency.toLowerCase().includes(params.agency.toLowerCase()))
      return false
  }
  if (params.dueDateFrom && o.closeDate) {
    if (o.closeDate < params.dueDateFrom) return false
  }
  if (params.dueDateTo && o.closeDate) {
    if (o.closeDate > params.dueDateTo) return false
  }
  if (params.assistanceType) {
    const tag = (o.tags ?? []).find(
      (t) => t === 'grant' || t === 'contract' || t === 'reg notice'
    )
    if (tag !== params.assistanceType) return false
  }
  if (params.location) {
    const has = (o.tags ?? []).some(
      (t) => t.startsWith('loc:') && t.toLowerCase().includes(params.location!.toLowerCase())
    )
    if (!has) return false
  }
  return true
}

function createStub(source: FundingSource): ISourceClient {
  return {
    source,
    async search(params: SourceSearchParams, pageToken?: string): Promise<{ results: OpportunitySummary[]; nextPageToken?: string }> {
      const page = Math.max(0, parseInt(String(pageToken || '0'), 10) || 0)
      const base = page * 30
      const raw: OpportunitySummary[] = []
      for (let i = 0; i < 35; i++) {
        raw.push(makeMockSummary(source, page, i, base + i))
      }
      const filtered = raw.filter((o) => fitsFilters(o, params))
      const results = filtered.slice(0, 30)
      const hasMore = filtered.length > 30
      return {
        results,
        nextPageToken: hasMore ? String(page + 1) : undefined,
      }
    },
  }
}

export const stubGrantsGovClient: ISourceClient = createStub('grants_gov')
export const stubSamGovClient: ISourceClient = createStub('sam_gov')
export const stubFederalRegisterClient: ISourceClient = createStub('federal_register')
