import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import type { ChatMessage } from '@shared/types'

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
          {/* 图片 */}
          {msg.images && msg.images.length > 0 && (
            <div className="flex gap-2 flex-wrap mb-2">
              {msg.images.map((img, idx) => (
                <img
                  key={idx}
                  src={`data:${img.mimeType};base64,${img.data}`}
                  alt={`附件 ${idx + 1}`}
                  className="max-w-[200px] max-h-[200px] rounded-lg border border-trm-border"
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
