import type { SabilApi } from './api'

declare global {
  var __APP_VERSION__: string

  interface Window {
    /** The shared contract every screen calls; answered by ./api.ts in the browser. */
    sabil: SabilApi & Record<string, (...args: never[]) => unknown>
    SabilNative?: Record<string, (...args: never[]) => unknown>
  }
}

declare module '*.css' {
  const styles: Record<string, string>
  export default styles
}

declare module '*.mp3' {
  const src: string
  export default src
}

export {}
