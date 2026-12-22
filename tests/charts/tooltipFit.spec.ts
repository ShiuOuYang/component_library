import { describe, expect, it } from 'vitest'
import { fitTooltip, isFar, isMisplaced, TIP_GAP, type TipArea, type TipPointer, type TooltipFitInput } from '@/components/library/charts/utils/tooltipFit'

const area = (left: number, top: number, right: number, bottom: number): TipArea => ({ left, top, right, bottom })
const dot = (x: number, y: number): TipArea => area(x, y, x, y)
const at = (x: number, y: number, extra: Partial<TipPointer> = {}): TipPointer => ({ x, y, touch: false, follow: true, ...extra })
const finger = (x: number, y: number) => at(x, y, { touch: true })

const CHART = area(0, 0, 400, 300)
const SCREEN = area(-200, -200, 800, 600)

/** 120 × 60 的提示框 */
function fit(anchor: TipArea, extra: Partial<TooltipFitInput> = {}) {
  const spot = fitTooltip({ width: 120, height: 60, anchor, pointer: null, areas: [CHART, SCREEN], ...extra })
  const { width = 120, height = 60 } = extra
  return { ...spot, right: spot.left + width, bottom: spot.top + height }
}
const covers = (a: TipArea, b: TipArea) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

describe('fitTooltip：滑鼠與鍵盤', () => {
  it('放在標記的右下；右邊放不下換左邊，下面放不下就往上', () => {
    expect(fit(dot(100, 100))).toMatchObject({ left: 112, top: 112, fits: true })
    expect(fit(dot(350, 100))).toMatchObject({ right: 338, top: 112 })
    expect(fit(dot(100, 280))).toMatchObject({ left: 112, bottom: 268 })
    expect(fit(dot(350, 280))).toMatchObject({ right: 338, bottom: 268 })
  })

  it('照實際大小判斷：同一個地方，小的放右邊，大的才換邊', () => {
    expect(fit(dot(250, 100)).left).toBe(262)
    expect(fit(dot(250, 100), { width: 180 }).right).toBe(238)
  })

  it('標記有大小時放在它外面；上下都比圖高一點也不超出圖', () => {
    expect(fit(area(100, 80, 160, 120)).left).toBe(160 + TIP_GAP)
    const tall = fit(dot(100, 150), { height: 290 })
    expect(tall.top).toBeGreaterThanOrEqual(0)
    expect(tall.bottom).toBeLessThanOrEqual(300)
  })

  it('左右都放不下：放下方，再不行放上方；左右靠齊不超出', () => {
    const wide = area(60, 100, 340, 120)
    expect(fit(wide)).toMatchObject({ left: 212, top: 120 + TIP_GAP })
    expect(fit(area(60, 240, 340, 260))).toMatchObject({ bottom: 240 - TIP_GAP })
    expect(fit(area(200, 100, 390, 120), { width: 220 }).right).toBe(400)
  })

  it('不蓋到游標：游標在標記右邊時再往外推，推出圖就換一邊', () => {
    const pointer = at(118, 120)
    const spot = fit(dot(100, 100), { pointer })
    expect(spot.left).toBe(118 + TIP_GAP)
    expect(covers(spot, area(108, 110, 130, 140))).toBe(false)
    expect(fit(dot(262, 100), { pointer: at(272, 120) }).right).toBe(250)
  })

  it('圖裡放不下時用看得到的整個範圍；標記旁邊都不行就只避開游標', () => {
    const small = area(0, 0, 100, 40)
    expect(fit(dot(50, 20), { areas: [small, SCREEN] })).toMatchObject({ left: 62, top: 32, fits: true })
    // 標記把整個畫面占滿了
    const full = area(0, 0, 300, 200)
    const spot = fit(area(-20, -20, 320, 220), { areas: [full], pointer: at(150, 100, { follow: false }) })
    expect(spot.fits).toBe(true)
    expect(covers(spot, area(140, 90, 162, 120))).toBe(false)
  })

  it('標記很大、或標示的位置很遠：靠到游標附近', () => {
    const big = area(0, 0, 400, 300)
    expect(isFar(big, { x: 200, y: 150 })).toBe(true)
    expect(isFar(area(180, 140, 220, 160), { x: 200, y: 150 })).toBe(false)
    expect(fit(big, { pointer: at(120, 150) })).toMatchObject({ left: 120 + 56 + TIP_GAP })
    // 十字線標在圖的最上面，游標在下面
    const spot = fit(dot(120, 0), { pointer: at(120, 250) })
    expect(Math.abs(spot.bottom - 250)).toBeLessThan(80)
    // 不是在圖上指的（例如滑過表格的列）：照標記放
    expect(fit(dot(120, 0), { pointer: at(120, 250, { follow: false }) }).top).toBe(TIP_GAP)
  })

  it('left：先試左邊，左邊不行才右邊', () => {
    expect(fit(dot(200, 100), { prefer: 'left' }).right).toBe(188)
    expect(fit(dot(100, 100), { prefer: 'left' }).left).toBe(112)
  })

  it('放不下的差距在半個像素以內算放得下', () => {
    const exact = area(0, 0, 200.2, 100)
    expect(fitTooltip({ width: 200.6, height: 40, anchor: dot(100, 20), pointer: null, areas: [exact] }).fits).toBe(true)
    expect(fitTooltip({ width: 202, height: 40, anchor: dot(100, 20), pointer: null, areas: [exact] }).fits).toBe(false)
  })

  it('怎樣都放不下：貼著離游標遠的那一角，不超出左邊與上面', () => {
    const narrow = area(10, 10, 110, 100)
    expect(fit(dot(60, 90), { areas: [narrow], pointer: at(60, 90) })).toMatchObject({ left: 10, top: 10, fits: false })
    expect(fit(dot(60, 15), { areas: [narrow], pointer: at(60, 15) })).toMatchObject({ left: 10, bottom: 100, fits: false })
    // 比範圍還高：從上面開始，標題看得到
    expect(fit(dot(60, 15), { areas: [area(10, 10, 110, 50)] })).toMatchObject({ left: 10, top: 10, fits: false })
  })
})

describe('fitTooltip：手指', () => {
  it('放在上面，手才不會擋住；上面放不下才放旁邊、下面', () => {
    const spot = fit(dot(200, 200), { pointer: finger(200, 200) })
    expect(spot.bottom).toBeLessThanOrEqual(200 - 24)
    expect(spot.left + 60).toBe(200)
    const top = fit(dot(200, 20), { pointer: finger(200, 20), areas: [CHART] })
    expect(top.left).toBeGreaterThanOrEqual(224)
  })

  it('左右靠齊，不超出圖', () => {
    expect(fit(dot(10, 200), { pointer: finger(10, 200) }).left).toBe(0)
    expect(fit(dot(395, 200), { pointer: finger(395, 200) }).right).toBe(400)
  })

  it('圖的上面放不下、畫面上還有空間：就放到圖外面的上方', () => {
    expect(fit(dot(200, 20), { pointer: finger(200, 20) }).bottom).toBe(20 - 24)
  })
})

describe('fitTooltip：above（一整列、迷你圖）', () => {
  it('只放上方或下方，不放旁邊；高度照整列，不因為離游標遠就蓋進去', () => {
    const row = area(0, 100, 400, 260)
    const above = fit(row, { prefer: 'above', areas: [SCREEN], pointer: at(300, 250) })
    expect(above.bottom).toBe(100 - TIP_GAP)
    const below = fit(row, { prefer: 'above', areas: [area(-200, 90, 800, 600)], pointer: at(300, 250) })
    expect(below.top).toBe(260 + TIP_GAP)
  })
})

describe('isMisplaced：游標動了以後要不要換位置', () => {
  const box = area(200, 100, 320, 160)
  it('蓋到游標（連同箭頭）才換', () => {
    expect(isMisplaced(box, at(250, 130))).toBe(true)
    expect(isMisplaced(box, at(195, 130))).toBe(true)
    expect(isMisplaced(box, at(180, 130))).toBe(false)
  })
  it('手指擋住的範圍比較大', () => {
    expect(isMisplaced(box, at(250, 60))).toBe(false)
    expect(isMisplaced(box, finger(250, 60))).toBe(true)
  })
  it('離太遠了也換；不是在圖上指的不用', () => {
    expect(isMisplaced(box, at(100, 130))).toBe(true)
    expect(isMisplaced(box, at(100, 130, { follow: false }))).toBe(false)
  })
})
