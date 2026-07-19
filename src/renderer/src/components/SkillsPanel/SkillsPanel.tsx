import { useSkillsStore } from '../../stores/skills'

export function SkillsPanel(): JSX.Element {
  const skills = useSkillsStore((s) => s.skills)
  const toggle = useSkillsStore((s) => s.toggle)

  return (
    <div className="trm-panel h-full flex flex-col overflow-hidden">
      <header className="px-4 py-2.5 border-b border-trm-border shrink-0">
        <h2 className="text-sm font-medium flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-trm-purple-glow animate-orb-pulse" />
          技能系统
          <span className="text-[10px] text-trm-text-muted">
            {skills.filter((s) => s.enabled).length}/{skills.length} 启用
          </span>
        </h2>
      </header>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {skills.length === 0 && (
          <div className="text-center text-sm text-trm-text-muted py-8">
            暂无技能
          </div>
        )}
        {skills.map((skill) => (
          <div
            key={skill.id}
            className="trm-panel p-3 flex items-start gap-3 transition-all hover:border-trm-purple-bright/40"
          >
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-trm-purple-bright/30 to-trm-purple-dim/30 flex items-center justify-center shrink-0 border border-trm-purple-bright/30">
              <span className="text-base">{getSkillIcon(skill.id)}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{skill.name}</span>
                {skill.builtin && (
                  <span className="text-[9px] px-1 rounded bg-trm-accent-cyan/20 text-trm-accent-cyan">
                    内置
                  </span>
                )}
              </div>
              <p className="text-xs text-trm-text-secondary mt-0.5">{skill.description}</p>
              {skill.keywords.length > 0 && (
                <div className="flex gap-1 flex-wrap mt-1.5">
                  {skill.keywords.slice(0, 5).map((kw) => (
                    <span key={kw} className="text-[9px] px-1.5 py-0.5 rounded bg-trm-bg-elevated text-trm-text-muted">
                      {kw}
                    </span>
                  ))}
                </div>
              )}
              {skill.requiredTools && skill.requiredTools.length > 0 && (
                <div className="text-[10px] text-trm-text-muted mt-1">
                  需要工具: {skill.requiredTools.join(', ')}
                </div>
              )}
            </div>
            <button
              onClick={() => toggle(skill.id, !skill.enabled)}
              className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${
                skill.enabled ? 'bg-trm-purple-bright' : 'bg-trm-bg-elevated'
              }`}
            >
              <span
                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                  skill.enabled ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        ))}
      </div>

      <footer className="px-4 py-2 border-t border-trm-border text-[10px] text-trm-text-muted">
        技能会在对话中根据输入自动推荐，并影响 AI 的系统提示词
      </footer>
    </div>
  )
}

function getSkillIcon(id: string): string {
  const icons: Record<string, string> = {
    coder: '⌨️',
    translator: '🌐',
    summarizer: '📋',
    researcher: '🔬',
    writer: '✍️',
    'shell-assistant': '⚙️',
    'file-manager': '📁',
    'data-analyst': '📊'
  }
  return icons[id] ?? '✨'
}
