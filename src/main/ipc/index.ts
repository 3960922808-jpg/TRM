import { ipcMain, dialog, BrowserWindow } from 'electron'
import { readFile } from 'fs/promises'
import { IPC, type AppSettings } from '@shared/types'
import { getSettings, setSettings } from '../services/settings'
import { listAvailableModels } from '../services/ai/registry'
import { streamChat, streamMultiModel, stopChat } from '../services/ai/orchestrator'

export function registerIpcHandlers(): void {
  // 设置
  ipcMain.handle(IPC.SETTINGS_GET, () => {
    return getSettings()
  })

  ipcMain.handle(IPC.SETTINGS_SET, (_event, settings: AppSettings) => {
    setSettings(settings)
    return true
  })

  // 模型列表
  ipcMain.handle(IPC.MODELS_LIST, () => {
    return listAvailableModels()
  })

  // 单模型流式对话
  ipcMain.on(IPC.CHAT_STREAM, (event, requestId: string, request: any) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    streamChat(request, (chunk) => {
      if (!win.isDestroyed()) {
        win.webContents.send(IPC.CHAT_STREAM_CHUNK, requestId, chunk)
      }
    }).catch((err) => {
      win.webContents.send(IPC.CHAT_STREAM_CHUNK, requestId, {
        messageId: requestId,
        delta: '',
        done: true,
        error: String(err?.message ?? err)
      })
    })
  })

  // 多模型并行
  ipcMain.on(IPC.CHAT_MULTI, (event, requestId: string, request: any) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    streamMultiModel(request, (target, chunk) => {
      if (!win.isDestroyed()) {
        win.webContents.send(IPC.CHAT_MULTI_CHUNK, requestId, target, chunk)
      }
    }).catch((err) => {
      win.webContents.send(IPC.CHAT_MULTI_CHUNK, requestId, null, {
        messageId: requestId,
        delta: '',
        done: true,
        error: String(err?.message ?? err)
      })
    })
  })

  // 停止生成
  ipcMain.on(IPC.CHAT_STOP, (_event, requestId: string) => {
    stopChat(requestId)
  })

  // 打开图片
  ipcMain.handle(IPC.DIALOG_OPEN_IMAGE, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'] }]
    })
    if (result.canceled || result.filePaths.length === 0) return []
    const images = await Promise.all(
      result.filePaths.map(async (p) => {
        const buf = await readFile(p)
        const ext = p.split('.').pop()?.toLowerCase() ?? 'png'
        const mimeType =
          ext === 'jpg' || ext === 'jpeg'
            ? 'image/jpeg'
            : ext === 'gif'
              ? 'image/gif'
              : ext === 'webp'
                ? 'image/webp'
                : ext === 'bmp'
                  ? 'image/bmp'
                  : 'image/png'
        return { mimeType, data: buf.toString('base64'), path: p }
      })
    )
    return images
  })
}
