import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useTouchHover } from '@/components/library/charts/composables/useTouchHover'
import { centre, cursor, kindOf, look, tips } from './hoverSpots'
import { cleanUp, firstDiff, grow, less, refresh, rotate, same, show, swap } from './liveData'
import { clearUnder, mouse, pointer, setUnder, tap } from './plotMouse'

/**
 * 滑鼠停在圖上沒動，看板抓回新的資料：提示框說明的是游標底下現在的那一個
 *
 * 圖形各自收 mouseenter 的圖，底下換了東西時瀏覽器會自己補送；用位置算的圖收的是 mousemove，瀏覽器不會補送。
 */

afterEach(() => {
  clearUnder()
  cleanUp()
})

/** 滑鼠移過來停著（沒按著鍵） */
function mover() {
  const move = cursor()
  return async (target: Element, at: [number, number]) => {
    pointer(target, 'pointerover', ...at, { buttons: 0 })
    pointer(target, 'pointermove', ...at, { buttons: 0 })
    await move(target, at)
    setUnder(target)
  }
}

describe('更新之後的畫面，跟滑鼠在原地再動一下一樣', () => {
  /** 同一種元素裡，現在畫在游標底下的那一個（每根長條各有一塊的，順序變了就不是原來那一塊） */
  const under = (el: Element, kind: string, [x, y]: [number, number]) => {
    const far = (e: Element) => Math.hypot(centre(e)[0] - x, centre(e)[1] - y)
    return [...el.querySelectorAll('*')].filter((e) => kindOf(e) === kind).sort((a, b) => far(a) - far(b))[0]
  }
  /** 用游標位置算指到哪一個的圖 */
  const BY_POSITION = [
    'BlandAltmanChart', 'ContourPlot', 'ControlChart', 'CumulativeFlowChart', 'DualAxisComboChart', 'EcdfChart', 'EnterpriseHeatmap', 'EnterprisePareto', 'EventDropChart',
    'EwmaCusumChart', 'FanChart', 'HexbinChart', 'HorizonChart', 'MarginalScatterChart', 'ParallelCoordinatesChart', 'ParetoChart', 'ReliabilityGrowthChart', 'RidgelineChart',
    'ScatterChart', 'ScatterMatrixChart', 'SparklineChart', 'StackedAreaChart', 'StateTimeline', 'SurvivalChart', 'TimeSeriesChart', 'WaferMap',
  ]
  it.each(BY_POSITION)('%s', async (name) => {
    const { el, spots } = await show(name, { props: {} })
    const moveTo = mover()
    let n = 0
    for (const { target, at } of spots) {
      if (!target.isConnected) continue
      await refresh(name, same)
      await moveTo(target, at)
      if (!tips(el).length) continue
      n++
      const kind = kindOf(target)
      for (const [label, change] of Object.entries({ 順序換了: rotate, 少一筆: less, 名次對調: swap, 數值變大: grow })) {
        setUnder(() => under(el, kind, at))
        await refresh(name, change)
        const now = look(el)
        mouse(under(el, kind, at), 'mousemove', ...at)
        await flushPromises()
        expect.soft(firstDiff(now, look(el)), label).toBe('')
      }
    }
    expect(n).toBeGreaterThan(0)
  })
})

describe('用位置算的圖都有交代資料是哪個 prop', () => {
  const dir = 'src/components/library/charts/'
  const byPosition = readdirSync(dir)
    .filter((f) => f.endsWith('.vue'))
    .map((f) => ({ name: f, code: readFileSync(dir + f, 'utf8') }))
    // 只收 mousemove、不收 mouseenter 的元素：瀏覽器不會自己補送
    .filter(({ code }) => [...code.split('<script')[0].matchAll(/<[\w-]+(?:[^<>"]|"[^"]*")*>/g)].some(([tag]) => tag.includes('@mousemove=') && !tag.includes('@mouseenter=')))
  it('找得到', () => expect(byPosition.length).toBeGreaterThan(20))
  it.each(byPosition)('$name', ({ name, code }) => {
    // 分面把事件交給裡面的 DualAxisComboChart
    if (name === 'FacetedChart.vue') expect(code).toContain('<DualAxisComboChart')
    else expect(code.split('useTouchHover(')[1]).toMatch(/^[^]*?\bdata: \(\) => /)
  })
})

describe('useTouchHover', () => {
  const clear = vi.fn()
  let settle: number | undefined
  /** 每 100px 一格；提示寫著游標那一格的名稱 */
  const Plot = defineComponent({
    props: { items: { type: Array<string>, required: true } },
    emits: ['hover'],
    setup(props, { emit }) {
      const root = ref<HTMLElement | null>(null)
      const tip = ref('')
      const close = () => {
        clear()
        tip.value = ''
      }
      useTouchHover(root, { clear: close, data: () => props.items, settle: () => settle ?? 0 })
      const onMousemove = (e: MouseEvent) => {
        tip.value = props.items[Math.floor(e.clientX / 100)] ?? ''
        emit('hover', tip.value)
      }
      return () => h('div', { ref: root }, [h('svg', { onMousemove, onMouseleave: close }), h('p', tip.value)])
    },
  })
  let w: VueWrapper
  let svg: Element
  let outside: Element
  let moveTo: ReturnType<typeof mover>
  const tip = () => w.find('p').text()
  const update = async (items: string[]) => {
    await w.setProps({ items })
    await flushPromises()
  }
  beforeEach(async () => {
    settle = undefined
    w = mount(Plot, { props: { items: ['甲', '乙'] }, attachTo: document.body })
    await nextTick()
    svg = w.find('svg').element
    outside = document.body.appendChild(document.createElement('p'))
    moveTo = mover()
    await moveTo(svg, [50, 10])
    clear.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
    w.unmount()
  })

  it('滑鼠停著、資料換了：說明的是游標底下現在的那一個', async () => {
    expect(tip()).toBe('甲')
    await update(['丙', '甲', '乙'])
    expect(tip()).toBe('丙')
    // 底下沒有東西了
    await update([])
    expect(tip()).toBe('')
  })

  it('滑鼠不在圖上、被別的東西蓋住：不送', async () => {
    const hovers = () => w.emitted('hover')!.length
    setUnder(outside)
    await update(['丙', '甲'])
    expect(tip()).toBe('甲')
    pointer(w.element, 'pointerleave', 50, 10, { bubbles: false })
    setUnder(svg)
    await update(['丁', '甲'])
    expect(tip()).toBe('甲')
    expect(hovers()).toBe(1)
  })

  it('鍵盤、手指打開的：不管滑鼠停在哪裡，由圖自己跟著同一項', async () => {
    svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await update(['丙', '甲'])
    expect(tip()).toBe('甲')
    await tap(svg, 150, 10)
    expect(tip()).toBe('甲')
    await update(['丁', '戊'])
    expect(tip()).toBe('甲')
  })

  it('按著鍵拖曳時不送；放開後再更新才算', async () => {
    pointer(svg, 'pointerdown', 50, 10)
    await update(['丙', '甲'])
    expect(tip()).toBe('甲')
    pointer(svg, 'pointerup', 50, 10)
    await update(['丁', '甲'])
    expect(tip()).toBe('丁')
  })

  it('外面每收到一次 hover 就重新給一份陣列：不會停不下來', async () => {
    let n = 0
    await w.setProps({
      onHover: () => {
        n++
        void w.setProps({ items: ['甲', '乙'] })
      },
    })
    mouse(svg, 'mousemove', 50, 10)
    for (let i = 0; i < 5; i++) await flushPromises()
    // 滑鼠動一次；因為給了新的陣列，再補送一次
    expect(n).toBe(2)
  })

  it('圖形動完才到新的位置：動完再算一次；又有新的資料時從頭等', async () => {
    vi.useFakeTimers()
    settle = 300
    const hovers = w.emitted('hover')!
    const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)
    await w.setProps({ items: ['丙'] })
    await wait(200)
    expect(hovers).toHaveLength(2)
    await w.setProps({ items: ['丁'] })
    await wait(200)
    // 換成丁的那一次；丙的那一次不等了
    expect(hovers).toHaveLength(3)
    await wait(200)
    expect(hovers).toHaveLength(4)
    await wait(1000)
    expect(hovers).toHaveLength(4)
    // 卸載後不再送
    await w.setProps({ items: ['戊'] })
    await wait(0)
    expect(hovers).toHaveLength(5)
    w.unmount()
    await wait(1000)
    expect(hovers).toHaveLength(5)
  })

  it('整張圖移到別的位置，滑鼠已經在外面：瀏覽器不送 mouseleave，也收起來', async () => {
    pointer(outside, 'pointerover', 50, 10, { buttons: 0 })
    expect(tip()).toBe('甲')
    await vi.waitFor(() => expect(tip()).toBe(''))
    expect(clear).toHaveBeenCalledTimes(1)
  })

  it('一般的移開：只收一次；移開的是圖裡面的元素、手指碰到外面時不算', async () => {
    pointer(w.find('p').element, 'pointerover', 60, 10, { buttons: 0 })
    pointer(outside, 'pointerover', 50, 10, { pointerType: 'touch' })
    await new Promise((r) => setTimeout(r, 5))
    expect(clear).not.toHaveBeenCalled()
    // 瀏覽器的順序：先進到外面的元素，再離開圖
    pointer(outside, 'pointerover', 50, 10, { buttons: 0 })
    pointer(w.element, 'pointerleave', 50, 10, { bubbles: false, buttons: 0 })
    mouse(svg, 'mouseleave', 50, 10, { bubbles: false })
    await new Promise((r) => setTimeout(r, 5))
    expect(clear).toHaveBeenCalledTimes(1)
  })
})
