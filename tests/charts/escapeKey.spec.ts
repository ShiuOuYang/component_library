import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountSample } from './mountSample'
import { CHART_SAMPLES } from './samples'

const NAMES = CHART_SAMPLES.map((s) => s.name)

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

/** 掛載並回傳根元素 */
async function show(name: string, extra: Record<string, unknown> = {}): Promise<HTMLElement> {
  wrapper = await mountSample(name, extra)
  return wrapper.element as HTMLElement
}

/** 方向鍵不會留下東西的圖表：直接給一個選取、篩選或放大的狀態 */
const DIRTY: Record<string, Record<string, unknown>> = {
  AbcXyzChart: { selected: 'AX' },
  CapabilitySummaryChart: { selected: '長度' },
  CorrelationMatrix: { focusField: 'a' },
  EnterpriseHeatmap: { selectable: true, selected: [{ x: 'A', y: 'P1' }] },
  FacetedChart: { syncBrush: true, readout: true, pinnable: true, pinned: 2 },
  GridFacetChart: { expanded: 'A-L1' },
  LineBalanceChart: { draggable: true },
  MarimekkoChart: { selected: '錫橋' },
  MetricTreeChart: { selected: 'qty' },
  OeeChart: { improvements: { breakdown: 0.5 } },
  ParallelCoordinatesChart: { brushes: { a: [50, 100] } },
  ReliabilityQuadrantChart: { selected: 'CRIT' },
  SparklineChart: { keyboard: true },
  StatusScatterMap: { selection: { x: [0, 100], y: [0, 100] } },
}
/** 要聚焦的地方（預設是第一個可以 Tab 到的） */
const SURFACE: Record<string, string> = { ReliabilityQuadrantChart: '[data-eq]', CorrelationMatrix: '[role=gridcell][tabindex="0"]', GridFacetChart: 'button' }
/** 平常沒有東西可以用 Esc 清掉：甘特圖只有拖曳中才有，雙軸圖與儀表沒有選取 */
const NOTHING_TO_CLEAR = ['DualAxisComboChart', 'GanttChart', 'GaugeChart']

describe('Esc：有東西可清才用掉，其餘放行給外面的對話框、放大檢視', () => {
  /** 按一次鍵；回傳有沒有被圖表用掉 */
  async function press(el: Element, key: string): Promise<boolean> {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    el.dispatchEvent(e)
    await flushPromises()
    return e.defaultPrevented
  }
  function surfaceOf(el: HTMLElement, name: string): HTMLElement | null {
    const sel = SURFACE[name] ?? '[tabindex="0"]'
    return el.matches(sel) ? el : el.querySelector<HTMLElement>(sel)
  }

  it.each(NAMES.filter((n) => n !== 'GaugeChart'))('%s：一開始沒有東西可清，不攔', async (name) => {
    const el = await show(name, name === 'SparklineChart' ? { keyboard: true } : {})
    const surface = surfaceOf(el, name)
    expect(surface, '有可以聚焦的地方').not.toBeNull()
    expect(await press(surface!, 'Escape')).toBe(false)
  })

  it.each(NAMES.filter((n) => !NOTHING_TO_CLEAR.includes(n)))('%s：有東西時用掉，清完就放行', async (name) => {
    const el = await show(name, DIRTY[name])
    const surface = surfaceOf(el, name)!
    const at = () => (document.activeElement && el.contains(document.activeElement) ? document.activeElement : surface.isConnected ? surface : (surfaceOf(el, name) ?? el))
    if (!DIRTY[name] || name === 'LineBalanceChart' || name === 'SparklineChart') for (const key of ['ArrowRight', 'ArrowDown', 'Enter']) await press(at(), key)

    const used: boolean[] = []
    for (let i = 0; i < 8; i++) used.push(await press(at(), 'Escape'))
    expect(used[0], '第一次：清掉東西').toBe(true)
    // 一層一層清；清完之後不能再攔
    const layers = used.indexOf(false)
    expect(layers, '最後放行').toBeGreaterThan(0)
    expect(used.slice(layers)).not.toContain(true)
  })
})
