import { describe, expect, it } from 'vitest'
import { computed, isProxy, reactive, ref } from 'vue'
import { layerData, padDomainForBars, useChartScales } from '@/components/library/charts/composables/useChartScales'
import type {
  ChartScalesProps,
  XDomain,
  YDomain,
} from '@/components/library/charts/types/chart.types'

interface Row {
  category: string
  value: number
  a: number
  b: number
  [key: string]: unknown
}

const ROWS: Row[] = [
  { category: 'Q1', value: 10, a: 3, b: 4 },
  { category: 'Q2', value: 30, a: 5, b: 5 },
  { category: 'Q3', value: 20, a: 1, b: 2 },
]

function setup(overrides: Partial<ChartScalesProps<Row>> = {}) {
  const props: ChartScalesProps<Row> = {
    layers: [
      {
        type: 'bar',
        yAxis: 'left',
        data: ROWS,
        xValue: (d) => d.category,
        yValue: (d) => d.value,
      },
    ],
    xScaleType: 'band',
    yLeftScaleType: 'linear',
    brushMode: 'none',
    ...overrides,
  }

  const currentXDomain = ref<XDomain | null>(null)
  const currentYLeftDomain = ref<YDomain | null>(null)
  const currentYRightDomain = ref<YDomain | null>(null)

  const api = useChartScales(
    props,
    computed(() => 300),
    computed(() => 200),
    currentXDomain,
    currentYLeftDomain,
    currentYRightDomain
  )

  return { api, props, currentXDomain, currentYLeftDomain, currentYRightDomain }
}

describe('useChartScales', () => {
  describe('圖層分組', () => {
    it('依 yAxis 分成左右兩組', () => {
      const { api } = setup({
        layers: [
          { type: 'bar', yAxis: 'left', data: ROWS, xValue: (d) => d.category, yValue: (d) => d.value },
          { type: 'line', yAxis: 'right', data: ROWS, xValue: (d) => d.category, yValue: (d) => d.a },
        ],
      })

      expect(api.leftLayers.value).toHaveLength(1)
      expect(api.rightLayers.value).toHaveLength(1)
      expect(api.rightLayers.value[0].type).toBe('line')
    })

    /** 回歸：原本省略 yAxis 的圖層兩側都不收，整層靜默消失（渲染函式卻預設畫在左軸） */
    it('沒有指定 yAxis 的圖層歸到左軸', () => {
      const { api } = setup({
        layers: [{ type: 'bar', data: ROWS, xValue: (d) => d.category, yValue: (d) => d.value }],
      })

      expect(api.leftLayers.value).toHaveLength(1)
      expect(api.rightLayers.value).toHaveLength(0)
      expect(api.yLeftScale.value).not.toBeNull()
    })
  })

  describe('資料為空時的防禦', () => {
    it('沒有任何資料時 xScale 為 null 而不是拋錯', () => {
      const { api } = setup({ layers: [{ type: 'bar', yAxis: 'left', data: [] }] })
      expect(api.xScale.value).toBeNull()
    })

    it('圖層陣列為空時 xScale 為 null', () => {
      const { api } = setup({ layers: [] })
      expect(api.xScale.value).toBeNull()
    })
  })

  describe('X 軸比例尺', () => {
    it('band scale 的 domain 取自資料', () => {
      const { api } = setup()
      expect(api.xScale.value?.domain()).toEqual(['Q1', 'Q2', 'Q3'])
    })

    it('連續軸合併每個圖層自己的 X 欄位，與圖層順序無關', () => {
      const layers: ChartScalesProps<Row>['layers'] = [
        { type: 'line', data: ROWS.slice(0, 2), xValue: (d) => d.a, yValue: (d) => d.value },
        { type: 'line', yAxis: 'right', data: ROWS, xValue: (d) => d.value, yValue: (d) => d.b },
      ]
      for (const order of [layers, [...layers].reverse()]) {
        const { api } = setup({ layers: order, xScaleType: 'linear' })
        expect(api.xScale.value!.domain()).toEqual([3, 30])
        expect(api.xZoomBounds.value).toEqual([3, 30])
      }
    })

    it('類別軸依各層取值，數字類別在繪圖和框選時都視為字串', () => {
      const { api, currentXDomain } = setup({
        layers: [
          { type: 'line', data: ROWS, xValue: (d) => d.category, yValue: (d) => d.a },
          { type: 'scatter', data: ROWS, xValue: (d) => d.a, yValue: (d) => d.value },
        ],
      })
      expect(api.xScale.value!.domain()).toEqual(['Q1', 'Q2', 'Q3', '3', '5', '1'])
      currentXDomain.value = ['5']
      expect(api.processedLeftLayers.value[1].data).toEqual([ROWS[1]])
    })

    it('明確傳入的 xDomain 優先於資料推算', () => {
      const { api } = setup({ xDomain: ['Q3', 'Q1'] })
      expect(api.xScale.value?.domain()).toEqual(['Q3', 'Q1'])
    })

    it('連續型 X 軸以 extent 推算範圍', () => {
      const { api } = setup({
        xScaleType: 'linear',
        layers: [
          {
            type: 'scatter',
            yAxis: 'left',
            data: ROWS,
            xValue: (d) => d.value,
            yValue: (d) => d.a,
          },
        ],
      })

      expect(api.xScale.value?.domain()).toEqual([10, 30])
    })

    it('currentXDomain 會覆寫基礎 domain（brush 縮放）', () => {
      const { api, currentXDomain } = setup()
      expect(api.xScale.value?.domain()).toHaveLength(3)

      currentXDomain.value = ['Q1', 'Q2']
      expect(api.xScale.value?.domain()).toEqual(['Q1', 'Q2'])
    })

    it('未知的 xScaleType 退回 linear 而不是壞掉', () => {
      const { api } = setup({
        xScaleType: 'nope' as never,
        layers: [
          { type: 'scatter', yAxis: 'left', data: ROWS, xValue: (d) => d.value, yValue: (d) => d.a },
        ],
      })
      expect(api.xScale.value?.domain()).toEqual([10, 30])
    })
  })

  describe('Y 軸比例尺', () => {
    it('上方留 10% 空白', () => {
      const { api } = setup()
      // 最大值 30 → domain 上界 33，經 nice() 取整
      const [min, max] = api.yLeftScale.value!.domain()
      expect(min).toBe(0)
      expect(max).toBeGreaterThanOrEqual(33)
    })

    it('混合正負的資料框選到全負值，左、右軸都保留可辨識的範圍', () => {
      const data = ROWS.map((row, i) => ({ ...row, value: [-5, -2, 20][i] }))
      const { api, currentXDomain } = setup({
        brushMode: 'x',
        layers: [
          { type: 'bar', data, xValue: (d) => d.category, yValue: (d) => d.value },
          { type: 'line', data, yAxis: 'right', xValue: (d) => d.category, yValue: (d) => d.value },
        ],
      })
      expect(api.yLeftScale.value!.domain()[0]).toBeLessThanOrEqual(-5)
      expect(api.yLeftScale.value!.domain()[1]).toBeGreaterThanOrEqual(20)
      currentXDomain.value = ['Q1', 'Q2']
      for (const scale of [api.yLeftScale.value!, api.yRightScale.value!]) {
        expect(scale(-5)).toBeGreaterThan(scale(-2))
        expect(scale.domain()[1]).toBe(0)
      }
      expect(api.yLeftZoomBounds.value![1]).toBeGreaterThanOrEqual(20)
    })

    it('對數軸自動範圍、長條留白與縮放邊界都避開零', () => {
      const { api } = setup({
        xScaleType: 'log', yLeftScaleType: 'log',
        layers: [{ type: 'bar', data: ROWS, xValue: (d) => d.a, yValue: (d) => d.value - 10 }],
      })
      expect(Number(api.xScale.value!.domain()[0])).toBeGreaterThan(0)
      expect(api.yLeftScale.value!.domain()[0]).toBeGreaterThan(0)
      expect(api.yLeftZoomBounds.value![0]).toBeGreaterThan(0)
      expect(api.yLeftScale.value!(10)).toBeGreaterThan(api.yLeftScale.value!(20))
    })

    it('明確傳入的 yLeftDomain 優先', () => {
      const { api } = setup({ yLeftDomain: [0, 100] })
      expect(api.yLeftScale.value!.domain()).toEqual([0, 100])
    })

    it('range 是反轉的（SVG 座標往下遞增）', () => {
      const { api } = setup()
      expect(api.yLeftScale.value!.range()).toEqual([200, 0])
    })

    it('沒有右側圖層時 yRightScale 為 null', () => {
      const { api } = setup()
      expect(api.yRightScale.value).toBeNull()
    })
  })

  describe('calculateMaxYValue', () => {
    it('一般圖層取 yValue 的最大值', () => {
      const { api } = setup()
      expect(api.calculateMaxYValue(api.leftLayers.value)).toBe(30)
    })

    it('堆疊圖加總 stackKeys', () => {
      const { api } = setup({
        layers: [
          {
            type: 'stacked-bar',
            yAxis: 'left',
            data: ROWS,
            xValue: (d) => d.category,
            stackKeys: ['a', 'b'],
          },
        ],
      })
      // Q1=7、Q2=10、Q3=3 → 最大 10
      expect(api.calculateMaxYValue(api.leftLayers.value)).toBe(10)
    })

    it('堆疊欄位缺值時當成 0，不會變成 NaN', () => {
      const { api } = setup({
        layers: [
          {
            type: 'stacked-bar',
            yAxis: 'left',
            data: [{ category: 'Q1', value: 0, a: 5, b: 0 } as Row, { category: 'Q2' } as Row],
            xValue: (d) => d.category,
            stackKeys: ['a', 'b'],
          },
        ],
      })
      expect(api.calculateMaxYValue(api.leftLayers.value)).toBe(5)
    })

    it('沒有 stackKeys 的堆疊圖回傳 0 而不是 NaN', () => {
      const { api } = setup({
        layers: [
          { type: 'stacked-bar', yAxis: 'left', data: ROWS, xValue: (d) => d.category },
        ],
      })
      expect(api.calculateMaxYValue(api.leftLayers.value)).toBe(0)
    })

    it('brushMode=x 時只計算選取範圍內的資料', () => {
      const { api, currentXDomain } = setup({ brushMode: 'x' })
      expect(api.calculateMaxYValue(api.leftLayers.value)).toBe(30)

      // 只留 Q1（10）與 Q3（20）→ 最大值變 20
      currentXDomain.value = ['Q1', 'Q3']
      expect(api.calculateMaxYValue(api.leftLayers.value)).toBe(20)
    })

    it('brushMode 不是 x 時不因選取範圍改變最大值', () => {
      const { api, currentXDomain } = setup({ brushMode: 'xy' })
      currentXDomain.value = ['Q1']
      expect(api.calculateMaxYValue(api.leftLayers.value)).toBe(30)
    })
  })

  describe('filterDataByXDomain', () => {
    it('沒有選取範圍時原樣回傳', () => {
      const { api } = setup()
      expect(api.filterDataByXDomain(ROWS, (d) => d.category)).toBe(ROWS)
    })

    it('沒有 xValue 取值函式時原樣回傳', () => {
      const { api, currentXDomain } = setup()
      currentXDomain.value = ['Q1']
      expect(api.filterDataByXDomain(ROWS, undefined)).toBe(ROWS)
    })

    it('band scale 依類別過濾', () => {
      const { api, currentXDomain } = setup()
      currentXDomain.value = ['Q1', 'Q3']

      const result = api.filterDataByXDomain(ROWS, (d) => d.category)
      expect(result.map((r) => r.category)).toEqual(['Q1', 'Q3'])
    })

    it('連續型依數值區間過濾（含邊界）', () => {
      const { api, currentXDomain } = setup({ xScaleType: 'linear' })
      currentXDomain.value = [10, 20]

      const result = api.filterDataByXDomain(ROWS, (d) => d.value)
      expect(result.map((r) => r.value)).toEqual([10, 20])
    })
  })

  describe('processedLayers', () => {
    it('沒有選取範圍時回傳原始圖層物件（不必要的複製會讓渲染誤判變更）', () => {
      const { api, props } = setup()
      expect(api.processedLeftLayers.value[0]).toBe(props.layers[0])
    })

    it('有選取範圍時回傳過濾後的新圖層並標記 _isFiltered', () => {
      const { api, currentXDomain } = setup()
      currentXDomain.value = ['Q2']

      const [layer] = api.processedLeftLayers.value
      expect(layer._isFiltered).toBe(true)
      expect(layer.data).toHaveLength(1)
      expect(layer.data![0].category).toBe('Q2')
    })

    it('過濾不會改動原始資料', () => {
      const { api, props, currentXDomain } = setup()
      currentXDomain.value = ['Q2']

      const _touch = api.processedLeftLayers.value // 觸發計算
      expect(props.layers[0].data).toHaveLength(3)
    })
  })

  describe('原始 domain（供 brush 重置）', () => {
    it('首次計算後記下完整範圍', () => {
      const { api } = setup()
      const _touch = api.xScale.value // 觸發計算
      expect(api.originalXDomain.value).toEqual(['Q1', 'Q2', 'Q3'])
    })

    it('brush 縮放後原始 domain 不變', () => {
      const { api, currentXDomain } = setup()
      const _first = api.xScale.value
      currentXDomain.value = ['Q1']
      const _second = api.xScale.value

      expect(api.originalXDomain.value).toEqual(['Q1', 'Q2', 'Q3'])
      expect(api.xScale.value?.domain()).toEqual(['Q1'])
    })
  })
})

describe('padDomainForBars', () => {
  const layer = (xs: number[]) => ({ type: 'bar', data: xs.map((t) => ({ t })), xValue: (d: { t: number }) => d.t })

  it('有 bar 圖層時兩端各外推半個最小點距', () => {
    expect(padDomainForBars([0, 10], [layer([0, 2, 10])])).toEqual([-1, 11])
  })

  it('沒有 bar 圖層、或只有一個點時原樣回傳', () => {
    expect(padDomainForBars([0, 10], [{ ...layer([0, 2]), type: 'line' }])).toEqual([0, 10])
    expect(padDomainForBars([5, 5], [layer([5])])).toEqual([5, 5])
  })

  it('Date domain 仍回傳 Date', () => {
    const day = 86_400_000
    const a = new Date(2026, 0, 1)
    const b = new Date(2026, 0, 3)
    const dateLayer = { type: 'bar', data: [{ t: a }, { t: new Date(a.getTime() + day) }, { t: b }], xValue: (d: { t: Date }) => d.t }
    const [lo, hi] = padDomainForBars([a, b], [dateLayer])
    expect(lo).toBeInstanceOf(Date)
    expect((lo as Date).getTime()).toBe(a.getTime() - day / 2)
    expect((hi as Date).getTime()).toBe(b.getTime() + day / 2)
  })
})

describe('useChartScales：滾輪縮放與大量資料', () => {
  /** 連續 X 軸的折線，x 為 0..n-1 */
  function lineSetup(n: number, overrides: Partial<ChartScalesProps<Row>> = {}) {
    const rows = Array.from({ length: n }, (_, i) => ({ category: String(i), value: i, a: 0, b: 0, x: i }))
    return setup({
      layers: [{ type: 'line', yAxis: 'left', data: rows, xValue: (d) => d.x as number, yValue: (d) => d.value }],
      xScaleType: 'linear',
      ...overrides,
    })
  }

  it('全覽時 Y 軸 nice() 取整；縮放後原樣呈現（否則小幅縮放會被取整抵銷，等於縮不動）', () => {
    const { api, currentYLeftDomain } = setup()
    expect(api.yLeftScale.value!.domain()).toEqual([0, 35])
    currentYLeftDomain.value = [5.5, 31.5]
    expect(api.yLeftScale.value!.domain()).toEqual([5.5, 31.5])
  })

  it('yLeftBaseDomain 是沒有縮放時的範圍，不受目前縮放影響', () => {
    const { api, currentYLeftDomain } = setup()
    currentYLeftDomain.value = [10, 20]
    expect(api.yLeftBaseDomain.value![1]).toBeCloseTo(33)
  })

  it('xZoomBounds：連續型取資料範圍與 props.xDomain 的聯集（分面同步縮放時 xDomain 是縮放後的範圍）', () => {
    const { api } = lineSetup(100, { xDomain: [20, 30] })
    expect(api.xZoomBounds.value).toEqual([0, 99])
    expect(api.baseXDomain.value).toEqual([20, 30])
  })

  it('xZoomBounds：band 時呼叫端給的類別清單涵蓋全部資料才以它為準（通常用來指定順序）', () => {
    expect(setup({ xDomain: ['Q3', 'Q2', 'Q1'] }).api.xZoomBounds.value).toEqual(['Q3', 'Q2', 'Q1'])
    expect(setup({ xDomain: ['Q2'] }).api.xZoomBounds.value).toEqual(['Q1', 'Q2', 'Q3'])
  })

  it('縮放只換 domain：X 比例尺跟著 currentXDomain 變，邊界不變', () => {
    const { api, currentXDomain } = lineSetup(100)
    currentXDomain.value = [10, 20]
    expect(api.xScale.value!.domain()).toEqual([10, 20])
    expect(api.xZoomBounds.value).toEqual([0, 99])
  })

  it('時間軸的資料範圍是 Date', () => {
    const t0 = new Date('2026-01-01T00:00:00').getTime()
    const rows = Array.from({ length: 10 }, (_, i) => ({ category: '', value: i, a: 0, b: 0, t: new Date(t0 + i * 1000) }))
    const { api } = setup({
      layers: [{ type: 'line', data: rows, xValue: (d) => d.t as Date, yValue: (d) => d.value }],
      xScaleType: 'time',
    })
    const [lo, hi] = api.xScale.value!.domain() as Date[]
    expect(lo).toBeInstanceOf(Date)
    expect(hi.getTime() - lo.getTime()).toBe(9000)
  })

  it('layerData：響應式資料取原始陣列（逐筆掃描不經過 Proxy）', () => {
    const rows = reactive([{ v: 1 }, { v: 2 }])
    const raw = layerData({ data: rows })
    expect(isProxy(raw)).toBe(false)
    expect(isProxy(raw[0])).toBe(false)
    expect(raw).toHaveLength(2)
  })

  it('processedLayers：響應式資料換成原始陣列', () => {
    const rows = reactive(Array.from({ length: 3 }, (_, i) => ({ category: String(i), value: i, a: 0, b: 0, x: i })))
    const { api } = setup({
      layers: [{ type: 'line', data: rows as Row[], xValue: (d) => d.x as number, yValue: (d) => d.value }],
      xScaleType: 'linear',
    })
    expect(isProxy(api.processedLeftLayers.value[0].data)).toBe(false)
  })
})

describe('useChartScales：Y 軸滾輪縮放邊界', () => {
  it('設定範圍比資料窄：邊界延伸到資料（超出的那一側外推 5%）', () => {
    // ROWS 的 value 為 10 / 30 / 20
    const { api } = setup({ yLeftDomain: [15, 25] })
    const [lo, hi] = api.yLeftZoomBounds.value!
    expect(lo).toBeLessThan(10)
    expect(hi).toBeGreaterThan(30)
  })

  it('資料都在設定範圍內：邊界就是（取整後的）設定範圍', () => {
    expect(setup({ yLeftDomain: [0, 50] }).api.yLeftZoomBounds.value).toEqual([0, 50])
  })

  it('沒有設定範圍：邊界與全覽時顯示的範圍相同', () => {
    const { api } = setup()
    expect(api.yLeftZoomBounds.value).toEqual(api.yLeftScale.value!.domain())
  })

  it('堆疊圖用每列總和，並含 0', () => {
    const { api } = setup({
      layers: [{ type: 'stacked-bar', data: ROWS, xValue: (d) => d.category, stackKeys: ['a', 'b'] }],
      yLeftDomain: [2, 5],
    })
    const [lo, hi] = api.yLeftZoomBounds.value!
    expect(lo).toBeLessThan(0) // 含 0（外推）
    expect(hi).toBeGreaterThan(10) // 最大總和 5 + 5
  })

  it('沒有右軸圖層時為 null', () => {
    expect(setup().api.yRightZoomBounds.value).toBeNull()
  })
})
