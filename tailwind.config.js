/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // 暗黑 + 暗紫主题
        trm: {
          bg: {
            deepest: '#0a0710',      // 最深层背景
            base: '#11091a',         // 主背景
            surface: '#1a1027',      // 表面
            elevated: '#241634',     // 凸起表面
            hover: '#2e1d44'         // 悬停
          },
          purple: {
            dim: '#3d2766',          // 暗紫
            DEFAULT: '#5b3a96',      // 主紫
            bright: '#8b5cf6',       // 亮紫
            glow: '#a78bfa'          // 辉光紫
          },
          accent: {
            cyan: '#22d3ee',         // 辅助青
            pink: '#ec4899'          // 辅助粉
          },
          text: {
            primary: '#e5e0f0',
            secondary: '#a99fc4',
            muted: '#6b5f8a'
          },
          border: {
            DEFAULT: '#2a1d40',
            bright: '#3d2766'
          }
        }
      },
      fontFamily: {
        sans: ['Inter', 'PingFang SC', 'Microsoft YaHei', 'sans-serif'],
        mono: ['JetBrains Mono', 'Cascadia Code', 'Consolas', 'monospace']
      },
      animation: {
        'orb-float': 'orb-float 4s ease-in-out infinite',
        'orb-pulse': 'orb-pulse 2s ease-in-out infinite',
        'orb-wobble': 'orb-wobble 6s ease-in-out infinite',
        'glow-pulse': 'glow-pulse 3s ease-in-out infinite',
        'fade-in': 'fade-in 0.3s ease-out',
        'slide-up': 'slide-up 0.4s ease-out'
      },
      keyframes: {
        'orb-float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' }
        },
        'orb-pulse': {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.85' },
          '50%': { transform: 'scale(1.05)', opacity: '1' }
        },
        'orb-wobble': {
          '0%, 100%': { transform: 'rotate(0deg) scale(1)' },
          '25%': { transform: 'rotate(-3deg) scale(1.02)' },
          '75%': { transform: 'rotate(3deg) scale(0.98)' }
        },
        'glow-pulse': {
          '0%, 100%': { boxShadow: '0 0 30px rgba(139,92,246,0.4), 0 0 60px rgba(139,92,246,0.2)' },
          '50%': { boxShadow: '0 0 50px rgba(139,92,246,0.7), 0 0 90px rgba(139,92,246,0.4)' }
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' }
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' }
        }
      }
    }
  },
  plugins: []
}
