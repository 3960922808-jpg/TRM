import { spawn, ChildProcess } from 'child_process'
import { app } from 'electron'
import path from 'path'
import type { ShellExecRequest, ShellExecResult } from '@shared/types'

const runningProcesses = new Map<string, ChildProcess>()

function genId(): string {
  return `shell_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

// 执行 Shell 命令（带超时、流式可选）
export function execShell(
  req: ShellExecRequest,
  onOutput?: (chunk: { stdout?: string; stderr?: string; done?: boolean; error?: string }) => void
): Promise<ShellExecResult> {
  return new Promise((resolve) => {
    const start = Date.now()
    const timeout = req.timeout ?? 30000
    const cwd = req.cwd || process.cwd()

    let child: ChildProcess
    let cmd: string
    let args: string[]

    if (req.useShell !== false) {
      // shell 模式：直接执行命令字符串
      if (process.platform === 'win32') {
        cmd = process.env.COMSPEC || 'cmd.exe'
        args = ['/c', req.command, ...(req.args ?? [])]
      } else {
        cmd = '/bin/sh'
        args = ['-c', [req.command, ...(req.args ?? [])].join(' ')]
      }
      child = spawn(cmd, args, { cwd, shell: false })
    } else {
      cmd = req.command
      args = req.args ?? []
      child = spawn(cmd, args, { cwd })
    }

    const id = genId()
    runningProcesses.set(id, child)

    let stdout = ''
    let stderr = ''
    let killed = false
    const timer = setTimeout(() => {
      killed = true
      try { child.kill('SIGKILL') } catch { /* ignore */ }
    }, timeout)

    child.stdout?.on('data', (data: Buffer) => {
      const s = data.toString()
      stdout += s
      onOutput?.({ stdout: s })
    })
    child.stderr?.on('data', (data: Buffer) => {
      const s = data.toString()
      stderr += s
      onOutput?.({ stderr: s })
    })
    child.on('error', (err) => {
      clearTimeout(timer)
      runningProcesses.delete(id)
      const result: ShellExecResult = {
        stdout,
        stderr: stderr + '\n' + err.message,
        exitCode: null,
        durationMs: Date.now() - start,
        pid: child.pid
      }
      onOutput?.({ done: true, error: err.message })
      resolve(result)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      runningProcesses.delete(id)
      const result: ShellExecResult = {
        stdout,
        stderr,
        exitCode: code,
        durationMs: Date.now() - start,
        pid: child.pid
      }
      onOutput?.({ done: true })
      resolve(result)
    })

    void killed
  })
}

export function stopShell(id: string): boolean {
  const p = runningProcesses.get(id)
  if (!p) return false
  try { p.kill('SIGKILL') } catch { /* ignore */ }
  runningProcesses.delete(id)
  return true
}

export function stopAllShells(): void {
  for (const [, p] of runningProcesses) {
    try { p.kill('SIGKILL') } catch { /* ignore */ }
  }
  runningProcesses.clear()
}

// 获取当前工作目录默认值
export function getDefaultWorkingDirectory(): string {
  return app.getPath('home')
}

// 列出指定目录文件
export function listDirectory(dir: string): Promise<string[]> {
  return new Promise((resolve) => {
    import('fs').then((fs) => {
      try {
        const items = fs.readdirSync(dir, { withFileTypes: true })
        resolve(items.map((i) => i.name + (i.isDirectory() ? '/' : '')))
      } catch {
        resolve([])
      }
    })
  })
}

// 获取常用目录
export function getCommonPaths() {
  return {
    home: app.getPath('home'),
    desktop: app.getPath('desktop'),
    documents: app.getPath('documents'),
    downloads: app.getPath('downloads'),
    temp: app.getPath('temp'),
    appData: app.getPath('appData'),
    cwd: process.cwd(),
    sep: path.sep
  }
}
