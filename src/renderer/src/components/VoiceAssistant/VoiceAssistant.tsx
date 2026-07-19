import { useEffect, useRef, useState } from 'react'

type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking'

// 语音助手 - 水球动画 + Web Speech API 语音转文字
// 独立接入语言大模型（通过父级传入的回调与主模型通信）
export function VoiceAssistant(): JSX.Element {
  const [state, setState] = useState<VoiceState>('idle')
  const [transcript, setTranscript] = useState('')
  const recognitionRef = useRef<any>(null)
  const finalTranscriptRef = useRef('')

  useEffect(() => {
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) return
    const rec = new SR()
    rec.lang = 'zh-CN'
    rec.continuous = true
    rec.interimResults = true

    rec.onresult = (e: any) => {
      let interim = ''
      let final = finalTranscriptRef.current
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript
        if (e.results[i].isFinal) {
          final += t
          finalTranscriptRef.current = final
        } else {
          interim += t
        }
      }
      setTranscript(final + interim)
    }
    rec.onerror = (e: any) => {
      console.error('语音识别错误', e)
      setState('idle')
    }
    rec.onend = () => {
      // 自动停止
      if (state === 'listening') setState('idle')
    }
    recognitionRef.current = rec

    return () => {
      try {
        rec.stop()
      } catch {
        // ignore
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleListen = (): void => {
    const rec = recognitionRef.current
    if (!rec) {
      alert('当前浏览器/环境不支持语音识别（Web Speech API）。需要 Chrome 内核。')
      return
    }
    if (state === 'listening') {
      rec.stop()
      setState('idle')
      // 把识别结果送到聊天输入框
      const text = finalTranscriptRef.current.trim()
      if (text) {
        // 派发自定义事件给 ChatInput
        window.dispatchEvent(new CustomEvent('trm:voice-text', { detail: text }))
      }
      finalTranscriptRef.current = ''
      setTranscript('')
    } else {
      finalTranscriptRef.current = ''
      setTranscript('')
      try {
        rec.start()
        setState('listening')
      } catch (err) {
        console.error(err)
      }
    }
  }

  return (
    <div className="trm-panel aspect-square w-full flex flex-col items-center justify-center relative overflow-hidden">
      {/* 背景光晕 */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          state === 'listening' ? 'opacity-100' : 'opacity-40'
        }`}
        style={{
          background:
            'radial-gradient(circle at center, rgba(139,92,246,0.25) 0%, transparent 70%)'
        }}
      />

      {/* 水球 */}
      <button
        onClick={toggleListen}
        className="relative group focus:outline-none"
        aria-label="切换语音助手"
      >
        <WaterOrb state={state} />
      </button>

      {/* 状态文字 */}
      <div className="mt-4 text-center relative z-10">
        <div className="text-sm font-medium text-trm-text-primary">
          {state === 'listening' && '正在聆听…'}
          {state === 'thinking' && '思考中…'}
          {state === 'speaking' && '回答中…'}
          {state === 'idle' && '点击水球开始语音'}
        </div>
        {transcript && state === 'listening' && (
          <div className="mt-2 text-xs text-trm-text-secondary max-w-[280px] mx-auto line-clamp-3">
            {transcript}
          </div>
        )}
      </div>

      {/* 装饰粒子 */}
      {state === 'listening' && (
        <>
          <Particle className="left-[20%] top-[30%]" delay="0s" />
          <Particle className="right-[20%] top-[40%]" delay="0.5s" />
          <Particle className="left-[30%] bottom-[20%]" delay="1s" />
          <Particle className="right-[25%] bottom-[25%]" delay="1.5s" />
        </>
      )}
    </div>
  )
}

function WaterOrb({ state }: { state: VoiceState }): JSX.Element {
  const animClass =
    state === 'listening'
      ? 'animate-glow-pulse'
      : state === 'thinking'
        ? 'animate-orb-pulse'
        : 'animate-orb-float'

  return (
    <div className={`relative w-32 h-32 ${animClass}`}>
      {/* 外层辉光 */}
      <div
        className="absolute inset-0 rounded-full blur-xl"
        style={{
          background:
            'radial-gradient(circle at 35% 35%, rgba(167,139,250,0.9), rgba(91,58,150,0.5) 50%, rgba(61,39,102,0.2) 80%)'
        }}
      />
      {/* 主体水球 */}
      <div
        className="absolute inset-2 rounded-full animate-orb-wobble"
        style={{
          background:
            'radial-gradient(circle at 30% 30%, #c4b5fd, #8b5cf6 40%, #5b3a96 75%, #3d2766 100%)',
          boxShadow:
            'inset -10px -10px 30px rgba(61,39,102,0.6), inset 8px 8px 20px rgba(196,181,253,0.4)'
        }}
      >
        {/* 高光 */}
        <div
          className="absolute w-8 h-8 rounded-full top-3 left-4 blur-sm"
          style={{ background: 'rgba(255,255,255,0.6)' }}
        />
        <div
          className="absolute w-3 h-3 rounded-full top-6 left-9"
          style={{ background: 'rgba(255,255,255,0.8)' }}
        />
      </div>
      {/* 旋转环 */}
      {state !== 'idle' && (
        <div
          className="absolute inset-0 rounded-full border-2 border-trm-purple-glow/30"
          style={{
            borderTopColor: 'rgba(167,139,250,0.8)',
            animation: 'spin 3s linear infinite'
          }}
        />
      )}
    </div>
  )
}

function Particle({ className, delay }: { className: string; delay: string }): JSX.Element {
  return (
    <div
      className={`absolute w-1.5 h-1.5 rounded-full bg-trm-purple-glow ${className}`}
      style={{
        animation: `particle-float 2s ease-in-out infinite`,
        animationDelay: delay
      }}
    />
  )
}
