#!/usr/bin/env node
/**
 * 給其他專案用的入口（src/index.ts、src/excel.ts…）檢查
 *
 * 別的專案用 Git submodule 引用組件庫，直接打包這裡的原始碼：
 *   - 入口用到的套件，那個專案沒裝就打包不過。各入口需要什麼寫在 src/entries.json（主入口只用每個專案都有的 vue、d3），
 *     README 的表、CHANGELOG 每一版「需要的套件」、換版本時的檢查都照它
 *   - 組件庫匯出的東西都要有一個入口拿得到
 *
 * ⚠️ 不檢查的話，在通用元件裡多引用一個套件，這裡什麼都不會壞（套件本來就裝著），
 *    壞的是別人升級之後的打包。
 */
import { readFileSync } from 'node:fs'
import { LIBRARY_INDEX, exportsOf, packagesOf } from './library-graph.mjs'

/** 每個專案一定有的，不用列 */
const ALWAYS = new Set(['vue'])

export function checkEntries(entries, pkg) {
  const problems = []
  const ranges = { ...pkg.dependencies, ...pkg.peerDependencies }
  const owner = new Map() // 名稱 → { entry, from }
  for (const [entry, { packages }] of Object.entries(entries)) {
    const file = `src/${entry}.ts`
    const used = packagesOf(file)
    for (const [name, path] of used) {
      if (ALWAYS.has(name) || packages.includes(name)) continue
      problems.push(`${file} 用到 ${name}，但 src/entries.json 沒有列：\n      ${path.join(' → ')} → ${name}`)
    }
    for (const name of packages) {
      if (!used.has(name)) problems.push(`src/entries.json 說 ${entry} 需要 ${name}，其實沒有用到`)
      else if (!ranges[name]) problems.push(`${name} 不在 package.json 的 dependencies，不知道其他專案要裝哪一版`)
    }
    for (const [name, target] of exportsOf(file)) {
      const from = `${target.file}#${target.name}`
      const other = owner.get(name)
      // 同一個東西在兩個入口都拿得到沒有關係；同名卻不是同一個，會看從哪裡引入而不一樣
      if (other && other.from !== from) problems.push(`src/${other.entry}.ts 和 ${file} 都有 ${name}，但不是同一個：${other.from}、${from}`)
      else owner.set(name, { entry, from })
    }
  }
  const missing = [...exportsOf(LIBRARY_INDEX).keys()].filter((name) => !owner.has(name))
  if (missing.length) problems.push(`其他專案拿不到（沒有任何入口匯出）：${missing.join('、')}`)
  return problems
}

if (import.meta.main) {
  const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
  const entries = read('src/entries.json')
  const problems = checkEntries(entries, read('package.json'))
  if (problems.length) {
    console.error('入口檢查失敗\n')
    for (const p of problems) console.error(`  ${p}`)
    console.error(
      '\n處理方式：用到套件的元件或函式，搬到 src/components/library/ 底下對應的檔案（excel/index.ts、date-picker.ts、camera.ts…）。' +
        '\n真的要讓一個入口多需要一個套件時才改 src/entries.json：引用它的專案升級後都要安裝，屬於破壞性變更，要寫進 CHANGELOG。'
    )
    process.exit(1)
  }
  console.log(`✓ ${Object.keys(entries).length} 個入口用到的套件都跟 src/entries.json 一致，主入口需要 vue、${entries.index.packages.join('、')}`)
}
