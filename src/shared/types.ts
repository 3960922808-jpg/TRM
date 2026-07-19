// TRM 共享类型定义 - 主进程与渲染进程共用

export type ProviderId =
  | 'openai'
  | 'claude'
  | 'deepseek'
  | 'qwen'
  | 'gemini'
  | 'ollama'

export interface ProviderConfig {
  id: ProviderId
  name: string
  apiKey?: string
  baseURL?: string
  enabled: boolean
}

export interface ModelInfo {
  id: string
  name: string
  provider: ProviderId
  multimodal: boolean
  contextWindow?: number
}

export type Role = 'user' | 'assistant' | 'system'

export interface MessageImage {
  mimeType: string
  data: string // base64
}

export interface ChatMessage {
  id: string
  role: Role
  content: string
  images?: MessageImage[]
  model?: string
  provider?: ProviderId
  timestamp: number
  streaming?: boolean
  error?: string
}

export interface ChatRequest {
  messages: ChatMessage[]
  model: string
  provider: ProviderId
  temperature?: number
  maxTokens?: number
  stream?: boolean
}

export interface ChatChunk {
  messageId: string
  delta: string
  done: boolean
  error?: string
}

export interface MultiModelRequest {
  messages: ChatMessage[]
  targets: Array<{ provider: ProviderId; model: string }>
  stream?: boolean
}

export interface AppSettings {
  providers: Record<ProviderId, ProviderConfig>
  defaultModel: { provider: ProviderId; model: string } | null
  voiceAssistant: {
    enabled: boolean
    model: string | null
    provider: ProviderId | null
  }
  theme: 'dark-purple'
}

// IPC 通道名
export const IPC = {
  CHAT_STREAM: 'chat:stream',
  CHAT_STREAM_CHUNK: 'chat:stream:chunk',
  CHAT_MULTI: 'chat:multi',
  CHAT_MULTI_CHUNK: 'chat:multi:chunk',
  CHAT_STOP: 'chat:stop',
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  MODELS_LIST: 'models:list',
  DIALOG_OPEN_IMAGE: 'dialog:open-image'
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]
