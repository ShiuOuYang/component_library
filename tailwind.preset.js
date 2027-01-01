import { libraryContent } from './src/design/libraryClasses.js'
import { libraryPlugin } from './src/design/tokensPlugin.js'
import config from './tailwind.config.js'

/**
 * 給其他專案用的 Tailwind 設定（Tailwind 3.4）
 *
 *   // tailwind.config.js
 *   import ui from './src/shared-ui/tailwind.preset.js'
 *
 *   export default {
 *     presets: [ui],
 *     content: ['./index.html', './src/**\/*.{vue,js,ts,jsx,tsx}', ...ui.content],
 *   }
 *
 * 只加元件要用的名稱，不改 Tailwind 原有的任何一個值（tests/design/preset.spec.ts 檢查）：
 * 專案原本的畫面不會因為引用了組件庫就變樣。這些會影響專案自己的頁面，所以不帶過去：
 *   - 字型（font-sans）：元件跟著專案的字型
 *   - darkMode：元件沒有用 dark:，深色看 <html> 上有沒有 .dark
 *   - future.hoverOnlyWhenSupported：開了之後，手機、平板上專案自己的 hover: 也不會生效（要不要開見 README）
 *   - 元件用不到的 CSS 變數（只帶 --t-*、--control-*）
 */
const { fontFamily: _own, ...extend } = config.theme.extend

export default {
  safelist: config.safelist,
  content: libraryContent(),
  theme: { extend },
  plugins: [libraryPlugin],
}
