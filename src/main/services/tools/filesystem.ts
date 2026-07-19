import { app } from 'electron'
import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import type { FileOperation, FileOperationResult } from '@shared/types'

// 文件操作实现
export async function executeFileOp(op: FileOperation): Promise<FileOperationResult> {
  try {
    switch (op.type) {
      case 'read':
        return await readFile(op.path)
      case 'write':
        return await writeFile(op.path, op.content ?? '')
      case 'append':
        return await appendFile(op.path, op.content ?? '')
      case 'delete':
        return await deleteFile(op.path)
      case 'list':
        return await listFiles(op.path)
      case 'mkdir':
        return await makeDir(op.path)
      case 'move':
        return await moveFile(op.path, op.dest ?? '')
      case 'copy':
        return await copyFile(op.path, op.dest ?? '')
      case 'info':
        return await fileInfo(op.path)
      default:
        return { success: false, error: `未知文件操作类型: ${op.type}` }
    }
  } catch (err: any) {
    return { success: false, error: err?.message ?? String(err) }
  }
}

async function readFile(p: string): Promise<FileOperationResult> {
  const data = await fs.readFile(p, 'utf-8')
  return { success: true, data }
}

async function writeFile(p: string, content: string): Promise<FileOperationResult> {
  await fs.mkdir(path.dirname(p), { recursive: true })
  await fs.writeFile(p, content, 'utf-8')
  return { success: true, data: '写入成功' }
}

async function appendFile(p: string, content: string): Promise<FileOperationResult> {
  await fs.mkdir(path.dirname(p), { recursive: true })
  await fs.appendFile(p, content, 'utf-8')
  return { success: true, data: '追加成功' }
}

async function deleteFile(p: string): Promise<FileOperationResult> {
  const stat = await fs.stat(p)
  if (stat.isDirectory()) {
    await fs.rm(p, { recursive: true })
  } else {
    await fs.unlink(p)
  }
  return { success: true, data: '删除成功' }
}

async function listFiles(p: string): Promise<FileOperationResult> {
  const entries = await fs.readdir(p, { withFileTypes: true })
  const items = entries.map((e) => ({
    name: e.name,
    isDirectory: e.isDirectory(),
    isFile: e.isFile(),
    isSymlink: e.isSymbolicLink()
  }))
  return { success: true, data: JSON.stringify(items, null, 2) }
}

async function makeDir(p: string): Promise<FileOperationResult> {
  await fs.mkdir(p, { recursive: true })
  return { success: true, data: '创建成功' }
}

async function moveFile(src: string, dest: string): Promise<FileOperationResult> {
  await fs.mkdir(path.dirname(dest), { recursive: true })
  await fs.rename(src, dest)
  return { success: true, data: '移动成功' }
}

async function copyFile(src: string, dest: string): Promise<FileOperationResult> {
  await fs.mkdir(path.dirname(dest), { recursive: true })
  const stat = await fs.stat(src)
  if (stat.isDirectory()) {
    await copyDir(src, dest)
  } else {
    await fs.copyFile(src, dest)
  }
  return { success: true, data: '复制成功' }
}

async function copyDir(src: string, dest: string): Promise<void> {
  await fs.mkdir(dest, { recursive: true })
  const entries = await fs.readdir(src, { withFileTypes: true })
  for (const e of entries) {
    const s = path.join(src, e.name)
    const d = path.join(dest, e.name)
    if (e.isDirectory()) await copyDir(s, d)
    else await fs.copyFile(s, d)
  }
}

async function fileInfo(p: string): Promise<FileOperationResult> {
  const stat = await fs.stat(p)
  return {
    success: true,
    stats: {
      size: stat.size,
      isDirectory: stat.isDirectory(),
      modified: stat.mtime,
      created: stat.birthtime
    }
  }
}

// 安全检查：禁止访问关键系统目录（避免 AI 误操作）
const PROTECTED_PATHS_WIN = [
  'C:\\Windows\\System32',
  'C:\\Windows\\System',
  'C:\\Windows\\Config'
]

export function isPathSafe(p: string): boolean {
  const normalized = path.resolve(p).toLowerCase()
  if (process.platform === 'win32') {
    for (const prot of PROTECTED_PATHS_WIN) {
      if (normalized.startsWith(prot.toLowerCase())) return false
    }
  }
  return true
}

// 获取可用磁盘空间
export async function getDiskInfo(): Promise<Array<{ drive: string; free: number; total: number }>> {
  if (process.platform !== 'win32') {
    return []
  }
  try {
    const { execSync } = await import('child_process')
    const out = execSync('wmic logicaldisk get name,freespace,size', { encoding: 'utf-8' })
    const lines = out.trim().split('\n').slice(1).map((l) => l.trim()).filter(Boolean)
    const result: Array<{ drive: string; free: number; total: number }> = []
    for (const line of lines) {
      const parts = line.split(/\s+/)
      if (parts.length >= 3) {
        result.push({
          drive: parts[0],
          free: parseInt(parts[1], 10),
          total: parseInt(parts[2], 10)
        })
      }
    }
    return result
  } catch {
    return []
  }
}

// 应用工作目录
export function getAppDataDir(): string {
  const dir = path.join(app.getPath('appData'), 'TRM')
  if (!fsSync.existsSync(dir)) {
    fsSync.mkdirSync(dir, { recursive: true })
  }
  return dir
}
