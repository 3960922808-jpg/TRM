import { useEffect, useState } from 'react'
import { VoiceAssistant } from './components/VoiceAssistant/VoiceAssistant'
import { ChatInput } from './components/ChatInput/ChatInput'
import { DisplayPanel } from './components/DisplayPanel/DisplayPanel'
import { SettingsModal } from './components/Settings/SettingsModal'
import { useSettingsStore } from './stores/settings'
import { useModelsStore } from './stores/models'

export default function App(): JSX.Element {
  const loadSettings = useSettingsStore((s) => s.load)
  const loadModels = useModelsStore((s) => s.load)
  const settings = useSettingsStore((s) => s.settings)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    loadSettings().then(() => loadModels())
  }, [loadSettings, loadModels])

  // 如果没有配置任何 provider，自动打开设置
  useEffect(() => {
    if (!settings) return
    const anyEnabled = Object.values(settings.providers).some((p) => p.enabled)
    if (!anyEnabled) setSettingsOpen(true)
  }, [settings])

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      {/* 左侧栏：上方语音助手正方形 + 下方输入框 */}
      <aside className="flex flex-col gap-3 p-3 w-[380px] shrink-0">
        <VoiceAssistant />
        <ChatInput onOpenSettings={() => setSettingsOpen(true)} />
      </aside>

      {/* 右侧展示台 */}
      <main className="flex-1 p-3 pl-0">
        <DisplayPanel />
      </main>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}
