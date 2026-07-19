import { ipcMain, dialog, BrowserWindow, shell, app } from 'electron'
import { readFile } from 'fs/promises'
import { IPC, type AppSettings, type FileOperation, type CodeExecutionRequest, type ShellExecRequest, type Conversation, type AgentConfig } from '@shared/types'
import { getSettings, setSettings } from '../services/settings'
import { listAvailableModels } from '../services/ai/registry'
import { streamChat, streamMultiModel, stopChat } from '../services/ai/orchestrator'
import { runAgent, stopAgent } from '../services/ai/agent'
import { voiceChat } from '../services/ai/voice'
import { getToolDefinitions, executeTool } from '../services/tools/registry'
import { executeFileOp } from '../services/tools/filesystem'
import { execShell, stopShell } from '../services/tools/shell'
import { executeCode, stopExecution } from '../services/tools/code-executor'
import { captureScreen, readClipboard, writeClipboard } from '../services/tools/system'
import { getAllSkills, getSkill, setSkillEnabled } from '../services/skills'
import {
  listConversations,
  getConversation,
  saveConversation,
  deleteConversation,
  createConversation
} from '../services/conversations'
import { getCommonPaths } from '../services/tools/shell'
import type { ToolExecutionContext } from '@shared/types'

export function registerIpcHandlers(): void {
  // ===== 设置 =====
  ipcMain.handle(IPC.SETTINGS_GET, () => getSettings())
  ipcMain.handle(IPC.SETTINGS_SET, (_e, settings: AppSettings) => {
    setSettings(settings)
    return true
  })

  // ===== 模型 =====
  ipcMain.handle(IPC.MODELS_LIST, () => listAvailableModels())

  // ===== 对话 =====
  ipcMain.on(IPC.CHAT_STREAM, (event, requestId: string, request: any) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    streamChat(request, (chunk) => {
      if (!win.isDestroyed()) win.webContents.send(IPC.CHAT_STREAM_CHUNK, requestId, chunk)
    }).catch((err) => {
      win.webContents.send(IPC.CHAT_STREAM_CHUNK, requestId, {
        messageId: requestId, delta: '', done: true, error: String(err?.message ?? err)
      })
    })
  })

  ipcMain.on(IPC.CHAT_MULTI, (event, requestId: string, request: any) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    streamMultiModel(request, (target, chunk) => {
      if (!win.isDestroyed()) win.webContents.send(IPC.CHAT_MULTI_CHUNK, requestId, target, chunk)
    }).catch((err) => {
      win.webContents.send(IPC.CHAT_MULTI_CHUNK, requestId, null, {
        messageId: requestId, delta: '', done: true, error: String(err?.message ?? err)
      })
    })
  })

  ipcMain.on(IPC.CHAT_STOP, (_e, requestId: string) => stopChat(requestId))

  // ===== 对话框 =====
  ipcMain.handle(IPC.DIALOG_OPEN_IMAGE, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'] }]
    })
    if (result.canceled || result.filePaths.length === 0) return []
    return Promise.all(
      result.filePaths.map(async (p) => {
        const buf = await readFile(p)
        const ext = p.split('.').pop()?.toLowerCase() ?? 'png'
        const mimeType = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' :
          ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' :
          ext === 'bmp' ? 'image/bmp' : 'image/png'
        return { mimeType, data: buf.toString('base64'), path: p }
      })
    )
  })

  ipcMain.handle(IPC.DIALOG_SAVE_FILE, async (_e, defaultName: string, content: string) => {
    const result = await dialog.showSaveDialog({
      defaultPath: defaultName,
      filters: [{ name: 'All Files', extensions: ['*'] }]
    })
    if (result.canceled || !result.filePath) return null
    const { writeFile } = await import('fs/promises')
    await writeFile(result.filePath, content, 'utf-8')
    return result.filePath
  })

  // ===== 工具 =====
  ipcMain.handle(IPC.TOOLS_LIST, () => getToolDefinitions())

  ipcMain.handle(IPC.TOOLS_EXECUTE, async (_e, toolName: string, args: Record<string, any>, ctx?: ToolExecutionContext) => {
    return executeTool(toolName, args, ctx ?? { toolCallId: `manual_${Date.now()}` })
  })

  // ===== 代码执行 =====
  ipcMain.handle(IPC.CODE_EXEC, async (_e, req: CodeExecutionRequest) => {
    return executeCode(req)
  })

  ipcMain.on(IPC.CODE_EXEC_STREAM, (event, requestId: string, req: CodeExecutionRequest) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    executeCode(req, (chunk) => {
      if (!win.isDestroyed()) win.webContents.send(IPC.CODE_EXEC_STREAM_CHUNK, requestId, chunk)
    }).then((result) => {
      if (!win.isDestroyed()) win.webContents.send(IPC.CODE_EXEC_STREAM_CHUNK, requestId, { done: true, result })
    }).catch((err) => {
      if (!win.isDestroyed()) win.webContents.send(IPC.CODE_EXEC_STREAM_CHUNK, requestId, {
        done: true, error: String(err?.message ?? err)
      })
    })
  })

  ipcMain.on(IPC.CODE_EXEC_STOP, (_e, id: string) => stopExecution(id))

  // ===== Shell =====
  ipcMain.handle(IPC.SHELL_EXEC, async (_e, req: ShellExecRequest) => {
    return execShell(req)
  })

  ipcMain.on(IPC.SHELL_EXEC_STREAM, (event, requestId: string, req: ShellExecRequest) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    execShell(req, (chunk) => {
      if (!win.isDestroyed()) win.webContents.send(IPC.SHELL_EXEC_STREAM_CHUNK, requestId, chunk)
    }).then((result) => {
      if (!win.isDestroyed()) win.webContents.send(IPC.SHELL_EXEC_STREAM_CHUNK, requestId, { done: true, result })
    }).catch((err) => {
      if (!win.isDestroyed()) win.webContents.send(IPC.SHELL_EXEC_STREAM_CHUNK, requestId, {
        done: true, error: String(err?.message ?? err)
      })
    })
  })

  ipcMain.on(IPC.SHELL_STOP, (_e, id: string) => stopShell(id))

  // ===== 文件 =====
  ipcMain.handle(IPC.FILE_OP, async (_e, op: FileOperation) => executeFileOp(op))

  // ===== 截屏 =====
  ipcMain.handle(IPC.SCREENSHOT, async (_e, opts?: { windowId?: number; fullScreen?: boolean }) => {
    return captureScreen(opts)
  })

  // ===== 剪贴板 =====
  ipcMain.handle(IPC.CLIPBOARD_READ, () => readClipboard())
  ipcMain.handle(IPC.CLIPBOARD_WRITE, (_e, data: { text?: string; image?: string; html?: string }) => writeClipboard(data))

  // ===== 技能 =====
  ipcMain.handle(IPC.SKILLS_LIST, () => getAllSkills())
  ipcMain.handle(IPC.SKILLS_GET, (_e, id: string) => getSkill(id))
  ipcMain.handle(IPC.SKILLS_SET_ENABLED, (_e, id: string, enabled: boolean) => {
    setSkillEnabled(id, enabled)
    return true
  })

  // ===== Agent =====
  ipcMain.on(IPC.AGENT_RUN, (event, requestId: string, goal: string, config: AgentConfig) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    runAgent({
      goal,
      provider: config.provider,
      model: config.model,
      maxSteps: config.maxSteps,
      allowedTools: config.allowedTools,
      onStep: (step) => {
        if (!win.isDestroyed()) win.webContents.send(IPC.AGENT_STEP, requestId, step)
      }
    }).catch((err) => {
      if (!win.isDestroyed()) win.webContents.send(IPC.AGENT_STEP, requestId, {
        stepIndex: -1, thought: '', done: true, error: String(err?.message ?? err)
      })
    })
  })

  ipcMain.on(IPC.AGENT_STOP, (_e, requestId: string) => stopAgent(requestId))

  // ===== 会话 =====
  ipcMain.handle(IPC.CONVERSATION_LIST, () => listConversations())
  ipcMain.handle(IPC.CONVERSATION_GET, (_e, id: string) => getConversation(id))
  ipcMain.handle(IPC.CONVERSATION_SAVE, (_e, conv: Conversation) => saveConversation(conv))
  ipcMain.handle(IPC.CONVERSATION_DELETE, (_e, id: string) => deleteConversation(id))
  ipcMain.handle(IPC.CONVERSATION_NEW, (_e, messages?: any[]) => createConversation(messages ?? []))

  // ===== 语音助手 =====
  ipcMain.on(IPC.VOICE_CHAT, (event, requestId: string, req: { text: string; history?: any[] }) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    voiceChat(requestId, req, win)
  })

  ipcMain.on(IPC.VOICE_CHAT_CHUNK, () => { /* 占位，实际由 main 主动推 */ })

  ipcMain.on(IPC.VOICE_TTS, (_e, _text: string) => {
    // TTS 在前端用 SpeechSynthesis API 实现，主进程不处理
  })

  ipcMain.on(IPC.VOICE_TTS_STOP, () => { /* 前端处理 */ })

  // ===== 应用 =====
  ipcMain.handle(IPC.APP_OPEN_EXTERNAL, (_e, url: string) => {
    shell.openExternal(url)
    return true
  })

  ipcMain.handle(IPC.APP_SHOW_IN_FOLDER, (_e, p: string) => {
    shell.showItemInFolder(p)
    return true
  })

  ipcMain.handle(IPC.APP_VERSION, () => app.getVersion())

  // 暴露常用路径给前端
  ipcMain.handle('app:common-paths', () => getCommonPaths())
}
