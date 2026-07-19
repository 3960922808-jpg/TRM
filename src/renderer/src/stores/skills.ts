import { create } from 'zustand'
import type { SkillManifest } from '@shared/types'

interface SkillsState {
  skills: SkillManifest[]
  loaded: boolean
  load: () => Promise<void>
  toggle: (id: string, enabled: boolean) => Promise<void>
}

export const useSkillsStore = create<SkillsState>((set) => ({
  skills: [],
  loaded: false,
  load: async () => {
    const list = await window.trm.listSkills()
    set({ skills: list, loaded: true })
  },
  toggle: async (id, enabled) => {
    await window.trm.setSkillEnabled(id, enabled)
    set((s) => ({
      skills: s.skills.map((sk) => (sk.id === id ? { ...sk, enabled } : sk))
    }))
  }
}))

// 根据输入文本推荐技能
export function recommendSkills(skills: SkillManifest[], text: string, topN = 3): SkillManifest[] {
  const input = text.toLowerCase()
  return skills
    .filter((s) => s.enabled)
    .map((s) => {
      let score = 0
      for (const kw of s.keywords) {
        if (input.includes(kw.toLowerCase())) score += kw.length
      }
      return { skill: s, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN)
    .map((x) => x.skill)
}
