# TRM

本地AI编程助手，类似 Codex / Reasonix。运行在本地，支持多模型并行、Agent调用、电脑控制、技能扩展、多模态输入输出。

## 特性

- 暗黑 + 暗紫主题 UI
- 四板块布局：左上语音助手 / 左下输入框 / 右侧展示台
- 水球语音助手（独立接入语言大模型，支持语音转文字）
- 多云端模型接入：OpenAI / Anthropic Claude / DeepSeek / 通义千问 / Gemini
- 本地模型接入：Ollama（预留接口）
- 一次对话多模型并行调用
- 图片 + 文字多模态输入输出
- 本地运行，隐私不外泄

## 技术栈

- Electron + Vite + React + TypeScript
- Tailwind CSS
- Zustand 状态管理
- electron-builder 打包

## 开发

```bash
npm install
npm run dev
```

## 构建

```bash
npm run build:win    # Windows
npm run build:mac    # macOS
npm run build:linux  # Linux
```

## 配置

首次启动后在设置面板中填入各 AI 提供商的 API Key，存储在本地。
