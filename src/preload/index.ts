import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/types'
import type { AppSettings, ChatMessage, MultiModelRequest, ProviderId } from '@shared/types'

const api = {
  // 设置
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke(IPC.SETTINGS_GET),
  setSettings: (settings: AppSettings): Promise<boolean> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET, settings),

  // 模型列表
  listModels: () => ipcRenderer.invoke(IPC.MODELS_LIST),

  // 单模型流式对话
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

  // 多模型并行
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

  // 停止生成
  chatStop: (requestId: string) => ipcRenderer.send(IPC.CHAT_STOP, requestId),

  // 取消监听
  offChatStream: () => {
    ipcRenderer.removeAllListeners(IPC.CHAT_STREAM_CHUNK)
  },
  offChatMulti: () => {
    ipcRenderer.removeAllListeners(IPC.CHAT_MULTI_CHUNK)
  },

  // 打开图片
  openImageDialog: (): Promise<Array<{ mimeType: string; data: string; path: string }>> =>
    ipcRenderer.invoke(IPC.DIALOG_OPEN_IMAGE)
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('trm', api)
} else {
  // @ts-ignore
  window.trm = api
}

export type TrmApi = typeof api
