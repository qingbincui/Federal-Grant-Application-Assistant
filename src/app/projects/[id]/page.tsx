import { ProjectDetail } from '@/components/ProjectDetail'

export default function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return <ProjectDetail params={params} />
}
