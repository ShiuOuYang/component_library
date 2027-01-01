import type { Config } from 'tailwindcss'

/** 給其他專案用的 Tailwind 設定：presets: [ui]，content 再加上 ...ui.content */
declare const ui: Config & { content: string[] }
export default ui
