'use client'

import { use } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useProjectStore } from '@/store/projectStore'
import { toast } from '@/store/toastStore'
import { trackEvent } from '@/lib/analytics'

export function ProjectDetail({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const resolved = use(params)
  const id = resolved?.id
  const router = useRouter()
  const project = useProjectStore((s) =>
    id ? s.projects.find((p) => p.id === id) : undefined
  )
  const deleteProject = useProjectStore((s) => s.deleteProject)

  if (!id || !project) {
    return (
      <div style={styles.layout}>
        <p style={styles.error}>Project not found.</p>
        <Link href="/" style={styles.backBtn}>
          ← Back to My Projects
        </Link>
      </div>
    )
  }

  return (
    <div style={styles.layout}>
      <header style={styles.header}>
        <Link href="/" style={styles.backBtn}>
          ← My Projects
        </Link>
        <h1 style={styles.title}>{project.name}</h1>
        <p style={styles.meta}>
          Updated {new Date(project.updatedAt).toLocaleDateString()}
        </p>
        <div style={styles.actions}>
          <Link href={`/projects/${id}/build`} style={styles.actionLink}>Build →</Link>
          <Link href={`/projects/${id}/evaluate`} style={styles.actionLink}>Evaluate →</Link>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Are you sure? This cannot be undone.')) {
                if (id) {
                  deleteProject(id)
                  trackEvent('project_deleted', { projectId: id })
                  toast.info('Project deleted')
                  router.push('/')
                }
              }
            }}
            style={styles.deleteBtn}
            aria-label="Delete project"
          >
            Delete project
          </button>
        </div>
      </header>

      <main style={styles.main}>
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Project profile</h2>
          <p style={styles.placeholder}>
            Mission, goals, geography, and other profile fields will be editable here.
          </p>
        </section>
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Selected opportunity</h2>
          <p style={styles.placeholder}>
            {project.selectedOpportunity
              ? `${project.selectedOpportunity.source}: ${project.selectedOpportunity.id}`
              : 'No opportunity selected.'}
          </p>
        </section>
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Draft & evaluation</h2>
          <p style={styles.placeholder}>
            Application draft sections and evaluation results will appear here.
          </p>
        </section>
      </main>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  layout: {
    maxWidth: 720,
    margin: '0 auto',
    padding: '2rem 1.5rem',
  },
  header: {
    marginBottom: '2rem',
  },
  backBtn: {
    padding: '0.4rem 0',
    marginBottom: '0.75rem',
    color: 'var(--color-accent)',
    fontSize: '0.9rem',
  },
  title: {
    fontFamily: 'var(--font-serif)',
    fontSize: '1.5rem',
    fontWeight: 700,
    margin: 0,
    color: 'var(--color-text)',
  },
  meta: {
    margin: '0.25rem 0 0',
    color: 'var(--color-text-muted)',
    fontSize: '0.9rem',
  },
  actions: { marginTop: '0.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' },
  actionLink: { fontSize: '0.9rem', fontWeight: 600 },
  deleteBtn: { fontSize: '0.9rem', color: 'var(--color-danger)', background: 'none', border: 'none', padding: 0, cursor: 'pointer', textDecoration: 'underline' },
  main: {},
  section: {
    marginBottom: '1.5rem',
  },
  sectionTitle: {
    fontSize: '1rem',
    fontWeight: 600,
    margin: '0 0 0.5rem',
    color: 'var(--color-text)',
  },
  placeholder: {
    margin: 0,
    color: 'var(--color-text-muted)',
    fontSize: '0.9rem',
  },
  error: {
    color: 'var(--color-danger)',
    marginBottom: '1rem',
  },
}
