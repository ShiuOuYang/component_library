import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { dragOf, DRAGS } from './dragSpots'
import { look } from './hoverSpots'
import { cleanUp, empty, firstDiff, refresh, same, sameLook, show } from './liveData'
import { dragOn, mouse, pointer } from './plotMouse'

/** 看板抓回新的資料時，正在看的範圍、框起來的、拖到一半的都不能跳掉 */

afterEach(cleanUp)

/** 用滾輪、框選放大的：[說明, 圖, 在哪裡, 怎麼放大, 要打開的功能] */
type Zoom = [label: string, name: string, on: string, by: 'wheel' | [number, number], props?: Record<string, unknown>]
const ZOOMS: Zoom[] = [
  ['框選', 'DualAxisComboChart', '.brush-layer .overlay', [200, 0]],
  ['滾輪', 'DualAxisComboChart', 'svg', 'wheel', { enableWheelZoom: true }],
  ['框選', 'EnterpriseHeatmap', '.brush-layer .overlay', [150, 0]],
  ['框選', 'FacetedChart', '.brush-layer .overlay', [200, 0]],
  ['滾輪', 'GanttChart', '.gantt-plot', 'wheel'],
  ['框選', 'GridFacetChart', '.brush-layer .overlay', [100, 0]],
  ['滾輪', 'NetworkGraph', 'svg', 'wheel'],
  ['滾輪', 'StateTimeline', '.stl-svg', 'wheel'],
  ['滾輪', 'StatusScatterMap', '.ssm-surface', 'wheel'],
]
async function zoomIn(el: Element, on: string, by: Zoom[3]): Promise<void> {
  const target = el.querySelector(on)!
  if (by === 'wheel') {
    target.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 200, clientY: 100, deltaY: -300, ctrlKey: true }))
    // 有的圖把滾輪併到下一個畫面才算
    await new Promise((done) => requestAnimationFrame(done))
  } else await dragOn(target, [80, 20], [80 + by[0], 20 + by[1]])
  await flushPromises()
}

/** 分面圖清空時每一格都收掉了，重畫後範圍外的長條留在 DOM 裡（被裁掉、看不到）：只比 X 軸的刻度 */
const BY_TICKS = ['FacetedChart', 'GridFacetChart']
const ticks = (el: Element) => [...el.querySelectorAll('.x-axis')].map((axis) => [...axis.querySelectorAll('.tick text')].map((t) => t.textContent).join(' ')).join(' / ')

async function refreshed(el: Element, name: string): Promise<void> {
  const before = look(el)
  const range = ticks(el)
  await refresh(name, same)
  sameLook(el, before, '更新')
  await refresh(name, empty)
  await refresh(name, same)
  if (BY_TICKS.includes(name)) expect(ticks(el), '先清空再填回來').toBe(range)
  else sameLook(el, before, '先清空再填回來')
}

describe('放大之後更新：還是看著同一段', () => {
  it.each(ZOOMS)('%s：%s', async (_label, name, on, by, props = {}) => {
    const { el } = await show(name, { props })
    const whole = look(el)
    await zoomIn(el, on, by)
    expect(look(el) === whole, '真的有放大').toBe(false)
    await refreshed(el, name)
  })
})

describe('拖出來的範圍、框起來的：更新後還在', () => {
  it.each(DRAGS)('%s：%s', async (...drag) => {
    const [, name, , , props = {}] = drag
    const { el } = await show(name, { props })
    const { target, from, to } = dragOf(el, drag)
    pointer(target, 'pointerdown', ...from)
    pointer(window, 'pointermove', ...to)
    await flushPromises()
    pointer(window, 'pointerup', ...to)
    mouse(target, 'click', ...to)
    await flushPromises()
    await refreshed(el, name)
  })
})

describe('拖到一半剛好更新：接著拖，結果跟沒有更新一樣', () => {
  /** 裁切範圍的編號每次掛載都不一樣 */
  const plain = (el: Element) => look(el).replace(/clip-[\w-]+/g, 'clip')

  it.each(DRAGS)('%s：%s', async (...drag) => {
    const [, name, , , props = {}] = drag
    /** 拖到一半時要不要更新；回傳拖著的時候與放開之後的畫面 */
    const run = async (live: boolean): Promise<[string, string]> => {
      const { el } = await show(name, { props })
      const { target, from, to } = dragOf(el, drag)
      const half: [number, number] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
      pointer(target, 'pointerdown', ...from)
      pointer(window, 'pointermove', ...half)
      await flushPromises()
      if (live) {
        const before = look(el)
        await refresh(name, same)
        sameLook(el, before, '拖到一半')
      }
      pointer(window, 'pointermove', ...to)
      await flushPromises()
      const held = plain(el)
      pointer(window, 'pointerup', ...to)
      mouse(target, 'click', ...to)
      await flushPromises()
      return [held, plain(el)]
    }
    const [held, done] = await run(false)
    const [heldLive, doneLive] = await run(true)
    expect(firstDiff(held, heldLive), '拖著的時候').toBe('')
    expect(firstDiff(done, doneLive), '放開之後').toBe('')
  })
})
