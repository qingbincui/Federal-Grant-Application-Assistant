'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useProjectStore } from '@/store/projectStore'
import { toast } from '@/store/toastStore'
import { trackEvent } from '@/lib/analytics'

export function MyProjects() {
  const router = useRouter()
  const { projects, createProject } = useProjectStore()
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')

  const handleCreate = () => {
    const name = newName.trim() || 'Untitled Project'
    const project = createProject(name)
    setNewName('')
    setShowCreate(false)
    toast.success('Project created')
    trackEvent('project_created', { projectId: project.id })
    router.push(`/projects/${project.id}`)
  }

  const handleSelect = (id: string) => {
    router.push(`/projects/${id}`)
  }

  return (
    <div style={styles.layout}>
      <header style={styles.header}>
        <nav style={styles.nav}>
          <span style={styles.navActive}>My Projects</span>
          <span style={styles.navSep}>·</span>
          <Link href="/search">Search</Link>
          <span style={styles.navSep}>·</span>
          <Link href="/settings">Settings</Link>
        </nav>
        <h1 style={styles.title}>My Projects</h1>
        <p style={styles.subtitle}>
          Federal Grant Application Assistant
        </p>
      </header>

      <main style={styles.main}>
        <div style={styles.toolbar}>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            style={styles.createBtn}
          >
            + Create Project
          </button>
        </div>

        {showCreate && (
          <div style={styles.createCard}>
            <label htmlFor="new-project-name" style={styles.label}>
              Project name
            </label>
            <div style={styles.createRow}>
              <input
                id="new-project-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                placeholder="e.g. Community Health Initiative"
                style={styles.input}
                autoFocus
              />
              <button type="button" onClick={handleCreate} style={styles.primaryBtn}>
                Create
              </button>
              <button
                type="button"
                onClick={() => { setShowCreate(false); setNewName('') }}
                style={styles.secondaryBtn}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {projects.length === 0 && !showCreate ? (
          <div style={styles.empty}>
            <p style={styles.emptyText}>No projects yet.</p>
            <p style={styles.emptyHint}>Create a project to start building your grant application.</p>
          </div>
        ) : (
          <ul style={styles.list}>
            {projects.map((p) => (
              <li key={p.id} style={styles.item}>
                <button
                  type="button"
                  onClick={() => handleSelect(p.id)}
                  className="project-card"
                  style={styles.card}
                >
                  <span style={styles.cardName}>{p.name}</span>
                  <span style={styles.cardMeta}>
                    Updated {new Date(p.updatedAt).toLocaleDateString()}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  layout: {
    maxWidth: 640,
    margin: '0 auto',
    padding: '2rem 1.5rem',
  },
  header: {
    marginBottom: '2rem',
  },
  nav: {
    fontSize: '0.9rem',
    marginBottom: '0.5rem',
  },
  navActive: {
    color: 'var(--color-text-muted)',
    fontWeight: 600,
  },
  navSep: {
    margin: '0 0.5rem',
    color: 'var(--color-text-muted)',
  },
  title: {
    fontFamily: 'var(--font-serif)',
    fontSize: '1.75rem',
    fontWeight: 700,
    margin: 0,
    color: 'var(--color-text)',
  },
  subtitle: {
    margin: '0.25rem 0 0',
    color: 'var(--color-text-muted)',
    fontSize: '0.95rem',
  },
  main: {},
  toolbar: {
    marginBottom: '1.25rem',
  },
  createBtn: {
    padding: '0.6rem 1rem',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--color-accent)',
    background: 'var(--color-accent)',
    color: '#fff',
    fontWeight: 600,
    fontSize: '0.9rem',
  },
  createCard: {
    background: 'var(--color-surface)',
    borderRadius: 'var(--radius)',
    padding: '1.25rem',
    marginBottom: '1.25rem',
    boxShadow: 'var(--shadow)',
    border: '1px solid var(--color-border)',
  },
  label: {
    display: 'block',
    fontSize: '0.85rem',
    fontWeight: 600,
    color: 'var(--color-text)',
    marginBottom: '0.5rem',
  },
  createRow: {
    display: 'flex',
    gap: '0.75rem',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  input: {
    flex: '1 1 200px',
    minWidth: 0,
    padding: '0.6rem 0.75rem',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
  },
  primaryBtn: {
    padding: '0.6rem 1rem',
    borderRadius: 'var(--radius)',
    border: 'none',
    background: 'var(--color-accent)',
    color: '#fff',
    fontWeight: 600,
  },
  secondaryBtn: {
    padding: '0.6rem 1rem',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--color-border)',
    background: 'transparent',
    color: 'var(--color-text)',
  },
  empty: {
    textAlign: 'center',
    padding: '3rem 1rem',
    color: 'var(--color-text-muted)',
  },
  emptyText: {
    fontSize: '1.1rem',
    margin: 0,
  },
  emptyHint: {
    margin: '0.5rem 0 0',
    fontSize: '0.9rem',
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  item: {
    marginBottom: '0.75rem',
  },
  card: {
    display: 'block',
    width: '100%',
    textAlign: 'left',
    padding: '1rem 1.25rem',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    boxShadow: 'var(--shadow)',
    transition: 'border-color 0.15s, box-shadow 0.15s',
  },
  cardName: {
    display: 'block',
    fontWeight: 600,
    color: 'var(--color-text)',
  },
  cardMeta: {
    display: 'block',
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
    marginTop: '0.25rem',
  },
}
