import type { ProviderId, ChatChunk } from '@shared/types'
import type { MultiModelRequest } from '@shared/types'
import { getProvider } from './registry'
import type { ChatContext, StreamCallback, MultiStreamCallback } from './types'
import { genId } from './types'

const abortControllers = new Map<string, AbortController>()

export async function streamChat(
  request: {
    messages: any[]
    provider: ProviderId
    model: string
    temperature?: number
    maxTokens?: number
    stream?: boolean
  },
  cb: StreamCallback
): Promise<void> {
  const requestId = genId('req')
  const controller = new AbortController()
  abortControllers.set(requestId, controller)

  const provider = getProvider(request.provider)
  if (!provider) {
    throw new Error(`Provider ${request.provider} 未启用或未配置`)
  }

  const ctx: ChatContext = {
    requestId,
    messages: request.messages,
    provider: request.provider,
    model: request.model,
    temperature: request.temperature,
    maxTokens: request.maxTokens,
    stream: request.stream !== false,
    abortSignal: controller.signal
  }

  try {
    await provider.stream(ctx, cb)
  } finally {
    abortControllers.delete(requestId)
  }
}

export async function streamMultiModel(
  request: MultiModelRequest,
  cb: MultiStreamCallback
): Promise<void> {
  const requestId = genId('multi')
  // 每个目标一个独立的 AbortController，用 requestId+target 标识
  const tasks = request.targets.map((target) => {
    const controller = new AbortController()
    abortControllers.set(`${requestId}:${target.provider}:${target.model}`, controller)
    const provider = getProvider(target.provider)
    if (!provider) {
      return Promise.resolve()
    }
    const ctx: ChatContext = {
      requestId,
      messages: request.messages,
      provider: target.provider,
      model: target.model,
      stream: true,
      abortSignal: controller.signal
    }
    return provider.stream(ctx, (chunk: ChatChunk) => cb(target, chunk))
  })

  try {
    await Promise.allSettled(tasks)
  } finally {
    for (const target of request.targets) {
      abortControllers.delete(`${requestId}:${target.provider}:${target.model}`)
    }
  }
}

export function stopChat(requestId: string): void {
  // 尝试所有可能的 controller
  for (const [key, controller] of abortControllers.entries()) {
    if (key.startsWith(`${requestId}`) || key === requestId) {
      controller.abort()
      abortControllers.delete(key)
    }
  }
}
