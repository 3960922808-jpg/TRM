import type { ToolDefinition } from './types'

/**
 * 工具定义静态表 - 主进程与渲染进程共用
 * 主进程的 src/main/services/tools/registry.ts 直接复用此表
 */
export const TOOL_DEFINITIONS: ToolDefinition[] = [
  // ===== 电脑控制 =====
  {
    name: 'shell_exec',
    description: '在用户的电脑上执行 Shell 命令（Windows 上是 cmd，Linux/Mac 是 bash）。返回 stdout、stderr 和退出码。可用于安装软件、运行脚本、查看目录等。',
    category: 'computer',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: '要执行的命令字符串' },
        cwd: { type: 'string', description: '工作目录，默认用户主目录' },
        timeout: { type: 'number', description: '超时时间(ms)，默认 30000', default: 30000 }
      },
      required: ['command']
    },
    requiresConfirmation: true
  },
  {
    name: 'file_read',
    description: '读取指定路径的文件内容（文本）',
    category: 'file',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '文件绝对路径' }
      },
      required: ['path']
    }
  },
  {
    name: 'file_write',
    description: '写入文件（覆盖）。如果目录不存在会自动创建。',
    category: 'file',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '文件绝对路径' },
        content: { type: 'string', description: '要写入的内容' }
      },
      required: ['path', 'content']
    },
    requiresConfirmation: true
  },
  {
    name: 'file_list',
    description: '列出指定目录下的所有文件和子目录',
    category: 'file',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '目录路径' }
      },
      required: ['path']
    }
  },
  {
    name: 'file_delete',
    description: '删除文件或目录（目录会递归删除）。危险操作。',
    category: 'file',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '要删除的路径' }
      },
      required: ['path']
    },
    requiresConfirmation: true
  },
  {
    name: 'file_mkdir',
    description: '创建目录（递归创建）',
    category: 'file',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '目录路径' }
      },
      required: ['path']
    }
  },
  {
    name: 'file_info',
    description: '获取文件/目录的信息（大小、修改时间等）',
    category: 'file',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '路径' }
      },
      required: ['path']
    }
  },
  {
    name: 'screenshot',
    description: '截取当前屏幕的截图，返回图片数据。可以用于查看屏幕内容。',
    category: 'computer',
    parameters: {
      type: 'object',
      properties: {
        fullScreen: { type: 'boolean', description: '是否全屏截图（默认 true）', default: true }
      },
      required: []
    }
  },
  {
    name: 'clipboard_read',
    description: '读取系统剪贴板内容（文本或图片）',
    category: 'computer',
    parameters: {
      type: 'object',
      properties: {},
      required: []
    }
  },
  {
    name: 'clipboard_write',
    description: '写入内容到系统剪贴板',
    category: 'computer',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: '要写入的文本' }
      },
      required: ['text']
    }
  },
  {
    name: 'list_windows',
    description: '列出当前所有打开的窗口',
    category: 'computer',
    parameters: {
      type: 'object',
      properties: {},
      required: []
    }
  },
  // ===== 代码执行 =====
  {
    name: 'code_exec',
    description: '执行代码并返回输出。支持 JavaScript/TypeScript/Python/Shell/Batch/PowerShell。生成的图片文件会自动作为产物返回。',
    category: 'code',
    parameters: {
      type: 'object',
      properties: {
        language: {
          type: 'string',
          description: '编程语言',
          enum: ['javascript', 'typescript', 'python', 'shell', 'bat', 'powershell']
        },
        code: { type: 'string', description: '要执行的代码' },
        timeout: { type: 'number', description: '超时(ms)，默认 30000', default: 30000 }
      },
      required: ['language', 'code']
    }
  }
]

export const TOOL_NAMES: string[] = TOOL_DEFINITIONS.map((t) => t.name)
