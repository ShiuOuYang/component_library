import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { mountSample } from './mountSample'
import { CHART_SAMPLES } from './samples'

/**
 * 選取、範圍記的是「第幾筆」的圖：看板抓回新的資料後，要還是原本那一筆。
 * 每張圖都試三種：v-model 時跟著換位置、那一筆不在了就取消、外面只給固定值時照給的位置。
 */

type Rows = readonly unknown[]
interface Case {
  /** 一開始選的，和資料更新後應該變成的 */
  at: unknown
  now: unknown
  /** 選的那一筆不在了 */
  gone: unknown
  /** 資料在哪個 prop，更新後變成什麼、少了那一筆變成什麼 */
  data: string
  next: (rows: Rows) => Rows
  less: (rows: Rows) => Rows
  on?: Record<string, unknown>
}

/** 最舊的一筆出去，新的一筆進來 */
const roll = (fresh: unknown) => (rows: Rows) => [...rows.slice(1), fresh]
const turned = (rows: Rows) => [...rows].reverse()
const without = (...out: number[]) => (rows: Rows) => rows.filter((_, i) => !out.includes(i))

const CASES: [name: string, model: string, c: Case][] = [
  ['BeeswarmChart', 'selected', { at: [1, 3], now: [0, 2], gone: [2], data: 'data', next: roll({ group: '晚班', value: 47, label: 'S7' }), less: without(1), on: { selectable: true } }],
  ['BlandAltmanChart', 'selected', { at: 3, now: 2, gone: null, data: 'data', next: roll({ id: 'G7', a: 10, b: 9.9 }), less: without(3) }],
  ['BlandAltmanChart', 'excluded', { at: [2, 4], now: [1, 3], gone: [3], data: 'data', next: roll({ id: 'G7', a: 10, b: 9.9 }), less: without(2) }],
  ['BulletChart', 'selectedKeys', { at: ['1'], now: ['0'], gone: [], data: 'items', next: turned, less: without(1), on: { selectable: true } }],
  ['ControlChart', 'selected', { at: 3, now: 2, gone: null, data: 'data', next: roll({ value: 10.3, label: 'S9' }), less: without(3), on: { selectable: true } }],
  ['ControlChart', 'range', { at: [1, 4], now: [0, 3], gone: null, data: 'data', next: roll({ value: 10.3, label: 'S9' }), less: without(1, 2, 3, 4), on: { zoomable: true } }],
  ['EventDropChart', 'selected', { at: 2, now: 1, gone: null, data: 'data', next: (rows) => rows.slice(1), less: without(2) }],
  ['EwmaCusumChart', 'selected', { at: 4, now: 3, gone: null, data: 'data', next: roll({ t: 'S10', v: 11 }), less: without(4) }],
  ['MarginalScatterChart', 'selected', { at: 5, now: 4, gone: null, data: 'data', next: roll({ id: 'P20', x: 20, y: 41 }), less: without(5) }],
  ['PolarAreaChart', 'range', { at: [1, 2], now: [0, 1], gone: null, data: 'data', next: roll({ label: '五', value: 8 }), less: without(1, 2), on: { selectable: true } }],
  ['ProbabilityPlot', 'selected', { at: { series: '資料', index: 3 }, now: { series: '資料', index: 2 }, gone: null, data: 'values', next: roll(5.1), less: without(3) }],
  ['ReliabilityGrowthChart', 'selected', { at: 4, now: 5, gone: null, data: 'failures', next: (rows) => [rows[0], 30, ...rows.slice(1)], less: without(4) }],
  // 只有數值、沒有名稱：分不出是改了數值還是少了一筆，少一筆時留在同一個位置
  ['SparklineChart', 'selected', { at: 3, now: 2, gone: 3, data: 'data', next: roll(7), less: without(3), on: { selectable: true } }],
  ['TornadoChart', 'selected', { at: 1, now: 0, gone: null, data: 'data', next: turned, less: without(1) }],
  ['TornadoChart', 'scenario', { at: { 1: 'high' }, now: { 0: 'high' }, gone: {}, data: 'data', next: turned, less: without(1), on: { scenarioSelectable: true } }],
  ['WaterfallChart', 'selectedRange', { at: [1, 2], now: [2, 3], gone: null, data: 'data', next: (rows) => [rows[0], { label: 'ICT', value: -20 }, ...rows.slice(1)], less: without(1, 2), on: { rangeSelectable: true } }],
  ['YieldFunnel', 'selectedKeys', { at: ['2'], now: ['1'], gone: [], data: 'steps', next: without(1), less: without(2), on: { selectable: true } }],
]

let w: VueWrapper | null = null
afterEach(() => w?.unmount())
const rowsOf = (name: string, data: string) => CHART_SAMPLES.find((s) => s.name === name)!.props[data] as Rows
const last = (model: string) => w!.emitted(`update:${model}`)?.at(-1)?.[0]

describe('選取、範圍記的是第幾筆：資料更新後還是同一筆', () => {
  it.each(CASES)('%s 的 %s', async (name, model, { at, now, gone, data, next, less, on = {} }) => {
    const rows = rowsOf(name, data)
    w = await mountSample(name, { ...on, [model]: at })
    expect(w.emitted(`update:${model}`), '掛載時不通知').toBeUndefined()
    // 內容一樣：不通知
    await w.setProps({ [data]: [...rows] })
    await flushPromises()
    expect(w.emitted(`update:${model}`), '內容一樣').toBeUndefined()
    await w.setProps({ [data]: next(rows) })
    await flushPromises()
    expect(last(model), '換了位置').toEqual(now)
    expect(w.emitted(`update:${model}`), '只通知一次').toHaveLength(1)
    // 回到原本的資料，再把選的那一筆拿掉
    await w.setProps({ [data]: rows })
    await flushPromises()
    expect(last(model), '換回來').toEqual(at)
    await w.setProps({ [data]: less(rows) })
    await flushPromises()
    expect(last(model), '不在了').toEqual(gone)
  })

  it.each(CASES)('%s 的 %s：先清空再填回來還在', async (name, model, { at, now, data, next, on = {} }) => {
    const rows = rowsOf(name, data)
    w = await mountSample(name, { ...on, [model]: at })
    await w.setProps({ [data]: [] })
    await flushPromises()
    expect(w.emitted(`update:${model}`), '清空時不通知').toBeUndefined()
    await w.setProps({ [data]: next(rows) })
    await flushPromises()
    expect(last(model)).toEqual(now)
  })

  it.each(CASES)('%s 的 %s：外面沒有接 update 時照給的位置', async (name, model, { at, data, next, on = {} }) => {
    const sample = CHART_SAMPLES.find((s) => s.name === name)!
    w = mount(sample.component, { props: { ...sample.props, ...on, [model]: at }, attachTo: document.body })
    await flushPromises()
    await w.setProps({ [data]: next(rowsOf(name, data)) })
    await flushPromises()
    expect(w.emitted(`update:${model}`)).toBeUndefined()
  })
})
