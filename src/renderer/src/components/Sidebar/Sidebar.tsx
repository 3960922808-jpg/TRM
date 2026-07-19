import { useConversationsStore } from '../../stores/conversations'
import { useChatStore } from '../../stores/chat'

interface SidebarProps {
  onOpenSettings: () => void
}

export function Sidebar({ onOpenSettings }: SidebarProps): JSX.Element {
  const conversations = useConversationsStore((s) => s.conversations)
  const currentId = useConversationsStore((s) => s.currentId)
  const select = useConversationsStore((s) => s.select)
  const newConv = useConversationsStore((s) => s.newConversation)
  const remove = useConversationsStore((s) => s.remove)
  const clearChat = useChatStore((s) => s.clear)

  const handleNew = async (): Promise<void> => {
    clearChat()
    await newConv()
  }

  const handleSelect = async (id: string): Promise<void> => {
    clearChat()
    await select(id)
  }

  const handleDelete = async (e: React.MouseEvent, id: string): Promise<void> => {
    e.stopPropagation()
    if (confirm('确定删除这个会话吗？')) {
      await remove(id)
      if (currentId === id) clearChat()
    }
  }

  return (
    <nav className="w-60 shrink-0 flex flex-col bg-trm-bg-deepest/50 border-r border-trm-border">
      {/* Logo */}
      <div className="p-4 border-b border-trm-border">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-trm-purple-bright to-trm-purple-dim flex items-center justify-center">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <div className="text-sm font-semibold">TRM</div>
            <div className="text-[10px] text-trm-text-muted">本地 AI 助手</div>
          </div>
        </div>
      </div>

      {/* 新对话按钮 */}
      <div className="p-2">
        <button
          onClick={handleNew}
          className="w-full trm-btn-primary flex items-center justify-center gap-1.5"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span className="text-xs">新对话</span>
        </button>
      </div>

      {/* 会话列表 */}
      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
        {conversations.length === 0 && (
          <div className="text-center text-xs text-trm-text-muted py-8 px-2">
            暂无历史会话
          </div>
        )}
        {conversations.map((conv) => (
          <div
            key={conv.id}
            onClick={() => handleSelect(conv.id)}
            className={`group px-2.5 py-2 rounded-lg cursor-pointer transition-colors ${
              currentId === conv.id
                ? 'bg-trm-purple-bright/20 border border-trm-purple-bright/30'
                : 'hover:bg-trm-bg-hover border border-transparent'
            }`}
          >
            <div className="flex items-center gap-1.5">
              {conv.pinned && (
                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" className="text-trm-purple-glow shrink-0">
                  <path d="M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" />
                </svg>
              )}
              <span className="text-xs truncate flex-1">{conv.title || '新对话'}</span>
              <button
                onClick={(e) => handleDelete(e, conv.id)}
                className="opacity-0 group-hover:opacity-100 text-trm-text-muted hover:text-trm-accent-pink transition-opacity"
                title="删除"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                </svg>
              </button>
            </div>
            <div className="text-[10px] text-trm-text-muted mt-0.5">
              {formatTime(conv.updatedAt)}
              {conv.messages.length > 0 && ` · ${conv.messages.length} 条`}
            </div>
          </div>
        ))}
      </div>

      {/* 底部 */}
      <div className="p-2 border-t border-trm-border">
        <button
          onClick={onOpenSettings}
          className="w-full px-3 py-2 rounded-lg text-xs text-trm-text-secondary hover:bg-trm-bg-hover flex items-center gap-2"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span>设置</span>
        </button>
      </div>
    </nav>
  )
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  }
  return d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })
}
