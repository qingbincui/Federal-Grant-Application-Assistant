import { OpportunityDetailView } from '@/components/OpportunityDetailView'

export default function OpportunityPage({
  params,
}: {
  params: Promise<{ source: string; id: string }>
}) {
  return <OpportunityDetailView params={params} />
}
