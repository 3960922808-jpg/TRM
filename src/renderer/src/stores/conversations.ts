import { create } from 'zustand'
import type { Conversation, ChatMessage } from '@shared/types'

interface ConversationsState {
  conversations: Conversation[]
  currentId: string | null
  loaded: boolean
  load: () => Promise<void>
  select: (id: string | null) => Promise<void>
  newConversation: () => Promise<string>
  saveCurrent: (messages: ChatMessage[], title?: string) => Promise<void>
  remove: (id: string) => Promise<void>
  togglePin: (id: string) => Promise<void>
}

export const useConversationsStore = create<ConversationsState>((set, get) => ({
  conversations: [],
  currentId: null,
  loaded: false,
  load: async () => {
    const list = await window.trm.listConversations()
    set({ conversations: list, loaded: true })
  },
  select: async (id) => {
    if (!id) {
      set({ currentId: null })
      return
    }
    const conv = await window.trm.getConversation(id)
    if (conv) {
      set({ currentId: id })
      // 触发 chat store 加载消息
      window.dispatchEvent(new CustomEvent('trm:load-conversation', { detail: conv }))
    }
  },
  newConversation: async () => {
    const conv = await window.trm.newConversation([])
    set((s) => ({ conversations: [conv, ...s.conversations], currentId: conv.id }))
    window.dispatchEvent(new CustomEvent('trm:load-conversation', { detail: conv }))
    return conv.id
  },
  saveCurrent: async (messages, title) => {
    const id = get().currentId
    if (!id) return
    const existing = get().conversations.find((c) => c.id === id)
    const conv: Conversation = {
      id,
      title: title || existing?.title || '新对话',
      messages,
      createdAt: existing?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
      pinned: existing?.pinned
    }
    const saved = await window.trm.saveConversation(conv)
    set((s) => ({
      conversations: s.conversations.map((c) => (c.id === id ? { ...saved, messages: c.messages } : c))
    }))
  },
  remove: async (id) => {
    await window.trm.deleteConversation(id)
    set((s) => ({
      conversations: s.conversations.filter((c) => c.id !== id),
      currentId: s.currentId === id ? null : s.currentId
    }))
  },
  togglePin: async (id) => {
    // 简化：直接重排
    const list = get().conversations
    const target = list.find((c) => c.id === id)
    if (target) {
      await window.trm.saveConversation({ ...target, pinned: !target.pinned })
      await get().load()
    }
  }
}))
