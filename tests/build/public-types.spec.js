import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { LIB, LIBRARY_INDEX, exportsOf, publicComponents } from '../../scripts/library-graph.mjs'

/**
 * 對外型別都要能從正式入口（@/components/library）取得
 *
 * ⚠️ 型別漏匯出時什麼都不會壞：typecheck 過、測試過、畫面正常，
 *    只有使用端想替 props 標型別時，得去 import 元件內部檔案
 *    （例如 DualAxisComboChart 的 ChartLayer 曾經只能從 charts/types/chart.types 拿）。
 *    執行期又看不到型別，public-api.spec.js 抓不到，所以這裡直接讀原始碼比對。
 *
 * 「對外型別」的來源：
 *   1. 公開元件（charts / viewer 全部；ui / excel 只算 Chpt*）裡 export 的型別
 *   2. 專放對外型別的模組（PUBLIC_TYPE_MODULES）
 *   3. 正式入口有匯出執行期 API 的 shared 模組（例如 useToast 的 ChptToastItem）
 * 這些來源裡 `export interface / export type` 的型別都必須出現在正式入口，
 * 確定是內部用的，在 JSDoc 標 @internal。
 */

const FOLDERS = { ui: true, charts: false, viewer: false, excel: true } // true = 只算 Chpt*
const PUBLIC_TYPE_MODULES = [
  `${LIB}/charts/types/chart.types.ts`,
  `${LIB}/shared/types/ui.types.ts`,
  `${LIB}/viewer/pcb/pcb.types.ts`,
]

/** 檔案裡宣告並 export 的型別，排除 JSDoc 標了 @internal 的 */
function declaredPublicTypes(file) {
  const names = []
  for (const m of readFileSync(file, 'utf8').matchAll(/(\/\*\*(?:(?!\*\/)[\s\S])*\*\/\s*)?^export (?:interface|type) (\w+)/gm)) {
    if (m[1]?.includes('@internal')) continue
    names.push(m[2])
  }
  return names
}

const targets = [...exportsOf(LIBRARY_INDEX).values()]
/** 公開元件的檔案 */
const componentFiles = Object.entries(FOLDERS).flatMap(([dir, chptOnly]) =>
  publicComponents(dir).filter(([name]) => !chptOnly || name.startsWith('Chpt')).map(([, file]) => file)
)
/** 正式入口有匯出執行期 API 的 shared 模組 */
const sharedValueModules = [...new Set(targets.filter((t) => !t.type && t.file.startsWith(`${LIB}/shared/`)).map((t) => t.file))]

describe('對外型別都能從正式入口取得', () => {
  const covered = new Set(targets.map((t) => `${t.file}#${t.name}`))
  const missing = (files) =>
    files.flatMap((file) => declaredPublicTypes(file).map((name) => `${file}#${name}`)).filter((k) => !covered.has(k))

  it('公開元件裡 export 的型別', () => {
    expect(componentFiles.length).toBeGreaterThan(350)
    expect(missing(componentFiles)).toEqual([])
  })

  it('對外型別模組（chart.types / ui.types / pcb.types）', () => {
    expect(missing(PUBLIC_TYPE_MODULES)).toEqual([])
  })

  it('有對外執行期 API 的 shared 模組', () => {
    expect(sharedValueModules).toContain(`${LIB}/shared/useToast.ts`)
    expect(missing(sharedValueModules)).toEqual([])
  })

  it('標了 @internal 的型別不算對外型別', () => {
    const chartTypes = declaredPublicTypes(`${LIB}/charts/types/chart.types.ts`)
    expect(chartTypes).toContain('ChartLayer')
    expect(chartTypes).not.toContain('ChartScalesProps')
  })
})
