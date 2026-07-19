import type { ModelInfo } from '@shared/types'
import { OpenAICompatibleProvider } from './openai'

export class DeepSeekProvider extends OpenAICompatibleProvider {
  protected providerId = 'deepseek'
  protected providerName = 'DeepSeek'
  protected defaultModels: ModelInfo[] = [
    { id: 'deepseek-chat', name: 'DeepSeek V3', provider: 'deepseek', multimodal: false, contextWindow: 64000 },
    { id: 'deepseek-reasoner', name: 'DeepSeek R1', provider: 'deepseek', multimodal: false, contextWindow: 64000 }
  ]
}
