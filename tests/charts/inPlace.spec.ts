import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, ref, type Ref } from 'vue'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { forgetLook, look, reduceMotion } from './hoverSpots'
import { firstDiff, grow, NAMES, same } from './liveData'
import { CHART_SAMPLES } from './samples'

/**
 * 資料放在 ref 裡、直接改其中幾個值（rows.value[3].y = 5），畫面要跟「一開始就是新的資料」一樣。
 * 圖裡為了快把資料先抄一份、或繞過響應式代理時，很容易就不會跟著變
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = Record<string, any>

/** 這幾張為了上萬筆刻意不看每一筆裡面的欄位，只看有沒有多、少、換一個新的陣列（BestPractices 的「資料很多時」有寫） */
const ROWS_ONLY = ['DualAxisComboChart', 'FacetedChart', 'GanttChart', 'GridFacetChart', 'StatusScatterMap']
/** GaugeChart 只有一個數字，沒有資料陣列；NetworkGraph 的位置接著上次的排，跟新掛載的不一樣，另外測 */
const NO_FRESH = ['GaugeChart', 'NetworkGraph']

const HOUR = 3_600_000
/** 每個數值等比放大看不出不同的（名次、比例、時間、狀態）：改一個看得出來的 */
const EDIT: Record<string, (p: Data) => void> = {
  AttributeAgreementChart: (p) => (p.data[0].rating = 'NG'),
  BumpChart: (p) => (p.series[0].values[0] = 1),
  CorrelationMatrix: (p) => (p.data[0].b = 500),
  DivergingBarChart: (p) => (p.data[0].counts[0] = 90),
  EventDropChart: (p) => (p.data[0].at += HOUR),
  LineBalanceChart: (p) => (p.elements[0].time = 60),
  ReliabilityQuadrantChart: (p) => (p.events[0].end += HOUR),
  StateTimeline: (p) => (p.data[0].state = 'idle'),
  SurvivalChart: (p) => (p.data[0].t = 40),
  TernaryChart: (p) => (p.data[0].run = 10),
  UpSetChart: (p) => p.items[0].sets.push('偏移'),
  WaferMap: (p) => (p.data[0].bin = 3),
}

let layout: FakeLayout
beforeEach(() => {
  layout = installFakeLayout()
  layout.setBody(400)
  reduceMotion()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-02T12:00:00Z') })
})
afterEach(() => {
  forgetLook()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

const isObject = (v: unknown): v is Data => !!v && typeof v === 'object' && !(v instanceof Date)
/** 把 next 不一樣的數值寫進原本的物件，物件與陣列都不換新的 */
function write(target: Data, next: Data): void {
  for (const [k, v] of Object.entries(next)) {
    if (isObject(v)) write(target[k], v)
    else if (typeof v === 'number') target[k] = v
  }
}
/** 改資料裡面的值；直接給的數字（規格、寬度）不動，那本來就會重畫 */
function change(name: string, props: Data): void {
  if (EDIT[name]) return void EDIT[name](props)
  for (const [k, v] of Object.entries(props)) if (isObject(v)) write(v, grow(same(v), k) as Data)
}
const sampleOf = (name: string) => CHART_SAMPLES.find((s) => s.name === name)!

async function shown(name: string, start: Data, edit?: (props: Data) => void): Promise<string> {
  const { component } = sampleOf(name)
  const props: Record<string, Ref> = Object.fromEntries(Object.entries(start).map(([k, v]) => [k, ref(v)]))
  const now = () => Object.fromEntries(Object.entries(props).map(([k, v]) => [k, v.value]))
  if ('animationDuration' in (component as unknown as { props: Data }).props) props.animationDuration = ref(0)
  const wrapper = mount({ render: () => h('section', h(component as never, now())) }, { attachTo: document.body })
  const settle = async () => {
    await flushPromises()
    await layout.frames(3)
  }
  await settle()
  if (edit) {
    edit(now())
    await settle()
  }
  const html = look(wrapper.element)
  forgetLook()
  wrapper.unmount()
  return html
}

/** 改了之後的畫面，跟一開始就是那樣的一樣 */
async function sameAsFresh(name: string, edit: (props: Data) => void): Promise<void> {
  const start = () => same(sampleOf(name).props) as Data
  const next = start()
  edit(next)
  const fresh = await shown(name, next)
  expect(fresh, '改了之後畫面要不一樣，不然什麼都沒驗到').not.toBe(await shown(name, start()))
  expect(firstDiff(fresh, await shown(name, start(), edit))).toBe('')
}

describe('直接改某一筆裡面的值', () => {
  it.each(NAMES.filter((n) => ![...ROWS_ONLY, ...NO_FRESH].includes(n)))('%s', (name) => sameAsFresh(name, (props) => change(name, props)))

  it('CapabilityHistogram：每一筆是物件', async () => {
    const rows = (sampleOf('CapabilityHistogram').props.data as number[]).map((value) => ({ value }))
    const at = (data: unknown, edit?: (p: Data) => void) => shown('CapabilityHistogram', { ...sampleOf('CapabilityHistogram').props, data: same(data) }, edit)
    const moved = rows.map((r, i) => (i ? r : { value: r.value + 1 }))
    expect(firstDiff(await at(moved), await at(rows, (p) => (p.data[0].value += 1)))).toBe('')
  })

  it('NetworkGraph：改節點的名稱', async () => {
    const html = await shown('NetworkGraph', same(sampleOf('NetworkGraph').props) as Data, (p) => (p.nodes[0].label = '冰水機'))
    expect(html).toContain('冰水機')
    expect(html).not.toContain('空壓機')
  })
})

describe('直接加一筆、拿掉一筆', () => {
  /** 一筆一筆的資料放在哪個 prop；沒列的是 data */
  const LIST: Record<string, (p: Data) => Data[]> = {
    DualAxisComboChart: (p) => p.layers[0].data,
    FacetedChart: (p) => p.facets[0].layers[0].data,
    GridFacetChart: (p) => p.data[0].layers[0].data,
  }
  it.each(ROWS_ONLY)('%s', async (name) => {
    const list = LIST[name] ?? ((p: Data) => p.data)
    await sameAsFresh(name, (p) => list(p).pop())
    await sameAsFresh(name, (p) => list(p).unshift(list(p).pop()!, same(list(p)[0]) as Data))
  })
})
