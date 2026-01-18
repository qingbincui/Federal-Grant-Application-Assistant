import { EvaluateView } from '@/components/EvaluateView'

export default function EvaluatePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return <EvaluateView params={params} />
}
