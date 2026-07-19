import { GoogleGenerativeAI, type Part } from '@google/generative-ai'
import type { ModelInfo, ProviderConfig } from '@shared/types'
import type { AIProvider, ChatContext, StreamCallback } from './types'
import { buildMessageContent, genId } from './types'

export class GeminiProvider implements AIProvider {
  config: ProviderConfig
  private client: GoogleGenerativeAI

  private readonly availableModels: ModelInfo[] = [
    { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', provider: 'gemini', multimodal: true, contextWindow: 2000000 },
    { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', provider: 'gemini', multimodal: true, contextWindow: 1000000 },
    { id: 'gemini-2.0-flash-exp', name: 'Gemini 2.0 Flash', provider: 'gemini', multimodal: true, contextWindow: 1000000 }
  ]

  constructor(config: ProviderConfig) {
    this.config = config
    this.client = new GoogleGenerativeAI(config.apiKey ?? '')
  }

  models(): ModelInfo[] {
    return this.availableModels
  }

  async stream(ctx: ChatContext, cb: StreamCallback): Promise<void> {
    const messageId = genId('ai')
    try {
      const sysMsg = ctx.messages.find((m) => m.role === 'system')
      const turns = ctx.messages.filter((m) => m.role !== 'system')

      const model = this.client.getGenerativeModel({
        model: ctx.model,
        ...(sysMsg?.content ? { systemInstruction: sysMsg.content } : {}),
        ...(ctx.temperature !== undefined
          ? { generationConfig: { temperature: ctx.temperature } }
          : {})
      })

      // 转成 Gemini history 格式
      const history = turns.slice(0, -1).map((m) => {
        const parts = buildMessageContent(m).map((p): Part => {
          if (p.type === 'text') return { text: p.text }
          return { inlineData: { mimeType: p.mimeType, data: p.data } }
        })
        return {
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: parts.length > 0 ? parts : [{ text: '' }]
        }
      })

      const last = turns[turns.length - 1]
      if (!last) throw new Error('没有用户消息')
      const lastParts = buildMessageContent(last).map((p): Part => {
        if (p.type === 'text') return { text: p.text }
        return { inlineData: { mimeType: p.mimeType, data: p.data } }
      })

      const chat = model.startChat({
        history,
        generationConfig: ctx.maxTokens ? { maxOutputTokens: ctx.maxTokens } : undefined
      })

      const result = await chat.sendMessageStream(lastParts)
      for await (const chunk of result.stream) {
        if (ctx.abortSignal?.aborted) break
        const delta = chunk.text()
        if (delta) cb({ messageId, delta, done: false })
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
