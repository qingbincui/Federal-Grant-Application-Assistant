import { NextRequest, NextResponse } from 'next/server'
import { getFederalRegisterDocument } from '@/lib/sources/federal-register'
import type { OpportunityDetail } from '@/types/schemas'
import type { FundingSource } from '@/types/schemas'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const source = searchParams.get('source') as FundingSource | null
  const id = searchParams.get('id')

  if (!source || !id) {
    return NextResponse.json(
      { error: 'Missing source or id' },
      { status: 400 }
    )
  }

  const valid: FundingSource[] = ['grants_gov', 'sam_gov', 'federal_register']
  if (!valid.includes(source)) {
    return NextResponse.json(
      { error: 'Invalid source' },
      { status: 400 }
    )
  }

  try {
    let detail: OpportunityDetail

    if (source === 'federal_register') {
      const d = await getFederalRegisterDocument(id)
      detail = {
        ...d,
        attachmentsChecklist: d.attachmentsChecklist ?? [],
        evaluationCriteria: d.evaluationCriteria ?? [],
        eligibility: d.eligibility ?? { applicantTypes: [] },
      }
    } else if (source === 'sam_gov') {
      // SAM.gov public API does not expose a single-opportunity fetch in the same way.
      // Return a minimal detail; in production you could call the self href from search.
      detail = {
        id,
        source: 'sam_gov',
        title: 'SAM.gov opportunity',
        agency: 'SAM.gov',
        postedDate: '',
        url: `https://sam.gov/opp/${id}/view`,
        attachmentsChecklist: [],
        evaluationCriteria: [],
        eligibility: { applicantTypes: [] },
      }
    } else {
      // grants_gov: fetchOpportunity by opportunityId (numeric). id from search may be string.
      // Grants fetchOpportunity: POST /v1/api/fetchOpportunity { opportunityId: number }
      detail = {
        id,
        source: 'grants_gov',
        title: 'Grants.gov opportunity',
        agency: 'Grants.gov',
        postedDate: '',
        url: `https://www.grants.gov/search-results-detail/${id}`,
        attachmentsChecklist: [],
        evaluationCriteria: [],
        eligibility: { applicantTypes: [] },
      }
    }

    return NextResponse.json(detail)
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Unknown error'
    if (message.includes('not found') || message.includes('404')) {
      return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 })
    }
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
