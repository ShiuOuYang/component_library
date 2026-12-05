#!/usr/bin/env node
/**
 * 文件站無障礙掃描（axe-core）
 *
 * 起一個 Vite 開發伺服器，用 Playwright 逐頁打開文件站的每個路由，淺色、深色各掃一次，
 * 把 axe-core 找到的問題依規則彙整成報告。
 *
 *   npm run a11y:scan                  # 全部文件頁
 *   npm run a11y:scan -- form          # 只掃路徑含 "form" 的頁面
 *   npm run a11y:scan -- --json out.json
 *
 * 規則：WCAG 2.0 / 2.1 A 與 AA。結束碼：有 critical / serious 問題時為 1。
 * 需要 Chromium：npx playwright install chromium（或設定 PLAYWRIGHT_BROWSERS_PATH）。
 *
 * 不放進 verify：逐頁開瀏覽器要數分鐘；改到外觀或互動元件時手動跑。
 */
import { createRequire } from 'node:module'
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { chromium } from 'playwright'

const require = createRequire(import.meta.url)
const axeSource = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8')

const args = process.argv.slice(2)
const jsonIdx = args.indexOf('--json')
const jsonOut = jsonIdx >= 0 ? args[jsonIdx + 1] : null
const filter = args.filter((a, i) => !a.startsWith('--') && (jsonIdx < 0 || i !== jsonIdx + 1))[0] ?? ''
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const SEVERE = new Set(['critical', 'serious'])

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')

const browser = await chromium.launch()
/** rule id → { impact, help, helpUrl, pages: Map<"path [theme]", { count, samples }> } */
const rules = new Map()
let pageCount = 0
let failedPages = []

try {
  // 路由清單直接問執行中的 router（含延遲載入的頁面），不用自己解析 router 檔
  const probe = await browser.newPage()
  await probe.goto(`${base}/docs`, { waitUntil: 'networkidle' })
  const paths = await probe.evaluate(() => {
    const app = document.querySelector('#app')?.__vue_app__
    const routes = app?.config.globalProperties.$router.getRoutes() ?? []
    return [...new Set(routes.map((r) => r.path).filter((p) => p.startsWith('/docs') && !p.includes(':')))].sort()
  })
  await probe.close()
  const targets = paths.filter((p) => p.includes(filter))
  console.log(`掃描 ${targets.length} 個頁面 × 淺色 / 深色（${base}）`)

  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme })
    await context.addInitScript((t) => localStorage.setItem('chpt-theme', t), theme)
    const page = await context.newPage()
    for (const path of targets) {
      try {
        await page.goto(`${base}${path}`, { waitUntil: 'networkidle', timeout: 30000 })
        // 文件頁段落捲到附近才渲染（_DocLazy.vue），掃描前先全部渲染
        await page.evaluate(() => window.dispatchEvent(new CustomEvent('chpt-docs:reveal', { detail: { all: true } })))
        await page.waitForLoadState('networkidle')
        await page.waitForTimeout(300)
        await page.addScriptTag({ content: axeSource })
        const violations = await page.evaluate(
          async (tags) => (await window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] })).violations,
          TAGS,
        )
        pageCount++
        for (const v of violations) {
          if (!rules.has(v.id)) rules.set(v.id, { impact: v.impact, help: v.help, helpUrl: v.helpUrl, pages: new Map() })
          rules.get(v.id).pages.set(`${path} [${theme}]`, {
            count: v.nodes.length,
            samples: v.nodes.slice(0, 3).map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 160), summary: n.failureSummary?.split('\n').slice(1, 2).join(' ').trim() })),
          })
        }
        process.stdout.write('.')
      } catch (e) {
        failedPages.push(`${path} [${theme}]: ${e.message.split('\n')[0]}`)
        process.stdout.write('x')
      }
    }
    await context.close()
  }
  process.stdout.write('\n')
} finally {
  await browser.close()
  await server.close()
}

const order = { critical: 0, serious: 1, moderate: 2, minor: 3 }
const sorted = [...rules.entries()].sort((a, b) => order[a[1].impact] - order[b[1].impact] || b[1].pages.size - a[1].pages.size)
let severe = 0
console.log(`\n共 ${pageCount} 次掃描，${sorted.length} 條規則有問題\n`)
for (const [id, r] of sorted) {
  const nodes = [...r.pages.values()].reduce((s, p) => s + p.count, 0)
  if (SEVERE.has(r.impact)) severe += nodes
  console.log(`[${r.impact}] ${id} — ${r.help}（${r.pages.size} 頁、${nodes} 處）`)
  for (const [p, info] of [...r.pages.entries()].slice(0, 6)) {
    console.log(`    ${p}  ×${info.count}  ${info.samples[0]?.target ?? ''}`)
  }
  if (r.pages.size > 6) console.log(`    …另外 ${r.pages.size - 6} 頁`)
}
if (failedPages.length) console.log(`\n無法開啟：\n  ${failedPages.join('\n  ')}`)

if (jsonOut) {
  const data = Object.fromEntries(sorted.map(([id, r]) => [id, { ...r, pages: Object.fromEntries(r.pages) }]))
  await writeFile(jsonOut, JSON.stringify(data, null, 2))
  console.log(`\n詳細結果：${jsonOut}`)
}
process.exit(severe > 0 || failedPages.length ? 1 : 0)
