import Anthropic from '@anthropic-ai/sdk'
import type { ModelInfo, ProviderConfig } from '@shared/types'
import type { AIProvider, ChatContext, StreamCallback } from './types'
import { buildMessageContent, genId } from './types'

export class ClaudeProvider implements AIProvider {
  config: ProviderConfig
  private client: Anthropic

  private readonly availableModels: ModelInfo[] = [
    { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', provider: 'claude', multimodal: true, contextWindow: 200000 },
    { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', provider: 'claude', multimodal: true, contextWindow: 200000 },
    { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus', provider: 'claude', multimodal: true, contextWindow: 200000 }
  ]

  constructor(config: ProviderConfig) {
    this.config = config
    this.client = new Anthropic({
      apiKey: config.apiKey ?? '',
      baseURL: config.baseURL
    })
  }

  models(): ModelInfo[] {
    return this.availableModels
  }

  async stream(ctx: ChatContext, cb: StreamCallback): Promise<void> {
    const messageId = genId('ai')
    try {
      // Claude 的消息格式：system 单独，user/assistant 交替
      const sysMsg = ctx.messages.find((m) => m.role === 'system')
      const turns = ctx.messages.filter((m) => m.role !== 'system')

      const apiMessages = turns.map((m) => {
        const parts = buildMessageContent(m)
        if (parts.length === 1 && parts[0].type === 'text') {
          return { role: m.role as 'user' | 'assistant', content: parts[0].text }
        }
        return {
          role: m.role as 'user' | 'assistant',
          content: parts.map((p) => {
            if (p.type === 'text') return { type: 'text' as const, text: p.text }
            return {
              type: 'image' as const,
              source: {
                type: 'base64' as const,
                media_type: p.mimeType as 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp',
                data: p.data
              }
            }
          })
        }
      })

      const stream = this.client.messages.stream(
        {
          model: ctx.model,
          max_tokens: ctx.maxTokens ?? 4096,
          ...(sysMsg?.content ? { system: sysMsg.content } : {}),
          messages: apiMessages as any,
          ...(ctx.temperature !== undefined ? { temperature: ctx.temperature } : {})
        },
        { signal: ctx.abortSignal }
      )

      for await (const event of stream) {
        if (ctx.abortSignal?.aborted) break
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          const delta = (event.delta as any).text ?? ''
          if (delta) cb({ messageId, delta, done: false })
        }
      }
      cb({ messageId, delta: '', done: true })
    } catch (err: any) {
      cb({
        messageId,
        delta: '',
        done: true,
        error: err?.message ?? String(err)
      })
    }
  }
}
