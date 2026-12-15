#!/usr/bin/env node
/**
 * 產生 AI 技能用的元件清單
 *
 * 清單原本是手寫的，元件從 80 幾個長到 290 幾個時沒人跟著更新，漏掉七成；
 * AI 查不到現有元件，就會重做一個。改由原始碼產生，並在 verify / CI 檢查有沒有過期。
 *
 *   npm run inventory         重新產生清單
 *   npm run check:inventory   只檢查，過期就失敗
 *
 * 資料來源：
 *   - 有哪些元件：各群別 index.ts 的 `export { default as X } from './X.vue'`（沒匯出的是內部零件，不列）
 *   - 用途：元件檔頭註解的第一行，`ChptXxx - 用途` 或 `XxxChart —— 用途`
 *
 * 只用 Node 內建模組，沒有安裝套件也能跑。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const LIB = 'src/components/library'
const OUT = '.agents/skills/component-library/references/component-inventory.md'

const GROUPS = [
  { dir: 'ui', title: '通用 UI 與製造現場' },
  { dir: 'charts', title: '圖表' },
  { dir: 'excel', title: 'Excel' },
  { dir: 'viewer', title: '檢視器' },
]

/** 檔頭沒有 `元件名 - 用途` 註解的舊元件；新元件請直接寫檔頭註解，不要加在這裡 */
const FALLBACK = {
  ChptTable: '資料表格（排序、搜尋、分頁、勾選、欄位設定）',
  EnterpriseHeatmap: '熱力圖（X × Y 兩個類別軸，顏色代表數值）',
  EnterprisePareto: '柏拉圖（完整版：80% 參考線、小項併入「其他」、樣式可細調）',
  ParetoChart: '柏拉圖（簡單版：附統計資訊）',
  FacetedChart: '垂直分面圖（多張圖上下排列，共用 X 軸）',
  GridFacetChart: '網格分面圖（依兩個變數排成列 × 欄）',
  GerberViewer: 'Gerber 檔檢視器（多圖層）',
  PcbLayout: 'PCB 佈局檢視器（吃結構化 JSON）',
}

const problems = []

/** 檔頭註解第一行的用途說明 */
function purposeOf(name, file) {
  const source = readFileSync(file, 'utf8')
  for (const [, body] of source.matchAll(/\/\*\*([\s\S]*?)\*\//g)) {
    const first = body
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*\*?\s?/, '').trim())
      .find(Boolean)
    if (!first?.startsWith(name)) continue
    const text = first
      .slice(name.length)
      .replace(/^（CHPT 主題）/, '')
      .replace(/^[\s\-—–:：]+/, '')
      .trim()
    if (text) return text
  }
  return FALLBACK[name] ?? null
}

const sections = []
let total = 0

for (const { dir, title } of GROUPS) {
  const index = readFileSync(join(LIB, dir, 'index.ts'), 'utf8')
  const names = [...index.matchAll(/export\s*\{\s*default as (\w+)\s*\}\s*from\s*'\.\/(\w+)\.vue'/g)]
    .map(([, name, file]) => ({ name, file }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))

  const rows = names.map(({ name, file }) => {
    const purpose = purposeOf(name, join(LIB, dir, `${file}.vue`))
    if (!purpose) problems.push(`${dir}/${file}.vue 的檔頭註解缺少「${name} - 用途」`)
    return `- \`${name}\`：${purpose}`
  })
  total += rows.length
  sections.push(`## ${title}（\`${dir}/\`，${rows.length} 個）\n\n${rows.join('\n')}`)
}

if (problems.length) {
  console.error('元件清單無法產生，請補上說明：')
  for (const p of problems) console.error(`  ${p}`)
  process.exit(1)
}

const content = `# 元件清單

<!-- 由 npm run inventory 產生，不要手動修改 -->

共 ${total} 個元件，檔案在 \`${LIB}/<群別>/<元件名>.vue\`，從 \`@/components/library\` 引入。

- 用關鍵字搜尋這份清單，不必整份讀完。
- props / events / 方法：搜尋該元件檔案裡的 \`defineProps\`、\`defineEmits\`、\`defineExpose\`。
- 使用範例：在 \`src/views/docs\` 搜尋 \`<元件名\`。

${sections.join('\n\n')}
`

if (process.argv.includes('--check')) {
  let current = ''
  try {
    current = readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n')
  } catch {
    // 檔案不存在時視為過期
  }
  if (current !== content) {
    console.error(`${OUT} 已過期，請執行 npm run inventory 後一併提交`)
    process.exit(1)
  }
  console.log(`✓ 元件清單與原始碼一致（${total} 個元件）`)
} else {
  writeFileSync(OUT, content)
  console.log(`已更新 ${OUT}（${total} 個元件）`)
}
