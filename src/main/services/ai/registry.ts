import type { ProviderId, ModelInfo } from '@shared/types'
import { getProviderConfig } from '../settings'
import type { AIProvider } from './types'
import { OpenAIProvider } from './openai'
import { ClaudeProvider } from './claude'
import { DeepSeekProvider } from './deepseek'
import { QwenProvider } from './qwen'
import { GeminiProvider } from './gemini'
import { OllamaProvider } from './ollama'

const providers: Partial<Record<ProviderId, AIProvider>> = {}

function buildProvider(id: ProviderId): AIProvider | null {
  const cfg = getProviderConfig(id)
  if (!cfg || !cfg.enabled) return null

  switch (id) {
    case 'openai':
      return new OpenAIProvider(cfg)
    case 'claude':
      return new ClaudeProvider(cfg)
    case 'deepseek':
      return new DeepSeekProvider(cfg)
    case 'qwen':
      return new QwenProvider(cfg)
    case 'gemini':
      return new GeminiProvider(cfg)
    case 'ollama':
      return new OllamaProvider(cfg)
    default:
      return null
  }
}

export function getProvider(id: ProviderId): AIProvider | null {
  if (providers[id]) {
    // 重新检查配置是否变化（apiKey 等可能更新）
    const cfg = getProviderConfig(id)
    if (cfg && cfg.enabled && providers[id]!.config.apiKey === cfg.apiKey && providers[id]!.config.baseURL === cfg.baseURL) {
      return providers[id]!
    }
  }
  const p = buildProvider(id)
  if (p) providers[id] = p
  return p
}

export function listAvailableModels(): ModelInfo[] {
  const all: ModelInfo[] = []
  const ids: ProviderId[] = ['openai', 'claude', 'deepseek', 'qwen', 'gemini', 'ollama']
  for (const id of ids) {
    const cfg = getProviderConfig(id)
    if (!cfg || !cfg.enabled) continue
    const p = getProvider(id)
    if (!p) continue
    for (const m of p.models()) all.push(m)
  }
  return all
}
