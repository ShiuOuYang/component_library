import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptChartFrame from '@/components/library/charts/ChptChartFrame.vue'
import { holdLayout, whenSettled } from '@/components/library/charts/composables/dragHold'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { pointer } from './plotMouse'
import { CHART_SAMPLES } from './samples'

describe('拖曳中先不調整大小', () => {
  it('沒有在拖曳就馬上做；拖曳中的等放開才做，同一件只做一次', () => {
    const job = vi.fn()
    const other = vi.fn()
    whenSettled(job)
    expect(job).toHaveBeenCalledTimes(1)
    const release = holdLayout()
    whenSettled(job)
    whenSettled(other)
    whenSettled(job)
    expect(job).toHaveBeenCalledTimes(1)
    release()
    expect(job).toHaveBeenCalledTimes(2)
    expect(other).toHaveBeenCalledTimes(1)
    whenSettled(job)
    expect(job).toHaveBeenCalledTimes(3)
  })

  it('兩根手指各拖一張圖：都放開才做；同一個重複放開不算兩次', () => {
    const job = vi.fn()
    const first = holdLayout()
    const second = holdLayout()
    whenSettled(job)
    first()
    first()
    expect(job).not.toHaveBeenCalled()
    second()
    expect(job).toHaveBeenCalledTimes(1)
  })
})

describe('固定高度的外框裡拖曳', () => {
  let layout: FakeLayout
  let wrapper: VueWrapper | null = null
  beforeEach(() => {
    layout = installFakeLayout()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const plot = () => document.querySelector('.candlestick-chart svg')!
  const height = () => Number(plot().getAttribute('height'))
  /** jsdom 沒有版面：文字換行多出來的高度要自己給 */
  const wrapRow = (px: number) => (document.querySelector<HTMLElement>('[data-range]')!.style.height = `${px}px`)

  /** 拖曳選範圍，圖下方那一行變長、換成兩行 */
  async function dragRange() {
    const { component, props } = CHART_SAMPLES.find((s) => s.name === 'CandlestickChart')!
    layout.setBody(420)
    wrapper = mount(ChptChartFrame, {
      props: { title: '圖', height: '20rem' },
      slots: { default: () => h(component, { ...props, rangeSelectable: true, autoResize: true }) },
      attachTo: document.body,
    })
    await layout.frames()
    const before = height()
    pointer(plot(), 'pointerdown', 150, 100)
    pointer(window, 'pointermove', 700, 100)
    wrapRow(24)
    await layout.frames(3)
    return before
  }

  it('下方多出一行，圖要等放開才縮：比例尺不會在手指底下換掉', async () => {
    const before = await dragRange()
    expect(document.querySelector('[data-range-band]'), '正在拖').not.toBeNull()
    expect(height()).toBe(before)
    pointer(window, 'pointerup', 700, 100)
    await layout.frames(3)
    expect(height()).toBe(before - 24)
  })

  it('沒放開就中斷（變成捲動頁面、沒收到放開的事件、圖被拿掉）：之後照常調整', async () => {
    const before = await dragRange()
    pointer(window, 'pointercancel', 700, 100)
    await layout.frames(3)
    expect(height()).toBe(before - 24)
    wrapRow(40)
    await layout.frames(3)
    expect(height()).toBe(before - 40)

    const job = vi.fn()
    pointer(plot(), 'pointerdown', 150, 100)
    pointer(window, 'pointermove', 700, 100)
    // 在別的視窗放開，滑鼠再回來
    pointer(window, 'pointermove', 600, 100, { buttons: 0 })
    whenSettled(job)
    expect(job).toHaveBeenCalledTimes(1)

    pointer(plot(), 'pointerdown', 150, 100)
    pointer(window, 'pointermove', 700, 100)
    wrapper!.unmount()
    whenSettled(job)
    expect(job).toHaveBeenCalledTimes(2)
  })
})
