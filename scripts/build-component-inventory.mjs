#!/usr/bin/env node
/**
 * 產生 AI 技能（.agents/skills/）用的兩份清單：有哪些元件、有哪些共用函式
 *
 * ⚠️ 清單原本是手寫的：元件從 80 幾個長到 371 個，漏掉的有 278 個，還寫著早就刪掉的檔案。
 * AI 查不到現成的，就會重做一個。改由原始碼產生，verify 與 CI 檢查有沒有過期。
 *
 *   npm run inventory         重新產生
 *   npm run check:inventory   只檢查，過期就失敗
 *
 * 用途取自原始碼的註解，不另外維護：
 *   - 元件：`ChptXxx - 用途` 開頭的那一段
 *   - 函式檔：檔案開頭的註解，或跟檔案同名的函式上面的註解
 *
 * skill/ 底下的副本（給只能貼檔案的 AI 工具，檔案都在同一層）也由這裡產生。
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { LIB, LIBRARY_INDEX, exportsOf, publicComponents } from './library-graph.mjs'
import { SKILL_ROOT, SKILL_FLAT, flatten } from './skill-templates.mjs'

const EXAMPLES = 'src/examples'
const problems = []
const read = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** 註解裡每一段的文字（到空行或條列為止） */
function paragraph(comment) {
  const lines = comment.split('\n').map((line) => line.replace(/^\s*\*?\s?/, '').trim())
  const from = lines.findIndex(Boolean)
  if (from < 0) return ''
  const rest = lines.slice(from)
  const end = rest.findIndex((line, i) => i > 0 && (!line || /^([-*@•①]|\d+\.)/.test(line)))
  return (end < 0 ? rest : rest.slice(0, end)).join('\n')
}
/** 開頭是不是在介紹這個檔案：`useToast（CHPT 主題） - 全域輕提示`、`useAnnouncer / announce — 讓…` */
const isAbout = (text, name) => new RegExp(`^${name}(?:（[^）]*）|\\s*/\\s*\\w+)*\\s*[-—–]+\\s`).test(text)
/** 第一句話；開頭的名稱拿掉。中文換行接起來不加空格 */
function sentence(text, name = '') {
  let first = text
  if (name && first.startsWith(name)) first = first.slice(name.length).replace(/^（CHPT 主題）/, '').replace(/^(?:\s*\/\s*\w+)*[\s\-—–：]+/, '')
  const line = first.split('\n')[0]
  // 第一行就是完整的一句時不接下一行
  if (!/[，、；：（]$/.test(line)) first = line
  first = first.replace(/([\x21-\x7e])\n(?=[\x21-\x7e])/g, '$1 ').replace(/\n/g, '')
  return first.replace(/。.*$/s, '').replace(/[：；，]$/, '').trim()
}
/** 每一段註解：說明的是哪一個函式；head 是檔案開頭的（後面空一行，或接著 import） */
const comments = (source) =>
  [...source.matchAll(/\/\*\*([\s\S]*?)\*\/(?:\s*export (?:async )?(?:function|const) (\w+))?/g)]
    .map((m) => ({ text: paragraph(m[1]), of: m[2] ?? '', head: m.index === 0 && /^\n(?:\n|import )/.test(source.slice(m[0].indexOf('*/') + 2)) }))
    .filter((c) => c.text && !c.text.startsWith('@'))

/** 哪個檔案的哪個名稱 → 給其他專案用的入口（src/entries.json）；不在那一段預設的入口裡時，後面標出來 */
const entryOf = new Map(
  Object.keys(JSON.parse(read('src/entries.json'))).flatMap((entry) => [...exportsOf(`src/${entry}.ts`).values()].map((t) => [`${t.file}#${t.name}`, entry]))
)
const otherEntry = (file, names, usual = 'index') => {
  const found = [...new Set(names.map((name) => entryOf.get(`${file}#${name}`)).filter((entry) => entry && entry !== usual))]
  return found.length ? `〔${found.join('、')}〕` : ''
}
const entryNote = (entry) => (entry ? `給其他專案用的入口：\`${entry}\`。` : '')

function componentRow(name, file, entry) {
  const found = comments(read(file)).find((c) => c.text.startsWith(name) && !/^\w/.test(c.text.slice(name.length)))
  const purpose = found && sentence(found.text, name)
  if (!purpose) problems.push(`${file}：開頭的註解要有一行「${name} - 用途」`)
  return `- \`${name}\`${otherEntry(file, ['default'], entry)}：${purpose}`
}
function section({ title, dir, entry, note = entryNote(entry), names }) {
  return [`## ${title}（\`${dir}/\`，${names.length} 個）`, note, names.map(([name, file]) => componentRow(name, file, entry)).join('\n')].filter(Boolean).join('\n\n')
}

// === 元件 ===
const GROUPS = [
  { dir: 'ui', title: '通用 UI 與製造現場' },
  { dir: 'charts', title: '圖表' },
  { dir: 'excel', title: 'Excel', entry: 'excel' },
  { dir: 'viewer', title: '檢視器', entry: 'viewer' },
]
const vueFiles = GROUPS.flatMap(({ dir }) => readdirSync(join(LIB, dir)).filter((f) => f.endsWith('.vue')).map((f) => join(LIB, dir, f)))
const used = new Set(vueFiles.flatMap((file) => [...read(file).matchAll(/from '[^']*?(\w+)\.vue'/g)].map((m) => m[1])))
/** 匯出的元件。沒匯出、有別的元件在用的是內部零件，不列；都沒有的是忘了匯出 */
function componentsIn(dir) {
  const found = publicComponents(dir)
  const files = new Set(found.map(([, file]) => basename(file)))
  for (const file of readdirSync(join(LIB, dir)).filter((f) => f.endsWith('.vue'))) {
    if (!files.has(file) && !used.has(basename(file, '.vue'))) problems.push(`${LIB}/${dir}/${file}：沒有在 ${dir}/index.ts 匯出（要另外裝套件的在旁邊的 date-picker.ts、camera.ts…），也沒有別的元件用到`)
  }
  return found
}
const groups = GROUPS.map((g) => ({ ...g, names: componentsIn(g.dir) }))
const total = groups.reduce((sum, g) => sum + g.names.length, 0)
const examples = readdirSync(EXAMPLES)
  .filter((f) => f.endsWith('.vue'))
  .sort(byName)
  .map((f) => [basename(f, '.vue'), join(EXAMPLES, f)])

const componentInventory = `# 元件清單

<!-- 由 npm run inventory 產生，不要手動修改 -->

元件庫有 ${total} 個元件，檔案在 \`${LIB}/<群別>/<元件名>.vue\`，從 \`@/components/library\` 引入。

- 用關鍵字搜尋，不用整份讀完。
- props、事件、插槽、方法：在 \`src/views/docs\` 搜尋 \`of="元件名"\`，是文件頁的 API 表（跟元件自動對過），同一頁也有範例。
- 不是元件的（composable、計算函式）在 \`references/shared-inventory.md\`。
- 別的專案引用組件庫時從 \`@ui\` 引入；段落開頭寫了入口、或名稱後面標了 \`〔date-picker〕\` 這類字的，要從 \`@ui/date-picker\` 引入並安裝它的套件（README「給其他專案用」）。

${groups.map(section).join('\n\n')}

${section({ title: '範例', dir: EXAMPLES, note: '流程太專門，沒有放進元件庫，也不能從 `@/components/library` 引入；整個檔案複製到自己的專案改。', names: examples })}
`

// === 共用函式 ===
const FOLDERS = [
  { dir: 'shared', title: '通用' },
  { dir: 'charts/composables', title: '圖表的互動與版面' },
  { dir: 'charts/utils', title: '圖表的計算' },
  { dir: 'charts', title: '圖表的配色' },
  { dir: 'excel', title: 'Excel', entry: 'excel' },
  { dir: 'viewer/shared', title: '檢視器', entry: 'viewer' },
]
const LOCALES = new Set(['locale.ts'])
/** 對外公開的函式：哪個檔案的哪個名稱（不同檔案有同名的，只有其中一個是公開的）→ 對外叫什麼 */
const published = new Map([...exportsOf(LIBRARY_INDEX)].map(([name, t]) => [`${t.file}#${t.name}`, name]))

function fileRow(dir, file, entry) {
  const source = read(join(LIB, dir, file))
  const name = basename(file, '.ts')
  const names = [...source.matchAll(/^export (?:async )?(?:function\*?|const|class) (\w+)/gm)].map((m) => m[1])
  if (!names.length) return null
  const all = comments(source)
  // 名稱開頭的 → 檔案開頭的 → 同名函式的 → 第一段
  const about = all.find((c) => isAbout(c.text, name)) ?? all.find((c) => c.head) ?? all.find((c) => c.of === name) ?? all[0]
  const purpose = sentence(about?.text ?? '', name)
  if (!purpose) problems.push(`${LIB}/${dir}/${file}：開頭要有一行註解寫它做什麼`)
  const outside = (n) => published.get(`${LIB}/${dir}/${file}#${n}`)
  const open = names.filter(outside).map((n) => (outside(n) === n ? `\`${n}\`` : `\`${outside(n)}\`（檔案裡叫 \`${n}\`）`)).join('、')
  const inner = names.filter((n) => !outside(n)).map((n) => `\`${n}\``).join('、')
  return `- \`${file}\`${otherEntry(`${LIB}/${dir}/${file}`, names, entry)}：${purpose}。${[open, inner && `內部用：${inner}`].filter(Boolean).join('；')}`
}
const folders = FOLDERS.map(({ dir, title, entry }) => {
  const files = readdirSync(join(LIB, dir)).filter((f) => f.endsWith('.ts') && f !== 'index.ts' && !LOCALES.has(f))
  const rows = files.sort(byName).map((f) => fileRow(dir, f, entry)).filter(Boolean)
  return [`## ${title}（\`${dir}/\`，${rows.length} 個檔案）`, entryNote(entry), rows.join('\n')].filter(Boolean).join('\n\n')
})
const sharedInventory = `# 共用函式清單

<!-- 由 npm run inventory 產生，不要手動修改 -->

寫計算、composable、指令之前先用關鍵字搜尋這裡，不用整份讀完。檔案在 \`${LIB}/\` 底下；用法看檔案裡的註解。

- 元件庫裡面用相對路徑引用；頁面從 \`@/components/library\` 引入。
- 標「內部用」的沒有對外匯出，只有元件庫裡面可以用。
- 別的專案引用組件庫時從 \`@ui\` 引入；段落開頭寫了入口、或名稱後面標了 \`〔camera〕\` 這類字的，要從 \`@ui/camera\` 引入並安裝它的套件。
- 子資料夾（\`charts/composables/dualAxis/\`、\`charts/composables/faceChart/\`、\`excel/editor/\`、\`excel/formula/\`、\`ui/fixedTable/\`、\`ui/masterDetail/\`、\`ui/muster/\`、\`ui/table/\`、\`ui/timeline/\`、\`viewer/gerber/\`、\`viewer/pcb/\`）是單一元件拆開的一部分，不在這裡。

${folders.join('\n\n')}
`

if (problems.length) {
  console.error('清單無法產生：')
  for (const p of problems) console.error(`  ${p}`)
  process.exit(1)
}

// === 寫入或檢查 ===
const outputs = new Map([
  [`${SKILL_ROOT}/references/component-inventory.md`, componentInventory],
  [`${SKILL_ROOT}/references/shared-inventory.md`, sharedInventory],
])
for (const [flat, source] of Object.entries(SKILL_FLAT)) outputs.set(flat, flatten(outputs.get(source) ?? read(source)))

const stale = [...outputs].filter(([file, content]) => !existsSync(file) || read(file) !== content).map(([file]) => file)
if (!process.argv.includes('--check')) {
  for (const file of stale) writeFileSync(file, outputs.get(file))
  console.log(stale.length ? `已更新：\n  ${stale.join('\n  ')}` : '清單已經是最新的')
} else if (stale.length) {
  console.error(`跟原始碼對不上，請執行 npm run inventory 後一併提交：\n  ${stale.join('\n  ')}`)
  process.exit(1)
} else {
  console.log(`✓ 清單與原始碼一致（${total} 個元件、${examples.length} 個範例）`)
}
