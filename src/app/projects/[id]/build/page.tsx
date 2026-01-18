import { BuildView } from '@/components/BuildView'

export default function BuildPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return <BuildView params={params} />
}
