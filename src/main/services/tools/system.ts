import { BrowserWindow, desktopCapturer, screen, clipboard } from 'electron'
import path from 'path'
import fs from 'fs/promises'
import { getAppDataDir } from './filesystem'

// 截屏 - 捕获主显示器或指定窗口
export async function captureScreen(opts?: { windowId?: number; fullScreen?: boolean }): Promise<{
  success: boolean
  dataUrl?: string
  path?: string
  error?: string
}> {
  try {
    if (opts?.windowId) {
      // 截取指定窗口
      const win = BrowserWindow.fromId(opts.windowId)
      if (!win) return { success: false, error: '找不到指定窗口' }
      const img = await win.capturePage()
      const buf = img.toPNG()
      const dataUrl = `data:image/png;base64,${buf.toString('base64')}`
      const filePath = await saveScreenshot(buf)
      return { success: true, dataUrl, path: filePath }
    }

    // 全屏：捕获所有显示器
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 }
    })
    if (sources.length === 0) {
      return { success: false, error: '未找到可用的屏幕' }
    }
    const primary = screen.getPrimaryDisplay()
    const source = sources.find((s) => s.display_id === String(primary.id)) ?? sources[0]
    const buf = source.thumbnail.toPNG()
    const dataUrl = `data:image/png;base64,${buf.toString('base64')}`
    const filePath = await saveScreenshot(buf)
    return { success: true, dataUrl, path: filePath }
  } catch (err: any) {
    return { success: false, error: err?.message ?? String(err) }
  }
}

async function saveScreenshot(buf: Buffer): Promise<string> {
  const dir = path.join(getAppDataDir(), 'screenshots')
  await fs.mkdir(dir, { recursive: true })
  const file = path.join(dir, `screenshot_${Date.now()}.png`)
  await fs.writeFile(file, buf)
  return file
}

// 剪贴板操作
export function readClipboard(): { text: string; image?: string } {
  const text = clipboard.readText()
  let image: string | undefined
  const img = clipboard.readImage()
  if (!img.isEmpty()) {
    image = `data:image/png;base64,${img.toPNG().toString('base64')}`
  }
  return { text, image }
}

export function writeClipboard(data: { text?: string; image?: string; html?: string }): boolean {
  try {
    if (data.text) clipboard.writeText(data.text)
    if (data.html) clipboard.writeHTML(data.html)
    if (data.image) {
      // data:image/png;base64,xxx
      const base64 = data.image.split(',')[1]
      if (base64) {
        const buf = Buffer.from(base64, 'base64')
        const nativeImage = require('electron').nativeImage.createFromBuffer(buf)
        clipboard.writeImage(nativeImage)
      }
    }
    return true
  } catch (err) {
    return false
  }
}

// 列出所有打开的窗口
export async function listWindows(): Promise<Array<{ id: number; title: string; ownerName?: string }>> {
  const sources = await desktopCapturer.getSources({
    types: ['window'],
    thumbnailSize: { width: 0, height: 0 },
    fetchWindowIcons: false
  })
  return sources.map((s) => ({
    id: parseInt(s.display_id || '0', 10) || 0,
    title: s.name,
    ownerName: (s as any).appSource ?? undefined
  }))
}
