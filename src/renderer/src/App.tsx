import { useEffect, useState } from 'react'
import { Sidebar } from './components/Sidebar/Sidebar'
import { VoiceAssistant } from './components/VoiceAssistant/VoiceAssistant'
import { ChatInput } from './components/ChatInput/ChatInput'
import { DisplayPanel } from './components/DisplayPanel/DisplayPanel'
import { AgentPanel } from './components/AgentPanel/AgentPanel'
import { SkillsPanel } from './components/SkillsPanel/SkillsPanel'
import { SettingsModal } from './components/Settings/SettingsModal'
import { useSettingsStore } from './stores/settings'
import { useModelsStore } from './stores/models'
import { useConversationsStore } from './stores/conversations'
import { useSkillsStore } from './stores/skills'
import { useChatStore } from './stores/chat'

type RightView = 'chat' | 'agent' | 'skills'

export default function App(): JSX.Element {
  const loadSettings = useSettingsStore((s) => s.load)
  const loadModels = useModelsStore((s) => s.load)
  const loadConversations = useConversationsStore((s) => s.load)
  const loadSkills = useSkillsStore((s) => s.load)
  const settings = useSettingsStore((s) => s.settings)
  const messages = useChatStore((s) => s.messages)
  const clearChat = useChatStore((s) => s.clear)
  const selectConversation = useConversationsStore((s) => s.select)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [rightView, setRightView] = useState<RightView>('chat')

  useEffect(() => {
    loadSettings().then(() => loadModels())
    loadConversations()
    loadSkills()
  }, [loadSettings, loadModels, loadConversations, loadSkills])

  useEffect(() => {
    if (!settings) return
    const anyEnabled = Object.values(settings.providers).some((p) => p.enabled)
    if (!anyEnabled) setSettingsOpen(true)
  }, [settings])

  // 监听加载会话事件
  useEffect(() => {
    const handler = (e: Event) => {
      const conv = (e as CustomEvent<any>).detail
      if (conv && Array.isArray(conv.messages)) {
        clearChat()
        // 把消息灌入 chat store
        for (const msg of conv.messages) {
          useChatStore.setState((s) => ({ messages: [...s.messages, msg] }))
        }
      }
    }
    window.addEventListener('trm:load-conversation', handler)
    return () => window.removeEventListener('trm:load-conversation', handler)
  }, [clearChat])

  // 自动保存当前对话
  useEffect(() => {
    const id = useConversationsStore.getState().currentId
    if (!id || messages.length === 0) return
    const timer = setTimeout(() => {
      useConversationsStore.getState().saveCurrent(messages)
    }, 1500)
    return () => clearTimeout(timer)
  }, [messages])

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      {/* 左侧会话栏 */}
      <Sidebar onOpenSettings={() => setSettingsOpen(true)} />

      {/* 中间栏：上方语音助手 + 下方输入框 */}
      <aside className="flex flex-col gap-3 p-3 w-[380px] shrink-0">
        <VoiceAssistant />
        <ChatInput
          onOpenSettings={() => setSettingsOpen(true)}
          onSwitchToAgent={() => setRightView('agent')}
        />
      </aside>

      {/* 右侧：顶栏切换 + 内容区 */}
      <main className="flex-1 p-3 pl-0 flex flex-col gap-3 min-w-0">
        <div className="flex items-center gap-1 px-1">
          <TabButton active={rightView === 'chat'} onClick={() => setRightView('chat')}>
            对话
          </TabButton>
          <TabButton active={rightView === 'agent'} onClick={() => setRightView('agent')}>
            Agent
          </TabButton>
          <TabButton active={rightView === 'skills'} onClick={() => setRightView('skills')}>
            技能
          </TabButton>
          <div className="flex-1" />
          <button
            onClick={() => selectConversation(null)}
            className="text-xs text-trm-text-muted hover:text-trm-purple-glow px-2 py-1"
            title="新对话"
          >
            + 新对话
          </button>
        </div>

        <div className="flex-1 min-h-0">
          {rightView === 'chat' && <DisplayPanel />}
          {rightView === 'agent' && <AgentPanel />}
          {rightView === 'skills' && <SkillsPanel />}
        </div>
      </main>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }): JSX.Element {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 text-xs font-medium rounded-t-lg transition-colors ${
        active
          ? 'text-trm-purple-glow border-b-2 border-trm-purple-bright'
          : 'text-trm-text-muted hover:text-trm-text-primary border-b-2 border-transparent'
      }`}
    >
      {children}
    </button>
  )
}
