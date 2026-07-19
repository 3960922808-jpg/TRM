import Store from 'electron-store'
import type { Conversation, ChatMessage } from '@shared/types'

interface ConversationsStore {
  conversations: Conversation[]
}

const store = new Store<ConversationsStore>({
  name: 'trm-conversations',
  defaults: {
    conversations: []
  }
})

function genId(): string {
  return `conv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

// 自动生成会话标题（取用户第一条消息前 30 字）
function genTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === 'user')
  if (!firstUser) return '新对话'
  const t = firstUser.content.replace(/\s+/g, ' ').trim()
  return t.length > 30 ? t.slice(0, 30) + '…' : t || '新对话'
}

export function listConversations(): Conversation[] {
  const all = store.get('conversations', [])
  return all
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
      return b.updatedAt - a.updatedAt
    })
    .map((c) => ({
      ...c,
      // 列表不返回完整消息，只返回前 1 条预览
      messages: c.messages.slice(-1)
    }))
}

export function getConversation(id: string): Conversation | null {
  const all = store.get('conversations', [])
  return all.find((c) => c.id === id) ?? null
}

export function saveConversation(conv: Conversation): Conversation {
  const all = store.get('conversations', [])
  const idx = all.findIndex((c) => c.id === conv.id)
  const updated: Conversation = {
    ...conv,
    updatedAt: Date.now(),
    title: conv.title || genTitle(conv.messages)
  }
  if (idx >= 0) {
    all[idx] = updated
  } else {
    all.push(updated)
  }
  store.set('conversations', all)
  return updated
}

export function deleteConversation(id: string): boolean {
  const all = store.get('conversations', [])
  const next = all.filter((c) => c.id !== id)
  store.set('conversations', next)
  return next.length < all.length
}

export function createConversation(messages: ChatMessage[] = []): Conversation {
  const conv: Conversation = {
    id: genId(),
    title: genTitle(messages),
    messages,
    createdAt: Date.now(),
    updatedAt: Date.now()
  }
  return saveConversation(conv)
}

export function togglePin(id: string): void {
  const all = store.get('conversations', [])
  const idx = all.findIndex((c) => c.id === id)
  if (idx >= 0) {
    all[idx].pinned = !all[idx].pinned
    store.set('conversations', all)
  }
}

export function clearAllConversations(): void {
  store.set('conversations', [])
}
