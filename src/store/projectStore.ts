import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  Project,
  ProjectProfile,
  ApplicationDraft,
  SelectedOpportunity,
} from '@/types/schemas'
import {
  emptyApplicationDraft,
  emptyProjectProfile,
} from '@/types/schemas'

const PROJECT_STORAGE = 'fgaa-projects'

function now() {
  return new Date().toISOString()
}

function generateId() {
  return `proj_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

type ProjectState = {
  projects: Project[]
  // Actions
  createProject: (name: string) => Project
  updateProject: (id: string, patch: Partial<Project>) => void
  updateProfile: (projectId: string, profile: Partial<ProjectProfile>) => void
  setSelectedOpportunity: (
    projectId: string,
    opportunity: SelectedOpportunity | undefined
  ) => void
  updateDraft: (projectId: string, draft: Partial<ApplicationDraft>) => void
  saveNofoText: (projectId: string, text: string) => void
  getProject: (id: string) => Project | undefined
  deleteProject: (id: string) => void
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      projects: [],

      createProject: (name: string) => {
        const id = generateId()
        const t = now()
        const project: Project = {
          id,
          name: name || 'Untitled Project',
          createdAt: t,
          updatedAt: t,
          projectProfile: emptyProjectProfile(),
          draft: emptyApplicationDraft(),
        }
        set((s) => ({ projects: [project, ...s.projects] }))
        return project
      },

      updateProject: (id: string, patch: Partial<Project>) => {
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: now() } : p
          ),
        }))
      },

      updateProfile: (projectId: string, profile: Partial<ProjectProfile>) => {
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  updatedAt: now(),
                  projectProfile: { ...p.projectProfile, ...profile },
                }
              : p
          ),
        }))
      },

      setSelectedOpportunity: (
        projectId: string,
        opportunity: SelectedOpportunity | undefined
      ) => {
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId
              ? { ...p, updatedAt: now(), selectedOpportunity: opportunity }
              : p
          ),
        }))
      },

      updateDraft: (projectId: string, draft: Partial<ApplicationDraft>) => {
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  updatedAt: now(),
                  draft: { ...p.draft, ...draft },
                }
              : p
          ),
        }))
      },

      saveNofoText: (projectId: string, text: string) => {
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId
              ? { ...p, updatedAt: now(), nofoTextInput: text }
              : p
          ),
        }))
      },

      getProject: (id: string) => get().projects.find((p) => p.id === id),

      deleteProject: (id: string) => {
        set((s) => ({
          projects: s.projects.filter((p) => p.id !== id),
        }))
      },
    }),
    {
      name: PROJECT_STORAGE,
      partialize: (s) => ({ projects: s.projects }),
    }
  )
)
