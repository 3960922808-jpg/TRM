import type { ProviderId, ChatMessage, ToolCall, ToolResult, ChatChunk } from '@shared/types'
import { getProvider } from './registry'
import { executeTool, getToolDefinitions } from '../tools/registry'
import { getEnabledSkills } from '../skills'
import type { ChatContext } from './types'
import { genId } from './types'

const agentTasks = new Map<string, AbortController>()

export interface AgentRunOptions {
  goal: string
  provider: ProviderId
  model: string
  maxSteps?: number
  allowedTools?: string[]
  onStep: (step: AgentStepOutput) => void
}

export interface AgentStepOutput {
  stepIndex: number
  thought: string
  action?: ToolCall
  result?: ToolResult
  done: boolean
  error?: string
  finalAnswer?: string
}

const AGENT_SYSTEM_PROMPT = `你是一个能够调用工具的 AI 助手。你的目标是完成用户的任务。

可用工具：{{TOOLS}}

工作流程：
1. 分析任务，思考下一步该做什么
2. 如果需要使用工具，输出工具调用（JSON 格式）：
   \`\`\`tool
   {"name":"工具名","arguments":{...}}
   \`\`\`
3. 工具执行后，根据结果继续思考或调用下一个工具
4. 任务完成后，用自然语言给出最终答案

规则：
- 每次只调用一个工具
- 工具调用必须放在 \`\`\`tool 代码块中
- 如果任务不需要工具，直接给出答案
- 遇到错误要尝试换思路，最多重试 3 次
- 涉及删除、修改文件等危险操作前会向用户确认`

export async function runAgent(opts: AgentRunOptions): Promise<void> {
  const requestId = genId('agent')
  const controller = new AbortController()
  agentTasks.set(requestId, controller)

  const provider = getProvider(opts.provider)
  if (!provider) {
    opts.onStep({
      stepIndex: 0,
      thought: '',
      done: true,
      error: `Provider ${opts.provider} 未启用`
    })
    return
  }

  const tools = getToolDefinitions().filter((t) => {
    if (!opts.allowedTools || opts.allowedTools.length === 0) return true
    return opts.allowedTools.includes(t.name)
  })

  const toolsDescription = tools
    .map((t) => `- ${t.name}: ${t.description}\n  参数: ${JSON.stringify(t.parameters)}`)
    .join('\n')

  const systemPrompt = AGENT_SYSTEM_PROMPT.replace('{{TOOLS}}', toolsDescription)

  const history: ChatMessage[] = [
    { id: 'sys', role: 'system', content: systemPrompt, timestamp: Date.now() },
    { id: 'user', role: 'user', content: opts.goal, timestamp: Date.now() }
  ]

  const maxSteps = opts.maxSteps ?? 10

  for (let i = 0; i < maxSteps; i++) {
    if (controller.signal.aborted) {
      opts.onStep({ stepIndex: i, thought: '用户已停止', done: true })
      return
    }

    // 调用 AI
    let aiResponse = ''
    let aiMessageId = ''
    const ctx: ChatContext = {
      requestId: `${requestId}_${i}`,
      messages: history,
      provider: opts.provider,
      model: opts.model,
      stream: true,
      abortSignal: controller.signal
    }

    await provider.stream(ctx, (chunk: ChatChunk) => {
      if (chunk.delta) {
        aiResponse += chunk.delta
        aiMessageId = chunk.messageId
      }
    })

    if (!aiResponse) {
      opts.onStep({ stepIndex: i, thought: 'AI 未返回内容', done: true, error: '空响应' })
      return
    }

    // 解析工具调用
    const toolCall = parseToolCall(aiResponse)

    if (!toolCall) {
      // 没有工具调用 = 最终答案
      opts.onStep({
        stepIndex: i,
        thought: aiResponse,
        done: true,
        finalAnswer: aiResponse
      })
      agentTasks.delete(requestId)
      return
    }

    // 通知前端：思考 + 动作
    opts.onStep({
      stepIndex: i,
      thought: aiResponse,
      action: toolCall,
      done: false
    })

    // 执行工具
    const result = await executeTool(toolCall.name, toolCall.arguments, {
      toolCallId: toolCall.id,
      timeout: 60000
    })

    // 通知前端：结果
    opts.onStep({
      stepIndex: i,
      thought: '',
      action: toolCall,
      result,
      done: false
    })

    // 把 AI 响应和工具结果加入历史
    history.push({
      id: aiMessageId || genId('ai'),
      role: 'assistant',
      content: aiResponse,
      timestamp: Date.now()
    })
    history.push({
      id: genId('tool'),
      role: 'tool',
      content: JSON.stringify(result),
      timestamp: Date.now()
    })
  }

  opts.onStep({
    stepIndex: maxSteps,
    thought: '达到最大步数限制',
    done: true,
    error: '达到最大步数'
  })
  agentTasks.delete(requestId)
}

export function stopAgent(requestId: string): boolean {
  const c = agentTasks.get(requestId)
  if (!c) return false
  c.abort()
  agentTasks.delete(requestId)
  return true
}

// 解析 AI 输出中的工具调用
function parseToolCall(text: string): ToolCall | null {
  // 匹配 ```tool ... ``` 代码块
  const toolBlockMatch = text.match(/```tool\s*\n([\s\S]*?)\n```/)
  if (toolBlockMatch) {
    try {
      const obj = JSON.parse(toolBlockMatch[1].trim())
      if (obj.name && obj.arguments) {
        return {
          id: genId('tc'),
          name: obj.name,
          arguments: obj.arguments
        }
      }
    } catch {
      // 尝试更宽松的解析
    }
  }

  // 兼容：匹配 ```json ... ``` 中含 "name" 和 "arguments" 的
  const jsonBlockMatch = text.match(/```(?:json)?\s*\n([\s\S]*?)\n```/)
  if (jsonBlockMatch) {
    try {
      const obj = JSON.parse(jsonBlockMatch[1].trim())
      if (obj.name && obj.arguments !== undefined) {
        return {
          id: genId('tc'),
          name: obj.name,
          arguments: obj.arguments
        }
      }
    } catch {
      // ignore
    }
  }

  return null
}

// 获取可用技能列表（给前端用）
export function getAvailableSkills() {
  return getEnabledSkills()
}
