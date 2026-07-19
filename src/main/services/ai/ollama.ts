import type { ModelInfo, ProviderConfig } from '@shared/types'
import type { AIProvider, ChatContext, StreamCallback } from './types'
import { buildMessageContent, genId } from './types'

// Ollama 本地模型适配器（预留接口，走 HTTP /api/chat 流式）
export class OllamaProvider implements AIProvider {
  config: ProviderConfig

  private readonly availableModels: ModelInfo[] = [
    { id: 'llama3.2', name: 'Llama 3.2', provider: 'ollama', multimodal: false, contextWindow: 128000 },
    { id: 'qwen2.5', name: 'Qwen 2.5', provider: 'ollama', multimodal: false, contextWindow: 32000 },
    { id: 'llava', name: 'LLaVA (多模态)', provider: 'ollama', multimodal: true, contextWindow: 4096 },
    { id: 'deepseek-r1', name: 'DeepSeek R1', provider: 'ollama', multimodal: false, contextWindow: 64000 }
  ]

  constructor(config: ProviderConfig) {
    this.config = config
  }

  models(): ModelInfo[] {
    return this.availableModels
  }

  async stream(ctx: ChatContext, cb: StreamCallback): Promise<void> {
    const messageId = genId('ai')
    const baseURL = this.config.baseURL ?? 'http://localhost:11434'
    try {
      // Ollama /api/chat 流式接口
      const apiMessages = ctx.messages.map((m) => {
        const parts = buildMessageContent(m)
        const text = parts.filter((p) => p.type === 'text').map((p) => (p as any).text).join('\n')
        const images = parts.filter((p) => p.type === 'image').map((p) => (p as any).data)
        return {
          role: m.role,
          content: text,
          ...(images.length > 0 ? { images } : {})
        }
      })

      const res = await fetch(`${baseURL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: ctx.model,
          messages: apiMessages,
          stream: true,
          options: {
            ...(ctx.temperature !== undefined ? { temperature: ctx.temperature } : {})
          }
        }),
        signal: ctx.abortSignal
      })

      if (!res.ok || !res.body) {
        throw new Error(`Ollama 返回 ${res.status}: ${await res.text()}`)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        if (ctx.abortSignal?.aborted) break
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.trim()) continue
          try {
            const obj = JSON.parse(line)
            if (obj.message?.content) {
              cb({ messageId, delta: obj.message.content, done: false })
            }
            if (obj.done) {
              cb({ messageId, delta: '', done: true })
              return
            }
          } catch {
            // 忽略部分 JSON
          }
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
