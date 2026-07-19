import Store from 'electron-store'
import type { AppSettings, ProviderId } from '@shared/types'

const store = new Store<AppSettings>({
  name: 'trm-settings',
  defaults: {
    providers: {
      openai: { id: 'openai', name: 'OpenAI', enabled: false, baseURL: 'https://api.openai.com/v1' },
      claude: { id: 'claude', name: 'Anthropic Claude', enabled: false, baseURL: 'https://api.anthropic.com' },
      deepseek: { id: 'deepseek', name: 'DeepSeek', enabled: false, baseURL: 'https://api.deepseek.com/v1' },
      qwen: { id: 'qwen', name: '通义千问', enabled: false, baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
      gemini: { id: 'gemini', name: 'Google Gemini', enabled: false, baseURL: 'https://generativelanguage.googleapis.com' },
      ollama: { id: 'ollama', name: 'Ollama (本地)', enabled: false, baseURL: 'http://localhost:11434' }
    },
    defaultModel: null,
    voiceAssistant: { enabled: false, model: null, provider: null },
    theme: 'dark-purple'
  }
})

export function getSettings(): AppSettings {
  return store.store
}

export function setSettings(settings: AppSettings): void {
  store.store = settings
}

export function getProviderConfig(id: ProviderId) {
  return getSettings().providers[id]
}
