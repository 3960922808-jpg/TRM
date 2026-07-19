import type { ModelInfo } from '@shared/types'
import { OpenAICompatibleProvider } from './openai'

export class QwenProvider extends OpenAICompatibleProvider {
  protected providerId = 'qwen'
  protected providerName = '通义千问'
  protected defaultModels: ModelInfo[] = [
    { id: 'qwen-max', name: 'Qwen Max', provider: 'qwen', multimodal: false, contextWindow: 32000 },
    { id: 'qwen-plus', name: 'Qwen Plus', provider: 'qwen', multimodal: false, contextWindow: 131072 },
    { id: 'qwen-turbo', name: 'Qwen Turbo', provider: 'qwen', multimodal: false, contextWindow: 1000000 },
    { id: 'qwen-vl-max', name: 'Qwen VL Max', provider: 'qwen', multimodal: true, contextWindow: 32000 },
    { id: 'qwen-vl-plus', name: 'Qwen VL Plus', provider: 'qwen', multimodal: true, contextWindow: 32000 }
  ]
}
