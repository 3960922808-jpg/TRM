import { useState } from 'react'
import { useSettingsStore } from '../../stores/settings'
import { useModelsStore } from '../../stores/models'
import type { ProviderId } from '@shared/types'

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

interface Props {
  open: boolean
  onClose: () => void
}

export function SettingsModal({ open, onClose }: Props): JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const updateProvider = useSettingsStore((s) => s.updateProvider)
  const loadModels = useModelsStore((s) => s.load)
  const [activeProvider, setActiveProvider] = useState<ProviderId>('openai')

  if (!open || !settings) return <></>

  const providers = Object.keys(settings.providers) as ProviderId[]

  const handleSave = async (id: ProviderId, partial: Partial<typeof settings.providers[ProviderId]>): Promise<void> => {
    await updateProvider(id, partial)
    // 重新加载模型列表
    await loadModels()
  }

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="trm-panel w-[720px] max-w-[92vw] h-[560px] max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-5 py-3 border-b border-trm-border shrink-0">
          <h2 className="text-base font-semibold">设置</h2>
          <button onClick={onClose} className="text-trm-text-muted hover:text-trm-text-primary text-xl leading-none">
            ×
          </button>
        </header>

        <div className="flex-1 flex min-h-0">
          {/* 左侧 provider 列表 */}
          <nav className="w-48 border-r border-trm-border p-2 overflow-y-auto shrink-0">
            {providers.map((id) => {
              const cfg = settings.providers[id]
              const info = PROVIDER_INFO[id]
              return (
                <button
                  key={id}
                  onClick={() => setActiveProvider(id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors mb-0.5 ${
                    activeProvider === id
                      ? 'bg-trm-purple-bright/20 text-trm-purple-glow border border-trm-purple-bright/30'
                      : 'hover:bg-trm-bg-hover text-trm-text-secondary border border-transparent'
                  }`}
                >
                  <span>{info.label}</span>
                  {cfg.enabled && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                </button>
              )
            })}
          </nav>

          {/* 右侧配置表单 */}
          <section className="flex-1 p-5 overflow-y-auto">
            <ProviderEditor
              id={activeProvider}
              cfg={settings.providers[activeProvider]}
              onSave={handleSave}
            />
          </section>
        </div>

        <footer className="px-5 py-3 border-t border-trm-border shrink-0 flex items-center justify-between">
          <span className="text-xs text-trm-text-muted">
            所有配置仅保存在本机，不会上传
          </span>
          <button onClick={onClose} className="trm-btn-primary">
            完成
          </button>
        </footer>
      </div>
    </div>
  )
}

function ProviderEditor({
  id,
  cfg,
  onSave
}: {
  id: ProviderId
  cfg: any
  onSave: (id: ProviderId, partial: any) => Promise<void>
}): JSX.Element {
  const info = PROVIDER_INFO[id]
  const [apiKey, setApiKey] = useState(cfg.apiKey ?? '')
  const [baseURL, setBaseURL] = useState(cfg.baseURL ?? info.baseURLDefault)
  const [enabled, setEnabled] = useState(cfg.enabled ?? false)
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)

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
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-medium">{info.label}</h3>
          <a
            href={info.helpUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-trm-purple-glow hover:underline"
          >
            获取 API Key →
          </a>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <span className="text-xs text-trm-text-secondary">启用</span>
          <button
            onClick={() => setEnabled((v) => !v)}
            className={`relative w-10 h-5 rounded-full transition-colors ${
              enabled ? 'bg-trm-purple-bright' : 'bg-trm-bg-elevated'
            }`}
          >
            <span
              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                enabled ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </label>
      </div>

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
        <button
          onClick={handleApply}
          disabled={saving}
          className="trm-btn-primary"
        >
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
    </div>
  )
}
