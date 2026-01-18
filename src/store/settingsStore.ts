import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const SETTINGS_STORAGE = 'fgaa-settings'

/**
 * Optional API keys and app settings.
 * Stored in localStorage only (never committed to repo).
 * Keys are kept in the user's browser.
 */
export type Settings = {
  grantsGovApiKey?: string
  samGovApiKey?: string
  federalRegisterApiKey?: string
  /** Client-only AI key (feature-flagged, stored in localStorage). */
  clientAiKey?: string
  /** Feature flag for client-only AI key; defaults to false. */
  clientAiKeyEnabled?: boolean
}

export type ApiKeyName = keyof Settings

type SettingsState = Settings & {
  setApiKey: (name: ApiKeyName, value: string | undefined) => void
  setClientAiKey: (value: string | undefined) => void
  setClientAiKeyEnabled: (value: boolean) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      clientAiKeyEnabled: false,
      setApiKey: (name: keyof Settings, value: string | undefined) => {
        set((s) => ({ ...s, [name]: value ?? undefined }))
      },
      setClientAiKey: (value) => set((s) => ({ ...s, clientAiKey: value ?? undefined })),
      setClientAiKeyEnabled: (value) => set((s) => ({ ...s, clientAiKeyEnabled: value })),
    }),
    {
      name: SETTINGS_STORAGE,
      partialize: (s) => ({
        grantsGovApiKey: s.grantsGovApiKey,
        samGovApiKey: s.samGovApiKey,
        federalRegisterApiKey: s.federalRegisterApiKey,
        clientAiKey: s.clientAiKey,
        clientAiKeyEnabled: s.clientAiKeyEnabled,
      }),
    }
  )
)
