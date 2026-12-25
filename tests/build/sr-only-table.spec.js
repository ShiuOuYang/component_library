import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * 給螢幕閱讀器的隱藏資料表，sr-only 要放在外層 <div>，不能直接放在 <table> 上
 *
 * sr-only 靠 width: 1px + overflow: hidden 把內容縮起來，但表格的寬度至少是內容的寬度，
 * 1px 對 <table> 無效：一張 12 欄的隱藏表格仍有上千 px 寬，手機上整頁都能左右滑。
 * 包一層 <div class="sr-only"> 就能真正縮成 1px。
 */

const ROOTS = ['src/components/library', 'src/examples']

function collectVueFiles(dir) {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...collectVueFiles(full))
    else if (entry.name.endsWith('.vue')) out.push(full)
  }
  return out
}

describe('隱藏資料表不會把頁面撐寬', () => {
  it('沒有 <table class="sr-only">', () => {
    const offenders = ROOTS.flatMap(collectVueFiles)
      .filter((file) => {
        const code = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '')
        // sr-only-parent 是另一回事：裡面有 sr-only 的那一層要加的定位
        return /<table\b[^>]*\bclass="[^"]*(?<![\w-])sr-only(?![\w-])/.test(code)
      })
      .map((file) => relative('.', file))
    expect(offenders).toEqual([])
  })
})
