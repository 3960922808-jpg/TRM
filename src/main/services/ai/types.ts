import type { ProviderId, ModelInfo, ChatMessage, ChatChunk, MultiModelRequest } from '@shared/types'
import type { ProviderConfig } from '@shared/types'

// 流式回调
export type StreamCallback = (chunk: ChatChunk) => void

// 多模型并行回调：target 标识哪个 provider+model
export type MultiStreamCallback = (
  target: { provider: ProviderId; model: string },
  chunk: ChatChunk
) => void

// 调用上下文
export interface ChatContext {
  requestId: string
  messages: ChatMessage[]
  provider: ProviderId
  model: string
  temperature?: number
  maxTokens?: number
  stream: boolean
  abortSignal?: AbortSignal
}

// 统一 Provider 接口
export interface AIProvider {
  config: ProviderConfig
  // 该 provider 支持的模型列表
  models(): ModelInfo[]
  // 流式对话
  stream(ctx: ChatContext, cb: StreamCallback): Promise<void>
}

// 将 ChatMessage[] 转成多模态内容数组
export function buildMessageContent(msg: ChatMessage): Array<
  | { type: 'text'; text: string }
  | { type: 'image'; mimeType: string; data: string }
> {
  const parts: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mimeType: string; data: string }
  > = []
  if (msg.content) parts.push({ type: 'text', text: msg.content })
  if (msg.images && msg.images.length > 0) {
    for (const img of msg.images) {
      parts.push({ type: 'image', mimeType: img.mimeType, data: img.data })
    }
  }
  return parts
}

// 生成唯一 ID
export function genId(prefix = 'msg'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

// 从 MultiModelRequest 中提取
export function normalizeMultiRequest(req: MultiModelRequest): {
  messages: ChatMessage[]
  targets: Array<{ provider: ProviderId; model: string }>
} {
  return { messages: req.messages, targets: req.targets }
}
