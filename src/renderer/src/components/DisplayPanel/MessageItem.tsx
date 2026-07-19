import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import type { ChatMessage, ToolCall, ToolResult } from '@shared/types'

export function MessageItem({ msg }: { msg: ChatMessage }): JSX.Element {
  const isUser = msg.role === 'user'

  return (
    <div className={`flex gap-3 animate-slide-up ${isUser ? 'flex-row-reverse' : ''}`}>
      {/* 头像 */}
      <div
        className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-xs font-medium ${
          isUser
            ? 'bg-trm-purple-dim text-trm-purple-glow'
            : 'bg-gradient-to-br from-trm-purple-bright to-trm-purple-dim text-white'
        }`}
      >
        {isUser ? '你' : 'AI'}
      </div>

      {/* 内容 */}
      <div className={`flex-1 min-w-0 ${isUser ? 'flex flex-col items-end' : ''}`}>
        <div
          className={`inline-block max-w-full ${
            isUser
              ? 'bg-trm-bg-elevated rounded-2xl rounded-tr-sm px-3 py-2'
              : 'bg-trm-bg-surface/50 rounded-2xl rounded-tl-sm px-3 py-2 border border-trm-border'
          }`}
        >
          {/* 模型标签 */}
          {!isUser && msg.provider && (
            <div className="mb-1 text-[10px] text-trm-text-muted">
              {msg.provider}{msg.model ? ` / ${msg.model}` : ''}
            </div>
          )}

          {/* 图片 */}
          {msg.images && msg.images.length > 0 && (
            <div className="flex gap-2 flex-wrap mb-2">
              {msg.images.map((img, idx) => (
                <img
                  key={idx}
                  src={img.url ?? `data:${img.mimeType};base64,${img.data}`}
                  alt={`附件 ${idx + 1}`}
                  className="max-w-[240px] max-h-[240px] rounded-lg border border-trm-border cursor-pointer hover:opacity-90"
                  onClick={(e) => {
                    const t = e.target as HTMLImageElement
                    if (t.requestFullscreen) t.requestFullscreen()
                  }}
                />
              ))}
            </div>
          )}

          {/* 文本 */}
          {msg.content && (
            <div className="markdown-body text-sm">
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
                {msg.content}
              </ReactMarkdown>
            </div>
          )}

          {/* 工具调用 */}
          {msg.toolCalls && msg.toolCalls.length > 0 && (
            <div className="mt-2 space-y-1">
              {msg.toolCalls.map((tc) => (
                <ToolCallView key={tc.id} call={tc} />
              ))}
            </div>
          )}

          {/* 工具结果 */}
          {msg.toolResults && msg.toolResults.length > 0 && (
            <div className="mt-2 space-y-1">
              {msg.toolResults.map((tr) => (
                <ToolResultView key={tr.toolCallId} result={tr} />
              ))}
            </div>
          )}

          {/* 流式光标 */}
          {msg.streaming && (
            <span className="inline-block w-2 h-4 bg-trm-purple-glow ml-0.5 animate-pulse" />
          )}

          {/* 错误 */}
          {msg.error && !msg.streaming && (
            <div className="mt-2 text-xs text-trm-accent-pink">⚠ {msg.error}</div>
          )}
        </div>
      </div>
    </div>
  )
}

function ToolCallView({ call }: { call: ToolCall }): JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <div className="text-xs border border-trm-border rounded-lg overflow-hidden bg-trm-bg-deepest/50">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-2 py-1 hover:bg-trm-bg-hover"
      >
        <span className="font-mono text-trm-purple-glow">🔧 {call.name}</span>
        <span className="text-trm-text-muted">{open ? '▼' : '▶'}</span>
      </button>
      {open && (
        <pre className="px-2 py-1.5 text-[10px] text-trm-text-secondary overflow-x-auto max-h-40">
          {JSON.stringify(call.arguments, null, 2)}
        </pre>
      )}
    </div>
  )
}

function ToolResultView({ result }: { result: ToolResult }): JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <div className={`text-xs border rounded-lg overflow-hidden ${result.success ? 'border-emerald-500/30' : 'border-trm-accent-pink/40'} bg-trm-bg-deepest/50`}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-2 py-1 hover:bg-trm-bg-hover"
      >
        <span className={result.success ? 'text-emerald-300' : 'text-trm-accent-pink'}>
          {result.success ? '✓' : '✗'} {result.name}
          {result.durationMs ? ` (${result.durationMs}ms)` : ''}
        </span>
        <span className="text-trm-text-muted">{open ? '▼' : '▶'}</span>
      </button>
      {open && (
        <div className="px-2 py-1.5">
          <pre className="text-[10px] text-trm-text-secondary whitespace-pre-wrap max-h-60 overflow-y-auto">
            {result.output.slice(0, 2000)}
            {result.output.length > 2000 ? `\n... (${result.output.length - 2000} 字符省略)` : ''}
          </pre>
          {result.images && result.images.length > 0 && (
            <div className="flex gap-2 flex-wrap mt-2">
              {result.images.map((img, idx) => (
                <img
                  key={idx}
                  src={`data:${img.mimeType};base64,${img.data}`}
                  alt={`结果 ${idx + 1}`}
                  className="max-w-[160px] max-h-[160px] rounded border border-trm-border"
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
