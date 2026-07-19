import { create } from 'zustand'
import type { AppSettings, ProviderConfig, ProviderId } from '@shared/types'

interface SettingsState {
  settings: AppSettings | null
  loaded: boolean
  load: () => Promise<void>
  setSettings: (s: AppSettings) => Promise<void>
  updateProvider: (id: ProviderId, partial: Partial<ProviderConfig>) => Promise<void>
  setDefaultModel: (provider: ProviderId, model: string) => Promise<void>
  setVoiceAssistant: (cfg: {
    enabled?: boolean
    provider?: ProviderId | null
    model?: string | null
  }) => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  loaded: false,
  load: async () => {
    const s = await window.trm.getSettings()
    set({ settings: s, loaded: true })
  },
  setSettings: async (s) => {
    await window.trm.setSettings(s)
    set({ settings: s })
  },
  updateProvider: async (id, partial) => {
    const cur = get().settings
    if (!cur) return
    const next: AppSettings = {
      ...cur,
      providers: {
        ...cur.providers,
        [id]: { ...cur.providers[id], ...partial }
      }
    }
    await window.trm.setSettings(next)
    set({ settings: next })
  },
  setDefaultModel: async (provider, model) => {
    const cur = get().settings
    if (!cur) return
    const next: AppSettings = {
      ...cur,
      defaultModel: { provider, model }
    }
    await window.trm.setSettings(next)
    set({ settings: next })
  },
  setVoiceAssistant: async (cfg) => {
    const cur = get().settings
    if (!cur) return
    const next: AppSettings = {
      ...cur,
      voiceAssistant: { ...cur.voiceAssistant, ...cfg }
    }
    await window.trm.setSettings(next)
    set({ settings: next })
  }
}))
