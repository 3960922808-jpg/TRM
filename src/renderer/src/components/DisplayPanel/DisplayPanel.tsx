import { useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { useChatStore } from '../../stores/chat'
import { useModelsStore } from '../../stores/models'
import { MessageItem } from './MessageItem'
import type { ChatMessage, ProviderId } from '@shared/types'

const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: 'OpenAI',
  claude: 'Claude',
  deepseek: 'DeepSeek',
  qwen: '通义千问',
  gemini: 'Gemini',
  ollama: 'Ollama'
}

export function DisplayPanel(): JSX.Element {
  const messages = useChatStore((s) => s.messages)
  const multiResults = useChatStore((s) => s.multiResults)
  const multiTargets = useModelsStore((s) => s.multiTargets)
  const clear = useChatStore((s) => s.clear)
  const scrollRef = useRef<HTMLDivElement>(null)

  // 自动滚动到底部
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, multiResults])

  const multiKeys = Object.keys(multiResults)
  const hasMulti = multiKeys.length > 0

  return (
    <div className="trm-panel h-full flex flex-col overflow-hidden">
      {/* 顶栏 */}
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-trm-border shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-trm-purple-glow animate-orb-pulse" />
          <h1 className="text-sm font-medium tracking-wide">TRM 展示台</h1>
        </div>
        <div className="flex items-center gap-2">
          {multiTargets.length > 0 && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-trm-purple-bright/20 text-trm-purple-glow border border-trm-purple-bright/30">
              并行模式 · {multiTargets.length} 模型
            </span>
          )}
          <button
            onClick={clear}
            className="text-xs text-trm-text-muted hover:text-trm-accent-pink transition-colors px-2 py-1"
            title="清空对话"
          >
            清空
          </button>
        </div>
      </header>

      {/* 消息列表 */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {messages.length === 0 && !hasMulti && <EmptyState />}

        {messages.map((msg) => (
          <MessageItem key={msg.id} msg={msg} />
        ))}

        {/* 多模型并行结果 */}
        {hasMulti && (
          <div className="space-y-3 animate-fade-in">
            <div className="text-[11px] text-trm-text-muted px-1">并行调用结果：</div>
            <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(multiKeys.length, 2)}, minmax(0, 1fr))` }}>
              {multiKeys.map((key) => {
                const arr = multiResults[key]
                const [provider, model] = key.split(':')
                const last = arr[arr.length - 1]
                return (
                  <div key={key} className="trm-panel p-3 flex flex-col gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-1.5 py-0.5 rounded bg-trm-purple-bright/20 text-trm-purple-glow border border-trm-purple-bright/30">
                        {PROVIDER_LABELS[provider as ProviderId]}
                      </span>
                      <span className="text-trm-text-secondary truncate">{model}</span>
                      {last?.streaming && (
                        <span className="ml-auto w-1.5 h-1.5 rounded-full bg-trm-purple-glow animate-pulse" />
                      )}
                    </div>
                    <MultiMessageContent msg={last} />
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function MultiMessageContent({ msg }: { msg?: ChatMessage }): JSX.Element {
  if (!msg) return <div className="text-xs text-trm-text-muted">等待响应…</div>
  return (
    <div className="markdown-body text-sm flex-1 overflow-y-auto max-h-[400px]">
      {msg.content ? (
        <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
          {msg.content}
        </ReactMarkdown>
      ) : msg.error ? (
        <div className="text-trm-accent-pink text-xs">{msg.error}</div>
      ) : (
        <div className="text-xs text-trm-text-muted">等待响应…</div>
      )}
    </div>
  )
}

function EmptyState(): JSX.Element {
  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-6">
      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-trm-purple-bright to-trm-purple-dim animate-orb-float mb-4 flex items-center justify-center">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5">
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
      </div>
      <h2 className="text-xl font-semibold text-trm-text-primary mb-2">欢迎使用 TRM</h2>
      <p className="text-sm text-trm-text-secondary max-w-md">
        本地AI编程助手 · 支持多模型并行 · 多模态输入输出 · 语音交互
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3 text-xs text-trm-text-muted max-w-md">
        <div className="trm-panel p-3">
          <div className="font-medium text-trm-purple-glow mb-1">多模型并行</div>
          <div>在模型选择器中点击"并行"添加多个目标</div>
        </div>
        <div className="trm-panel p-3">
          <div className="font-medium text-trm-purple-glow mb-1">语音输入</div>
          <div>点击左侧水球开始语音识别</div>
        </div>
        <div className="trm-panel p-3">
          <div className="font-medium text-trm-purple-glow mb-1">图片输入</div>
          <div>点击附件按钮上传图片（需多模态模型）</div>
        </div>
        <div className="trm-panel p-3">
          <div className="font-medium text-trm-purple-glow mb-1">本地隐私</div>
          <div>所有 API Key 仅存储在本机</div>
        </div>
      </div>
    </div>
  )
}
