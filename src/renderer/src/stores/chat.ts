import { create } from 'zustand'
import type { ChatMessage, MessageImage, ProviderId, ToolCall, ToolResult } from '@shared/types'

type MultiResult = Record<string, ChatMessage[]> // key: `${provider}:${model}`

interface ChatState {
  messages: ChatMessage[]
  multiResults: MultiResult
  isStreaming: boolean
  activeRequestId: string | null
  // 语音助手识别的文字暂存
  voiceTranscript: string

  appendUser: (text: string, images?: MessageImage[]) => void
  startStream: (requestId: string) => void
  appendDelta: (delta: string) => void
  appendImages: (images: MessageImage[]) => void
  appendToolCall: (call: ToolCall) => void
  appendToolResult: (result: ToolResult) => void
  finishStream: (error?: string) => void

  startMulti: (requestId: string, targets: Array<{ provider: ProviderId; model: string }>) => void
  appendMultiDelta: (target: { provider: ProviderId; model: string }, delta: string) => void
  finishMulti: (target: { provider: ProviderId; model: string }, error?: string) => void

  setVoiceTranscript: (t: string) => void
  clear: () => void
  stop: () => void
}

function genId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  multiResults: {},
  isStreaming: false,
  activeRequestId: null,
  voiceTranscript: '',

  appendUser: (text, images) => {
    const msg: ChatMessage = {
      id: genId(),
      role: 'user',
      content: text,
      images,
      timestamp: Date.now()
    }
    set((s) => ({ messages: [...s.messages, msg] }))
  },

  startStream: (requestId) => {
    const msg: ChatMessage = {
      id: genId(),
      role: 'assistant',
      content: '',
      streaming: true,
      timestamp: Date.now()
    }
    set((s) => ({
      messages: [...s.messages, msg],
      isStreaming: true,
      activeRequestId: requestId
    }))
  },

  appendDelta: (delta) => {
    if (!delta) return
    set((s) => {
      const msgs = [...s.messages]
      const last = msgs[msgs.length - 1]
      if (last && last.role === 'assistant' && last.streaming) {
        msgs[msgs.length - 1] = { ...last, content: last.content + delta }
      }
      return { messages: msgs }
    })
  },

  appendImages: (images) => {
    if (!images || images.length === 0) return
    set((s) => {
      const msgs = [...s.messages]
      const last = msgs[msgs.length - 1]
      if (last && last.role === 'assistant') {
        const existing = last.images ?? []
        msgs[msgs.length - 1] = { ...last, images: [...existing, ...images] }
      }
      return { messages: msgs }
    })
  },

  appendToolCall: (call) => {
    set((s) => {
      const msgs = [...s.messages]
      const last = msgs[msgs.length - 1]
      if (last && last.role === 'assistant') {
        const calls = last.toolCalls ?? []
        msgs[msgs.length - 1] = { ...last, toolCalls: [...calls, call] }
      }
      return { messages: msgs }
    })
  },

  appendToolResult: (result) => {
    set((s) => {
      const msgs = [...s.messages]
      const last = msgs[msgs.length - 1]
      if (last && last.role === 'assistant') {
        const results = last.toolResults ?? []
        msgs[msgs.length - 1] = { ...last, toolResults: [...results, result] }
      }
      return { messages: msgs }
    })
  },

  finishStream: (error) => {
    set((s) => {
      const msgs = [...s.messages]
      const last = msgs[msgs.length - 1]
      if (last && last.role === 'assistant') {
        msgs[msgs.length - 1] = {
          ...last,
          streaming: false,
          error,
          content: error && !last.content ? `**错误**: ${error}` : last.content
        }
      }
      return {
        messages: msgs,
        isStreaming: false,
        activeRequestId: null
      }
    })
  },

  startMulti: (_requestId, targets) => {
    // 为每个目标创建一条空消息
    const newResults: MultiResult = {}
    for (const t of targets) {
      const msg: ChatMessage = {
        id: genId(),
        role: 'assistant',
        content: '',
        streaming: true,
        provider: t.provider,
        model: t.model,
        timestamp: Date.now()
      }
      newResults[`${t.provider}:${t.model}`] = [msg]
    }
    set((s) => ({
      multiResults: { ...s.multiResults, ...newResults },
      isStreaming: true
    }))
  },

  appendMultiDelta: (target, delta) => {
    if (!delta) return
    const key = `${target.provider}:${target.model}`
    set((s) => {
      const arr = s.multiResults[key] ? [...s.multiResults[key]] : []
      const last = arr[arr.length - 1]
      if (last && last.streaming) {
        arr[arr.length - 1] = { ...last, content: last.content + delta }
      }
      return { multiResults: { ...s.multiResults, [key]: arr } }
    })
  },

  finishMulti: (target, error) => {
    const key = `${target.provider}:${target.model}`
    set((s) => {
      const arr = s.multiResults[key] ? [...s.multiResults[key]] : []
      const last = arr[arr.length - 1]
      if (last) {
        arr[arr.length - 1] = {
          ...last,
          streaming: false,
          error,
          content: error && !last.content ? `**错误**: ${error}` : last.content
        }
      }
      // 全部完成则结束 streaming 状态
      const allDone = Object.entries(s.multiResults).every(([k, v]) => {
        if (k === key) return !(arr[arr.length - 1]?.streaming)
        return !(v[v.length - 1]?.streaming)
      })
      return {
        multiResults: { ...s.multiResults, [key]: arr },
        isStreaming: !allDone
      }
    })
  },

  setVoiceTranscript: (t) => set({ voiceTranscript: t }),

  clear: () => set({ messages: [], multiResults: {}, isStreaming: false, activeRequestId: null }),

  stop: () => {
    const id = get().activeRequestId
    if (id) window.trm.chatStop(id)
    set({ isStreaming: false, activeRequestId: null })
  }
}))
