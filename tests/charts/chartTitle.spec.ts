import { describe, expect, it } from 'vitest'
import { placeTitle } from '@/components/library/charts/utils/chartTitle'
import { estimateTextWidth } from '@/components/library/charts/utils/chartText'

/** 18px 的中文字，一個約 18px 寬 */
const NAME = '各站每週良率統計'
const margin = { top: 60, right: 20, bottom: 40, left: 60 }

describe('placeTitle', () => {
  it('在繪圖區上方置中；沒有標題時不畫', () => {
    expect(placeTitle(NAME, 600, margin, 0)).toEqual({ title: { text: NAME, full: null, x: 260, y: -30, anchor: 'middle' }, boxTop: 8, wrapped: false })
    expect(placeTitle('', 600, margin, 200)).toEqual({ title: null, boxTop: 8, wrapped: false })
  })

  it('右上角的東西沒蓋到時不動', () => {
    expect(placeTitle(NAME, 600, margin, 100).title).toMatchObject({ anchor: 'middle', x: 260 })
  })

  it('會蓋到時讓到左邊，靠著圖的左緣', () => {
    const { title, boxTop, wrapped } = placeTitle(NAME, 600, margin, 300)
    expect(wrapped).toBe(false)
    expect(title).toEqual({ text: NAME, full: null, x: 8 - margin.left, y: -30, anchor: 'start' })
    expect(boxTop).toBe(8)
  })

  it('左邊放不下整個標題時排成兩行：標題在上、右上角的東西往下移，互不重疊', () => {
    const { title, boxTop, wrapped } = placeTitle(NAME, 343, margin, 240)
    expect(wrapped).toBe(true)
    expect(title).toMatchObject({ text: NAME, full: null, anchor: 'middle' })
    // 標題的基線 + 字尾（約 4px）要在第二行上面，第二行（26px 高）不能壓到繪圖區
    expect(margin.top + title!.y + 4).toBeLessThanOrEqual(boxTop)
    expect(boxTop + 26).toBeLessThanOrEqual(margin.top)
  })

  it('上方不夠放兩行時，標題截短並保留完整的文字；剩不到 40px 就不畫', () => {
    const low = { ...margin, top: 40 }
    const { title, boxTop, wrapped } = placeTitle(NAME, 343, low, 200)
    expect(wrapped).toBe(false)
    expect(boxTop).toBe(8)
    expect(title).toMatchObject({ anchor: 'start', full: NAME })
    expect(title!.text).toMatch(/…$/)
    expect(estimateTextWidth(title!.text, 18)).toBeLessThanOrEqual(343 - 200 - 24)
    expect(placeTitle(NAME, 343, low, 290).title).toBeNull()
  })

  it('留白很大、標題離頂端夠遠時本來就不重疊，不必讓', () => {
    expect(placeTitle(NAME, 343, { ...margin, top: 100 }, 240).title).toMatchObject({ anchor: 'middle', y: -30 })
  })
})
