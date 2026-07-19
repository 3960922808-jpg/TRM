import { useEffect, useMemo, useRef, useState } from 'react'
import { useChatStore } from '../../stores/chat'
import { useModelsStore } from '../../stores/models'
import { useSkillsStore, recommendSkills } from '../../stores/skills'
import { useAgentStore } from '../../stores/agent'
import type { MessageImage } from '@shared/types'
import { ModelSelector } from '../ModelSelector/ModelSelector'

interface ChatInputProps {
  onOpenSettings: () => void
  onSwitchToAgent?: () => void
}

export function ChatInput({ onOpenSettings, onSwitchToAgent }: ChatInputProps): JSX.Element {
  const [text, setText] = useState('')
  const [images, setImages] = useState<MessageImage[]>([])
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const isStreaming = useChatStore((s) => s.isStreaming)
  const messages = useChatStore((s) => s.messages)
  const appendUser = useChatStore((s) => s.appendUser)
  const startStream = useChatStore((s) => s.startStream)
  const appendDelta = useChatStore((s) => s.appendDelta)
  const appendImages = useChatStore((s) => s.appendImages)
  const appendToolCall = useChatStore((s) => s.appendToolCall)
  const finishStream = useChatStore((s) => s.finishStream)
  const stop = useChatStore((s) => s.stop)
  const multiTargets = useModelsStore((s) => s.multiTargets)
  const selected = useModelsStore((s) => s.selected)
  const startMulti = useChatStore((s) => s.startMulti)
  const appendMultiDelta = useChatStore((s) => s.appendMultiDelta)
  const finishMulti = useChatStore((s) => s.finishMulti)

  const skills = useSkillsStore((s) => s.skills)

  // 根据输入文本实时推荐技能
  const recommended = useMemo(() => recommendSkills(skills, text, 3), [skills, text])

  // 监听语音助手传来的文字
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail
      setText((prev) => (prev ? prev + ' ' + detail : detail))
      textareaRef.current?.focus()
    }
    window.addEventListener('trm:voice-text', handler)
    return () => window.removeEventListener('trm:voice-text', handler)
  }, [])

  // 自适应高度
  useEffect(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = Math.min(ta.scrollHeight, 200) + 'px'
  }, [text])

  const pickImage = async (): Promise<void> => {
    const list = (await window.trm.openImageDialog()) as Array<{
      mimeType: string
      data: string
      path: string
    }>
    if (list.length > 0) {
      setImages((prev) => [
        ...prev,
        ...list.map((l) => ({ mimeType: l.mimeType, data: l.data }))
      ])
    }
  }

  const removeImage = (idx: number): void => {
    setImages((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSend = (): void => {
    const content = text.trim()
    if (!content && images.length === 0) return
    if (isStreaming) return

    appendUser(content, images.length > 0 ? images : undefined)

    // 多模型并行
    if (multiTargets.length > 0) {
      const targets = multiTargets
      startMulti('multi', targets)
      window.trm.chatMulti(
        {
          messages: [
            ...messages,
            {
              id: 'temp',
              role: 'user',
              content,
              images: images.length > 0 ? images : undefined,
              timestamp: Date.now()
            }
          ],
          targets,
          stream: true
        },
        (target, chunk) => {
          if (!target) {
            finishMulti({ provider: 'openai', model: '' }, chunk.error)
            return
          }
          if (chunk.done) {
            finishMulti(target, chunk.error)
          } else if (chunk.delta) {
            appendMultiDelta(target, chunk.delta)
          }
        }
      )
    } else if (selected) {
      const requestId = window.trm.chatStream(
        {
          messages: [
            ...messages,
            {
              id: 'temp',
              role: 'user',
              content,
              images: images.length > 0 ? images : undefined,
              timestamp: Date.now()
            }
          ],
          provider: selected.provider,
          model: selected.model
        },
        (chunk) => {
          if (chunk.done) {
            finishStream(chunk.error)
          } else {
            if (chunk.delta) appendDelta(chunk.delta)
            if (chunk.images) appendImages(chunk.images)
            if (chunk.toolCalls) {
              for (const tc of chunk.toolCalls) appendToolCall(tc)
            }
          }
        }
      )
      startStream(requestId)
    } else {
      alert('请先在设置中选择并启用一个模型提供商')
      onOpenSettings()
    }

    setText('')
    setImages([])
  }

  // 发送给 Agent 作为目标
  const handleSendToAgent = (): void => {
    const content = text.trim()
    if (!content) return
    useAgentStore.getState().run(content)
    setText('')
    setImages([])
    if (onSwitchToAgent) onSwitchToAgent()
  }

  // 插入技能提示
  const insertSkillHint = (skillName: string, prompt: string): void => {
    const prefix = `【使用技能：${skillName}】`
    setText((prev) => (prev ? prev + '\n' + prefix + prompt : prefix + prompt))
    textareaRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="trm-panel flex-1 flex flex-col p-3 gap-2 min-h-0">
      <div className="flex items-center justify-between gap-2">
        <ModelSelector />
        <button
          onClick={onOpenSettings}
          className="text-trm-text-muted hover:text-trm-purple-glow transition-colors"
          title="设置"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>

      {/* 技能推荐 */}
      {recommended.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] text-trm-text-muted">建议技能:</span>
          {recommended.map((sk) => (
            <button
              key={sk.id}
              onClick={() => insertSkillHint(sk.name, '')}
              className="text-[10px] px-2 py-0.5 rounded-full bg-trm-purple-bright/15 text-trm-purple-glow border border-trm-purple-bright/30 hover:bg-trm-purple-bright/25 transition-colors"
              title={sk.description}
            >
              {sk.icon ? `${sk.icon} ` : ''}{sk.name}
            </button>
          ))}
        </div>
      )}

      {/* 图片预览 */}
      {images.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {images.map((img, idx) => (
            <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-trm-border">
              <img
                src={`data:${img.mimeType};base64,${img.data}`}
                alt={`附件 ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => removeImage(idx)}
                className="absolute top-0 right-0 w-5 h-5 flex items-center justify-center bg-trm-bg-deepest/80 text-white text-xs hover:bg-trm-accent-pink"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="输入消息… (Enter 发送，Shift+Enter 换行)"
        rows={2}
        className="flex-1 resize-none bg-trm-bg-elevated border border-trm-border rounded-lg px-3 py-2 text-sm text-trm-text-primary placeholder-trm-text-muted focus:outline-none focus:border-trm-purple-bright transition-colors min-h-[80px]"
      />

      <div className="flex items-center justify-between gap-2">
        <button
          onClick={pickImage}
          className="trm-btn flex items-center gap-1"
          title="附加图片"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <path d="M21 15l-5-5L5 21" />
          </svg>
          <span className="text-xs">图片</span>
        </button>

        <div className="flex items-center gap-2">
          {/* 发送给 Agent */}
          <button
            onClick={handleSendToAgent}
            disabled={!text.trim()}
            className="trm-btn flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
            title="作为 Agent 目标运行"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
            <span className="text-xs">→ Agent</span>
          </button>

          {isStreaming ? (
            <button onClick={stop} className="trm-btn flex items-center gap-1">
              <span className="w-2 h-2 bg-trm-accent-pink rounded-sm" />
              <span className="text-xs">停止</span>
            </button>
          ) : (
            <button onClick={handleSend} className="trm-btn-primary flex items-center gap-1">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
              <span className="text-xs">发送</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
