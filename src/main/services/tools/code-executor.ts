import { spawn, ChildProcess } from 'child_process'
import path from 'path'
import fs from 'fs/promises'
import fsSync from 'fs'
import { app } from 'electron'
import type { CodeExecutionRequest, CodeExecutionResult } from '@shared/types'

const runningExecutions = new Map<string, ChildProcess>()

function genId(): string {
  return `exec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

// 检测可用的运行时
export async function detectRuntimes(): Promise<{
  node: string | null
  python: string | null
  powershell: string | null
  git: string | null
}> {
  const check = (cmd: string, args: string[] = ['--version']): Promise<string | null> => {
    return new Promise((resolve) => {
      try {
        const p = spawn(cmd, args, { shell: true })
        let out = ''
        p.stdout.on('data', (d) => (out += d.toString()))
        p.on('error', () => resolve(null))
        p.on('close', (code) => resolve(code === 0 ? out.trim() : null))
      } catch {
        resolve(null)
      }
    })
  }
  const [node, python, powershell, git] = await Promise.all([
    check('node', ['--version']),
    check('python', ['--version']).then((v) => v ?? check('python3', ['--version'])),
    check('powershell', ['-Command', '$PSVersionTable.PSVersion.ToString()']),
    check('git', ['--version'])
  ])
  return { node, python, powershell, git }
}

// 执行代码
export async function executeCode(
  req: CodeExecutionRequest,
  onOutput?: (chunk: { stdout?: string; stderr?: string; done?: boolean; error?: string }) => void
): Promise<CodeExecutionResult> {
  const start = Date.now()
  const timeout = req.timeout ?? 30000
  const workDir = req.workingDirectory || (await getExecutionWorkDir())
  await fs.mkdir(workDir, { recursive: true })

  try {
    switch (req.language) {
      case 'javascript':
      case 'typescript':
        return await executeNodeCode(req, workDir, timeout, onOutput, start)
      case 'python':
        return await executePythonCode(req, workDir, timeout, onOutput, start)
      case 'shell':
        return await executeShellCode(req, workDir, timeout, onOutput, start)
      case 'bat':
        return await executeBatCode(req, workDir, timeout, onOutput, start)
      case 'powershell':
        return await executePowerShellCode(req, workDir, timeout, onOutput, start)
      default:
        return {
          success: false,
          stdout: '',
          stderr: '',
          exitCode: null,
          durationMs: Date.now() - start,
          error: `不支持的语言: ${req.language}`
        }
    }
  } catch (err: any) {
    return {
      success: false,
      stdout: '',
      stderr: err?.message ?? String(err),
      exitCode: null,
      durationMs: Date.now() - start,
      error: err?.message ?? String(err)
    }
  }
}

export function stopExecution(id: string): boolean {
  const p = runningExecutions.get(id)
  if (!p) return false
  try { p.kill('SIGKILL') } catch { /* ignore */ }
  runningExecutions.delete(id)
  return true
}

async function executeNodeCode(
  req: CodeExecutionRequest,
  workDir: string,
  timeout: number,
  onOutput: any,
  start: number
): Promise<CodeExecutionResult> {
  const isTS = req.language === 'typescript'
  const ext = isTS ? '.mjs' : '.mjs' // 用 .mjs 确保 ESM
  const file = path.join(workDir, `script_${Date.now()}${ext}`)

  let code = req.code
  if (isTS) {
    // 简易 TS 转换：去掉类型注解（仅做基本处理，复杂场景推荐用 tsx）
    code = `// TS 代码（以 JS 模式运行，类型注解需简单）
${req.code}`
  }

  // 包装：捕获 console.log，写入 stdout
  const wrapped = `
const __process = process;
const __stdout_chunks = [];
const __orig_log = console.log;
const __orig_error = console.error;
const __orig_warn = console.warn;
console.log = (...args) => { const s = args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ') + '\\n'; process.stdout.write(s); };
console.error = (...args) => { const s = args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ') + '\\n'; process.stderr.write(s); };
console.warn = (...args) => { const s = args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ') + '\\n'; process.stderr.write(s); };
process.on('uncaughtException', (e) => { process.stderr.write('Uncaught: ' + (e?.stack || e) + '\\n'); process.exit(1); });
process.on('unhandledRejection', (e) => { process.stderr.write('UnhandledRejection: ' + (e?.stack || e) + '\\n'); process.exit(1); });
try {
${code}
} catch (e) {
  process.stderr.write((e?.stack || String(e)) + '\\n');
  process.exit(1);
}
`
  await fs.writeFile(file, wrapped, 'utf-8')

  return await runChild('node', [file], workDir, timeout, onOutput, start, async () => {
    try { await fs.unlink(file) } catch { /* ignore */ }
  })
}

async function executePythonCode(
  req: CodeExecutionRequest,
  workDir: string,
  timeout: number,
  onOutput: any,
  start: number
): Promise<CodeExecutionResult> {
  const file = path.join(workDir, `script_${Date.now()}.py`)
  await fs.writeFile(file, req.code, 'utf-8')
  const pyCmd = process.platform === 'win32' ? 'python' : 'python3'
  return await runChild(pyCmd, ['-u', file], workDir, timeout, onOutput, start, async () => {
    try { await fs.unlink(file) } catch { /* ignore */ }
  })
}

async function executeShellCode(
  req: CodeExecutionRequest,
  workDir: string,
  timeout: number,
  onOutput: any,
  start: number
): Promise<CodeExecutionResult> {
  if (process.platform === 'win32') {
    return await runChild('cmd.exe', ['/c', req.code], workDir, timeout, onOutput, start)
  }
  return await runChild('/bin/sh', ['-c', req.code], workDir, timeout, onOutput, start)
}

async function executeBatCode(
  req: CodeExecutionRequest,
  workDir: string,
  timeout: number,
  onOutput: any,
  start: number
): Promise<CodeExecutionResult> {
  const file = path.join(workDir, `script_${Date.now()}.bat`)
  await fs.writeFile(file, '@echo off\n' + req.code, 'utf-8')
  return await runChild('cmd.exe', ['/c', file], workDir, timeout, onOutput, start, async () => {
    try { await fs.unlink(file) } catch { /* ignore */ }
  })
}

async function executePowerShellCode(
  req: CodeExecutionRequest,
  workDir: string,
  timeout: number,
  onOutput: any,
  start: number
): Promise<CodeExecutionResult> {
  return await runChild(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', req.code],
    workDir,
    timeout,
    onOutput,
    start
  )
}

async function runChild(
  cmd: string,
  args: string[],
  cwd: string,
  timeout: number,
  onOutput: any,
  start: number,
  cleanup?: () => Promise<void>
): Promise<CodeExecutionResult> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
    const id = genId()
    runningExecutions.set(id, child)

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
      runningExecutions.delete(id)
      onOutput?.({ done: true, error: err.message })
      cleanup?.().finally(() => {
        resolve({
          success: false,
          stdout,
          stderr: stderr + '\n' + err.message,
          exitCode: null,
          durationMs: Date.now() - start,
          error: err.message
        })
      })
    })
    child.on('close', async (code) => {
      clearTimeout(timer)
      runningExecutions.delete(id)
      // 收集工作目录中的图片产物
      const artifacts = await collectArtifacts(cwd)
      onOutput?.({ done: true })
      if (cleanup) await cleanup()
      resolve({
        success: code === 0,
        stdout,
        stderr,
        exitCode: code,
        durationMs: Date.now() - start,
        artifacts,
        error: killed ? `执行超时 (${timeout}ms)` : undefined
      })
    })
  })
}

// 收集生成的图片文件
async function collectArtifacts(workDir: string): Promise<CodeExecutionResult['artifacts']> {
  const artifacts: NonNullable<CodeExecutionResult['artifacts']> = []
  try {
    const entries = await fs.readdir(workDir, { withFileTypes: true })
    for (const e of entries) {
      if (!e.isFile()) continue
      const ext = path.extname(e.name).toLowerCase()
      if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'].includes(ext)) {
        const fullPath = path.join(workDir, e.name)
        // 仅收集最近 60 秒内修改的图片
        const stat = await fs.stat(fullPath)
        if (Date.now() - stat.mtimeMs > 60000) continue
        const buf = await fs.readFile(fullPath)
        const mimeType =
          ext === '.png' ? 'image/png' :
          ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' :
          ext === '.gif' ? 'image/gif' :
          ext === '.webp' ? 'image/webp' :
          ext === '.bmp' ? 'image/bmp' : 'image/png'
        artifacts.push({
          path: fullPath,
          type: 'image',
          mimeType,
          data: buf.toString('base64')
        })
      }
    }
  } catch {
    /* ignore */
  }
  return artifacts
}

export async function getExecutionWorkDir(): Promise<string> {
  const dir = path.join(app.getPath('appData'), 'TRM', 'workspace')
  if (!fsSync.existsSync(dir)) {
    await fs.mkdir(dir, { recursive: true })
  }
  return dir
}
