import { useState, useRef, useEffect } from 'react'
import { useModelsStore } from '../../stores/models'
import type { ProviderId, ModelInfo } from '@shared/types'

const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: 'OpenAI',
  claude: 'Claude',
  deepseek: 'DeepSeek',
  qwen: '通义千问',
  gemini: 'Gemini',
  ollama: 'Ollama'
}

const PROVIDER_COLORS: Record<ProviderId, string> = {
  openai: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  claude: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  deepseek: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  qwen: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  gemini: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  ollama: 'bg-gray-500/20 text-gray-300 border-gray-500/30'
}

export function ModelSelector(): JSX.Element {
  const [open, setOpen] = useState(false)
  const models = useModelsStore((s) => s.models)
  const selected = useModelsStore((s) => s.selected)
  const select = useModelsStore((s) => s.select)
  const multiTargets = useModelsStore((s) => s.multiTargets)
  const toggleMultiTarget = useModelsStore((s) => s.toggleMultiTarget)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // 按 provider 分组
  const grouped: Record<string, ModelInfo[]> = models.reduce((acc, m) => {
    ;(acc[m.provider] = acc[m.provider] || []).push(m)
    return acc
  }, {} as Record<string, ModelInfo[]>)

  const multiCount = multiTargets.length

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="trm-btn flex items-center gap-2 min-w-[140px] justify-between"
      >
        <span className="flex items-center gap-1.5">
          {selected ? (
            <>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] border ${PROVIDER_COLORS[selected.provider]}`}
              >
                {PROVIDER_LABELS[selected.provider]}
              </span>
              <span className="text-xs truncate max-w-[100px]">
                {models.find((m) => m.provider === selected.provider && m.id === selected.model)?.name ?? selected.model}
              </span>
            </>
          ) : (
            <span className="text-xs text-trm-text-muted">选择模型</span>
          )}
        </span>
        {multiCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-trm-purple-bright/30 text-trm-purple-glow text-[10px]">
            +{multiCount}
          </span>
        )}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-80 max-h-96 overflow-y-auto trm-panel p-2 shadow-xl">
          <div className="text-[11px] text-trm-text-muted px-2 py-1 flex items-center justify-between">
            <span>主模型（单选）</span>
            {multiCount > 0 && (
              <span className="text-trm-purple-glow">已并行 {multiCount} 个</span>
            )}
          </div>
          {Object.entries(grouped).map(([provider, list]) => (
            <div key={provider} className="mb-1">
              <div className="text-[10px] uppercase tracking-wider text-trm-text-muted px-2 pt-2 pb-1">
                {PROVIDER_LABELS[provider as ProviderId]}
              </div>
              {(list as ModelInfo[]).map((m) => {
                const isSelected = selected?.provider === m.provider && selected?.model === m.id
                const isInMulti = multiTargets.some(
                  (t) => t.provider === m.provider && t.model === m.id
                )
                return (
                  <div
                    key={`${m.provider}:${m.id}`}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-trm-bg-hover cursor-pointer group"
                    onClick={() => {
                      select(m.provider, m.id)
                      setOpen(false)
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isSelected ? 'bg-trm-purple-glow' : 'bg-trm-text-muted'
                        }`}
                      />
                      <span className="text-sm truncate">{m.name}</span>
                      {m.multimodal && (
                        <span className="text-[9px] px-1 rounded bg-trm-accent-cyan/20 text-trm-accent-cyan">
                          多模态
                        </span>
                      )}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleMultiTarget(m.provider, m.id)
                      }}
                      className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                        isInMulti
                          ? 'bg-trm-purple-bright text-white border-trm-purple-bright'
                          : 'border-trm-border text-trm-text-muted hover:border-trm-purple-bright hover:text-trm-purple-glow opacity-0 group-hover:opacity-100'
                      }`}
                      title="加入并行调用"
                    >
                      并行
                    </button>
                  </div>
                )
              })}
            </div>
          ))}
          {models.length === 0 && (
            <div className="px-3 py-6 text-center text-sm text-trm-text-muted">
              暂无可用模型，请先在设置中启用并配置 API Key
            </div>
          )}
        </div>
      )}
    </div>
  )
}
