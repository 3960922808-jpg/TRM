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

export type Role = 'user' | 'assistant' | 'system' | 'tool'

export interface MessageImage {
  mimeType: string
  data: string // base64
  url?: string // 如果是远程图片
}

export interface ToolCall {
  id: string
  name: string
  arguments: Record<string, any>
}

export interface ToolResult {
  toolCallId: string
  name: string
  success: boolean
  output: string
  images?: MessageImage[]
  durationMs?: number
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
  toolCalls?: ToolCall[]
  toolResults?: ToolResult[]
  // 标记为 Agent 中间步骤
  isAgentStep?: boolean
}

export interface ChatRequest {
  messages: ChatMessage[]
  model: string
  provider: ProviderId
  temperature?: number
  maxTokens?: number
  stream?: boolean
  // 启用工具调用
  enableTools?: boolean
  // 指定可用工具列表
  allowedTools?: string[]
}

export interface ChatChunk {
  messageId: string
  delta: string
  done: boolean
  error?: string
  toolCalls?: ToolCall[]
  images?: MessageImage[]
}

export interface MultiModelRequest {
  messages: ChatMessage[]
  targets: Array<{ provider: ProviderId; model: string }>
  stream?: boolean
}

// ============ 工具系统 ============

export type ToolCategory =
  | 'computer'   // 电脑控制
  | 'code'       // 代码执行
  | 'file'       // 文件操作
  | 'web'        // 网络
  | 'skill'      // 技能
  | 'ai'         // AI 调用

export interface ToolDefinition {
  name: string
  description: string
  category: ToolCategory
  parameters: {
    type: 'object'
    properties: Record<string, {
      type: string
      description: string
      enum?: string[]
      default?: any
    }>
    required: string[]
  }
  // 是否需要用户确认（危险操作）
  requiresConfirmation?: boolean
}

export interface ToolExecutionContext {
  toolCallId: string
  workingDirectory?: string
  timeout?: number
}

// ============ 技能系统 ============

export interface SkillManifest {
  id: string
  name: string
  description: string
  icon?: string
  // 触发关键词（用于自动推荐）
  keywords: string[]
  // 需要的工具
  requiredTools?: string[]
  // 系统提示词模板
  systemPrompt: string
  // 输入参数定义
  inputs?: Array<{
    name: string
    type: 'string' | 'number' | 'boolean'
    description: string
    required?: boolean
    default?: any
  }>
  // 内置还是用户自定义
  builtin: boolean
  enabled: boolean
}

// ============ Agent 系统 ============

export type AgentStepStatus = 'planning' | 'executing' | 'reflecting' | 'done' | 'error'

export interface AgentStep {
  id: string
  status: AgentStepStatus
  thought: string         // 思考内容
  action?: ToolCall       // 要执行的动作
  result?: ToolResult     // 执行结果
  timestamp: number
  durationMs?: number
}

export interface AgentTask {
  id: string
  goal: string            // 用户目标
  steps: AgentStep[]
  status: 'running' | 'completed' | 'failed' | 'stopped'
  maxSteps: number
  createdAt: number
  updatedAt: number
}

export interface AgentConfig {
  provider: ProviderId
  model: string
  maxSteps: number
  // 允许的工具列表
  allowedTools: string[]
  // 是否需要用户确认每个步骤
  requireConfirmation: boolean
}

// ============ 代码执行 ============

export interface CodeExecutionResult {
  success: boolean
  stdout: string
  stderr: string
  exitCode: number | null
  durationMs: number
  // 生成的图片/文件
  artifacts?: Array<{
    path: string
    type: 'image' | 'file'
    mimeType?: string
    data?: string // base64（图片）
  }>
  error?: string
}

export interface CodeExecutionRequest {
  language: 'javascript' | 'typescript' | 'python' | 'shell' | 'bat' | 'powershell'
  code: string
  workingDirectory?: string
  timeout?: number // ms，默认 30000
  // stdin 输入
  stdin?: string
}

// ============ 电脑控制 ============

export interface ShellExecRequest {
  command: string
  args?: string[]
  cwd?: string
  timeout?: number
  // shell 模式（合并命令）
  useShell?: boolean
}

export interface ShellExecResult {
  stdout: string
  stderr: string
  exitCode: number | null
  durationMs: number
  pid?: number
}

export interface FileOperation {
  type: 'read' | 'write' | 'append' | 'delete' | 'list' | 'mkdir' | 'move' | 'copy' | 'info'
  path: string
  content?: string
  dest?: string
}

export interface FileOperationResult {
  success: boolean
  data?: string | string[] | Buffer
  error?: string
  stats?: {
    size: number
    isDirectory: boolean
    modified: Date
    created: Date
  }
}

// ============ 会话管理 ============

export interface Conversation {
  id: string
  title: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
  // 默认模型
  defaultProvider?: ProviderId
  defaultModel?: string
  // 关联的 Agent 任务
  agentTaskId?: string
  pinned?: boolean
}

// ============ 设置 ============

export interface AppSettings {
  providers: Record<ProviderId, ProviderConfig>
  defaultModel: { provider: ProviderId; model: string } | null
  voiceAssistant: {
    enabled: boolean
    model: string | null
    provider: ProviderId | null
    ttsEnabled: boolean
    ttsVoice: string | null
    autoListen: boolean
  }
  agent: {
    defaultProvider: ProviderId | null
    defaultModel: string | null
    maxSteps: number
    requireConfirmation: boolean
    allowedTools: string[]
  }
  codeExecution: {
    defaultLanguage: CodeExecutionRequest['language']
    timeout: number
    workingDirectory: string
  }
  theme: 'dark-purple'
  // 启用的技能 ID
  enabledSkills: string[]
}

// ============ IPC 通道名 ============

export const IPC = {
  // 对话
  CHAT_STREAM: 'chat:stream',
  CHAT_STREAM_CHUNK: 'chat:stream:chunk',
  CHAT_MULTI: 'chat:multi',
  CHAT_MULTI_CHUNK: 'chat:multi:chunk',
  CHAT_STOP: 'chat:stop',
  // 设置
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  // 模型
  MODELS_LIST: 'models:list',
  // 对话框
  DIALOG_OPEN_IMAGE: 'dialog:open-image',
  DIALOG_SAVE_FILE: 'dialog:save-file',
  // 工具
  TOOLS_LIST: 'tools:list',
  TOOLS_EXECUTE: 'tools:execute',
  TOOLS_CONFIRM: 'tools:confirm',
  // 代码执行
  CODE_EXEC: 'code:exec',
  CODE_EXEC_STREAM: 'code:exec:stream',
  CODE_EXEC_STREAM_CHUNK: 'code:exec:stream:chunk',
  CODE_EXEC_STOP: 'code:exec:stop',
  // Shell
  SHELL_EXEC: 'shell:exec',
  SHELL_EXEC_STREAM: 'shell:exec:stream',
  SHELL_EXEC_STREAM_CHUNK: 'shell:exec:stream:chunk',
  SHELL_STOP: 'shell:stop',
  // 文件
  FILE_OP: 'file:op',
  // 截屏
  SCREENSHOT: 'screenshot:capture',
  // 剪贴板
  CLIPBOARD_READ: 'clipboard:read',
  CLIPBOARD_WRITE: 'clipboard:write',
  // 技能
  SKILLS_LIST: 'skills:list',
  SKILLS_GET: 'skills:get',
  SKILLS_SET_ENABLED: 'skills:set-enabled',
  // Agent
  AGENT_RUN: 'agent:run',
  AGENT_STEP: 'agent:step',
  AGENT_STOP: 'agent:stop',
  // 会话
  CONVERSATION_LIST: 'conversation:list',
  CONVERSATION_GET: 'conversation:get',
  CONVERSATION_SAVE: 'conversation:save',
  CONVERSATION_DELETE: 'conversation:delete',
  CONVERSATION_NEW: 'conversation:new',
  // 语音
  VOICE_CHAT: 'voice:chat',
  VOICE_CHAT_CHUNK: 'voice:chat:chunk',
  VOICE_TTS: 'voice:tts',
  VOICE_TTS_STOP: 'voice:tts:stop',
  // 应用
  APP_OPEN_EXTERNAL: 'app:open-external',
  APP_SHOW_IN_FOLDER: 'app:show-in-folder',
  APP_VERSION: 'app:version'
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]
