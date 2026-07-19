import type { ToolDefinition, ToolResult, ToolExecutionContext } from '@shared/types'
import { TOOL_DEFINITIONS } from '@shared/tools-definitions'
import { executeFileOp, isPathSafe } from './filesystem'
import { execShell } from './shell'
import { executeCode } from './code-executor'
import { captureScreen, readClipboard, writeClipboard, listWindows } from './system'

// 重导出供其他主进程模块使用
export { TOOL_DEFINITIONS }

// 静态工具定义已迁移至 src/shared/tools-definitions.ts，主进程与渲染进程共用

export function getToolDefinitions(): ToolDefinition[] {
  return TOOL_DEFINITIONS
}

export function findTool(name: string): ToolDefinition | undefined {
  return TOOL_DEFINITIONS.find((t) => t.name === name)
}

// ============ 工具执行 ============

export async function executeTool(
  toolName: string,
  args: Record<string, any>,
  ctx: ToolExecutionContext
): Promise<ToolResult> {
  const start = Date.now()
  const tool = findTool(toolName)
  if (!tool) {
    return {
      toolCallId: ctx.toolCallId,
      name: toolName,
      success: false,
      output: `未知工具: ${toolName}`,
      durationMs: Date.now() - start
    }
  }

  try {
    switch (toolName) {
      case 'shell_exec': {
        const result = await execShell({
          command: args.command,
          cwd: args.cwd,
          timeout: args.timeout
        })
        const output = result.stdout + (result.stderr ? `\n[stderr]\n${result.stderr}` : '') + `\n[exit: ${result.exitCode}]`
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: result.exitCode === 0,
          output,
          durationMs: Date.now() - start
        }
      }
      case 'file_read': {
        if (!isPathSafe(args.path)) {
          return { toolCallId: ctx.toolCallId, name: toolName, success: false, output: '禁止访问该路径（受保护）', durationMs: Date.now() - start }
        }
        const r = await executeFileOp({ type: 'read', path: args.path })
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: r.success,
          output: r.success ? String(r.data ?? '') : (r.error ?? '读取失败'),
          durationMs: Date.now() - start
        }
      }
      case 'file_write': {
        if (!isPathSafe(args.path)) {
          return { toolCallId: ctx.toolCallId, name: toolName, success: false, output: '禁止访问该路径', durationMs: Date.now() - start }
        }
        const r = await executeFileOp({ type: 'write', path: args.path, content: args.content })
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: r.success,
          output: r.success ? '写入成功' : (r.error ?? '写入失败'),
          durationMs: Date.now() - start
        }
      }
      case 'file_list': {
        const r = await executeFileOp({ type: 'list', path: args.path })
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: r.success,
          output: r.success ? String(r.data ?? '') : (r.error ?? '列出失败'),
          durationMs: Date.now() - start
        }
      }
      case 'file_delete': {
        if (!isPathSafe(args.path)) {
          return { toolCallId: ctx.toolCallId, name: toolName, success: false, output: '禁止删除该路径', durationMs: Date.now() - start }
        }
        const r = await executeFileOp({ type: 'delete', path: args.path })
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: r.success,
          output: r.success ? '删除成功' : (r.error ?? '删除失败'),
          durationMs: Date.now() - start
        }
      }
      case 'file_mkdir': {
        const r = await executeFileOp({ type: 'mkdir', path: args.path })
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: r.success,
          output: r.success ? '创建成功' : (r.error ?? '创建失败'),
          durationMs: Date.now() - start
        }
      }
      case 'file_info': {
        const r = await executeFileOp({ type: 'info', path: args.path })
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: r.success,
          output: r.success ? JSON.stringify(r.stats, null, 2) : (r.error ?? '获取失败'),
          durationMs: Date.now() - start
        }
      }
      case 'screenshot': {
        const r = await captureScreen({ fullScreen: args.fullScreen !== false })
        if (!r.success || !r.dataUrl) {
          return { toolCallId: ctx.toolCallId, name: toolName, success: false, output: r.error ?? '截图失败', durationMs: Date.now() - start }
        }
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: true,
          output: `已截图，保存到 ${r.path ?? '(内存)'}`,
          images: [{ mimeType: 'image/png', data: r.dataUrl.split(',')[1] }],
          durationMs: Date.now() - start
        }
      }
      case 'clipboard_read': {
        const r = readClipboard()
        let output = r.text
        if (r.image) {
          return {
            toolCallId: ctx.toolCallId,
            name: toolName,
            success: true,
            output: output ? `文本: ${output}\n(同时包含图片)` : '(剪贴板包含图片)',
            images: [{ mimeType: 'image/png', data: r.image.split(',')[1] }],
            durationMs: Date.now() - start
          }
        }
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: true,
          output: output || '(剪贴板为空)',
          durationMs: Date.now() - start
        }
      }
      case 'clipboard_write': {
        const ok = writeClipboard({ text: args.text })
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: ok,
          output: ok ? '写入成功' : '写入失败',
          durationMs: Date.now() - start
        }
      }
      case 'list_windows': {
        const wins = await listWindows()
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: true,
          output: JSON.stringify(wins, null, 2),
          durationMs: Date.now() - start
        }
      }
      case 'code_exec': {
        const r = await executeCode({
          language: args.language,
          code: args.code,
          timeout: args.timeout
        })
        const output = r.stdout + (r.stderr ? `\n[stderr]\n${r.stderr}` : '') + `\n[exit: ${r.exitCode}]`
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: r.success,
          output,
          images: r.artifacts
            ?.filter((a) => a.type === 'image' && a.data)
            .map((a) => ({ mimeType: a.mimeType ?? 'image/png', data: a.data! })),
          durationMs: Date.now() - start
        }
      }
      default:
        return {
          toolCallId: ctx.toolCallId,
          name: toolName,
          success: false,
          output: `工具 ${toolName} 未实现执行逻辑`,
          durationMs: Date.now() - start
        }
    }
  } catch (err: any) {
    return {
      toolCallId: ctx.toolCallId,
      name: toolName,
      success: false,
      output: `执行异常: ${err?.message ?? String(err)}`,
      durationMs: Date.now() - start
    }
  }
}

// 给 AI 用的 OpenAI function calling 格式
export function toOpenAITools(): Array<{
  type: 'function'
  function: {
    name: string
    description: string
    parameters: any
  }
}> {
  return TOOL_DEFINITIONS.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters
    }
  }))
}
