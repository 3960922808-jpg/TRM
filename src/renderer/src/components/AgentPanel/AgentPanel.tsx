import { useRef, useEffect, useState } from 'react'
import { useAgentStore } from '../../stores/agent'
import { useSettingsStore } from '../../stores/settings'
import { useModelsStore } from '../../stores/models'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { AgentStep, ToolCall, ToolResult } from '@shared/types'

export function AgentPanel(): JSX.Element {
  const goal = useAgentStore((s) => s.goal)
  const setGoal = useAgentStore((s) => s.setGoal)
  const isRunning = useAgentStore((s) => s.isRunning)
  const steps = useAgentStore((s) => s.steps)
  const finalAnswer = useAgentStore((s) => s.finalAnswer)
  const error = useAgentStore((s) => s.error)
  const run = useAgentStore((s) => s.run)
  const stop = useAgentStore((s) => s.stop)
  const clear = useAgentStore((s) => s.clear)
  const config = useAgentStore((s) => s.config)
  const setConfig = useAgentStore((s) => s.setConfig)
  const settings = useSettingsStore((s) => s.settings)
  const models = useModelsStore((s) => s.models)

  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [steps, finalAnswer])

  const availableModels = models.filter((m) => {
    const cfg = settings?.providers[m.provider]
    return cfg?.enabled
  })

  const handleRun = (): void => {
    if (!goal.trim()) return
    run()
  }

  return (
    <div className="trm-panel h-full flex flex-col overflow-hidden">
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-trm-border shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-trm-accent-cyan animate-orb-pulse" />
          <h2 className="text-sm font-medium">Agent 任务执行</h2>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={`${config.provider}:${config.model}`}
            onChange={(e) => {
              const [p, m] = e.target.value.split(':')
              setConfig({ provider: p as any, model: m })
            }}
            className="bg-trm-bg-elevated border border-trm-border rounded px-2 py-1 text-xs text-trm-text-primary focus:outline-none focus:border-trm-purple-bright"
          >
            {availableModels.length === 0 && <option>请先在设置中启用模型</option>}
            {availableModels.map((m) => (
              <option key={`${m.provider}:${m.id}`} value={`${m.provider}:${m.id}`}>
                {m.name} ({m.provider})
              </option>
            ))}
          </select>
          {isRunning ? (
            <button onClick={stop} className="trm-btn text-xs">
              停止
            </button>
          ) : (
            <button onClick={clear} className="trm-btn text-xs">
              清空
            </button>
          )}
        </div>
      </header>

      {/* 任务输入 */}
      <div className="p-3 border-b border-trm-border shrink-0">
        <textarea
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="描述你要 Agent 完成的任务，例如：&quot;把 D:/photos 下的图片按日期分类整理到子文件夹&quot;"
          rows={2}
          className="w-full bg-trm-bg-elevated border border-trm-border rounded-lg px-3 py-2 text-sm text-trm-text-primary placeholder-trm-text-muted focus:outline-none focus:border-trm-purple-bright resize-none"
        />
        <div className="flex items-center justify-between mt-2">
          <div className="flex items-center gap-2 text-[10px] text-trm-text-muted">
            <span>最大步数</span>
            <input
              type="number"
              min={1}
              max={30}
              value={config.maxSteps}
              onChange={(e) => setConfig({ maxSteps: parseInt(e.target.value) || 10 })}
              className="w-12 bg-trm-bg-elevated border border-trm-border rounded px-1 py-0.5 text-xs text-trm-text-primary focus:outline-none focus:border-trm-purple-bright"
            />
          </div>
          {isRunning ? (
            <button onClick={stop} className="trm-btn flex items-center gap-1 text-xs">
              <span className="w-1.5 h-1.5 bg-trm-accent-pink rounded-sm" />
              执行中…停止
            </button>
          ) : (
            <button onClick={handleRun} className="trm-btn-primary text-xs flex items-center gap-1">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              启动 Agent
            </button>
          )}
        </div>
      </div>

      {/* 步骤列表 */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
        {steps.length === 0 && !finalAnswer && !error && (
          <div className="h-full flex items-center justify-center text-center">
            <div>
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-trm-purple-bright to-trm-purple-dim mx-auto mb-3 flex items-center justify-center animate-orb-float">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5">
                  <path d="M12 2a10 10 0 100 20 10 10 0 000-20z" />
                  <path d="M12 6v6l4 2" />
                </svg>
              </div>
              <p className="text-sm text-trm-text-secondary">
                Agent 会自主规划、调用工具、反思执行
              </p>
              <p className="text-xs text-trm-text-muted mt-1">
                试试：&quot;帮我创建一个 hello.js 文件并运行&quot;
              </p>
            </div>
          </div>
        )}

        {steps.map((step, idx) => (
          <StepCard key={step.id} step={step} index={idx} />
        ))}

        {finalAnswer && (
          <div className="trm-panel p-3 border-trm-purple-bright/30 animate-fade-in">
            <div className="text-[11px] text-trm-purple-glow font-medium mb-2 flex items-center gap-1.5">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              最终答案
            </div>
            <div className="markdown-body text-sm">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{finalAnswer}</ReactMarkdown>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-trm-accent-pink/10 border border-trm-accent-pink/30 text-xs text-trm-accent-pink">
            ⚠ {error}
          </div>
        )}
      </div>
    </div>
  )
}

function StepCard({ step, index }: { step: AgentStep; index: number }): JSX.Element {
  const [expanded, setExpanded] = useState(true)
  const hasAction = !!step.action
  const hasResult = !!step.result

  return (
    <div className="border border-trm-border rounded-lg overflow-hidden bg-trm-bg-surface/40">
      {/* 步骤头 */}
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-trm-bg-hover"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-medium shrink-0 ${
          step.status === 'done' ? 'bg-trm-purple-bright text-white' :
          step.status === 'executing' ? 'bg-trm-accent-cyan text-trm-bg-deepest animate-pulse' :
          'bg-trm-bg-elevated text-trm-text-secondary'
        }`}>
          {index + 1}
        </div>
        <span className="text-xs text-trm-text-secondary">
          {step.status === 'planning' && '思考中'}
          {step.status === 'executing' && '执行工具'}
          {step.status === 'done' && '完成'}
        </span>
        {step.action && (
          <code className="text-[10px] text-trm-accent-cyan bg-trm-bg-deepest px-1.5 py-0.5 rounded">
            {step.action.name}
          </code>
        )}
        <div className="flex-1" />
        <svg
          width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          className={`text-trm-text-muted transition-transform ${expanded ? 'rotate-180' : ''}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </div>

      {/* 展开 */}
      {expanded && (
        <div className="px-3 pb-3 space-y-2">
          {step.thought && (
            <div>
              <div className="text-[10px] text-trm-text-muted mb-1">思考</div>
              <div className="text-xs text-trm-text-secondary whitespace-pre-wrap leading-relaxed">
                {step.thought}
              </div>
            </div>
          )}
          {hasAction && step.action && (
            <ToolCallView call={step.action} />
          )}
          {hasResult && step.result && (
            <ToolResultView result={step.result} />
          )}
        </div>
      )}
    </div>
  )
}

function ToolCallView({ call }: { call: ToolCall }): JSX.Element {
  return (
    <div>
      <div className="text-[10px] text-trm-text-muted mb-1">调用工具</div>
      <div className="bg-trm-bg-deepest rounded p-2 border border-trm-border">
        <code className="text-xs text-trm-accent-cyan">{call.name}</code>
        <pre className="text-[11px] text-trm-text-secondary mt-1 overflow-x-auto">
{JSON.stringify(call.arguments, null, 2)}
        </pre>
      </div>
    </div>
  )
}

function ToolResultView({ result }: { result: ToolResult }): JSX.Element {
  return (
    <div>
      <div className="text-[10px] text-trm-text-muted mb-1 flex items-center gap-1">
        执行结果
        {result.success ? (
          <span className="text-emerald-400">✓ 成功</span>
        ) : (
          <span className="text-trm-accent-pink">✗ 失败</span>
        )}
        {result.durationMs && (
          <span className="text-trm-text-muted">· {result.durationMs}ms</span>
        )}
      </div>
      <div className="bg-trm-bg-deepest rounded p-2 border border-trm-border">
        <pre className="text-[11px] text-trm-text-secondary overflow-x-auto max-h-60 whitespace-pre-wrap">
{result.output.slice(0, 2000)}{result.output.length > 2000 ? '\n…(已截断)' : ''}
        </pre>
      </div>
      {result.images && result.images.length > 0 && (
        <div className="flex gap-2 flex-wrap mt-2">
          {result.images.map((img, idx) => (
            <img
              key={idx}
              src={`data:${img.mimeType};base64,${img.data}`}
              alt={`产物 ${idx + 1}`}
              className="max-w-[160px] max-h-[160px] rounded border border-trm-border"
            />
          ))}
        </div>
      )}
    </div>
  )
}
