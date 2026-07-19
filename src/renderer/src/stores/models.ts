import { create } from 'zustand'
import type { ModelInfo, ProviderId } from '@shared/types'

interface ModelsState {
  models: ModelInfo[]
  loaded: boolean
  selected: { provider: ProviderId; model: string } | null
  // 多模型并行时选中的目标列表
  multiTargets: Array<{ provider: ProviderId; model: string }>
  load: () => Promise<void>
  select: (provider: ProviderId, model: string) => void
  toggleMultiTarget: (provider: ProviderId, model: string) => void
  clearMultiTargets: () => void
}

export const useModelsStore = create<ModelsState>((set, get) => ({
  models: [],
  loaded: false,
  selected: null,
  multiTargets: [],
  load: async () => {
    const list = (await window.trm.listModels()) as ModelInfo[]
    set({ models: list, loaded: true })
    if (list.length > 0 && !get().selected) {
      set({ selected: { provider: list[0].provider, model: list[0].id } })
    }
  },
  select: (provider, model) => set({ selected: { provider, model } }),
  toggleMultiTarget: (provider, model) => {
    const cur = get().multiTargets
    const exists = cur.find((t) => t.provider === provider && t.model === model)
    if (exists) {
      set({ multiTargets: cur.filter((t) => !(t.provider === provider && t.model === model)) })
    } else {
      set({ multiTargets: [...cur, { provider, model }] })
    }
  },
  clearMultiTargets: () => set({ multiTargets: [] })
}))
