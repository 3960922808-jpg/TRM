import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/types'
import type {
  AppSettings,
  ChatMessage,
  MultiModelRequest,
  ProviderId,
  ToolDefinition,
  ToolResult,
  CodeExecutionRequest,
  CodeExecutionResult,
  ShellExecRequest,
  ShellExecResult,
  FileOperation,
  FileOperationResult,
  Conversation,
  SkillManifest,
  AgentConfig
} from '@shared/types'

const api = {
  // ===== 设置 =====
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke(IPC.SETTINGS_GET),
  setSettings: (settings: AppSettings): Promise<boolean> => ipcRenderer.invoke(IPC.SETTINGS_SET, settings),

  // ===== 模型 =====
  listModels: () => ipcRenderer.invoke(IPC.MODELS_LIST),

  // ===== 对话 =====
  chatStream: (
    request: {
      messages: ChatMessage[]
      provider: ProviderId
      model: string
      temperature?: number
      maxTokens?: number
    },
    onChunk: (chunk: any) => void
  ): string => {
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const handler = (_e: unknown, id: string, chunk: any) => {
      if (id === requestId) onChunk(chunk)
    }
    ipcRenderer.on(IPC.CHAT_STREAM_CHUNK, handler)
    ipcRenderer.send(IPC.CHAT_STREAM, requestId, request)
    return requestId
  },

  chatMulti: (
    request: MultiModelRequest,
    onChunk: (target: { provider: ProviderId; model: string } | null, chunk: any) => void
  ): string => {
    const requestId = `multi_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const handler = (_e: unknown, id: string, target: any, chunk: any) => {
      if (id === requestId) onChunk(target, chunk)
    }
    ipcRenderer.on(IPC.CHAT_MULTI_CHUNK, handler)
    ipcRenderer.send(IPC.CHAT_MULTI, requestId, request)
    return requestId
  },

  chatStop: (requestId: string) => ipcRenderer.send(IPC.CHAT_STOP, requestId),
  offChatStream: () => ipcRenderer.removeAllListeners(IPC.CHAT_STREAM_CHUNK),
  offChatMulti: () => ipcRenderer.removeAllListeners(IPC.CHAT_MULTI_CHUNK),

  // ===== 对话框 =====
  openImageDialog: (): Promise<Array<{ mimeType: string; data: string; path: string }>> =>
    ipcRenderer.invoke(IPC.DIALOG_OPEN_IMAGE),
  saveFileDialog: (defaultName: string, content: string): Promise<string | null> =>
    ipcRenderer.invoke(IPC.DIALOG_SAVE_FILE, defaultName, content),

  // ===== 工具 =====
  listTools: (): Promise<ToolDefinition[]> => ipcRenderer.invoke(IPC.TOOLS_LIST),
  executeTool: (name: string, args: Record<string, any>): Promise<ToolResult> =>
    ipcRenderer.invoke(IPC.TOOLS_EXECUTE, name, args),

  // ===== 代码执行 =====
  execCode: (req: CodeExecutionRequest): Promise<CodeExecutionResult> =>
    ipcRenderer.invoke(IPC.CODE_EXEC, req),
  execCodeStream: (
    req: CodeExecutionRequest,
    onChunk: (chunk: any) => void
  ): string => {
    const requestId = `code_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const handler = (_e: unknown, id: string, chunk: any) => {
      if (id === requestId) onChunk(chunk)
    }
    ipcRenderer.on(IPC.CODE_EXEC_STREAM_CHUNK, handler)
    ipcRenderer.send(IPC.CODE_EXEC_STREAM, requestId, req)
    return requestId
  },
  stopCodeExec: (id: string) => ipcRenderer.send(IPC.CODE_EXEC_STOP, id),
  offCodeExecStream: () => ipcRenderer.removeAllListeners(IPC.CODE_EXEC_STREAM_CHUNK),

  // ===== Shell =====
  execShell: (req: ShellExecRequest): Promise<ShellExecResult> =>
    ipcRenderer.invoke(IPC.SHELL_EXEC, req),
  execShellStream: (
    req: ShellExecRequest,
    onChunk: (chunk: any) => void
  ): string => {
    const requestId = `shell_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const handler = (_e: unknown, id: string, chunk: any) => {
      if (id === requestId) onChunk(chunk)
    }
    ipcRenderer.on(IPC.SHELL_EXEC_STREAM_CHUNK, handler)
    ipcRenderer.send(IPC.SHELL_EXEC_STREAM, requestId, req)
    return requestId
  },
  stopShell: (id: string) => ipcRenderer.send(IPC.SHELL_STOP, id),
  offShellStream: () => ipcRenderer.removeAllListeners(IPC.SHELL_EXEC_STREAM_CHUNK),

  // ===== 文件 =====
  fileOp: (op: FileOperation): Promise<FileOperationResult> => ipcRenderer.invoke(IPC.FILE_OP, op),

  // ===== 截屏 =====
  screenshot: (opts?: { windowId?: number; fullScreen?: boolean }) =>
    ipcRenderer.invoke(IPC.SCREENSHOT, opts),

  // ===== 剪贴板 =====
  clipboardRead: () => ipcRenderer.invoke(IPC.CLIPBOARD_READ),
  clipboardWrite: (data: { text?: string; image?: string; html?: string }) =>
    ipcRenderer.invoke(IPC.CLIPBOARD_WRITE, data),

  // ===== 技能 =====
  listSkills: (): Promise<SkillManifest[]> => ipcRenderer.invoke(IPC.SKILLS_LIST),
  getSkill: (id: string): Promise<SkillManifest | undefined> => ipcRenderer.invoke(IPC.SKILLS_GET, id),
  setSkillEnabled: (id: string, enabled: boolean): Promise<boolean> =>
    ipcRenderer.invoke(IPC.SKILLS_SET_ENABLED, id, enabled),

  // ===== Agent =====
  runAgent: (
    goal: string,
    config: AgentConfig,
    onStep: (step: any) => void
  ): string => {
    const requestId = `agent_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const handler = (_e: unknown, id: string, step: any) => {
      if (id === requestId) onStep(step)
    }
    ipcRenderer.on(IPC.AGENT_STEP, handler)
    ipcRenderer.send(IPC.AGENT_RUN, requestId, goal, config)
    return requestId
  },
  stopAgent: (requestId: string) => ipcRenderer.send(IPC.AGENT_STOP, requestId),
  offAgentSteps: () => ipcRenderer.removeAllListeners(IPC.AGENT_STEP),

  // ===== 会话 =====
  listConversations: (): Promise<Conversation[]> => ipcRenderer.invoke(IPC.CONVERSATION_LIST),
  getConversation: (id: string): Promise<Conversation | null> => ipcRenderer.invoke(IPC.CONVERSATION_GET, id),
  saveConversation: (conv: Conversation): Promise<Conversation> => ipcRenderer.invoke(IPC.CONVERSATION_SAVE, conv),
  deleteConversation: (id: string): Promise<boolean> => ipcRenderer.invoke(IPC.CONVERSATION_DELETE, id),
  newConversation: (messages?: ChatMessage[]): Promise<Conversation> => ipcRenderer.invoke(IPC.CONVERSATION_NEW, messages),

  // ===== 语音助手 =====
  voiceChat: (
    req: { text: string; history?: ChatMessage[] },
    onChunk: (chunk: any) => void
  ): string => {
    const requestId = `voice_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const handler = (_e: unknown, id: string, chunk: any) => {
      if (id === requestId) onChunk(chunk)
    }
    ipcRenderer.on(IPC.VOICE_CHAT_CHUNK, handler)
    ipcRenderer.send(IPC.VOICE_CHAT, requestId, req)
    return requestId
  },
  stopVoiceChat: (_requestId: string) => {
    ipcRenderer.send(IPC.VOICE_TTS_STOP)
    // 主进程通过 abort 自动停止
  },
  offVoiceChat: () => ipcRenderer.removeAllListeners(IPC.VOICE_CHAT_CHUNK),

  // ===== 应用 =====
  openExternal: (url: string) => ipcRenderer.invoke(IPC.APP_OPEN_EXTERNAL, url),
  showInFolder: (p: string) => ipcRenderer.invoke(IPC.APP_SHOW_IN_FOLDER, p),
  appVersion: (): Promise<string> => ipcRenderer.invoke(IPC.APP_VERSION),
  commonPaths: () => ipcRenderer.invoke('app:common-paths')
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('trm', api)
} else {
  // @ts-ignore
  window.trm = api
}

export type TrmApi = typeof api
