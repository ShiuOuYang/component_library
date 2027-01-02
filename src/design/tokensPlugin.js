/**
 * Tailwind Plugin — 將設計令牌注入 :root 成為 CSS 變數
 *
 * 目的：讓 tokens.js 成為唯一真實來源，CSS 變數不再手動維護。
 * 產出的變數名稱與專案原本的 src/style.css（已移除）完全一致（--color-primary-600、
 * --color-bg-primary、--shadow-sm、--radius-lg …），因此既有元件的
 * scoped CSS 不需要任何修改。
 *
 * 命名對照：
 *   colors.primary[600]       → --color-primary-600
 *   colors.neutral[100]       → --color-neutral-100
 *   colors.semantic.success   → --color-success        （不加 semantic 前綴）
 *   colors.text.primary       → --color-text-primary
 *   colors.background.primary → --color-bg-primary     （background 縮寫為 bg）
 *   colors.border.light       → --color-border-light
 *   viz.axis.line             → --viz-axis-line
 *   shadows.md                → --shadow-md
 *   borderRadius.lg           → --radius-lg
 *   transitions.fast          → --transition-fast
 *   transitions.DEFAULT       → --transition-default
 *   typography.fontSize.sm    → --font-size-sm
 *   zIndex.modal              → --z-modal
 *   duration.normal           → --duration-normal      （附加 ms 單位）
 */

// 🔧 專案 package.json 是 "type": "module"，ESM 解析需要完整副檔名，
//    寫成 'tailwindcss/plugin' 會 ERR_MODULE_NOT_FOUND
import plugin from 'tailwindcss/plugin.js'
import { designTokens, darkTokens, themed } from './tokens.js'

/** kebab-case 轉換：successHover → success-hover */
const toKebab = (str) => str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()

/**
 * 展開單層物件為 CSS 變數
 * @param {Object} obj 來源物件
 * @param {string} prefix 變數前綴（不含 --）
 * @param {Object} target 寫入目標
 * @param {string|null} fallbackName DEFAULT 鍵的命名；傳 null 則不加後綴（--color-primary）
 *
 * 🔧 這裡不能把 DEFAULT 對應成某個數字階（例如 '500'）：
 *    JS 物件會把類數字鍵排在字串鍵之前，DEFAULT 最後才被寫入，
 *    會反過來蓋掉真正的 primary-500。改成無後綴即可避開。
 */
function flatten(obj, prefix, target, fallbackName = 'default') {
  Object.entries(obj).forEach(([key, value]) => {
    if (value === null || typeof value === 'object') return
    if (key === 'DEFAULT') {
      target[fallbackName === null ? `--${prefix}` : `--${prefix}-${fallbackName}`] = value
      return
    }
    target[`--${prefix}-${toKebab(key)}`] = value
  })
}

/**
 * 展開語意色階（semantic）為 CSS 變數
 * 每個語意色是 { DEFAULT, 50~900, hover } 色階物件：
 *   success → --color-success（DEFAULT）、--color-success-50~900、--color-success-hover
 * @param {Object} semantic 語意色階物件（key 為語意名稱）
 * @param {string} prefix 變數前綴（不含 --）
 * @param {Object} target 寫入目標
 */
function flattenShades(semantic, prefix, target) {
  Object.entries(semantic).forEach(([name, shades]) => {
    if (!shades || typeof shades !== 'object') return
    const base = `--${prefix}-${toKebab(name)}`
    Object.entries(shades).forEach(([key, value]) => {
      if (key === 'DEFAULT') {
        // 單色別名：--color-success
        target[base] = value
      } else if (key === 'hover') {
        // hover 別名：--color-success-hover
        target[`${base}-hover`] = value
      } else {
        // 色階：--color-success-500 …
        target[`${base}-${toKebab(key)}`] = value
      }
    })
  })
}

/**
 * #RRGGBB → "R G B"（空白分隔的通道值）
 *
 * ⚠️ 為什麼不能直接把十六進位塞進變數給 Tailwind 用：
 *    Tailwind 的透明度修飾（bg-surface-primary/80）會編成
 *        rgb(var(--x) / 0.8)
 *    而 rgb() 不吃十六進位，`rgb(#FFFFFF / 0.8)` 是無效值、整條規則會被丟掉。
 *    全庫有 39 處在用 bg-white/80、bg-black/60 這類寫法，所以必須存通道值。
 *
 *    十六進位版本（--color-bg-primary）仍然保留 —— styles/components.css
 *    的 .btn / .input / .card 有 19 處在用，那些是直接寫在 CSS 裡、不經過
 *    Tailwind，吃十六進位沒問題。
 */
export function hexToChannels(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex).trim())
  if (!m) throw new Error(`themed token 必須是 6 位十六進位色碼，收到：${hex}`)
  const n = parseInt(m[1], 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

/**
 * 產出主題化角色的通道變數。
 * @param {'light'|'dark'} theme
 */
export function buildThemedChannelVariables(theme) {
  const vars = {}
  Object.entries(themed).forEach(([role, value]) => {
    vars[`--t-${role}`] = hexToChannels(value[theme])
  })
  return vars
}

/** 建立完整的 CSS 變數表 */
export function buildCssVariables(tokens = designTokens) {
  const vars = {}
  const { colors, viz, shadows, borderRadius, transitions, typography, zIndex, duration, spacing, control } = tokens

  // --- 顏色：品牌色階 ---
  flatten(colors.primary, 'color-primary', vars, null)
  flatten(colors.secondary, 'color-secondary', vars, null)
  flatten(colors.neutral, 'color-neutral', vars)

  // --- 顏色：語意色（不帶 semantic 前綴，維持 --color-success 等原名）---

  // semantic 現為嵌套色階物件（{ DEFAULT, 50~900, hover }），改用 flattenShades 展開
  flattenShades(colors.semantic, 'color', vars)

  // --- 顏色：文字 / 背景 / 邊框 ---
  flatten(colors.text, 'color-text', vars)
  flatten(colors.background, 'color-bg', vars)
  flatten(colors.border, 'color-border', vars)

  // --- 視覺化 ---
  flatten(viz.axis, 'viz-axis', vars)
  vars['--viz-missing'] = viz.missing
  vars['--viz-reference'] = viz.reference
  vars['--viz-selection'] = viz.selection
  vars['--viz-highlight'] = viz.highlight
  // 類別色階展開為 --viz-cat-1 ~ --viz-cat-10，方便 scoped CSS 直接引用
  viz.categorical.forEach((c, i) => {
    vars[`--viz-cat-${i + 1}`] = c
  })

  // --- 陰影 / 圓角 / 過渡 ---
  flatten(shadows, 'shadow', vars)
  flatten(borderRadius, 'radius', vars)
  flatten(transitions, 'transition', vars)

  // --- 字體 ---
  vars['--font-sans'] = typography.fontFamily.sans
  vars['--font-mono'] = typography.fontFamily.mono
  flatten(typography.fontSize, 'font-size', vars)
  flatten(typography.fontWeight, 'font-weight', vars)
  flatten(typography.lineHeight, 'line-height', vars)

  // --- 間距 ---
  flatten(spacing, 'spacing', vars)

  // --- 控制項幾何 ---
  // 產出 --control-height-sm / --control-padding-x-sm / --control-font-size-sm …
  // 讓手寫 CSS 也對得上 Tailwind 的 h-control-* 工具類
  Object.entries(control).forEach(([size, geometry]) => {
    vars[`--control-height-${size}`] = geometry.height
    vars[`--control-padding-x-${size}`] = geometry.paddingX
    vars[`--control-font-size-${size}`] = geometry.fontSize
  })

  // --- z-index ---
  flatten(zIndex, 'z', vars)

  // --- 動畫時長（數值需補上 ms 單位才能用在 CSS）---
  Object.entries(duration).forEach(([key, value]) => {
    vars[`--duration-${toKebab(key)}`] = `${value}ms`
  })

  return vars
}

/**
 * 建立深色主題要覆寫的 CSS 變數表
 *
 * 只產出「隨主題翻轉」的變數（文字 / 背景 / 邊框 / 圖表軸線），
 * 變數名稱與亮色版完全相同，因此掛上 `.dark` 之後
 * 所有 var(--color-text-primary) 之類的引用會自動跟著翻轉，
 * 元件的 scoped CSS 不需要任何修改。
 */
export function buildDarkCssVariables(tokens = darkTokens) {
  const vars = {}
  const { colors, viz } = tokens

  flatten(colors.text, 'color-text', vars)
  flatten(colors.background, 'color-bg', vars)
  flatten(colors.border, 'color-border', vars)

  flatten(viz.axis, 'viz-axis', vars)
  vars['--viz-missing'] = viz.missing
  vars['--viz-selection'] = viz.selection
  vars['--viz-highlight'] = viz.highlight

  // color-scheme 讓瀏覽器原生控制項（捲軸 / 表單 / date picker）跟著變深
  vars['color-scheme'] = 'dark'

  return vars
}

/** touch-target 的尺寸：跟控制項高度（h-control-*）同一組，沒寫尺寸就是最小的 24px（WCAG 2.5.8） */
const TOUCH_SIZES = {
  DEFAULT: designTokens.control.xs.height,
  sm: designTokens.control.sm.height,
  md: designTokens.control.md.height,
  lg: designTokens.control.lg.height,
}

/**
 * 手指按得到的範圍：畫面上看起來一樣大，能按的範圍往外多出一圈（::before），至少 width × height。
 * 只在主要用手指操作的裝置生效（pointer: coarse），滑鼠點得到的範圍不變。
 */
function touchTarget(width, height) {
  return {
    '@media (pointer: coarse)': {
      position: 'relative',
      '&::before': {
        content: "''",
        position: 'absolute',
        top: '50%',
        left: '50%',
        width: `max(100%, ${width})`,
        height: `max(100%, ${height})`,
        transform: 'translate(-50%, -50%)',
      },
    },
  }
}

/** 淺色、深色兩組變數 */
const BASE = {
  ':root': {
    ...buildCssVariables(),
    // 主題化角色的通道值，供 tailwind.config 的 content / surface / stroke /
    // accent / 語意色使用（見 hexToChannels 的說明）
    ...buildThemedChannelVariables('light'),
    'color-scheme': 'light',
  },

  // darkMode: 'class' —— 由 useDarkMode() 在 <html> 上掛 .dark
  '.dark': {
    ...buildDarkCssVariables(),
    ...buildThemedChannelVariables('dark'),
  },
}

/**
 * 元件用到的變數：主題角色 --t-*、控制項大小 --control-*。
 * 其他的（--color-*、--shadow-*、--spacing-*…）只有文件站自己的頁面在用，不給別的專案，免得跟人家的撞名
 */
const LIBRARY_BASE = Object.fromEntries(
  Object.entries(BASE).map(([selector, vars]) => [
    selector,
    Object.fromEntries(Object.entries(vars).filter(([name]) => /^--(t|control)-/.test(name) || name === 'color-scheme')),
  ])
)

const withVariables = (base) => plugin(function ({ addBase, addComponents, addVariant, matchComponents }) {
  // 手指裝置才要的樣子：pointer-coarse:h-control-sm（跟 Tailwind 4 內建的同名）
  addVariant('pointer-coarse', '@media (pointer: coarse)')
  // hover: 沒有作用的裝置（tailwind.config 的 hoverOnlyWhenSupported 剛好相反）：滑過才出現的，這裡要一直看得到
  addVariant('no-hover', '@media not all and (hover: hover) and (pointer: fine)')
  // 深色時：元件用這個，不用 dark:。dark: 看的是專案自己的 darkMode 設定，別的專案沒設成 class 時會跟著電腦的深淺色走，跟畫面對不起來
  addVariant('on-dark', '&:is(.dark *)')

  /*
   * touch-target / -sm / -md / -lg：兩個方向至少 24 / 32 / 40 / 48px。
   * touch-target-y / -sm / -md / -lg：高度至少這麼多，寬度只保證 24px —— 左右並排、貼得很近的用這個。
   *
   * 往外多出來的不要超過跟旁邊控制項的距離，否則會蓋到別人。<input>、<select> 沒有 ::before，
   * 自己有 overflow-hidden / truncate 的會被切掉，這兩種要換別的做法。
   * 放在 components 層：元素自己寫的 absolute / sticky 會蓋過這裡的 relative
   */
  matchComponents(
    {
      'touch-target': (size) => touchTarget(size, size),
      'touch-target-y': (size) => touchTarget(TOUCH_SIZES.DEFAULT, size),
    },
    { values: TOUCH_SIZES },
  )

  /*
   * sr-only-parent：裡面有 sr-only（只給螢幕閱讀器的文字、藏起來的 checkbox / 檔案選擇框）的那一層要加。
   *
   * sr-only 是絕對定位，外面都沒有定位的元素時，它的位置是相對整份文件算的，不會跟著內容區捲動。
   * 版面是「內容區自己捲」的時候（側欄固定的後台幾乎都是），整頁會多出一大段空白可以捲；
   * 藏起來的 checkbox 一得到焦點，瀏覽器就把整頁捲到那個不存在的位置 —— 點一下開關，畫面變成空白。
   * 跟 relative 的差別：放在 components 層，使用端給元件的 absolute / fixed / sticky 還是有效。
   * 元件最外層就是 sr-only、外面是誰不知道的（報讀區），寫成 sr-only fixed。
   */
  addComponents({ '.sr-only-parent': { position: 'relative' } })

  /*
   * focus-cover：焦點框畫在框的裡面（focus-visible:ring-inset）時，會被裡面有底色的格子、固定的表頭、圖片蓋住。
   * 在那個框後面、同一層放一個 <span class="focus-cover" aria-hidden="true"></span>，焦點框就畫在最上面。
   * 外層要有定位（relative），而且剛好包住那個框。裡圈多一條底色的細線，框跟內容同色時也分得出來
   */
  addComponents({
    '.focus-cover': {
      position: 'absolute',
      inset: '0',
      'z-index': '35',
      display: 'none',
      'pointer-events': 'none',
      'border-radius': 'inherit',
      outline: '2px solid rgb(var(--t-stroke-focus))',
      'outline-offset': '-2px',
      'box-shadow': 'inset 0 0 0 3px rgb(var(--t-surface-primary))',
    },
    ':focus-visible ~ .focus-cover': { display: 'block' },
  })

  addBase(base)
})

/** 這個專案用的：全部的變數 */
export default withVariables(BASE)
/** 給其他專案用的（tailwind.preset.js）：只有元件要的變數 */
export const libraryPlugin = withVariables(LIBRARY_BASE)

