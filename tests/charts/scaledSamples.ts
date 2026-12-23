import { CHART_SAMPLES, type ChartSample } from './samples'

/** 測試資料裡的數值換成別的大小，看圖上的數字寫得對不對、放不放得下 */
export const SIZES = {
  很小: (v: number) => v * 0.0001,
  很接近: (v: number) => 10000 + v * 0.01,
  很大: (v: number) => v * 12345,
}

/** 不是量測值，不換：日期、時刻、次數、分群數、動畫時間 */
const KEEP = new Set(['trial', 'clusters', 'duration', 'animationDuration', 'start', 'end', 'at', 'date', 'bin', 'time', 'timeDomain', 'takt', 'endTime'])
/** 圖上沒有量測值：時間、等級、相關係數、連線 */
const NO_VALUES = ['GanttChart', 'StateTimeline', 'EventDropChart', 'WaferMap', 'AttributeAgreementChart', 'CorrelationMatrix', 'ReliabilityQuadrantChart', 'NetworkGraph']

type Scale = (v: number) => number

function scaleAll(v: unknown, f: Scale, keep: (key: string) => boolean, key = ''): unknown {
  // 1e11 以上是時間戳記
  if (typeof v === 'number') return keep(key) || v > 1e11 ? v : f(v)
  if (Array.isArray(v)) return v.map((x) => scaleAll(x, f, keep, key))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, keep(k) ? x : scaleAll(x, f, keep, k)]))
  return v
}

/** 有些參數的意思要跟著資料走 */
const FIXES: Record<string, (props: Record<string, unknown>, f: Scale) => Record<string, unknown>> = {
  // 工時就是量測值
  LineBalanceChart: (p, f) => ({ takt: f(45), elements: (p.elements as { time: number }[]).map((e) => ({ ...e, time: f(e.time) })) }),
  // 名次換成數值軸
  BumpChart: () => ({ mode: 'value' }),
  // 寬度是差值
  EwmaCusumChart: (_, f) => ({ sigma: f(11) - f(10) }),
  HistogramChart: (_, f) => ({ binWidth: f(2) - f(0) }),
}

export const scaledSamples = (f: Scale): ChartSample[] =>
  CHART_SAMPLES.filter((s) => !NO_VALUES.includes(s.name)).map((s) => {
    // 圖層資料的 t 是 X 軸的第幾個
    const layered = /DualAxis|Facet/.test(s.name)
    const props = scaleAll(s.props, f, (k) => KEEP.has(k) || (layered && k === 't')) as Record<string, unknown>
    return { ...s, props: { ...props, ...FIXES[s.name]?.(s.props, f) } }
  })
