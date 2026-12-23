import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** 圖表原始碼：檔名 → 內容 */
const SOURCES = Object.entries(import.meta.glob<string>('/src/components/library/charts/*.vue', { query: '?raw', import: 'default', eager: true })).map(
  ([path, code]) => [path.split('/').pop()!, code] as const
)
const STYLES = readFileSync('src/styles/charts.css', 'utf8')
/** SVG 裡面的元素（不含 <svg> 自己） */
const INNER = 'g|rect|line|path|circle|ellipse|polygon|polyline|text'

/**
 * 瀏覽器不理 SVG 裡 inline 元素的 touch-action：寫了等於沒寫，手指一拖就變成捲動頁面。
 * 要嘛寫在 <svg> 上，要嘛元素自己是 block
 */
describe('touch-action 寫在有效的地方', () => {
  it('template：SVG 裡面的元素用 touch-* 時一定有 block', () => {
    const wrong = SOURCES.flatMap(([file, code]) =>
      [...code.matchAll(new RegExp(`<(?:${INNER})\\b[^>]*?class="([^"]*\\btouch-(?:none|pan)[^"]*)"`, 'g'))].filter((m) => !/\bblock\b/.test(m[1])).map((m) => `${file}：${m[1]}`)
    )
    expect(wrong).toEqual([])
  })

  it('style：設 touch-action 的樣式不是用在 <svg> 上時，一定有 display: block', () => {
    const wrong = SOURCES.flatMap(([file, code]) =>
      [...code.matchAll(/([^{}]+)\{([^{}]*touch-action:[^{}]*)\}/g)]
        .filter(([, selector, body]) => {
          const cls = /\.([\w-]+)[^.]*$/.exec(selector.trim())![1]
          return new RegExp(`<(?:${INNER})\\b[^>]*\\b${cls}\\b`).test(code) && !/display:\s*block/.test(body)
        })
        .map((m) => `${file}：${m[1].trim()}`)
    )
    expect(wrong).toEqual([])
  })

  it('只讓上下捲的地方，都跟著 --chart-pan 走：圖比框寬時左右也捲得動', () => {
    // 樣板用 touch-pan-y（styles/charts.css 會補上左右），樣式寫 var(--chart-pan, pan-y)
    const wrong = SOURCES.flatMap(([file, code]) =>
      [...code.matchAll(/touch-action[^;\n]*pan-y[^;\n]*/g)].filter(([rule]) => !rule.includes('var(--chart-pan, pan-y)')).map(([rule]) => `${file}：${rule}`)
    )
    expect(wrong).toEqual([])
    expect(STYLES).toMatch(/\[data-side-scroll\] \{\s*--chart-pan: pan-x pan-y;/)
    expect(STYLES).toMatch(/\[data-side-scroll\]\) \.touch-pan-y \{\s*--tw-pan-x: pan-x;/)
  })
})
