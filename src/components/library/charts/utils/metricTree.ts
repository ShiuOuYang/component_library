/**
 * 指標樹（KPI driver tree）的計算。
 *
 * 每個節點有實績（value）與目標（target）；上層的值可以由子節點依運算子組成：
 *   '+' 加總、'-' 第一個減其餘、'×' 相乘、'÷' 第一個除以其餘（例如 營收 = 單價 × 數量、良率 = 良品 ÷ 投入）。
 * 節點沒給 value（或 target）而子節點都有時，自動算出來（computed = true）。
 *
 * 差異 = 實績 − 目標；差異率 = 差異 ÷ |目標|。
 * 狀態：差異率在 ± tolerance 內是 neutral；朝有利方向（higherIsBetter 決定）超出是 good，反之 bad。沒有目標時是 none。
 */

export type MetricOp = '+' | '-' | '×' | '÷'
export type MetricStatus = 'good' | 'bad' | 'neutral' | 'none'

export interface MetricNode {
  id: string
  label: string
  value?: number | null
  target?: number | null
  unit?: string
  /** 子節點怎麼組成這個節點 */
  op?: MetricOp
  /** 越高越好（預設 true；成本、不良率等設 false） */
  higherIsBetter?: boolean
  /** 補充說明（顯示在節點裡） */
  note?: string
  children?: MetricNode[]
}

export interface ResolvedMetric {
  id: string
  label: string
  value: number | null
  target: number | null
  unit: string
  op?: MetricOp
  higherIsBetter: boolean
  note?: string
  variance: number | null
  variancePct: number | null
  status: MetricStatus
  /** value 是由子節點算出來的 */
  computedValue: boolean
  computedTarget: boolean
  depth: number
  children: ResolvedMetric[]
}

const num = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

/** 依運算子組合子節點的值；有任一個缺值、或除以 0 時回傳 null */
export function combineMetric(op: MetricOp, values: (number | null)[]): number | null {
  if (!values.length || values.some((v) => !num(v))) return null
  const xs = values as number[]
  switch (op) {
    case '+':
      return xs.reduce((a, b) => a + b, 0)
    case '-':
      return xs.slice(1).reduce((a, b) => a - b, xs[0])
    case '×':
      return xs.reduce((a, b) => a * b, 1)
    case '÷':
      if (xs.slice(1).some((v) => v === 0)) return null
      return xs.slice(1).reduce((a, b) => a / b, xs[0])
  }
}

export function metricStatus(variancePct: number | null, higherIsBetter: boolean, tolerance: number): MetricStatus {
  if (variancePct === null) return 'none'
  if (Math.abs(variancePct) <= tolerance) return 'neutral'
  return variancePct > 0 === higherIsBetter ? 'good' : 'bad'
}

export function resolveMetricTree(node: MetricNode, tolerance = 0.02, depth = 0): ResolvedMetric {
  const children = (node.children ?? []).map((c) => resolveMetricTree(c, tolerance, depth + 1))
  const canCompute = !!node.op && children.length > 0
  const computedValue = !num(node.value) && canCompute && combineMetric(node.op!, children.map((c) => c.value)) !== null
  const computedTarget = !num(node.target) && canCompute && combineMetric(node.op!, children.map((c) => c.target)) !== null
  const value = num(node.value) ? node.value : computedValue ? combineMetric(node.op!, children.map((c) => c.value)) : null
  const target = num(node.target) ? node.target : computedTarget ? combineMetric(node.op!, children.map((c) => c.target)) : null
  const variance = value !== null && target !== null ? value - target : null
  const variancePct = variance !== null && target ? variance / Math.abs(target) : null
  const higherIsBetter = node.higherIsBetter ?? true
  return {
    id: node.id,
    label: node.label,
    value,
    target,
    unit: node.unit ?? '',
    op: node.op,
    higherIsBetter,
    note: node.note,
    variance,
    variancePct,
    status: metricStatus(variancePct, higherIsBetter, tolerance),
    computedValue,
    computedTarget,
    depth,
    children,
  }
}

/** 依目前展開狀態列出看得到的節點（深度優先，跟畫面由上到下的順序一致） */
export function visibleMetrics(root: ResolvedMetric, expanded: Set<string>): ResolvedMetric[] {
  const out: ResolvedMetric[] = []
  const walk = (n: ResolvedMetric) => {
    out.push(n)
    if (expanded.has(n.id)) n.children.forEach(walk)
  }
  walk(root)
  return out
}

/** 找出最不利的葉節點（差異率最差的 bad），用來提示「問題出在哪」 */
export function worstMetric(root: ResolvedMetric): ResolvedMetric | null {
  let worst: ResolvedMetric | null = null
  const score = (n: ResolvedMetric) => (n.variancePct === null ? 0 : n.higherIsBetter ? n.variancePct : -n.variancePct)
  const walk = (n: ResolvedMetric) => {
    if (!n.children.length && n.status === 'bad' && (!worst || score(n) < score(worst))) worst = n
    n.children.forEach(walk)
  }
  walk(root)
  return worst
}

/**
 * 套用模擬值（what-if）
 * @description 被覆寫的節點改用新值；上層依運算子把變化往上傳（乘除按比例、加減按差額，原本由子節點算出的直接重算），再重算差異率與狀態。
 */
export function simulateMetricTree(root: ResolvedMetric, overrides: Readonly<Record<string, number>>, tolerance = 0.02): ResolvedMetric {
  const walk = (n: ResolvedMetric): ResolvedMetric => {
    const children = n.children.map(walk)
    let value = n.value
    const o = overrides[n.id]
    if (num(o)) value = o
    else if (n.op && children.length) {
      const before = combineMetric(n.op, n.children.map((c) => c.value))
      const after = combineMetric(n.op, children.map((c) => c.value))
      if (before !== null && after !== null && after !== before) {
        if (n.computedValue || value === null) value = after
        else if (n.op === '+' || n.op === '-') value = value + (after - before)
        else value = before !== 0 ? value * (after / before) : after
      }
    }
    const variance = value !== null && n.target !== null ? value - n.target : null
    const variancePct = variance !== null && n.target ? variance / Math.abs(n.target) : null
    return { ...n, value, variance, variancePct, status: metricStatus(variancePct, n.higherIsBetter, tolerance), children }
  }
  return walk(root)
}
