import { afterEach, describe, expect, it } from 'vitest'
import { isTransparent, surfaceBehind } from '@/components/library/shared/surface'

describe('isTransparent', () => {
  it.each([
    ['transparent', true],
    ['', true],
    ['rgba(0, 0, 0, 0)', true],
    ['rgb(10 20 30 / 0)', true],
    ['rgb(10 20 30 / 0%)', true],
    ['rgba(10, 20, 30, 0.5)', false],
    // ⚠️ 第一版把藍色分量為 0 的顏色當成透明，圓餅圖的黃色圖例色塊不見了
    ['rgb(234, 179, 0)', false],
    ['rgb(0, 0, 0)', false],
    ['rgb(10 20 30 / 0.4)', false],
    ['oklch(0.7 0.1 200)', false],
  ])('%s → %s', (color, expected) => {
    expect(isTransparent(color)).toBe(expected)
  })
})

describe('surfaceBehind', () => {
  afterEach(() => (document.body.innerHTML = ''))
  /** 由外到內一層一層的底色，回傳最裡面那一層 */
  function nest(...colors: string[]): Element {
    let el: HTMLElement = document.body
    for (const color of colors) {
      el = el.appendChild(document.createElement('div'))
      el.style.backgroundColor = color
    }
    return el
  }

  it('自己有底色就是自己的；沒有就往外找到第一個不透明的', () => {
    expect(surfaceBehind(nest('rgb(1, 2, 3)', 'rgb(250, 250, 250)'))).toBe('rgb(250, 250, 250)')
    expect(surfaceBehind(nest('rgb(1, 2, 3)', 'rgb(20, 30, 40)', '', 'transparent'))).toBe('rgb(20, 30, 40)')
  })

  it('路上半透明的疊上去，回傳一個不透明的顏色：固定的欄位要蓋得住捲過去的內容', () => {
    expect(surfaceBehind(nest('rgb(0, 0, 0)', 'rgba(255, 255, 255, 0.5)', ''))).toBe('rgb(128, 128, 128)')
    // 兩層：先疊外面的，再疊裡面的
    expect(surfaceBehind(nest('rgb(0, 0, 0)', 'rgba(255, 255, 255, 0.5)', 'rgba(255, 0, 0, 0.5)'))).toBe('rgb(192, 64, 64)')
  })

  it('一路都沒有底色：用預設的卡片底色', () => {
    expect(surfaceBehind(nest('', ''))).toBe('rgb(var(--t-surface-primary))')
    expect(surfaceBehind(nest(''), 'red')).toBe('red')
  })
})
