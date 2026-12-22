import type { Component } from 'vue'
import { expect, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import * as lib from '@/components/library'

/**
 * 每個圖表一份最小但完整的資料，給跨圖表的測試共用（Esc、外框高度…）。
 * 新增圖表時要在這裡補一筆，否則 samples.spec.ts 會失敗。
 */
export interface ChartSample {
  name: string
  component: Component
  props: Record<string, unknown>
}

const day = (d: number) => `2026-03-${String(d).padStart(2, '0')}`
const MIN = 60_000
const HOUR = 3_600_000
const T0 = new Date(2026, 2, 2, 8, 0).getTime()

/** 固定的假亂數：同一個種子每次都一樣 */
function noise(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647 - 0.5
  }
}
const rand = noise(7)

const barLayer = (name: string, k: number) => ({
  type: 'bar',
  yAxis: 'left',
  name,
  color: '#3b82f6',
  data: [10, 30, 20, 25].map((v, i) => ({ t: i + 1, v: v * k })),
  xValue: (d: { t: number }) => d.t,
  yValue: (d: { v: number }) => d.v,
})

const TREE = {
  name: '全廠',
  children: [
    { name: 'SMT', children: [{ name: 'L1', children: [{ name: '馬達', value: 20 }, { name: '氣壓', value: 10 }] }, { name: 'L2', value: 10 }] },
    { name: '組裝', value: 50 },
    { name: 'DIP', children: [{ name: 'W1', value: 10 }] },
  ],
}

const doeRows = [240, 250].flatMap((temp, a) =>
  [60, 90].flatMap((time, b) => [70, 80].flatMap((speed) => [0, 1].map(() => ({ temp, time, speed, voids: 12 - 4 * a - 2 * b + rand() }))))
)

const gageRows = ['A', 'B', 'C'].flatMap((operator) =>
  [1, 2, 3, 4, 5].flatMap((part) => [1, 2, 3].map((trial) => ({ part: `P${part}`, operator, trial, value: 10 + part + rand() * 0.4 })))
)

const attributeRows = ['A', 'B'].flatMap((appraiser) =>
  ['p1', 'p2', 'p3', 'p4'].flatMap((part, i) =>
    [0, 1].map((trial) => ({ part, appraiser, rating: (i % 2 === 0) === (appraiser === 'A' || trial === 0) ? 'OK' : 'NG', standard: i % 2 ? 'NG' : 'OK' }))
  )
)

const dies: { id: string; x: number; y: number; bin: number }[] = []
for (let y = 0; y <= 4; y++) for (let x = 0; x <= 4; x++) if (!((x === 0 || x === 4) && (y === 0 || y === 4))) dies.push({ id: `D${x}${y}`, x, y, bin: x === 2 && y === 2 ? 3 : 1 })

const failure = (equipment: string, startH: number, durH: number) => ({ equipment, start: T0 + startH * HOUR, end: T0 + (startH + durH) * HOUR })

const SAMPLES: Record<string, Record<string, unknown>> = {
  AbcXyzChart: {
    items: [
      { id: 'a', name: '電容', demand: [10, 12, 9, 11], unitCost: 50 },
      { id: 'b', name: '電阻', demand: [0, 20, 5, 30], unitCost: 3 },
      { id: 'c', name: '治具', demand: [0, 0, 30, 0], unitCost: 1 },
    ],
  },
  AttributeAgreementChart: { data: attributeRows, categories: ['OK', 'NG'] },
  BeeswarmChart: { data: [48, 52, 61, 45, 50, 39].map((value, i) => ({ group: i < 3 ? '早班' : '晚班', value, label: `S${i + 1}` })) },
  BlandAltmanChart: { data: [10.1, 12.3, 9.8, 15.2, 11, 13.4, 8.9].map((a, i) => ({ id: `G${i}`, a, b: a - 0.2 + rand() * 0.3 })), labelField: 'id' },
  BoxPlotChart: { data: [1, 2, 3, 4, 5, 6, 30, 10, 11, 12, 13, 14].map((v, i) => ({ g: i < 7 ? 'A' : 'B', v })), groupField: 'g', valueField: 'v' },
  BulletChart: { items: [{ label: '產量', value: 82, target: 90 }, { label: '良率', value: 97, target: 95 }] },
  BumpChart: { periods: ['1 月', '2 月', '3 月'], series: [{ name: '一線', values: [98.1, 98.5, 99] }, { name: '二線', values: [99.2, 98.9, 98.2] }, { name: '三線', values: [97, 97.2, 98.6] }] },
  CalendarHeatmap: { data: Array.from({ length: 14 }, (_, i) => ({ date: day(i + 2), value: i + 2 })) },
  CandlestickChart: {
    data: [{ d: 'D1', open: 10, high: 12, low: 9, close: 11 }, { d: 'D2', open: 11, high: 13, low: 10, close: 10 }, { d: 'D3', open: 10, high: 16, low: 9.5, close: 12 }],
    periodField: 'd',
  },
  CapabilityHistogram: { data: Array.from({ length: 40 }, (_, i) => 10 + ((i % 9) - 4) * 0.05), lsl: 9.5, usl: 10.5 },
  CapabilitySummaryChart: {
    characteristics: ['長度', '孔距'].map((label, k) => ({ id: label, label, lsl: 9, usl: 11, values: Array.from({ length: 30 }, (_, i) => 10 + k * 0.3 + 0.1 * Math.sin(i * 1.7)) })),
  },
  ChordDiagram: { links: [{ source: '組裝', target: '測試', value: 30 }, { source: '測試', target: '組裝', value: 12 }, { source: '包裝', target: '組裝', value: 8 }] },
  CirclePackChart: { data: TREE, duration: 0 },
  ContourPlot: {
    data: [40, 50, 60].flatMap((temp) => [15, 20, 25].map((time) => ({ temp, time, y: 10 - ((temp - 50) / 10) ** 2 - ((time - 20) / 5) ** 2 + (temp - 50) / 20 }))),
    x: 'temp',
    y: 'time',
    response: 'y',
  },
  ControlChart: { data: [10, 10.2, 9.9, 10.1, 9.8, 13, 10, 10.1].map((value, i) => ({ value, label: `S${i + 1}` })) },
  CorrelationMatrix: {
    data: Array.from({ length: 30 }, (_, i) => ({ a: i, b: i * 2 + 1, c: 100 - i * 3 })),
    fields: [{ key: 'a', label: '溫度' }, { key: 'b', label: '壓力' }, { key: 'c', label: '厚度' }],
  },
  CumulativeFlowChart: { stages: ['待辦', '加工', '完成'], data: [1, 2, 3, 4].map((d) => ({ date: day(d), counts: { 待辦: 5, 加工: 4 + (d % 2), 完成: d * 3 } })) },
  CyclePlotChart: {
    data: ['一', '二', '三'].flatMap((m, i) => ['2024', '2025'].map((y, k) => ({ m, y, v: 10 + i * 5 + k * 3 }))),
    cycleField: 'm',
    orderField: 'y',
    valueField: 'v',
  },
  DendrogramChart: { data: [['a', 0, 0], ['b', 1, 0], ['c', 0, 1.5], ['x', 10, 10], ['y', 11, 10]].map(([m, t, p]) => ({ m, t, p })), labelField: 'm', fields: ['t', 'p'], clusters: 2 },
  DivergingBarChart: { levels: ['不同意', '普通', '同意'], data: [{ label: '工作安全', counts: [10, 20, 70] }, { label: '教育訓練', counts: [40, 20, 40] }] },
  DoeEffectsChart: { data: doeRows, factors: ['temp', 'time', 'speed'], response: 'voids' },
  DotPlotChart: { data: [{ line: 'L1', 早: 1, 晚: 3 }, { line: 'L2', 早: 2, 晚: 2.1 }], categoryField: 'line' },
  DualAxisComboChart: { layers: [barLayer('產量', 1)], xScaleType: 'linear' },
  DumbbellChart: { data: [{ label: '印刷', before: 1850, after: 620 }, { label: '手焊', before: 980, after: 1040 }] },
  EcdfChart: { data: Array.from({ length: 20 }, (_, i) => ({ s: i < 10 ? 'A 廠' : 'B 廠', v: i + 1 })), valueField: 'v', groupField: 's' },
  EnterpriseHeatmap: { data: ['A', 'B'].flatMap((x, i) => ['P1', 'P2'].map((y, k) => ({ x, y, value: 10 * (i + 1) + k }))), animationDuration: 0 },
  EnterprisePareto: { data: [['短路', 50], ['空焊', 30], ['偏移', 15]].map(([category, value]) => ({ category, value })), animationDuration: 0 },
  EventDropChart: {
    data: [['M1', 0, '過溫'], ['M1', 30, '卡料'], ['M2', 10, '過溫'], ['M2', 200, '卡料']].map(([m, min, k]) => ({ m, at: T0 + Number(min) * MIN, k })),
    timeField: 'at',
    sourceField: 'm',
    typeField: 'k',
  },
  EwmaCusumChart: { data: [10, 9.8, 10.2, 10.1, 9.9, 10, 12, 12.2, 11.8].map((v, i) => ({ t: `S${i + 1}`, v })), value: 'v', label: 't', target: 10, sigma: 1 },
  FacetedChart: {
    facets: ['產量', '停機'].map((title, k) => ({ id: title, title, layers: [barLayer(title, k + 1)] })),
    xScaleType: 'linear',
  },
  FanChart: {
    data: [1, 2, 3, 4].map((i) => ({ wk: `W${i}`, p5: 9 - i * 0.1, p25: 9.6, p50: 10, p75: 10.4, p95: 11 + i * 0.1, act: 10.1 })),
    xField: 'wk',
    bandFields: [['p5', 'p95'], ['p25', 'p75']],
    medianField: 'p50',
    actualField: 'act',
  },
  ForestPlotChart: { data: [{ m: 'M1', mean: 10, lower: 9, upper: 11 }, { m: 'M2', mean: 13, lower: 12, upper: 14 }], labelField: 'm', reference: 11.5 },
  GageRRChart: { data: gageRows },
  GanttChart: {
    data: [
      { id: 'a', row: 'M1', name: '工單 A', start: day(2), end: day(4) },
      { id: 'b', row: 'M2', name: '工單 B', start: day(3), end: day(6) },
    ],
  },
  GaugeChart: { value: 72, min: 0, max: 100 },
  GridFacetChart: {
    data: ['A', 'B'].flatMap((site) => ['L1', 'L2'].map((line, k) => ({ site, line, layers: [barLayer('產量', k + 1)] }))),
    xFacetVar: 'site',
    yFacetVar: 'line',
    xScaleType: 'linear',
    expandable: true,
  },
  HexbinChart: { data: Array.from({ length: 30 }, (_, i) => ({ x: i % 7, y: (i * 3) % 11 })) },
  HistogramChart: { series: [{ name: '甲', values: [0, 1, 2, 3, 4, 10] }], binWidth: 2 },
  HorizonChart: { series: ['一區', '二區'].map((name, k) => ({ name, baseline: 200, data: Array.from({ length: 11 }, (_, i) => ({ t: T0 + i * 10 * MIN, v: 200 + (k ? -i : i) })) })) },
  HorizontalBarChart: { data: [{ label: '錫橋', value: 132 }, { label: '空焊', value: 98 }, { label: '偏移', value: 76 }] },
  IcicleChart: { data: TREE, duration: 0 },
  LineBalanceChart: {
    stations: [{ id: 'a', name: '投板' }, { id: 'b', name: '鎖螺絲' }],
    elements: [{ id: '1', name: '取板', station: 'a', time: 25 }, { id: '2', name: '鎖外殼', station: 'b', time: 40 }],
    takt: 45,
  },
  MarginalScatterChart: { data: Array.from({ length: 20 }, (_, i) => ({ id: `P${i}`, x: i, y: 2 * i + ((i * 7) % 5) })), labelField: 'id' },
  MarimekkoChart: { data: [['L1', '錫橋', 30], ['L1', '空焊', 10], ['L2', '錫橋', 10], ['L2', '空焊', 50]].map(([x, y, value]) => ({ x, y, value })) },
  MetricTreeChart: { data: { id: 'rev', label: '營收', op: '×', children: [{ id: 'qty', label: '出貨量', value: 9100, target: 9500 }, { id: 'price', label: '單價', value: 1000, target: 1000 }] } },
  MultiVariChart: {
    data: ['D1', 'D2'].flatMap((d, i) => ['M1', 'M2'].flatMap((m, j) => ['C1', 'C2'].flatMap((c, k) => [0, 0.5].map((e) => ({ d, m, c, v: i + j * 2 + k * 4 + e }))))),
    value: 'v',
    factors: ['d', 'm', 'c'],
  },
  NetworkGraph: {
    nodes: [{ id: 'air', label: '空壓機' }, { id: 'pp', label: '貼片機' }, { id: 'mes', label: 'MES' }],
    links: [{ source: 'pp', target: 'air' }, { source: 'pp', target: 'mes' }],
  },
  OeeChart: {
    items: ['SMT-1', 'SMT-2'].map((name, i) => ({ id: name, name, plannedTime: 480, losses: { breakdown: 30 - i * 20, setup: 18, minorStops: 20, reducedSpeed: 12, startupRejects: 2, productionRejects: 6 } })),
  },
  ParallelCoordinatesChart: {
    axes: [{ key: 'a', label: '溫度' }, { key: 'b', label: '壓力' }, { key: 'c', label: '厚度' }],
    data: [{ id: 'r1', a: 90, b: 1, c: 0.1 }, { id: 'r2', a: 60, b: 5, c: 0.5 }, { id: 'r3', a: 10, b: 9, c: 0.9 }],
  },
  ParetoChart: { paretoInputData: [{ name: '短路', count: 50 }, { name: '空焊', count: 30 }, { name: '偏移', count: 15 }] },
  PieChart: { data: [{ label: '生產中', value: 40 }, { label: '待料', value: 10 }, { label: '完工', value: 50 }] },
  PolarAreaChart: { data: ['一', '二', '三', '四'].map((label, i) => ({ label, value: 4 + i })) },
  ProbabilityPlot: { values: [4.4, 2.1, 5.9, 3.3, 7.5, 2.9, 4.7, 3.6] },
  PunchCardChart: { data: ['一', '二'].flatMap((row, r) => [8, 14, 20].map((col, c) => ({ row, col, value: r * 3 + c + 1 }))) },
  RadarChart: {
    axes: [{ key: 'q', label: '品質', max: 100 }, { key: 'd', label: '交期', max: 100 }, { key: 'c', label: '成本', max: 100 }],
    series: [{ name: '甲', values: { q: 92, d: 96, c: 70 } }, { name: '乙', values: { q: 78, d: 80, c: 90 } }],
  },
  RadialBarChart: { data: [{ name: 'L1', value: 110, target: 100 }, { name: 'L2', value: 95, target: 100 }], duration: 0 },
  RadialHeatmapChart: { data: ['早班', '晚班'].flatMap((ring, r) => ['0', '6', '12'].map((sector, s) => ({ ring, sector, n: r * 3 + s + 1 }))), valueField: 'n' },
  ReliabilityGrowthChart: { failures: [4, 62, 110, 164, 223, 286, 352, 422, 495, 730, 1141], endTime: 1500 },
  ReliabilityQuadrantChart: { events: [failure('CRIT', 10, 5), failure('CRIT', 60, 5), failure('GOOD', 30, 0.5), failure('REL', 40, 0.5), failure('REL', 80, 0.5)], start: T0, end: T0 + 200 * HOUR },
  RidgelineChart: { series: ['A', 'B'].map((k, i) => ({ name: `機台 ${k}`, values: [128, 130, 131, 129, 132, 130, 127, 133].map((v) => v + i * 20) })) },
  SankeyChart: {
    nodes: [{ id: 'smt', label: 'SMT' }, { id: 'mrb', label: 'MRB' }, { id: 'ok', label: '良品' }],
    links: [{ source: 'smt', target: 'mrb', value: 300 }, { source: 'mrb', target: 'ok', value: 200 }],
  },
  ScatterChart: { data: [0, 2, 4, 6, 8, 10].flatMap((x) => [{ x, y: x, category: 'A', label: `a${x}` }, { x, y: 10 - x, category: 'B', label: `b${x}` }]) },
  ScatterMatrixChart: {
    data: [1, 2, 3, 4, 5].map((i) => ({ label: `L${i}`, x: i, y: i * 2, z: 6 - i })),
    fields: [{ key: 'x', label: '溫度' }, { key: 'y', label: '壓力' }, { key: 'z', label: '厚度' }],
  },
  SlopeChart: { data: [{ name: 'L1', from: 90, to: 95 }, { name: 'L2', from: 92, to: 88 }] },
  SpaghettiDiagram: {
    stations: [{ id: 'A', label: '倉庫', x: 0, y: 0 }, { id: 'B', label: '線一', x: 10, y: 0 }, { id: 'C', label: '線二', x: 10, y: 10 }],
    routes: [{ id: 'feed', label: '補料', stops: ['A', 'B', 'A'], count: 4 }, { id: 'qc', label: '巡檢', stops: ['A', 'C'], count: 1 }],
  },
  SparklineChart: { data: [3, 5, 4, 8, 6] },
  StackedAreaChart: { data: [1, 2, 3, 4].map((m) => ({ m: `${m}月`, scratch: 6 - m, dent: m, stain: 2 })), xField: 'm' },
  StackedBarChart: { data: [{ day: 'D1', a: 10, b: 5 }, { day: 'D2', a: 4, b: 8 }], categoryField: 'day', series: [{ key: 'a', label: '空焊' }, { key: 'b', label: '短路' }] },
  StateTimeline: {
    data: [['M1', 'run', 0], ['M1', 'down', 100], ['M1', 'run', 150], ['M2', 'idle', 0], ['M2', 'run', 200]].map(([machine, state, min]) => ({ machine, state, start: T0 + Number(min) * MIN })),
    timeDomain: [T0, T0 + 400 * MIN],
  },
  StatusScatterMap: { data: [{ id: 'A', x: 50, y: 50, status: 'PASS' }, { id: 'B', x: 20, y: 80, status: 'FAIL' }] },
  SunburstChart: { data: TREE },
  SurvivalChart: { data: Array.from({ length: 16 }, (_, i) => ({ t: 2 + i, e: i % 5 ? 1 : 0, g: i < 8 ? 'A' : 'B' })), timeField: 't', eventField: 'e', groupField: 'g' },
  TernaryChart: { data: [{ m: 'M1', run: 90, idle: 5, down: 5 }, { m: 'M2', run: 60, idle: 20, down: 20 }], aField: 'run', bField: 'idle', cField: 'down', labelField: 'm' },
  TimeSeriesChart: { series: [{ name: 'SMT 1', data: [1, 2, 3, 4].map((d) => ({ x: day(d), y: 100 + d * 5 })) }] },
  TornadoChart: { data: [{ name: '人工', low: 1080, high: 960 }, { name: '單價', low: 800, high: 1300 }], baseline: 1000 },
  TreemapChart: { data: TREE },
  UpSetChart: { items: [['p1', '錫橋', '錫珠'], ['p2', '錫橋'], ['p3', '偏移', '錫珠'], ['p4', '偏移']].map(([id, ...sets]) => ({ id, sets })) },
  VariwideChart: { data: [{ p: 'A', r: 1, q: 600 }, { p: 'B', r: 4, q: 100 }, { p: 'C', r: 2, q: 300 }], categoryField: 'p', valueField: 'r', weightField: 'q' },
  WaferMap: { data: dies },
  WaffleChart: { data: [{ label: '良品', value: 92 }, { label: '重工', value: 5 }, { label: '報廢', value: 3 }] },
  WaterfallChart: { data: [{ label: '投入', value: 1000 }, { label: 'AOI', value: -60 }, { label: '電測', value: -50 }], totalLabel: '良品' },
  YieldFunnel: { steps: [{ label: '投入', count: 1000 }, { label: 'SMT', count: 960 }, { label: '測試', count: 930 }] },
}

export const CHART_SAMPLES: ChartSample[] = Object.entries(SAMPLES).map(([name, props]) => ({
  name,
  component: (lib as unknown as Record<string, Component>)[name],
  props,
}))

/**
 * 掛載一份圖表（測試自己負責 unmount）
 * @param extra 另外要給的 props；`update:*` 會接回來，像 v-model 一樣
 */
export async function mountSample(name: string, extra: Record<string, unknown> = {}): Promise<VueWrapper> {
  // jsdom 沒有版面；要等容器有大小才畫的圖表需要一個尺寸
  if (name === 'ParetoChart') vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 400))
  const s = CHART_SAMPLES.find((c) => c.name === name)!
  const sync = Object.fromEntries(Object.keys(extra).map((k) => [`onUpdate:${k}`, (v: unknown) => wrapper.setProps({ [k]: v })]))
  const wrapper: VueWrapper = mount(s.component, { props: { ...s.props, ...extra, ...sync }, attachTo: document.body })
  await flushPromises()
  if (name === 'ParetoChart') await vi.waitFor(() => expect(wrapper.find('.pc-svg').exists()).toBe(true), 3000)
  return wrapper
}
