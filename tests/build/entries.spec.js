import { afterEach, describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'
import { checkEntries } from '../../scripts/check-entries.mjs'
import { exportsOf, packagesOf } from '../../scripts/library-graph.mjs'

/**
 * 給其他專案用的入口（src/index.ts、src/excel.ts…）
 *
 * ⚠️ 在通用元件裡多引用一個套件，這裡什麼都不會壞（套件本來就裝著），壞的是別的專案升級之後的打包。
 */
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))

const dirs = []
/** 在暫存資料夾寫幾個檔，回傳 index.ts 的路徑；names 有給時是那幾個當成入口的名稱（相對於 src/） */
function files(contents, names) {
  const dir = mkdtempSync(join(tmpdir(), 'entry-'))
  dirs.push(dir)
  for (const [name, text] of Object.entries(contents)) {
    mkdirSync(join(dir, name, '..'), { recursive: true })
    writeFileSync(join(dir, name), text)
  }
  const slash = (path) => path.replace(/\\/g, '/')
  return names ? names.map((name) => slash(relative('src', join(dir, name)))) : slash(relative('.', join(dir, 'index.ts')))
}
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

describe('現在的入口', () => {
  // 第一次要讀完八百多個檔（之後有快取），慢的機器會超過一個測試預設的 5 秒
  it('用到的套件跟 src/entries.json 寫的一樣', () => {
    expect(checkEntries(read('src/entries.json'), read('package.json'))).toEqual([])
  }, 30_000)

  it('主入口只需要每個專案都有的 vue、d3', () => {
    expect([...packagesOf('src/index.ts').keys()].sort()).toEqual(['d3', 'vue'])
  })

  it('README 的表跟 src/entries.json 一樣', () => {
    const rows = Object.entries(read('src/entries.json')).map(
      ([entry, { about, packages }]) => `| \`${entry === 'index' ? '@ui' : `@ui/${entry}`}\` | ${about} | ${packages.map((p) => `\`${p}\``).join('、')} |`
    )
    const readme = readFileSync('README.md', 'utf8')
    expect(rows.filter((row) => !readme.includes(row))).toEqual([])
  })

  it('抓得到問題：少列、多列、不知道裝哪一版', () => {
    const entries = read('src/entries.json')
    const pkg = read('package.json')
    const less = checkEntries({ ...entries, camera: { packages: [] } }, pkg)
    expect(less).toHaveLength(1)
    // 說得出是從哪裡引用進來的
    expect(less[0]).toContain('src/camera.ts 用到 jsqr')
    expect(less[0]).toMatch(/src\/camera\.ts → .+ → jsqr$/)
    expect(checkEntries({ ...entries, index: { packages: ['d3', 'axios'] } }, pkg)).toEqual(['src/entries.json 說 index 需要 axios，其實沒有用到'])
    expect(checkEntries(entries, { ...pkg, dependencies: { ...pkg.dependencies, jsqr: undefined } })).toEqual(['jsqr 不在 package.json 的 dependencies，不知道其他專案要裝哪一版'])
  })

  it('抓得到問題：兩個入口有同名、卻不是同一個的東西（同一個就沒關係）', () => {
    const [one, two] = files({ 'one.ts': `export const same = 1\nexport { shared } from './c'`, 'two.ts': `export const same = 2\nexport { shared } from './c'`, 'c.ts': 'export const shared = 1' }, ['one', 'two'])
    const problems = checkEntries({ [one]: { packages: [] }, [two]: { packages: [] } }, {}).filter((p) => p.includes('不是同一個'))
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('都有 same')
  })

  // 用「這個檔案的路徑 === 執行的路徑」判斷是不是直接執行的話，經過捷徑就不相等，什麼都沒檢查也算通過
  it('專案放在捷徑資料夾裡，指令一樣會檢查', () => {
    const dir = mkdtempSync(join(tmpdir(), 'entry-'))
    dirs.push(dir)
    const link = join(dir, 'scripts')
    symlinkSync(resolve('scripts'), link, 'junction')
    try {
      expect(execFileSync(process.execPath, [join(link, 'check-entries.mjs')], { encoding: 'utf8' })).toContain('個入口用到的套件都跟 src/entries.json 一致')
    } finally {
      unlinkSync(link) // 先拿掉，清暫存資料夾時才不會碰到真的檔案
    }
  }, 30_000)

  it('組件庫匯出的東西都要有一個入口拿得到', () => {
    const { qrcode: _, ...rest } = read('src/entries.json')
    expect(checkEntries(rest, read('package.json')).at(-1)).toMatch(/^其他專案拿不到.+ChptQRCode/)
  })
})

describe('找出用到的套件、匯出的名稱', () => {
  it('靜態、動態、轉手匯出、元件裡、樣式裡的都算；只引用型別的不算', () => {
    const entry = files({
      'index.ts': `import 'side-effect'\nexport { default as A } from './A.vue'\nexport * from './b.js'\nimport type { T } from 'types-only'\nimport { type U } from 'types-too'\nexport type { V } from 'types-three'`,
      'A.vue': `<script lang="ts">import '@scope/one/sub'</script>\n<script setup lang="ts">\nconst load = () => import('lazy')\n</script>\n<style>\n/* @import 'commented'; */\n@import 'css-package/dist.css';\n</style>`,
      'b.ts': `import { x, type Y } from 'mixed'\n// import 'commented'\nconst s = "import 'in-a-string'"\nexport { z } from 'forwarded'\nimport './b.css'\nexport const b = 1`,
      'b.css': `@import url("css-two");`,
    })
    expect([...packagesOf(entry).keys()].sort()).toEqual(['@scope/one', 'css-package', 'css-two', 'forwarded', 'lazy', 'mixed', 'side-effect'])
  })

  it('兩個檔案互相引用：不會一直繞下去', () => {
    const entry = files({ 'index.ts': `import './a'`, 'a.ts': `import './b'\nimport 'one'`, 'b.ts': `import './a'\nimport './index'\nimport 'two'` })
    expect([...packagesOf(entry).keys()].sort()).toEqual(['one', 'two'])
  })

  it('用 SCSS、Less 的話，專案要另外裝編譯器', () => {
    expect([...packagesOf(files({ 'index.ts': `import './A.vue'`, 'A.vue': `<template><i /></template>\n<style lang="scss">i { b { color: red } }</style>` })).keys()]).toEqual(['sass'])
  })

  it('一層一層轉手匯出的，找得到最後是哪個檔案', () => {
    const entry = files({
      'index.ts': `export * from './group/index.js'\nexport { two as second } from './group/two.js'\nexport type { Kind } from './group/two.js'`,
      'group/index.ts': `export { default as One } from './One.vue'\nexport * from './two.js'\nexport default 1`,
      'group/One.vue': '<template><i /></template>',
      'group/two.ts': 'export const two = 2, three = 3\nexport function four() {}\nexport interface Kind { a: 1 }\nconst hidden = 0',
    })
    const names = [...exportsOf(entry)].map(([name, t]) => [name, t.file.split('/').pop(), t.name, !!t.type])
    expect(names).toEqual([
      ['One', 'One.vue', 'default', false],
      ['two', 'two.ts', 'two', false],
      ['three', 'two.ts', 'three', false],
      ['four', 'two.ts', 'four', false],
      ['Kind', 'two.ts', 'Kind', true],
      ['second', 'two.ts', 'two', false],
    ])
  })
})
