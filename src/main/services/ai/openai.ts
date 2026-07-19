import OpenAI from 'openai'
import type { ModelInfo, ProviderConfig } from '@shared/types'
import type { AIProvider, ChatContext, StreamCallback } from './types'
import { buildMessageContent, genId } from './types'

// OpenAI 兼容协议的公共基类（OpenAI / DeepSeek / 通义千问 共用）
export abstract class OpenAICompatibleProvider implements AIProvider {
  config: ProviderConfig
  protected client: OpenAI
  protected abstract readonly providerId: string
  protected abstract readonly providerName: string
  protected abstract readonly defaultModels: ModelInfo[]

  constructor(config: ProviderConfig) {
    this.config = config
    this.client = new OpenAI({
      apiKey: config.apiKey ?? '',
      baseURL: config.baseURL
    })
  }

  models(): ModelInfo[] {
    return this.defaultModels.map((m) => ({ ...m, provider: this.config.id }))
  }

  async stream(ctx: ChatContext, cb: StreamCallback): Promise<void> {
    const messageId = genId('ai')
    try {
      const messages = ctx.messages.map((m) => {
        const parts = buildMessageContent(m)
        if (parts.length === 1 && parts[0].type === 'text') {
          return { role: m.role, content: parts[0].text }
        }
        return {
          role: m.role,
          content: parts.map((p) => {
            if (p.type === 'text') return { type: 'text', text: p.text }
            return {
              type: 'image_url',
              image_url: { url: `data:${p.mimeType};base64,${p.data}` }
            }
          })
        }
      })

      const stream = await this.client.chat.completions.create(
        {
          model: ctx.model,
          messages: messages as any,
          stream: true,
          ...(ctx.temperature !== undefined ? { temperature: ctx.temperature } : {}),
          ...(ctx.maxTokens !== undefined ? { max_tokens: ctx.maxTokens } : {})
        },
        { signal: ctx.abortSignal }
      )

      for await (const chunk of stream) {
        if (ctx.abortSignal?.aborted) break
        const delta = chunk.choices?.[0]?.delta?.content ?? ''
        if (delta) {
          cb({ messageId, delta, done: false })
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

export class OpenAIProvider extends OpenAICompatibleProvider {
  protected providerId = 'openai'
  protected providerName = 'OpenAI'
  protected defaultModels: ModelInfo[] = [
    { id: 'gpt-4o', name: 'GPT-4o', provider: 'openai', multimodal: true, contextWindow: 128000 },
    { id: 'gpt-4o-mini', name: 'GPT-4o mini', provider: 'openai', multimodal: true, contextWindow: 128000 },
    { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', provider: 'openai', multimodal: true, contextWindow: 128000 },
    { id: 'o1-preview', name: 'o1 preview', provider: 'openai', multimodal: false, contextWindow: 128000 },
    { id: 'o1-mini', name: 'o1 mini', provider: 'openai', multimodal: false, contextWindow: 128000 }
  ]
}
