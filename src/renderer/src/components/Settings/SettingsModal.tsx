import { useEffect, useState } from 'react'
import { useSettingsStore } from '../../stores/settings'
import { useModelsStore } from '../../stores/models'
import { useAgentStore } from '../../stores/agent'
import type { ProviderId, ModelInfo, ToolDefinition } from '@shared/types'
import { TOOL_DEFINITIONS } from '@shared/tools-definitions'

const PROVIDER_INFO: Record<ProviderId, { label: string; keyLabel: string; keyPlaceholder: string; baseURLDefault: string; helpUrl: string }> = {
  openai: {
    label: 'OpenAI',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseURLDefault: 'https://api.openai.com/v1',
    helpUrl: 'https://platform.openai.com/api-keys'
  },
  claude: {
    label: 'Anthropic Claude',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-ant-...',
    baseURLDefault: 'https://api.anthropic.com',
    helpUrl: 'https://console.anthropic.com/settings/keys'
  },
  deepseek: {
    label: 'DeepSeek',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseURLDefault: 'https://api.deepseek.com/v1',
    helpUrl: 'https://platform.deepseek.com/api_keys'
  },
  qwen: {
    label: '通义千问 (DashScope)',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseURLDefault: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    helpUrl: 'https://dashscope.console.aliyun.com/apiKey'
  },
  gemini: {
    label: 'Google Gemini',
    keyLabel: 'API Key',
    keyPlaceholder: 'AIza...',
    baseURLDefault: 'https://generativelanguage.googleapis.com',
    helpUrl: 'https://aistudio.google.com/app/apikey'
  },
  ollama: {
    label: 'Ollama (本地)',
    keyLabel: '模型服务地址',
    keyPlaceholder: '无需 API Key',
    baseURLDefault: 'http://localhost:11434',
    helpUrl: 'https://ollama.ai'
  }
}

type Tab = 'providers' | 'voice' | 'agent' | 'about'

interface Props {
  open: boolean
  onClose: () => void
}

export function SettingsModal({ open, onClose }: Props): JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const updateProvider = useSettingsStore((s) => s.updateProvider)
  const setSettings = useSettingsStore((s) => s.setSettings)
  const loadModels = useModelsStore((s) => s.load)
  const models = useModelsStore((s) => s.models)
  const [tab, setTab] = useState<Tab>('providers')
  const [activeProvider, setActiveProvider] = useState<ProviderId>('openai')

  // 列出可用的 TTS 语音（浏览器原生）
  const [ttsVoices, setTtsVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    const load = () => setTtsVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.onvoiceschanged = load
    return () => {
      window.speechSynthesis.onvoiceschanged = null
    }
  }, [])

  if (!open || !settings) return <></>

  const providers = Object.keys(settings.providers) as ProviderId[]

  const handleSave = async (id: ProviderId, partial: Partial<typeof settings.providers[ProviderId]>): Promise<void> => {
    await updateProvider(id, partial)
    await loadModels()
  }

  const handleUpdate = async (partial: any): Promise<void> => {
    const next = { ...settings, ...partial }
    await setSettings(next)
  }

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="trm-panel w-[760px] max-w-[94vw] h-[600px] max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-5 py-3 border-b border-trm-border shrink-0">
          <h2 className="text-base font-semibold">设置</h2>
          <button onClick={onClose} className="text-trm-text-muted hover:text-trm-text-primary text-xl leading-none">×</button>
        </header>

        <div className="flex-1 flex min-h-0">
          {/* 左侧 Tab 列表 */}
          <nav className="w-52 border-r border-trm-border p-2 overflow-y-auto shrink-0">
            <TabBtn active={tab === 'providers'} onClick={() => setTab('providers')} label="AI 模型提供商" />
            <TabBtn active={tab === 'voice'} onClick={() => setTab('voice')} label="语音助手" />
            <TabBtn active={tab === 'agent'} onClick={() => setTab('agent')} label="Agent 配置" />
            <TabBtn active={tab === 'about'} onClick={() => setTab('about')} label="关于" />

            {tab === 'providers' && (
              <div className="mt-2 pt-2 border-t border-trm-border">
                <div className="text-[10px] uppercase tracking-wider text-trm-text-muted px-3 py-1">已启用</div>
                {providers.map((id) => {
                  const cfg = settings.providers[id]
                  if (!cfg.enabled) return null
                  return (
                    <button
                      key={id}
                      onClick={() => { setTab('providers'); setActiveProvider(id) }}
                      className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors ${
                        activeProvider === id ? 'bg-trm-purple-bright/15 text-trm-purple-glow' : 'hover:bg-trm-bg-hover text-trm-text-secondary'
                      }`}
                    >
                      <span>{PROVIDER_INFO[id].label}</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    </button>
                  )
                })}
              </div>
            )}
          </nav>

          {/* 右侧内容 */}
          <section className="flex-1 p-5 overflow-y-auto">
            {tab === 'providers' && (
              <ProviderEditor
                id={activeProvider}
                cfg={settings.providers[activeProvider]}
                enabledProviders={providers.filter((p) => settings.providers[p].enabled)}
                onSelectProvider={setActiveProvider}
                onSave={handleSave}
              />
            )}
            {tab === 'voice' && (
              <VoiceTab
                settings={settings}
                models={models}
                ttsVoices={ttsVoices}
                onUpdate={handleUpdate}
              />
            )}
            {tab === 'agent' && (
              <AgentTab
                settings={settings}
                models={models}
                tools={TOOL_DEFINITIONS}
                onUpdate={handleUpdate}
              />
            )}
            {tab === 'about' && <AboutTab settings={settings} />}
          </section>
        </div>

        <footer className="px-5 py-3 border-t border-trm-border shrink-0 flex items-center justify-between">
          <span className="text-xs text-trm-text-muted">所有配置仅保存在本机，不会上传</span>
          <button onClick={onClose} className="trm-btn-primary">完成</button>
        </footer>
      </div>
    </div>
  )
}

function TabBtn({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }): JSX.Element {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors mb-0.5 ${
        active
          ? 'bg-trm-purple-bright/20 text-trm-purple-glow border border-trm-purple-bright/30'
          : 'hover:bg-trm-bg-hover text-trm-text-secondary border border-transparent'
      }`}
    >
      {label}
    </button>
  )
}

function ProviderEditor({
  id,
  cfg,
  enabledProviders,
  onSelectProvider,
  onSave
}: {
  id: ProviderId
  cfg: any
  enabledProviders: ProviderId[]
  onSelectProvider: (p: ProviderId) => void
  onSave: (id: ProviderId, partial: any) => Promise<void>
}): JSX.Element {
  const info = PROVIDER_INFO[id]
  const [apiKey, setApiKey] = useState(cfg.apiKey ?? '')
  const [baseURL, setBaseURL] = useState(cfg.baseURL ?? info.baseURLDefault)
  const [enabled, setEnabled] = useState(cfg.enabled ?? false)
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)

  // 同步外部变化
  useEffect(() => {
    setApiKey(cfg.apiKey ?? '')
    setBaseURL(cfg.baseURL ?? info.baseURLDefault)
    setEnabled(cfg.enabled ?? false)
  }, [id, cfg.apiKey, cfg.baseURL, cfg.enabled, info.baseURLDefault])

  const handleApply = async (): Promise<void> => {
    setSaving(true)
    try {
      await onSave(id, { apiKey, baseURL, enabled })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <select
            value={id}
            onChange={(e) => onSelectProvider(e.target.value as ProviderId)}
            className="trm-input text-sm font-medium py-1.5"
          >
            {Object.keys(PROVIDER_INFO).map((p) => (
              <option key={p} value={p}>{PROVIDER_INFO[p as ProviderId].label}</option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <span className="text-xs text-trm-text-secondary">启用</span>
          <button
            onClick={() => setEnabled((v) => !v)}
            className={`relative w-10 h-5 rounded-full transition-colors ${enabled ? 'bg-trm-purple-bright' : 'bg-trm-bg-elevated'}`}
          >
            <span
              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                enabled ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </label>
      </div>

      <a href={info.helpUrl} target="_blank" rel="noreferrer" className="text-xs text-trm-purple-glow hover:underline block">
        获取 API Key →
      </a>

      <div>
        <label className="block text-xs text-trm-text-secondary mb-1.5">{info.keyLabel}</label>
        <div className="relative">
          <input
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={info.keyPlaceholder}
            className="trm-input w-full pr-16 font-mono text-sm"
          />
          <button
            onClick={() => setShowKey((v) => !v)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-trm-text-muted hover:text-trm-purple-glow"
          >
            {showKey ? '隐藏' : '显示'}
          </button>
        </div>
      </div>

      <div>
        <label className="block text-xs text-trm-text-secondary mb-1.5">Base URL</label>
        <input
          type="text"
          value={baseURL}
          onChange={(e) => setBaseURL(e.target.value)}
          placeholder={info.baseURLDefault}
          className="trm-input w-full font-mono text-sm"
        />
      </div>

      <div className="pt-2">
        <button onClick={handleApply} disabled={saving} className="trm-btn-primary">
          {saving ? '保存中…' : '保存并刷新模型列表'}
        </button>
      </div>

      {id === 'ollama' && (
        <div className="mt-4 p-3 rounded-lg bg-trm-bg-elevated/50 text-xs text-trm-text-secondary space-y-1">
          <div className="font-medium text-trm-purple-glow">Ollama 本地模型说明</div>
          <div>1. 安装 Ollama: <code className="text-trm-accent-cyan">https://ollama.ai</code></div>
          <div>2. 拉取模型: <code className="text-trm-accent-cyan">ollama pull llama3.2</code></div>
          <div>3. 启动后默认监听 <code className="text-trm-accent-cyan">http://localhost:11434</code></div>
          <div>4. 无需 API Key，只需启用并保存</div>
        </div>
      )}

      {enabledProviders.length > 0 && (
        <div className="mt-4 p-3 rounded-lg bg-trm-bg-elevated/30 text-xs text-trm-text-secondary">
          <div className="font-medium mb-1">已启用的提供商：</div>
          <div className="flex flex-wrap gap-1">
            {enabledProviders.map((p) => (
              <span key={p} className="px-2 py-0.5 rounded bg-trm-purple-bright/20 text-trm-purple-glow">
                {PROVIDER_INFO[p].label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function VoiceTab({
  settings,
  models,
  ttsVoices,
  onUpdate
}: {
  settings: any
  models: ModelInfo[]
  ttsVoices: SpeechSynthesisVoice[]
  onUpdate: (partial: any) => Promise<void>
}): JSX.Element {
  const va = settings.voiceAssistant
  const [enabled, setEnabled] = useState(va.enabled)
  const [ttsEnabled, setTtsEnabled] = useState(va.ttsEnabled)
  const [autoListen, setAutoListen] = useState(va.autoListen)
  const [provider, setProvider] = useState<ProviderId | null>(va.provider)
  const [model, setModel] = useState<string | null>(va.model)
  const [ttsVoice, setTtsVoice] = useState<string | null>(va.ttsVoice)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setEnabled(va.enabled)
    setTtsEnabled(va.ttsEnabled)
    setAutoListen(va.autoListen)
    setProvider(va.provider)
    setModel(va.model)
    setTtsVoice(va.ttsVoice)
  }, [va])

  const availableModels = models.filter((m) => !provider || m.provider === provider)

  const handleSave = async (): Promise<void> => {
    setSaving(true)
    try {
      await onUpdate({
        voiceAssistant: {
          ...settings.voiceAssistant,
          enabled,
          ttsEnabled,
          autoListen,
          provider,
          model,
          ttsVoice
        }
      })
    } finally {
      setSaving(false)
    }
  }

  // 试听
  const handleTest = (): void => {
    if (!window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance('你好，我是水球语音助手。')
    if (ttsVoice) {
      const v = ttsVoices.find((x) => x.name === ttsVoice)
      if (v) u.voice = v
    }
    u.rate = 1
    u.pitch = 1
    window.speechSynthesis.speak(u)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">语音助手</h3>
          <p className="text-xs text-trm-text-muted mt-0.5">水球独立接入语言模型，支持语音输入与 TTS 朗读</p>
        </div>
        <Toggle value={enabled} onChange={setEnabled} label="启用" />
      </div>

      <div className="space-y-3 pl-1">
        <div className="flex items-center justify-between">
          <span className="text-sm">语音识别（语音转文字）</span>
          <span className="text-xs text-trm-text-muted">使用浏览器 Web Speech API</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm">TTS 朗读回复</span>
          <Toggle value={ttsEnabled} onChange={setTtsEnabled} label="" />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm">朗读完继续监听</span>
          <Toggle value={autoListen} onChange={setAutoListen} label="" />
        </div>

        <div>
          <label className="block text-xs text-trm-text-secondary mb-1.5">TTS 语音</label>
          <select
            value={ttsVoice ?? ''}
            onChange={(e) => setTtsVoice(e.target.value || null)}
            className="trm-input w-full text-sm"
          >
            <option value="">系统默认</option>
            {ttsVoices.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
          <button onClick={handleTest} className="trm-btn mt-2 text-xs">试听</button>
        </div>

        <div className="pt-2 border-t border-trm-border">
          <div className="text-sm font-medium mb-2">语音助手所用 AI 模型</div>
          <p className="text-xs text-trm-text-muted mb-2">不指定时使用默认模型</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-trm-text-secondary mb-1">提供商</label>
              <select
                value={provider ?? ''}
                onChange={(e) => {
                  setProvider(e.target.value ? (e.target.value as ProviderId) : null)
                  setModel(null)
                }}
                className="trm-input w-full text-sm"
              >
                <option value="">（默认）</option>
                {Object.keys(settings.providers).map((p) => {
                  const cfg = settings.providers[p]
                  return (
                    <option key={p} value={p} disabled={!cfg.enabled}>
                      {PROVIDER_INFO[p as ProviderId].label}{cfg.enabled ? '' : ' (未启用)'}
                    </option>
                  )
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs text-trm-text-secondary mb-1">模型</label>
              <select
                value={model ?? ''}
                onChange={(e) => setModel(e.target.value || null)}
                className="trm-input w-full text-sm"
                disabled={!provider}
              >
                <option value="">（默认）</option>
                {availableModels.map((m) => (
                  <option key={`${m.provider}:${m.id}`} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="pt-2">
          <button onClick={handleSave} disabled={saving} className="trm-btn-primary">
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </div>
    </div>
  )
}

function AgentTab({
  settings,
  models,
  tools,
  onUpdate
}: {
  settings: any
  models: ModelInfo[]
  tools: ToolDefinition[]
  onUpdate: (partial: any) => Promise<void>
}): JSX.Element {
  const ag = settings.agent
  const [provider, setProvider] = useState<ProviderId | null>(ag.defaultProvider)
  const [model, setModel] = useState<string | null>(ag.defaultModel)
  const [maxSteps, setMaxSteps] = useState(ag.maxSteps)
  const [requireConfirmation, setRequireConfirmation] = useState(ag.requireConfirmation)
  const [allowedTools, setAllowedTools] = useState<string[]>(ag.allowedTools ?? [])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setProvider(ag.defaultProvider)
    setModel(ag.defaultModel)
    setMaxSteps(ag.maxSteps)
    setRequireConfirmation(ag.requireConfirmation)
    setAllowedTools(ag.allowedTools ?? [])
  }, [ag])

  const availableModels = models.filter((m) => !provider || m.provider === provider)

  const toggleTool = (name: string): void => {
    setAllowedTools((prev) =>
      prev.includes(name) ? prev.filter((t) => t !== name) : [...prev, name]
    )
  }

  const handleSave = async (): Promise<void> => {
    setSaving(true)
    try {
      const cfg = {
        defaultProvider: provider,
        defaultModel: model,
        maxSteps,
        requireConfirmation,
        allowedTools
      }
      await onUpdate({ agent: { ...settings.agent, ...cfg } })
      // 同步更新 agent store
      useAgentStore.getState().setConfig({
        provider: provider ?? 'openai',
        model: model ?? 'gpt-4o',
        maxSteps,
        requireConfirmation,
        allowedTools
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-medium">Agent 配置</h3>
        <p className="text-xs text-trm-text-muted mt-0.5">Agent 用于自动规划与执行多步骤任务</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs text-trm-text-secondary mb-1">默认提供商</label>
          <select
            value={provider ?? ''}
            onChange={(e) => {
              setProvider(e.target.value ? (e.target.value as ProviderId) : null)
              setModel(null)
            }}
            className="trm-input w-full text-sm"
          >
            <option value="">（使用默认模型）</option>
            {Object.keys(settings.providers).map((p) => {
              const cfg = settings.providers[p]
              return (
                <option key={p} value={p} disabled={!cfg.enabled}>
                  {PROVIDER_INFO[p as ProviderId].label}{cfg.enabled ? '' : ' (未启用)'}
                </option>
              )
            })}
          </select>
        </div>
        <div>
          <label className="block text-xs text-trm-text-secondary mb-1">默认模型</label>
          <select
            value={model ?? ''}
            onChange={(e) => setModel(e.target.value || null)}
            className="trm-input w-full text-sm"
            disabled={!provider}
          >
            <option value="">（默认）</option>
            {availableModels.map((m) => (
              <option key={`${m.provider}:${m.id}`} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-trm-text-secondary mb-1">最大步数</label>
          <input
            type="number"
            min={1}
            max={50}
            value={maxSteps}
            onChange={(e) => setMaxSteps(Math.max(1, Math.min(50, parseInt(e.target.value) || 10)))}
            className="trm-input w-full text-sm"
          />
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 cursor-pointer">
            <Toggle value={requireConfirmation} onChange={setRequireConfirmation} label="" />
            <span className="text-sm">每步需要确认</span>
          </label>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs text-trm-text-secondary">允许的工具</label>
          <button
            onClick={() => setAllowedTools(allowedTools.length === tools.length ? [] : tools.map((t) => t.name))}
            className="text-[10px] text-trm-purple-glow hover:underline"
          >
            {allowedTools.length === tools.length ? '全部禁用' : '全部启用'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto p-1">
          {tools.map((t) => {
            const on = allowedTools.includes(t.name)
            return (
              <label
                key={t.name}
                className={`flex items-start gap-2 px-2 py-1.5 rounded cursor-pointer border transition-colors ${
                  on ? 'border-trm-purple-bright/40 bg-trm-purple-bright/10' : 'border-trm-border hover:bg-trm-bg-hover'
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggleTool(t.name)}
                  className="mt-0.5 accent-trm-purple-bright"
                />
                <div className="min-w-0">
                  <div className="text-xs font-mono truncate">{t.name}</div>
                  <div className="text-[10px] text-trm-text-muted line-clamp-2">{t.description}</div>
                  {t.requiresConfirmation && (
                    <div className="text-[9px] text-trm-accent-pink mt-0.5">⚠ 需确认</div>
                  )}
                </div>
              </label>
            )
          })}
        </div>
      </div>

      <div className="pt-2">
        <button onClick={handleSave} disabled={saving} className="trm-btn-primary">
          {saving ? '保存中…' : '保存'}
        </button>
      </div>
    </div>
  )
}

function AboutTab({ settings }: { settings: any }): JSX.Element {
  const enabledProviders = (Object.keys(settings.providers) as ProviderId[]).filter(
    (p) => settings.providers[p].enabled
  )
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-medium">关于 TRM</h3>
        <p className="text-xs text-trm-text-muted mt-0.5">本地 AI 助手 · 暗黑紫主题</p>
      </div>

      <div className="space-y-2 text-sm">
        <Row label="版本" value="1.0.0" />
        <Row label="已启用提供商" value={enabledProviders.length.toString()} />
        <Row label="默认模型" value={settings.defaultModel ? `${settings.defaultModel.provider} / ${settings.defaultModel.model}` : '未设置'} />
        <Row label="已启用技能数" value={settings.enabledSkills?.length?.toString() ?? '0'} />
        <Row label="代码执行目录" value={settings.codeExecution?.workingDirectory ?? '-'} />
      </div>

      <div className="mt-4 p-3 rounded-lg bg-trm-bg-elevated/40 text-xs text-trm-text-secondary space-y-2">
        <div className="font-medium text-trm-purple-glow">隐私说明</div>
        <p>• 所有 API Key 与配置仅保存在本机，不会上传</p>
        <p>• 对话历史保存在本机 AppData 中</p>
        <p>• 与 AI 模型通信时，仅将当前对话内容发送给所选提供商</p>
        <p>• Agent 执行的命令/文件操作均在本地完成</p>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3 py-1 border-b border-trm-border/40">
      <span className="text-xs text-trm-text-muted">{label}</span>
      <span className="text-xs text-trm-text-primary font-mono truncate">{value}</span>
    </div>
  )
}

function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }): JSX.Element {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      {label && <span className="text-xs text-trm-text-secondary">{label}</span>}
      <button
        onClick={() => onChange(!value)}
        className={`relative w-10 h-5 rounded-full transition-colors ${value ? 'bg-trm-purple-bright' : 'bg-trm-bg-elevated'}`}
      >
        <span
          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
            value ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </label>
  )
}
