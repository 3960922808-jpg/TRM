import type { TrmApi } from './index'

declare global {
  interface Window {
    trm: TrmApi
  }
}

export {}
