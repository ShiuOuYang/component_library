import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import resolveConfig from 'tailwindcss/resolveConfig'
import config from '../../tailwind.config.js'
import ui from '../../tailwind.preset.js'
import { libraryContent } from '../../src/design/libraryClasses.js'

/**
 * 給其他專案用的 Tailwind 設定（tailwind.preset.js）
 *
 * ⚠️ 它會併進別人整個專案的設定：改到 Tailwind 原有的值，人家自己的畫面就跟著變樣；
 *    元件用到沒帶過去的變數，在這裡看不出來（文件站什麼都有），在別的專案是沒有顏色。
 */
const require = createRequire(import.meta.url)
const glob = createRequire(require.resolve('tailwindcss/package.json'))('fast-glob')
const ROOT = process.cwd().replace(/\\/g, '/')

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && ext.test(e.name))
    .map((e) => join(e.parentPath, e.name))
}

type Resolved = Record<string, unknown> & { theme: Record<string, Record<string, unknown>> }

/** 併進設定之後，CSS 裡宣告的變數（Tailwind 自己的 --tw-* 不算） */
async function declaredVariables(): Promise<Set<string>> {
  const { root } = await postcss([tailwindcss({ presets: [ui], safelist: [], content: [{ raw: '' }], corePlugins: { preflight: false } })]).process('@tailwind base;', { from: undefined })
  const names = new Set<string>()
  root.walkDecls(/^--(?!tw-)/, (d) => void names.add(d.prop))
  return names
}

/** 專案自己寫 ./src/**、再接上 ui.content 時，會掃到組件庫的哪些檔 */
const scanned = (content: string[]) =>
  (glob.sync([`${ROOT}/**/*.{vue,js,ts,mjs,html,txt,css}`, '!**/node_modules/**', ...content], { absolute: true }) as string[]).map((f) => f.slice(ROOT.length + 1)).sort()

describe('tailwind.preset.js', () => {
  it('Tailwind 原有的每一個值都沒有變，只多了名稱', () => {
    const { theme: before, ...plain } = resolveConfig({ content: [] }) as unknown as Resolved
    const { theme: after, ...merged } = resolveConfig({ presets: [ui], content: [] }) as unknown as Resolved
    const changed: string[] = []
    for (const [section, values] of Object.entries(before)) {
      for (const [name, value] of Object.entries(values)) {
        if (JSON.stringify(after[section][name]) !== JSON.stringify(value)) changed.push(`${section}.${name}`)
      }
    }
    expect(changed).toEqual([])
    expect(after.colors).toHaveProperty('content.primary')
    expect(after.height).toHaveProperty('control-sm')
    // 深色怎麼切換、hover: 何時生效這些也照專案原本的
    for (const key of ['darkMode', 'future', 'corePlugins', 'prefix', 'important', 'separator', 'variantOrder']) {
      expect(merged[key], key).toEqual(plain[key])
    }
  })

  it('元件用 on-dark: 不用 dark:：深淺色只看 <html> 上的 .dark，專案的 darkMode 怎麼設都可以', async () => {
    // class 緊接在 dark: 後面（dark:text-…）；物件的鍵 dark: '…' 後面是空白
    const using = files('src/components/library', /\.(vue|ts)$/).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/(?<![\w-])(?:[\w-]+:)*(?<!on-)dark:[a-z][\w:-]*/g)].map((m) => `${file}: ${m[0]}`)
    )
    expect(using).toEqual([])
    const { css } = await postcss([tailwindcss({ presets: [ui], safelist: [], content: [{ raw: 'on-dark:opacity-30' }] })]).process('@tailwind utilities;', { from: undefined })
    expect(css).toContain('.on-dark\\:opacity-30:is(.dark *)')
    expect(css).not.toContain('prefers-color-scheme')
  })

  it('只帶元件要的 CSS 變數，不帶 --color-*、--shadow-* 這些容易撞名的', async () => {
    const names = [...(await declaredVariables())]
    expect(names).toContain('--t-content-primary')
    expect(names).toContain('--control-height-sm')
    expect(names.filter((n) => !/^--(t|control)-/.test(n))).toEqual([])
    // 捲軸、日期欄位這些瀏覽器自己畫的，深色時要跟著變。.dark 那一組要掃到 dark 這個字才會有（元件的原始碼、class 清單裡都有）
    const { css } = await postcss([tailwindcss({ presets: [ui], safelist: [], content: [{ raw: 'dark' }], corePlugins: { preflight: false } })]).process('@tailwind base;', { from: undefined })
    expect([...css.matchAll(/color-scheme: (\w+)/g)].map((m) => m[1])).toEqual(['light', 'dark'])
  })

  it('元件與 library.css 用到的變數都帶得過去：文件站才有的不能用', async () => {
    const mine = await declaredVariables()
    const { root } = await postcss([tailwindcss({ ...config, safelist: [], content: [{ raw: '' }] })]).process('@tailwind base;', { from: undefined })
    const docsOnly = new Set<string>()
    root.walkDecls(/^--(?!tw-)/, (d) => void (mine.has(d.prop) || docsOnly.add(d.prop)))
    expect(docsOnly.size).toBeGreaterThan(100)

    const sources = [...files('src/components/library', /\.(vue|ts|css)$/), 'src/styles/library.css', 'src/styles/charts.css']
    const wrong = sources.flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/var\((--[\w-]+)/g)].filter((m) => docsOnly.has(m[1])).map((m) => `${file}: ${m[1]}`)
    )
    expect(wrong).toEqual([])
    expect(JSON.stringify(ui.theme).match(/var\(--(?!t-|control-)[\w-]+/g)).toBeNull()
  })

  it('content 只掃元件的原始碼，專案自己的 ./src/** 也不會把文件站、測試一起掃進去', () => {
    const inside = scanned(libraryContent(false))
    expect(inside.filter((f) => !f.startsWith('src/components/library/'))).toEqual([])
    expect(inside).toContain('src/components/library/ui/ChptButton.vue')
    expect(inside).toContain('src/components/library/shared/toggleClasses.ts')
    expect(inside.length).toBeGreaterThan(700)
  })

  // 🔧 Tailwind 會把 \\ 換成 /，用 \\ 跳脫括號反而找不到；要經過真的 Tailwind 才試得出來
  it.each(['專案', 'app (1)', '新版 [2]', 'a!b'])('專案放在名稱是「%s」的資料夾裡：只看該看的檔案', (name) => {
    const dir = mkdtempSync(join(tmpdir(), 'preset-'))
    const project = join(dir, name)
    try {
      const contents = { 'src/App.vue': 'p-1', 'src/shared-ui/src/components/library/ui/A.vue': 'p-2', 'src/shared-ui/src/views/B.vue': 'p-3', 'src/shared-ui/tailwind.classes.txt': 'p-4' }
      for (const [file, text] of Object.entries(contents)) {
        mkdirSync(join(project, file, '..'), { recursive: true })
        writeFileSync(join(project, file), text)
      }
      const code = `
        import { createRequire } from 'node:module'
        import { libraryContent } from ${JSON.stringify(pathToFileURL('src/design/libraryClasses.js').href)}
        const require = createRequire(${JSON.stringify(`${ROOT}/package.json`)})
        const names = async (useList) => {
          const content = ['./src/**/*.vue', ...libraryContent(useList, process.cwd() + '/src/shared-ui')]
          const { css } = await require('postcss')([require('tailwindcss')({ content })]).process('@tailwind utilities;', { from: undefined })
          return css.match(/p-\\d/g)
        }
        console.log(JSON.stringify([await names(true), await names(false)]))`
      const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: project, encoding: 'utf8' })
      expect(JSON.parse(out)).toEqual([['p-1', 'p-4'], ['p-1', 'p-2']])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('執行時才組出來的 class（色名之類）也會產生', async () => {
    const { css } = await postcss([tailwindcss({ presets: [ui], content: [{ raw: '' }] })]).process('@tailwind utilities;', { from: undefined })
    expect(css).toContain('.text-danger')
  })
})
