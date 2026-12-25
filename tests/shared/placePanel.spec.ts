import { describe, expect, it } from 'vitest'
import { placePanel, shiftIntoView, sideOf } from '@/components/library/shared/placePanel'

const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height })
const view = box(0, 0, 800, 600)
/** 觸發元素 100×32；面板 200 寬，CSS 擺在下方 4px */
const below = (top: number, height: number, left = 100, width = 200) => ({ anchor: box(left, top, 100, 32), panel: box(left, top + 36, width, height), view })

describe('shiftIntoView：超出畫面多少就移回多少', () => {
  it('在畫面裡不動；超出右邊往左移、超出左邊往右移，離邊緣 8px', () => {
    expect(shiftIntoView(100, 300, 360)).toBe(0)
    expect(shiftIntoView(200, 400, 360)).toBe(-48)
    expect(shiftIntoView(-30, 170, 360)).toBe(38)
    // 剛好貼著邊緣還看得到
    expect(shiftIntoView(0, 360, 360)).toBe(0)
  })

  it('比畫面還寬：靠左，看得到開頭', () => {
    expect(shiftIntoView(20, 520, 360)).toBe(-12)
    expect(shiftIntoView(-100, 400, 360)).toBe(108)
  })

  it('離邊緣多遠可以自己給', () => {
    expect(shiftIntoView(200, 400, 360, 0)).toBe(-40)
  })
})

describe('sideOf：CSS 把面板擺在哪一邊', () => {
  const anchor = box(100, 100, 100, 32)
  it('上下左右；差一兩個像素（框線、小數）也算', () => {
    expect(sideOf(anchor, box(100, 136, 200, 80))).toBe('below')
    expect(sideOf(anchor, box(100, 131, 200, 80))).toBe('below')
    expect(sideOf(anchor, box(100, 16, 200, 80))).toBe('above')
    expect(sideOf(anchor, box(204, 100, 200, 80))).toBe('right')
    expect(sideOf(anchor, box(-104, 100, 200, 80))).toBe('left')
  })

  it('疊在一起的沒有', () => {
    expect(sideOf(anchor, box(110, 110, 200, 80))).toBeNull()
  })
})

describe('placePanel：放得下就照 CSS，放不下換到對面', () => {
  it('放得下：照 CSS 的位置', () => {
    expect(placePanel(below(200, 160))).toEqual({ side: 'below', left: 100, from: 100, y: 236, room: 356 })
  })

  it('下面放不下、上面放得下：放到上面，隔一樣遠', () => {
    // y 是下緣：縮矮、變高時貼著觸發元素的那一邊不動
    expect(placePanel(below(500, 160))).toMatchObject({ side: 'above', y: 496, room: 488 })
  })

  it('CSS 寫在上面的反過來', () => {
    const anchor = box(100, 60, 100, 32)
    expect(placePanel({ anchor, panel: box(100, -104, 200, 160), view })).toMatchObject({ side: 'below', y: 96, room: 496 })
  })

  it('兩邊都放不下：放大得多的那一邊，縮到剩下的高度；差不多大就不換', () => {
    expect(placePanel(below(400, 500))).toMatchObject({ side: 'above', room: 388 })
    // 下面 256、上面 288：只多一點，不換
    expect(placePanel(below(300, 500))).toMatchObject({ side: 'below', room: 256 })
  })

  it('已經打開的：還有 128px 就留在原來那一邊，打字、載入資料時不會跳來跳去', () => {
    const input = below(420, 300)
    expect(placePanel(input).side).toBe('above')
    expect(placePanel({ ...input, side: 'below' })).toMatchObject({ side: 'below', room: 136 })
    expect(placePanel({ ...below(440, 300), side: 'below' }).side).toBe('above')
    // 換過去之後，原來那邊又放得下也不換回來
    expect(placePanel({ ...below(300, 100), side: 'above' })).toMatchObject({ side: 'above', y: 296 })
  })

  it('左右超出就往回移；`from` 是還沒移的位置', () => {
    expect(placePanel(below(100, 100, 700))).toMatchObject({ left: 592, from: 700 })
    expect(placePanel(below(100, 100, -50))).toMatchObject({ left: 8, from: -50 })
    expect(placePanel(below(100, 100, 100, 900))).toMatchObject({ left: 8, from: 100 })
  })

  it('子選單：右邊放不下換左邊', () => {
    const right = (left: number) => ({ anchor: box(left, 100, 160, 32), panel: box(left + 164, 100, 200, 120), view })
    expect(placePanel(right(100))).toEqual({ side: 'right', left: 264, from: 264, y: 100, room: 584 })
    expect(placePanel(right(600))).toMatchObject({ side: 'left', left: 396, y: 100 })
    // 靠近下緣：往上移到整塊看得到
    const low = { anchor: box(100, 540, 160, 32), panel: box(264, 540, 200, 120), view }
    expect(placePanel(low)).toMatchObject({ side: 'right', y: 472 })
  })

  it('子選單：手機上左右都放不下，改放下面', () => {
    const phone = box(0, 0, 360, 600)
    const input = { anchor: box(80, 100, 200, 32), panel: box(284, 100, 200, 120), view: phone }
    expect(placePanel(input)).toMatchObject({ side: 'below', left: 80, y: 136 })
    // 之後就留在下面，不會每次重算又跳回右邊
    expect(placePanel({ ...input, side: 'below' })).toMatchObject({ side: 'below' })
  })

  it('疊在觸發元素上的（自己寫的位置）：整塊留在畫面裡', () => {
    const over = (top: number) => ({ anchor: box(100, top, 200, 40), panel: box(120, top + 10, 160, 100), view })
    expect(placePanel(over(100))).toMatchObject({ side: null, left: 120, y: 110 })
    expect(placePanel(over(540))).toMatchObject({ side: null, y: 492 })
  })

  it('觸發元素捲到畫面外了：跟著它走，不要留在畫面邊緣', () => {
    expect(placePanel(below(-200, 160))).toMatchObject({ y: -164 })
    const over = { anchor: box(100, -200, 200, 40), panel: box(120, -190, 160, 100), view }
    expect(placePanel(over)).toMatchObject({ y: -190 })
  })

  it('上下都只剩一點點（橫拿手機打字）：寧可蓋住觸發元素，也留兩列高', () => {
    const cramped = box(0, 0, 640, 100)
    expect(placePanel({ ...below(30, 160), view: cramped })).toMatchObject({ side: 'below', y: 28, room: 64 })
    // 在上面的，y 是下緣
    expect(placePanel({ ...below(60, 160), view: cramped, side: 'above' })).toMatchObject({ side: 'above', y: 72, room: 64 })
  })

  it('看得到的範圍不是從 0 開始（鍵盤打開後畫面往下移了）', () => {
    const panned = { ...view, top: 200, bottom: 500 }
    expect(placePanel({ ...below(440, 160), view: panned })).toMatchObject({ side: 'above', y: 436, room: 228 })
  })
})
