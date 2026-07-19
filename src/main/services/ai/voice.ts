import { BrowserWindow } from 'electron'
import type { ChatMessage } from '@shared/types'
import { getProvider } from './registry'
import { getSettings } from '../settings'
import { getEnabledSkills } from '../skills'
import type { ChatContext } from './types'
import { IPC } from '@shared/types'

const VOICE_SYSTEM_PROMPT = `你是 TRM 的语音助手。用户通过语音和你对话，你的回答会被朗读出来。
规则：
1. 回答简洁、口语化，避免长篇大论和复杂格式
2. 不使用 Markdown 标记（**、#、\`\`\`等）
3. 数字读法友好（比如"两百"而不是"200"）
4. 遇到不适合语音回答的内容（代码、长文），引导用户查看右侧展示台
5. 如果用户的请求需要操作电脑或执行复杂任务，简短确认后会启动 Agent 处理`

const activeVoiceSessions = new Map<string, AbortController>()

export interface VoiceChatRequest {
  text: string
  history?: ChatMessage[]
}

export async function voiceChat(
  requestId: string,
  req: VoiceChatRequest,
  win: BrowserWindow
): Promise<void> {
  const settings = getSettings()
  const va = settings.voiceAssistant
  if (!va.enabled || !va.provider || !va.model) {
    win.webContents.send(IPC.VOICE_CHAT_CHUNK, requestId, {
      delta: '',
      done: true,
      error: '语音助手未启用或未配置模型，请在设置中开启'
    })
    return
  }

  const provider = getProvider(va.provider)
  if (!provider) {
    win.webContents.send(IPC.VOICE_CHAT_CHUNK, requestId, {
      delta: '',
      done: true,
      error: `Provider ${va.provider} 不可用`
    })
    return
  }

  const controller = new AbortController()
  activeVoiceSessions.set(requestId, controller)

  const history: ChatMessage[] = [
    { id: 'sys', role: 'system', content: VOICE_SYSTEM_PROMPT, timestamp: Date.now() },
    ...(req.history ?? []),
    { id: 'user', role: 'user', content: req.text, timestamp: Date.now() }
  ]

  const ctx: ChatContext = {
    requestId,
    messages: history,
    provider: va.provider,
    model: va.model,
    stream: true,
    abortSignal: controller.signal
  }

  try {
    await provider.stream(ctx, (chunk) => {
      if (!win.isDestroyed()) {
        win.webContents.send(IPC.VOICE_CHAT_CHUNK, requestId, chunk)
      }
    })
  } catch (err: any) {
    if (!win.isDestroyed()) {
      win.webContents.send(IPC.VOICE_CHAT_CHUNK, requestId, {
        messageId: requestId,
        delta: '',
        done: true,
        error: err?.message ?? String(err)
      })
    }
  } finally {
    activeVoiceSessions.delete(requestId)
  }
}

export function stopVoiceChat(requestId: string): void {
  const c = activeVoiceSessions.get(requestId)
  if (c) {
    c.abort()
    activeVoiceSessions.delete(requestId)
  }
}

// 检查语音助手是否配置好
export function isVoiceAssistantReady(): boolean {
  const s = getSettings()
  return !!(s.voiceAssistant.enabled && s.voiceAssistant.provider && s.voiceAssistant.model)
}

// 推荐技能（给前端用）
export function recommendSkillsForInput(text: string) {
  const skills = getEnabledSkills()
  const input = text.toLowerCase()
  return skills
    .map((s) => {
      let score = 0
      for (const kw of s.keywords) {
        if (input.includes(kw.toLowerCase())) score += kw.length
      }
      return { skill: s, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.skill)
}
