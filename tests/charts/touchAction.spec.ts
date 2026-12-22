import { describe, expect, it } from 'vitest'

/** 圖表原始碼：檔名 → 內容 */
const SOURCES = Object.entries(import.meta.glob<string>('/src/components/library/charts/*.vue', { query: '?raw', import: 'default', eager: true })).map(
  ([path, code]) => [path.split('/').pop()!, code] as const
)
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
})
