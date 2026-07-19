// 一次性脚本：通过 GitHub Git Database API 推送整个项目到远程仓库
// 用法：set GITHUB_TOKEN=xxx && node scripts/push-to-github.js
const fs = require('fs')
const path = require('path')

const TOKEN = process.env.GITHUB_TOKEN
const OWNER = process.env.GITHUB_OWNER || '3960922808-jpg'
const REPO = process.env.GITHUB_REPO || 'TRM'
const BRANCH = process.env.GITHUB_BRANCH || 'main'

if (!TOKEN) {
  console.error('缺少 GITHUB_TOKEN 环境变量')
  process.exit(1)
}

const headers = {
  Authorization: `Bearer ${TOKEN}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28'
}

async function api(method, url, body) {
  const res = await fetch(`https://api.github.com${url}`, {
    method,
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  })
  const text = await res.text()
  if (!res.ok) {
    throw new Error(`${method} ${url} -> ${res.status}\n${text}`)
  }
  return text ? JSON.parse(text) : null
}

// 需要忽略的目录/文件
const SKIP_DIRS = new Set(['node_modules', 'out', 'dist', '.git', 'release', '.vite', 'build'])
const SKIP_FILES = new Set(['.DS_Store', 'pnpm-lock.yaml'])

function walk(dir, base, acc) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const e of entries) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue
      walk(full, base, acc)
    } else if (e.isFile()) {
      if (SKIP_FILES.has(e.name)) continue
      const rel = path.relative(base, full).replace(/\\/g, '/')
      acc.push(rel)
    }
  }
  return acc
}

async function main() {
  console.log(`Pushing to ${OWNER}/${REPO} branch ${BRANCH}`)
  const files = walk('.', '.', []).sort()
  console.log(`Found ${files.length} files`)

  // 0. 检查仓库是否为空；为空则先用 Contents API 初始化（创建 .gitignore）
  let parentSha = null
  try {
    const ref = await api('GET', `/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`)
    parentSha = ref.object.sha
    console.log(`Branch ${BRANCH} exists -> ${parentSha}`)
  } catch {
    console.log(`Branch ${BRANCH} does not exist, initializing repo via Contents API...`)
    const initContent = fs.readFileSync('.gitignore').toString('utf-8')
    const initRes = await api('PUT', `/repos/${OWNER}/${REPO}/contents/.gitignore`, {
      message: 'Initialize repository',
      content: Buffer.from(initContent).toString('base64'),
      branch: BRANCH
    })
    parentSha = initRes.commit.sha
    console.log(`Initialized, commit: ${parentSha}`)
  }

  // 1. 获取父 commit 的 tree（用于增量更新）
  const parentCommit = await api('GET', `/repos/${OWNER}/${REPO}/git/commits/${parentSha}`)
  const baseTree = parentCommit.tree.sha

  // 2. 创建所有 blobs
  const treeItems = []
  let i = 0
  for (const f of files) {
    i++
    const content = fs.readFileSync(f)
    const isBinary = content.some((b) => b === 0)
    const blob = await api('POST', `/repos/${OWNER}/${REPO}/git/blobs`, {
      content: isBinary ? content.toString('base64') : content.toString('utf-8'),
      encoding: isBinary ? 'base64' : 'utf-8'
    })
    treeItems.push({ path: f, mode: '100644', type: 'blob', sha: blob.sha })
    process.stdout.write(`\r  [${i}/${files.length}] blob: ${f}`.slice(0, 100).padEnd(100))
  }
  console.log('')

  // 3. 创建 tree（基于父 tree 增量）
  const tree = await api('POST', `/repos/${OWNER}/${REPO}/git/trees`, {
    base_tree: baseTree,
    tree: treeItems
  })
  console.log(`Created tree: ${tree.sha}`)

  // 4. 创建 commit
  const commit = await api('POST', `/repos/${OWNER}/${REPO}/git/commits`, {
    message: 'Initial commit: TRM AI assistant MVP\n\n- Electron + Vite + React + TypeScript\n- 暗黑+暗紫主题，四板块布局\n- 水球语音助手（Web Speech API）\n- 多云端模型：OpenAI/Claude/DeepSeek/通义/Gemini\n- Ollama 本地模型预留接口\n- 多模型并行调用\n- 图片+文字多模态 I/O',
    tree: tree.sha,
    parents: [parentSha]
  })
  console.log(`Created commit: ${commit.sha}`)

  // 5. 更新 ref
  await api('PATCH', `/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, {
    sha: commit.sha,
    force: true
  })
  console.log(`Updated branch ${BRANCH}`)

  // 设置默认分支
  try {
    await api('PATCH', `/repos/${OWNER}/${REPO}`, { default_branch: BRANCH })
    console.log(`Set default branch to ${BRANCH}`)
  } catch (e) {
    console.log(`(skip default branch setting: ${e.message})`)
  }

  console.log(`\n✓ Done! View at https://github.com/${OWNER}/${REPO}`)
}

main().catch((e) => {
  console.error('\nError:', e.message)
  process.exit(1)
})
