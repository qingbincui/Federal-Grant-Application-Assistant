import { create } from 'zustand'

export type ToastType = 'success' | 'error' | 'info'

export type Toast = {
  id: string
  message: string
  type: ToastType
}

type ToastState = {
  toasts: Toast[]
  add: (message: string, type?: ToastType) => string
  remove: (id: string) => void
}

const DURATION_MS = 4500

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  add: (message, type = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }))
    setTimeout(() => get().remove(id), DURATION_MS)
    return id
  },
  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

/** Helpers for use outside React (e.g. in async handlers). */
export const toast = {
  success: (m: string) => useToastStore.getState().add(m, 'success'),
  error: (m: string) => useToastStore.getState().add(m, 'error'),
  info: (m: string) => useToastStore.getState().add(m, 'info'),
}
