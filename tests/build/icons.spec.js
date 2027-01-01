import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

/**
 * 圖示字型放了一份在 src/styles/（icons.css、fonts/）：別的專案引用組件庫時不必另外安裝 material-symbols
 *
 * 套件升級之後這裡會失敗，把字型檔與樣式一起更新：
 *   cp node_modules/material-symbols/material-symbols-outlined.woff2 src/styles/fonts/
 */
const NAME = 'material-symbols-outlined.woff2'
const rules = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"/g, "'").replace(/\s+/g, ' ').trim()

describe('圖示字型跟 material-symbols 套件一致', () => {
  it('字型檔', () => {
    expect(readFileSync(`src/styles/fonts/${NAME}`).equals(readFileSync(`node_modules/material-symbols/${NAME}`))).toBe(true)
  })

  it('樣式', () => {
    const mine = rules(readFileSync('src/styles/icons.css', 'utf8')).replace('./fonts/', './')
    expect(mine).toBe(rules(readFileSync('node_modules/material-symbols/outlined.css', 'utf8')))
  })
})
