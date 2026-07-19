import { create } from 'zustand'
import type { AgentStep, AgentConfig, ProviderId } from '@shared/types'

interface AgentState {
  isRunning: boolean
  goal: string
  steps: AgentStep[]
  finalAnswer: string | null
  error: string | null
  requestId: string | null
  config: AgentConfig

  setGoal: (g: string) => void
  setConfig: (c: Partial<AgentConfig>) => void
  run: (goal?: string) => void
  stop: () => void
  clear: () => void
  handleStep: (step: any) => void
}

export const useAgentStore = create<AgentState>((set, get) => ({
  isRunning: false,
  goal: '',
  steps: [],
  finalAnswer: null,
  error: null,
  requestId: null,
  config: {
    provider: 'openai' as ProviderId,
    model: 'gpt-4o',
    maxSteps: 10,
    allowedTools: [],
    requireConfirmation: false
  },

  setGoal: (g) => set({ goal: g }),
  setConfig: (c) => set((s) => ({ config: { ...s.config, ...c } })),

  run: (goal) => {
    const g = goal ?? get().goal
    if (!g.trim()) return
    const cfg = get().config
    set({
      isRunning: true,
      goal: g,
      steps: [],
      finalAnswer: null,
      error: null
    })
    const requestId = window.trm.runAgent(g, cfg, (step) => {
      get().handleStep(step)
    })
    set({ requestId })
  },

  stop: () => {
    const id = get().requestId
    if (id) window.trm.stopAgent(id)
    set({ isRunning: false, requestId: null })
  },

  clear: () => set({
    steps: [],
    finalAnswer: null,
    error: null,
    goal: '',
    isRunning: false
  }),

  handleStep: (step) => {
    if (step.error) {
      set({ error: step.error, isRunning: false })
      return
    }
    if (step.done && step.finalAnswer) {
      set((s) => ({
        steps: [...s.steps, {
          id: `step_${s.steps.length}`,
          status: 'done',
          thought: step.thought || step.finalAnswer,
          action: step.action,
          result: step.result,
          timestamp: Date.now()
        }],
        finalAnswer: step.finalAnswer,
        isRunning: false
      }))
      return
    }
    if (step.done) {
      set({ isRunning: false })
      return
    }
    set((s) => ({
      steps: [...s.steps, {
        id: `step_${s.steps.length}`,
        status: step.action ? 'executing' : 'planning',
        thought: step.thought || '',
        action: step.action,
        result: step.result,
        timestamp: Date.now()
      }]
    }))
  }
}))
