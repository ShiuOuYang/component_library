import { afterEach, describe, expect, it, vi } from 'vitest'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import sharedUi, { importDirectly, namesOf } from '../../vite.plugin.js'
import { exportsOf } from '../../scripts/library-graph.mjs'

/**
 * 給其他專案用的 Vite 外掛（vite.plugin.js）
 *
 * ⚠️ 它會改寫專案的程式碼：import { ChptButton } from '@ui' 直接指到元件的檔案。
 *    改錯了，壞的是別人的專案，而且錯誤訊息裡的檔名、行號跟他們寫的對不起來。
 */
// Vite 用的就是這一個（直接引入 vite 會載入 esbuild，在 jsdom 裡起不來）
const { parseAst } = createRequire(createRequire(import.meta.url).resolve('vite/package.json'))('rollup/parseAst')
const HERE = process.cwd().replace(/\\/g, '/')
const entries = Object.keys(JSON.parse(readFileSync('src/entries.json', 'utf8')))

describe('讀入口', () => {
  it.each(entries)('%s 的每個名稱都指到對的檔案（跟 TypeScript 讀出來的一樣）', (entry) => {
    // 指到的檔案可能又是從別的檔案轉手匯出的，比最後的來源
    const source = (file, own) => {
      const target = file.endsWith('.vue') ? null : exportsOf(file).get(own)
      return target ? `${target.file}#${target.name}` : `${file}#${own}`
    }
    const mine = Object.fromEntries([...namesOf(`${entry}.ts`)].map(([name, [file, own]]) => [name, source(`src/${file}`, own)]))
    const real = Object.fromEntries([...exportsOf(`src/${entry}.ts`)].filter(([, t]) => !t.type).map(([name, t]) => [name, `${t.file}#${t.name}`]))
    expect(Object.keys(real).length).toBeGreaterThan(0)
    expect(mine).toEqual(real)
  })

  it('沒有這個入口：空的，不會出錯', () => {
    expect(namesOf('nope.ts').size).toBe(0)
  })
})

describe('改寫引入', () => {
  const names = new Map([
    ['ChptButton', ['ui/ChptButton.vue', 'default']],
    ['useToast', ['shared/useToast.ts', 'useToast']],
    ['size', ['shared/box.ts', 'boxSize']],
  ])
  const run = (code) => importDirectly(code, parseAst, () => names)

  it('每個名稱從自己的檔案引入', () => {
    expect(run(`import { ChptButton, useToast as toast, size } from '@ui'\nuse(ChptButton)`)).toBe(
      `import { default as ChptButton } from '@ui/ui/ChptButton.vue'; import { useToast as toast } from '@ui/shared/useToast.ts'; import { boxSize as size } from '@ui/shared/box.ts';\nuse(ChptButton)`
    )
  })

  it('行數不變，錯誤訊息的行號才對得到', () => {
    const code = `const 中文 = '😀'\nimport {\n  ChptButton,\n  useToast,\n} from "@ui/excel"\nthrow 中文\n`
    const out = run(code)
    expect(out.split('\n').length).toBe(code.split('\n').length)
    expect(out.split('\n').indexOf('throw 中文')).toBe(5)
    expect(out).toContain(`const 中文 = '😀'\nimport { default as ChptButton }`)
  })

  it('轉手匯出的也改', () => {
    expect(run(`export { ChptButton as MyButton, useToast } from '@ui'`)).toBe(`export { default as MyButton } from '@ui/ui/ChptButton.vue'; export { useToast } from '@ui/shared/useToast.ts';`)
  })

  it('匯出的名稱是字串（可以有空白、中文）時照樣對', () => {
    expect(run(`export { ChptButton as '共用 按鈕' } from '@ui'`)).toBe(`export { default as "共用 按鈕" } from '@ui/ui/ChptButton.vue';`)
  })

  it('不認得的名稱留在原本那一行，讓瀏覽器照常說找不到', () => {
    expect(run(`import { ChptButton, Nope as N } from '@ui'`)).toBe(`import { default as ChptButton } from '@ui/ui/ChptButton.vue'; import { Nope as N } from '@ui';`)
  })

  it.each([
    ['要整個入口的', `import * as ui from '@ui'`],
    ['只載入的', `import '@ui'`],
    ['動態載入的', `const ui = await import('@ui')`],
    ['樣式', `import '@ui/styles/icons.css'`],
    ['直接引用檔案的', `import B from '@ui/components/library/ui/ChptButton.vue'`],
    ['別的套件', `import { ChptButton } from '@uikit'`],
    ['字串裡的', `const s = "import { ChptButton } from '@ui'"`],
    ['都不認得的', `import { Nope } from '@ui'`],
    ['不是 JavaScript 的', `@import '@ui/styles/library.css'; .a { color: red }`],
  ])('不動：%s', (_, code) => {
    expect(run(code)).toBe(code)
  })
})

describe('外掛', () => {
  const dirs = []
  /** 做一個小專案；files：{ 檔名: 內容 } */
  function project(files = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'project-'))
    dirs.push(dir)
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(join(dir, name, '..'), { recursive: true })
      writeFileSync(join(dir, name), text)
    }
    return dir
  }
  afterEach(() => {
    vi.unstubAllEnvs()
    dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }))
  })
  const page = `import { ChptButton } from '@ui'\nuse(ChptButton)`
  const rewrite = (plugin, code = page) => plugin.transform.call({ parse: parseAst }, code, '/project/src/Page.vue')

  it('設定好別名、不掃描文件站、不跑組件庫的測試', () => {
    const config = sharedUi().config({ root: project() })
    expect(config.resolve.alias['@ui']).toBe(`${HERE}/src`)
    expect(config.optimizeDeps.entries[0]).toBe('**/*.html')
    expect(config.test.exclude).toContain('**/node_modules/**')
    // 不管組件庫資料夾裡有沒有 node_modules，都用專案的那一份 Vue
    expect(config.resolve.dedupe).toEqual(['vue'])
  })

  it('放在專案的 src/shared-ui：排除的就是那個資料夾；組件庫自己的測試有 vi.mock(@ui) 不算', () => {
    const root = realpathSync(project({ 'src/shared-ui/tests/a.spec.js': `vi.mock('@ui', () => ({}))` }))
    cpSync('vite.plugin.js', join(root, 'src/shared-ui/vite.plugin.js'))
    // 另外開一個 Node 來跑：外掛看自己放在哪裡
    const code = `
      import sharedUi from './src/shared-ui/vite.plugin.js'
      const plugin = sharedUi()
      const config = plugin.config({})
      let rewrites = false
      plugin.transform.call({ parse: () => ((rewrites = true), { body: [] }) }, "import { ChptButton } from '@ui'", '/project/src/Page.vue')
      console.log(JSON.stringify({ config, rewrites }))`
    const { config, rewrites } = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: root, encoding: 'utf8', env: { ...process.env, VITEST: 'true' } }))
    expect(config.resolve.alias['@ui']).toBe(`${root.replace(/\\/g, '/')}/src/shared-ui/src`)
    expect(config.optimizeDeps.entries).toContain('!src/shared-ui/**')
    expect(config.test.exclude).toContain('src/shared-ui/**')
    expect(rewrites).toBe(true)
  })

  it('專案自己指定了從哪裡找相依套件的，照專案的', () => {
    const root = project()
    expect(sharedUi().config({ root, optimizeDeps: { entries: ['a.html'] } }).optimizeDeps).toBeUndefined()
    expect(sharedUi().config({ root, build: { rollupOptions: { input: 'a.html' } } }).optimizeDeps).toBeUndefined()
  })

  it('改寫專案的引入，指到真的有的檔案', () => {
    const plugin = sharedUi()
    plugin.config({ root: project() })
    expect(rewrite(plugin)).toEqual({ code: `import { default as ChptButton } from '@ui/components/library/ui/ChptButton.vue';\nuse(ChptButton)`, map: null })
    expect(rewrite(plugin, 'const a = 1')).toBeNull()
  })

  it('開發伺服器開著的時候換了版本：重新讀入口，新的元件才找得到', () => {
    const root = realpathSync(project({ 'src/shared-ui/src/index.ts': `export { default as Old } from './Old.vue'`, 'src/shared-ui/src/Old.vue': '', 'src/shared-ui/src/New.vue': '' }))
    cpSync('vite.plugin.js', join(root, 'src/shared-ui/vite.plugin.js'))
    const code = `
      import { writeFileSync } from 'node:fs'
      import { createRequire } from 'node:module'
      import sharedUi from './src/shared-ui/vite.plugin.js'
      const { parseAst } = createRequire(createRequire('${HERE}/package.json').resolve('vite/package.json'))('rollup/parseAst')
      const plugin = sharedUi()
      plugin.config({})
      const rewrite = () => plugin.transform.call({ parse: parseAst }, "import { New } from '@ui'", '/project/src/Page.vue')?.code ?? null
      const out = [rewrite()]
      writeFileSync('src/shared-ui/src/index.ts', "export { default as New } from './New.vue'")
      plugin.watchChange(process.cwd() + '/src/Page.vue')
      out.push(rewrite())
      plugin.watchChange(process.cwd() + '/src/shared-ui/src/index.ts')
      out.push(rewrite())
      console.log(JSON.stringify(out))`
    expect(JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: root, encoding: 'utf8' }))).toEqual([null, null, `import { default as New } from '@ui/New.vue';`])
  })

  it('組件庫自己的檔案不改寫；元件標成沒有副作用，沒用到的才不會打包進去', () => {
    const plugin = sharedUi()
    const button = `${HERE}/src/components/library/ui/ChptButton.vue`
    expect(plugin.transform.call({ parse: parseAst }, page, button)).toEqual({ moduleSideEffects: false })
    // 樣式子模組要留著
    expect(plugin.transform.call({ parse: parseAst }, page, `${button}?vue&type=style&index=0&lang.css`)).toBeNull()
    expect(plugin.transform.call({ parse: parseAst }, page, `${HERE}/src/index.ts`)).toBeNull()
  })

  it.each([
    [`vi.mock('@ui', () => ({}))`],
    [`vi.mock("@ui", async (original) => ({ ...(await original()) }))`],
    [`vi.mock(import('@ui'), () => ({}))`],
    [`vi.doMock('@ui/excel', () => ({}))`],
    [`import * as ui from '@ui'\nvi.spyOn(ui, 'useToast')`],
  ])('測試裡有 %s：照原本的方式載入，換掉的函式才有作用', (test) => {
    vi.stubEnv('VITEST', 'true')
    const plugin = sharedUi()
    plugin.config({ root: project({ 'tests/a.spec.ts': test }) })
    expect(rewrite(plugin)).toBeNull()
  })

  it('測試沒有換掉組件庫的東西，或不是在跑測試：照常改寫', () => {
    vi.stubEnv('VITEST', 'true')
    const plain = sharedUi()
    plain.config({ root: project({ 'tests/a.spec.ts': `vi.mock('../api', () => ({}))\nimport { ChptButton } from '@ui'`, 'node_modules/x/a.js': `vi.mock('@ui')`, 'dist/a.js': `vi.mock('@ui')` }) })
    expect(rewrite(plain).code).toContain('ChptButton.vue')

    vi.stubEnv('VITEST', '')
    const dev = sharedUi()
    dev.config({ root: project({ 'tests/a.spec.ts': `vi.mock('@ui')` }) })
    expect(rewrite(dev).code).toContain('ChptButton.vue')
  })
})
