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
    voiceAssistant: {
      enabled: false,
      model: null,
      provider: null,
      ttsEnabled: true,
      ttsVoice: null,
      autoListen: false
    },
    agent: {
      defaultProvider: null,
      defaultModel: null,
      maxSteps: 10,
      requireConfirmation: true,
      allowedTools: []
    },
    codeExecution: {
      defaultLanguage: 'javascript',
      timeout: 30000,
      workingDirectory: ''
    },
    theme: 'dark-purple',
    enabledSkills: []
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

// 更新部分设置
export function updateSettings(partial: Partial<AppSettings>): AppSettings {
  const cur = store.store
  const next = { ...cur, ...partial }
  // 深合并嵌套对象
  if (partial.voiceAssistant) {
    next.voiceAssistant = { ...cur.voiceAssistant, ...partial.voiceAssistant }
  }
  if (partial.agent) {
    next.agent = { ...cur.agent, ...partial.agent }
  }
  if (partial.codeExecution) {
    next.codeExecution = { ...cur.codeExecution, ...partial.codeExecution }
  }
  if (partial.providers) {
    next.providers = { ...cur.providers, ...partial.providers }
  }
  store.store = next
  return next
}
