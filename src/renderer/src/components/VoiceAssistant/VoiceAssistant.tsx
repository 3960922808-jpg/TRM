import { useEffect, useRef, useState } from 'react'
import { useSettingsStore } from '../../stores/settings'

type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking'

// 语音助手 - 水球动画 + Web Speech API 语音转文字 + TTS 回复 + 独立模型对话
export function VoiceAssistant(): JSX.Element {
  const [state, setState] = useState<VoiceState>('idle')
  const [transcript, setTranscript] = useState('')
  const [aiReply, setAiReply] = useState('')
  const recognitionRef = useRef<any>(null)
  const finalTranscriptRef = useRef('')
  const ttsRef = useRef<SpeechSynthesisUtterance | null>(null)
  const voiceHistoryRef = useRef<any[]>([])

  const settings = useSettingsStore((s) => s.settings)
  const vaReady = !!(settings?.voiceAssistant.enabled && settings.voiceAssistant.provider && settings.voiceAssistant.model)

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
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
      if (state === 'listening') {
        // 识别结束，如果有文字则发送给 AI
        const text = finalTranscriptRef.current.trim()
        if (text) {
          sendToVoiceAI(text)
        } else {
          setState('idle')
        }
      }
    }
    recognitionRef.current = rec

    return () => {
      try { rec.stop() } catch { /* ignore */ }
      if (ttsRef.current) window.speechSynthesis.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const sendToVoiceAI = (text: string): void => {
    if (!vaReady) {
      alert('请先在设置中启用语音助手并配置模型')
      setState('idle')
      return
    }

    setState('thinking')
    setAiReply('')
    finalTranscriptRef.current = ''
    setTranscript('')

    const history = voiceHistoryRef.current.slice(-10)

    window.trm.voiceChat(
      { text, history },
      (chunk: any) => {
        if (chunk.error) {
          setAiReply(`错误: ${chunk.error}`)
          setState('idle')
          return
        }
        if (chunk.delta) {
          setAiReply((prev) => prev + chunk.delta)
        }
        if (chunk.done) {
          // 完成，开始 TTS
          voiceHistoryRef.current.push({ role: 'user', content: text, id: `u_${Date.now()}`, timestamp: Date.now() })
          voiceHistoryRef.current.push({ role: 'assistant', content: aiReply, id: `a_${Date.now()}`, timestamp: Date.now() })
          speakReply(chunk.delta ? aiReply : '')
        }
      }
    )
  }

  const speakReply = (text: string): void => {
    if (!text || !settings?.voiceAssistant.ttsEnabled) {
      setState('idle')
      return
    }
    setState('speaking')
    try {
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.lang = 'zh-CN'
      u.rate = 1.05
      u.pitch = 1
      if (settings.voiceAssistant.ttsVoice) {
        const voices = window.speechSynthesis.getVoices()
        const v = voices.find((vo) => vo.name === settings.voiceAssistant.ttsVoice)
        if (v) u.voice = v
      }
      u.onend = () => setState('idle')
      u.onerror = () => setState('idle')
      ttsRef.current = u
      window.speechSynthesis.speak(u)
    } catch {
      setState('idle')
    }
  }

  const toggleListen = (): void => {
    const rec = recognitionRef.current
    if (!rec) {
      alert('当前浏览器/环境不支持语音识别（Web Speech API）。需要 Chrome 内核。')
      return
    }
    if (state === 'listening') {
      rec.stop()
    } else if (state === 'speaking') {
      window.speechSynthesis.cancel()
      setState('idle')
    } else {
      finalTranscriptRef.current = ''
      setTranscript('')
      setAiReply('')
      try {
        rec.start()
        setState('listening')
      } catch (err) {
        console.error(err)
      }
    }
  }

  // 把识别结果送到聊天输入框（作为备选输入方式）
  const sendToChatInput = (): void => {
    const text = finalTranscriptRef.current.trim() || transcript.trim()
    if (text) {
      window.dispatchEvent(new CustomEvent('trm:voice-text', { detail: text }))
    }
    finalTranscriptRef.current = ''
    setTranscript('')
    setState('idle')
  }

  return (
    <div className="trm-panel aspect-square w-full flex flex-col items-center justify-center relative overflow-hidden">
      {/* 背景光晕 */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          state !== 'idle' ? 'opacity-100' : 'opacity-40'
        }`}
        style={{
          background: 'radial-gradient(circle at center, rgba(139,92,246,0.25) 0%, transparent 70%)'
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
      <div className="mt-4 text-center relative z-10 px-4">
        <div className="text-sm font-medium text-trm-text-primary">
          {state === 'listening' && '正在聆听…'}
          {state === 'thinking' && '思考中…'}
          {state === 'speaking' && '回答中…'}
          {state === 'idle' && (vaReady ? '点击水球开始对话' : '需先配置语音助手')}
        </div>
        {state === 'listening' && transcript && (
          <div className="mt-2 text-xs text-trm-text-secondary max-w-[280px] mx-auto line-clamp-3">
            {transcript}
          </div>
        )}
        {(state === 'thinking' || state === 'speaking') && aiReply && (
          <div className="mt-2 text-xs text-trm-purple-glow max-w-[300px] mx-auto line-clamp-4 text-left">
            {aiReply}
          </div>
        )}
      </div>

      {/* 操作按钮 */}
      {state === 'listening' && (
        <button
          onClick={sendToChatInput}
          className="absolute bottom-3 right-3 text-[10px] text-trm-text-muted hover:text-trm-purple-glow transition-colors"
          title="把识别文字送到输入框"
        >
          → 输入框
        </button>
      )}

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
        : state === 'speaking'
          ? 'animate-orb-wobble'
          : 'animate-orb-float'

  return (
    <div className={`relative w-32 h-32 ${animClass}`}>
      <div
        className="absolute inset-0 rounded-full blur-xl"
        style={{
          background: 'radial-gradient(circle at 35% 35%, rgba(167,139,250,0.9), rgba(91,58,150,0.5) 50%, rgba(61,39,102,0.2) 80%)'
        }}
      />
      <div
        className="absolute inset-2 rounded-full"
        style={{
          background: 'radial-gradient(circle at 30% 30%, #c4b5fd, #8b5cf6 40%, #5b3a96 75%, #3d2766 100%)',
          boxShadow: 'inset -10px -10px 30px rgba(61,39,102,0.6), inset 8px 8px 20px rgba(196,181,253,0.4)'
        }}
      >
        <div
          className="absolute w-8 h-8 rounded-full top-3 left-4 blur-sm"
          style={{ background: 'rgba(255,255,255,0.6)' }}
        />
        <div
          className="absolute w-3 h-3 rounded-full top-6 left-9"
          style={{ background: 'rgba(255,255,255,0.8)' }}
        />
      </div>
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
        animation: 'particle-float 2s ease-in-out infinite',
        animationDelay: delay
      }}
    />
  )
}
