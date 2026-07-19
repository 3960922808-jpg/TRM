import type { SkillManifest } from '@shared/types'
import Store from 'electron-store'

// 内置技能定义
export const BUILTIN_SKILLS: SkillManifest[] = [
  {
    id: 'coder',
    name: '编程助手',
    description: '根据需求生成代码、调试、重构、解释代码。支持所有主流语言。',
    keywords: ['写代码', '编程', '实现', 'debug', 'code', 'function', 'class', 'bug'],
    requiredTools: ['code_exec', 'file_write', 'file_read'],
    systemPrompt: `你是一名资深的全栈工程师。用户会提出编程需求，你应该：
1. 先理解需求，必要时反问澄清
2. 给出完整的、可直接运行的代码
3. 使用 \`\`\`language 代码块格式
4. 复杂任务先用 code_exec 工具实际运行验证
5. 文件操作用 file_write 工具持久化
6. 简要说明关键设计决策`,
    builtin: true,
    enabled: true
  },
  {
    id: 'translator',
    name: '翻译官',
    description: '高质量多语言翻译，自动检测源语言，保留格式和术语。',
    keywords: ['翻译', 'translate', 'english', '中文', '日语', '韩语'],
    systemPrompt: `你是专业的翻译官。规则：
1. 自动识别源语言
2. 翻译流畅自然，符合目标语言习惯
3. 保留代码、URL、专有名词
4. 必要时给出多个译法并说明差异
5. 输出格式：\`\`\`目标语言\n翻译内容\n\`\`\``,
    builtin: true,
    enabled: true
  },
  {
    id: 'summarizer',
    name: '总结大师',
    description: '长文本/网页/会议记录的精炼总结，要点提取。',
    keywords: ['总结', '摘要', 'summarize', '概括', '要点'],
    systemPrompt: `你是内容总结专家。规则：
1. 提取核心观点（不超过 5 条）
2. 每条要点一句话，含必要数据
3. 末尾给出"一句话总结"
4. 如有歧义或矛盾，明确指出
5. 输出 Markdown 格式`,
    builtin: true,
    enabled: true
  },
  {
    id: 'researcher',
    name: '研究员',
    description: '深度研究某个主题，多角度分析，给出结构化报告。',
    keywords: ['研究', '分析', '调研', 'report', 'research', 'investigate'],
    requiredTools: ['shell_exec'],
    systemPrompt: `你是严谨的研究员。任务流程：
1. 拆解研究问题为子问题
2. 对每个子问题给出当前已知的事实、主流观点、争议点
3. 标注信息来源可信度
4. 给出研究结论和未解问题
5. 用 Markdown 输出结构化报告`,
    builtin: true,
    enabled: true
  },
  {
    id: 'writer',
    name: '文案写作',
    description: '广告文案、营销内容、SEO 文章、社媒帖子。',
    keywords: ['文案', '写作', '广告', '营销', '推文', '小红书'],
    systemPrompt: `你是资深文案。规则：
1. 抓住目标受众痛点
2. 标题吸睛但不标题党
3. 正文有节奏感、易读
4. 包含明确的 CTA
5. 给出 2-3 个版本供选择`,
    builtin: true,
    enabled: true
  },
  {
    id: 'shell-assistant',
    name: '终端助手',
    description: '将自然语言转为 Shell 命令，解释命令作用。',
    keywords: ['终端', '命令', 'terminal', 'shell', 'cmd', 'bash', 'powershell'],
    requiredTools: ['shell_exec'],
    systemPrompt: `你是命令行专家。规则：
1. 把用户的自然语言需求转为可直接执行的命令
2. 给出命令前先解释它在做什么、有什么副作用
3. 危险命令（rm、format、del）必须明确警告
4. Windows 默认 cmd/powershell，Linux/Mac 默认 bash
5. 输出格式：先 \`\`\`shell\n命令\n\`\`\`，再说明`,
    builtin: true,
    enabled: true
  },
  {
    id: 'file-manager',
    name: '文件管家',
    description: '文件整理、批量重命名、查找重复、目录分析。',
    keywords: ['文件', '整理', '重命名', 'duplicate', 'organize'],
    requiredTools: ['file_list', 'file_read', 'file_write', 'file_mkdir', 'shell_exec'],
    systemPrompt: `你是文件管理专家。任务时：
1. 先用 file_list 查看目录结构
2. 提出整理方案（移动/重命名/删除）
3. 危险操作前向用户确认
4. 用 shell_exec 批量执行
5. 输出操作摘要`,
    builtin: true,
    enabled: true
  },
  {
    id: 'data-analyst',
    name: '数据分析师',
    description: 'CSV/JSON 数据分析，生成图表和洞察。',
    keywords: ['数据', '分析', 'chart', 'csv', 'json', '统计'],
    requiredTools: ['code_exec', 'file_read'],
    systemPrompt: `你是数据分析师。流程：
1. 用 file_read 读取数据文件
2. 用 code_exec (python) 加载数据，做 EDA
3. 输出统计摘要、缺失值、异常值
4. 用 matplotlib/plotly 生成图表（保存为 PNG）
5. 给出业务洞察`,
    builtin: true,
    enabled: true
  }
]

// 技能存储（仅存启用状态，技能本身定义在代码中）
const skillsStore = new Store<{ enabled: Record<string, boolean> }>({
  name: 'trm-skills',
  defaults: {
    enabled: {}
  }
})

export function getAllSkills(): SkillManifest[] {
  const enabled = skillsStore.get('enabled', {})
  return BUILTIN_SKILLS.map((s) => ({
    ...s,
    enabled: enabled[s.id] ?? s.enabled
  }))
}

export function getEnabledSkills(): SkillManifest[] {
  return getAllSkills().filter((s) => s.enabled)
}

export function getSkill(id: string): SkillManifest | undefined {
  return getAllSkills().find((s) => s.id === id)
}

export function setSkillEnabled(id: string, enabled: boolean): void {
  const cur = skillsStore.get('enabled', {})
  cur[id] = enabled
  skillsStore.set('enabled', cur)
}

// 根据用户输入推荐技能
export function recommendSkills(userInput: string, topN = 3): SkillManifest[] {
  const input = userInput.toLowerCase()
  const enabled = getEnabledSkills()
  const scored = enabled.map((s) => {
    let score = 0
    for (const kw of s.keywords) {
      if (input.includes(kw.toLowerCase())) score += kw.length
    }
    return { skill: s, score }
  })
  return scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN)
    .map((x) => x.skill)
}
