import { describe, expect, it, vi } from 'vitest'
import process from 'node:process'
import sharedUi from '../../vite.plugin.js'
import { libraryContent } from '../../src/design/libraryClasses.js'
import { publicComponents } from '../../scripts/library-graph.mjs'

/**
 * 給其他專案用的設定、組件庫自己的檢查，在 Windows 上的路徑
 *
 * ⚠️ CI 跑的是 Linux，寫程式的人可能用 Windows：路徑的 \ 和 / 沒有處理好，CI 什麼都不會壞。
 *    所以把 node:path 換成 Windows 的規則，當作組件庫放在 C:\work\my app\src\shared-ui。
 */
const { real } = vi.hoisted(() => ({ real: (path) => String(path).replace(/\\/g, '/').replace(/^c:\/work\/my app\/src\/shared-ui/i, '.') }))

vi.mock('node:path', async (original) => {
  const { win32 } = await original()
  return { ...win32, default: win32 }
})
vi.mock('node:url', () => ({ fileURLToPath: () => 'C:\\work\\my app\\src\\shared-ui\\vite.plugin.js' }))
vi.mock('node:fs', async (original) => {
  const fs = await original()
  return { ...fs, readFileSync: (path, ...rest) => fs.readFileSync(real(path), ...rest), existsSync: (path) => fs.existsSync(real(path)), readdirSync: () => [] }
})

describe('Windows 的路徑', () => {
  const button = 'src/components/library/ui/ChptButton.vue'

  it('Vite 外掛：別名、排除的資料夾、改寫的引入都用 /', () => {
    const plugin = sharedUi()
    const config = plugin.config({ root: 'c:\\work\\my app' })
    expect(config.resolve.alias['@ui']).toBe('C:/work/my app/src/shared-ui/src')
    expect(config.optimizeDeps.entries).toContain('!src/shared-ui/**')
    expect(config.test.exclude).toContain('src/shared-ui/**')

    const code = `import { ChptButton } from '@ui'`
    const node = { type: 'ImportDeclaration', start: 0, end: code.length, source: { value: '@ui' }, specifiers: [{ type: 'ImportSpecifier', imported: { name: 'ChptButton' }, local: { name: 'ChptButton' } }] }
    expect(plugin.transform.call({ parse: () => ({ body: [node] }) }, code, 'C:/work/my app/src/App.vue').code).toBe(`import { default as ChptButton } from '@ui/components/library/ui/ChptButton.vue';`)
  })

  it('磁碟機代號大小寫不同，也認得出是組件庫的元件（打包時才去得掉沒用到的）', () => {
    for (const drive of ['C', 'c']) {
      expect(sharedUi().transform.call({}, '', `${drive}:/work/my app/src/shared-ui/${button}`)).toEqual({ moduleSideEffects: false })
    }
    expect(sharedUi().transform.call({}, '', `C:/work/my app/src/shared-ui-old/${button}`)).toBeNull()
  })

  it('Tailwind 要看的檔案', () => {
    expect(libraryContent(true, 'C:\\work\\my app\\src\\shared-ui')).toEqual(['C:/work/my app/src/shared-ui/tailwind.classes.txt', '!C:/work/my app/src/shared-ui/**/!(tailwind.classes.txt)'])
    vi.spyOn(process, 'cwd').mockReturnValue('C:\\work\\app [2]')
    expect(libraryContent(false, 'C:\\work\\app [2]\\src\\shared-ui')[0]).toBe('src/shared-ui/src/components/library/**/*.{vue,ts}')
    vi.restoreAllMocks()
  })

  it('讀組件庫匯出了哪些元件（文件檢查、元件清單在用）', () => {
    const [name, file] = publicComponents('ui').find(([n]) => n === 'ChptButton') ?? []
    expect([name, file]).toEqual(['ChptButton', button])
  })
})
