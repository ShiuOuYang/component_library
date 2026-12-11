import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * ChptIcon 的圖示名稱放在 slot：<ChptIcon>check</ChptIcon>。
 * 它沒有 name prop —— 寫成 <ChptIcon name="check" /> 不會報錯，但畫面上什麼都沒有。
 */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

function vueFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return vueFiles(p)
    return p.endsWith('.vue') ? [p] : []
  })
}

describe('ChptIcon 用法', () => {
  it('圖示名稱放在 slot，不是 name 屬性', () => {
    const bad = []
    for (const file of vueFiles(join(ROOT, 'src'))) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(/<ChptIcon\b[^>]*?\s:?name=/gs)) {
        const line = src.slice(0, m.index).split('\n').length
        bad.push(`${relative(ROOT, file)}:${line}`)
      }
    }
    expect(bad).toEqual([])
  })
})
