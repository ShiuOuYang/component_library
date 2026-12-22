import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ContourPlot from '@/components/library/charts/ContourPlot.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

// 3² 設計：z = 10 + 2u − v − 3u² − 2v² + uv，u = (x − 50) / 10、v = (y − 20) / 5（最大值約在 (53.04, 19.13)）
const f = (x: number, y: number) => {
  const u = (x - 50) / 10
  const v = (y - 20) / 5
  return 10 + 2 * u - v - 3 * u * u - 2 * v * v + u * v
}
const DATA: Record<string, unknown>[] = []
for (const temp of [40, 50, 60]) for (const time of [15, 20, 25]) DATA.push({ temp, time, y: +f(temp, time).toFixed(6) })
DATA.push({ temp: null, time: 20, y: 1 }, { temp: 50, time: 20, y: '' })

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const comp = () => h(ContourPlot, { data: DATA, x: 'temp', y: 'time', response: 'y', xLabel: '溫度', yLabel: '時間', width: 600, height: 400, ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return () => wrapper!.findComponent(ContourPlot)
}

describe('ContourPlot', () => {
  it('擬合、等高線、最佳點與駐點', () => {
    mountIt({ title: '強度' })
    expect(wrapper!.find('[data-fit]').text()).toBe('二次模型，9 點，R² = 1.000，調整後 R² = 1.000')
    expect(wrapper!.find('[data-optimum]').text()).toMatch(/^範圍內最大：\(53\.\d+, 19\.\d+\)，預測 10\.39$/)
    expect(wrapper!.find('[data-stationary]').text()).toContain('駐點為最大值')
    expect(wrapper!.find('[data-stationary]').text()).not.toContain('在實驗範圍外')
    expect(wrapper!.findAll('[data-level]').length).toBeGreaterThan(5)
    expect(wrapper!.find('[data-optimum-mark]').exists()).toBe(true)
    expect(wrapper!.find('[data-stationary-mark]').exists()).toBe(true)
    expect(wrapper!.findAll('[data-points] circle')).toHaveLength(9)
    expect(wrapper!.find('[data-out-of-spec]').exists()).toBe(false)
    expect(wrapper!.find('[data-spec-share]').exists()).toBe(false)
    expect(wrapper!.find('[data-plot]').attributes('aria-label')).toBe('強度：橫軸 溫度、縱軸 時間。方向鍵移動游標查看預測值')
  })

  it('規格：規格外斜線、邊界線、符合比例', () => {
    mountIt({ spec: { lower: 8, upper: 10 } })
    expect(wrapper!.find('[data-out-of-spec]').attributes('d')).toBeTruthy()
    expect(wrapper!.findAll('[data-spec-line]').length).toBe(2)
    const share = wrapper!.find('[data-spec-share]').text()
    expect(share).toMatch(/^範圍內 \d+% 的組合符合規格$/)
    expect(wrapper!.text()).toContain('規格外')
  })

  it('規格外的斜線貼著規格線，不是一格一格的鋸齒', () => {
    const points = (d: string) => (d.match(/-?[\d.]+,-?[\d.]+/g) ?? []).map((p) => p.split(',').map((v) => Number(v).toFixed(2)).join())
    const out = () => wrapper!.find('[data-out-of-spec]').attributes('d')!
    // 上限：斜線的範圍就是規格線圍起來的地方
    mountIt({ spec: { upper: 9 } })
    expect(out()).toBe(wrapper!.find('[data-spec-line]').attributes('d'))
    wrapper!.unmount()
    // 下限：同一條線的另一邊，線上每一點都在斜線的邊緣上（沿著繪圖區外緣收尾的部分會被裁掉，不算）
    mountIt({ spec: { lower: 9 } })
    const edge = new Set(points(out()))
    const bottom = 10 + Number(wrapper!.find('[data-plot-area]').attributes('height'))
    const line = points(wrapper!.find('[data-spec-line]').attributes('d')!).filter((p) => Number(p.split(',')[1]) <= bottom)
    expect(line.length).toBeGreaterThan(50)
    expect(line.filter((p) => !edge.has(p))).toEqual([])
    wrapper!.unmount()
    // 兩邊都有
    mountIt({ spec: { lower: 8, upper: 10 } })
    expect(out().match(/Z/g)!.length).toBeGreaterThanOrEqual(2)
  })

  it('鍵盤移動游標：提示框、hover 事件、Home 到最佳點、Esc 清除', async () => {
    const inner = mountIt({ spec: { upper: 9 } })
    const plot = wrapper!.find('[data-plot]')
    await plot.trigger('keydown', { key: 'ArrowRight' }) // 第一次：放到中心
    let last = inner().emitted('hover')!.at(-1)![0] as { x: number; y: number; z: number }
    expect(last).toEqual({ x: 50, y: 20, z: 10 })
    expect(wrapper!.find('[data-tooltip]').text()).toContain('預測 10')
    expect(wrapper!.find('[data-tooltip]').text()).toContain('規格外')
    await plot.trigger('keydown', { key: 'ArrowRight' })
    await plot.trigger('keydown', { key: 'ArrowUp', shiftKey: true })
    last = inner().emitted('hover')!.at(-1)![0] as typeof last
    expect(last.x).toBeCloseTo(51, 9)
    expect(last.y).toBeCloseTo(22, 9)
    expect(last.z).toBeCloseTo(f(51, 22), 9)
    expect(wrapper!.find('[data-cursor]').exists()).toBe(true)
    expect(wrapper!.text()).toContain('溫度 51、時間 22：預測')
    // 不會超出範圍
    for (let i = 0; i < 30; i++) await plot.trigger('keydown', { key: 'ArrowDown' })
    expect((inner().emitted('hover')!.at(-1)![0] as typeof last).y).toBe(15)
    await plot.trigger('keydown', { key: 'Home' })
    last = inner().emitted('hover')!.at(-1)![0] as typeof last
    expect(last.x).toBeCloseTo(53.04, 1)
    await plot.trigger('keydown', { key: 'a' })
    await plot.trigger('keydown', { key: 'Escape' })
    expect(inner().emitted('hover')!.at(-1)![0]).toBeNull()
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
    await plot.trigger('keydown', { key: 'ArrowLeft' })
    await plot.trigger('blur')
    expect(wrapper!.find('[data-cursor]').exists()).toBe(false)
  })

  it('反應值名稱：寫在色階上方、提示框與念出來的文字；沒給時不佔位置', async () => {
    mountIt()
    expect(wrapper!.find('[data-legend-title]').exists()).toBe(false)
    const top = () => Number(wrapper!.find('[data-plot-area]').attributes('y'))
    const before = top()
    wrapper!.unmount()

    mountIt({ responseLabel: '拉力（g）' })
    expect(wrapper!.find('[data-legend-title]').text()).toBe('拉力（g）')
    expect(top()).toBeGreaterThan(before)
    expect(Number(wrapper!.find('[data-legend-title]').attributes('y'))).toBeLessThan(top())
    expect(wrapper!.find('[data-plot]').attributes('aria-label')).toBe('回應曲面等高線圖：橫軸 溫度、縱軸 時間，顏色是預測拉力（g）。方向鍵移動游標查看預測值')
    await wrapper!.find('[data-plot]').trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper!.find('[data-tooltip]').text()).toContain('預測拉力（g） 10')
    expect(wrapper!.text()).toContain('溫度 50、時間 20：預測拉力（g） 10')
  })

  it('反應值名稱太長時截短，完整名稱放在 title；英文介面', async () => {
    const name = 'Average bond pull strength of the second wire measured after thermal cycling at the outer pad'
    mountIt({ responseLabel: name, width: 320 }, enUS)
    expect(wrapper!.find('[data-legend-title]').text()).toMatch(/^Average bond.*…$/)
    expect(wrapper!.find('[data-legend-title] title').text()).toBe(name)
    await wrapper!.find('[data-plot]').trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper!.find('[data-tooltip]').text()).toContain(`Predicted ${name} 10`)
    expect(wrapper!.text()).toContain(`predicted ${name} 10`)
  })

  it('滑鼠移動與離開', async () => {
    const inner = mountIt()
    const hit = wrapper!.find('rect.cursor-crosshair')
    const move = async (clientX: number, clientY: number) => {
      hit.element.dispatchEvent(new MouseEvent('pointermove', { clientX, clientY, bubbles: true }))
      await wrapper!.vm.$nextTick()
    }
    hit.element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => ({}) })
    await move(150, 25)
    const p = inner().emitted('hover')!.at(-1)![0] as { x: number; y: number }
    expect(p.x).toBeCloseTo(55, 9)
    expect(p.y).toBeCloseTo(22.5, 9)
    // 游標在右半邊：提示框往左放
    expect(wrapper!.find('[data-tooltip]').attributes('style')).toContain('translateX(-100%)')
    await move(-50, 500)
    const q = inner().emitted('hover')!.at(-1)![0] as { x: number; y: number }
    expect([q.x, q.y]).toEqual([40, 15])
    await hit.trigger('pointerleave')
    expect(inner().emitted('hover')!.at(-1)![0]).toBeNull()
    hit.element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) })
    await move(10, 10)
    expect(inner().emitted('hover')!.at(-1)![0]).toMatchObject({ x: 40, y: 25 })
  })

  it('目標值、指定範圍（駐點在範圍外）、格式與 expose', () => {
    const inner = mountIt({ goal: 'target', target: 8, xDomain: [40, 48], yDomain: [15, 25], valueFormat: (v: number) => `${v.toFixed(1)} N`, showPoints: false })
    expect(wrapper!.find('[data-optimum]').text()).toMatch(/^範圍內最接近 8\.0 N：.*預測 8\.0 N$/)
    expect(wrapper!.find('[data-stationary]').text()).toContain('（在實驗範圍外）')
    expect(wrapper!.find('[data-stationary-mark]').exists()).toBe(false)
    expect(wrapper!.find('[data-points]').exists()).toBe(false)
    const api = inner().vm as unknown as { predict: (x: number, y: number) => number; model: () => { kind: string }; optimum: () => { z: number }; stationary: () => { kind: string } }
    expect(api.predict(45, 18)).toBeCloseTo(f(45, 18), 9)
    expect(api.model().kind).toBe('quadratic')
    expect(api.optimum().z).toBeCloseTo(8, 1)
    expect(api.stationary().kind).toBe('maximum')
  })

  it('最小值；一次模型沒有駐點；反應值全部相同', () => {
    mountIt({ goal: 'min', model: 'linear' })
    expect(wrapper!.find('[data-fit]').text()).toContain('一次模型（平面）')
    expect(wrapper!.find('[data-optimum]').text()).toContain('範圍內最小')
    expect(wrapper!.find('[data-stationary]').exists()).toBe(false)
    wrapper!.unmount()
    mountIt({ data: DATA.slice(0, 9).map((r) => ({ ...r, y: 3 })) })
    expect(wrapper!.find('[data-fit]').text()).toContain('R² = 1.000')
    expect(wrapper!.findAll('[data-level]').length).toBeGreaterThan(0)
  })

  it('資料不足；自訂空白文字；英文', async () => {
    const inner = mountIt({ data: DATA.slice(0, 2) })
    expect(wrapper!.text()).toContain('至少需要 3 個有效的資料點')
    const api = inner().vm as unknown as { predict: (x: number, y: number) => number; optimum: () => unknown }
    expect(Number.isNaN(api.predict(1, 1))).toBe(true)
    expect(api.optimum()).toBeNull()
    wrapper!.unmount()
    mountIt({ data: [], emptyText: '沒有資料' })
    expect(wrapper!.text()).toContain('沒有資料')
    wrapper!.unmount()
    mountIt({ goal: 'target', target: 9, autoResize: true }, enUS)
    expect(wrapper!.find('[data-fit]').text()).toContain('Quadratic model, 9 points')
    expect(wrapper!.find('[data-optimum]').text()).toContain('Closest to 9 in range')
    expect(wrapper!.find('[data-stationary]').text()).toContain('Stationary point is a maximum')
  })
})

describe('ContourPlot 釘選比較點', () => {
  it('點擊與 Enter 釘選，列出預測值與差，Esc 先收游標再清除', async () => {
    const comp = mountIt({ spec: { lower: 9 } })
    expect(wrapper!.text()).toContain('點一下或按 Enter 釘選比較')
    await wrapper!.find('[data-plot-area]').trigger('click')
    expect(wrapper!.find('[data-pin="A"]').exists()).toBe(true)
    expect(wrapper!.find('[data-pin-row]').text()).toContain('A：溫度 40、時間 25 → 預測 1')
    expect(wrapper!.find('[data-pin-row]').text()).toContain('規格外')
    const plot = wrapper!.find('[data-plot]')
    await plot.trigger('keydown', { key: 'ArrowRight' })
    await plot.trigger('keydown', { key: 'Enter' })
    const rows = wrapper!.findAll('[data-pin-row]')
    expect(rows).toHaveLength(2)
    expect(rows[1].text()).toContain('B：溫度 50、時間 20 → 預測 10')
    expect(wrapper!.find('[data-pin-delta]').text()).toBe('B − A：+9')
    expect(wrapper!.find('[data-pin-announce]').text()).toBe('已釘選 B，預測 10')
    expect(comp().emitted('update:pins')!.slice(-1)[0]).toEqual([[{ x: 40, y: 25 }, { x: 50, y: 20 }]])
    await plot.trigger('keydown', { key: 'Escape' })
    expect(wrapper!.find('[data-cursor]').exists()).toBe(false)
    expect(wrapper!.findAll('[data-pin-row]')).toHaveLength(2)
    await plot.trigger('keydown', { key: 'Escape' })
    expect(wrapper!.find('[data-pin-panel]').exists()).toBe(false)
    expect(comp().emitted('update:pins')!.slice(-1)[0]).toEqual([[]])
  })

  it('v-model 初值、最多 maxPins 個、釘選最佳點、移除與 pinnable', async () => {
    const comp = mountIt({ pins: [{ x: 45, y: 18 }] })
    expect(wrapper!.findAll('[data-pin-row]')).toHaveLength(1)
    await wrapper!.find('[data-pin-optimum]').trigger('click')
    await wrapper!.find('[data-pin-optimum]').trigger('click')
    const last = comp().emitted('update:pins')!.slice(-1)[0][0] as { x: number; y: number }[]
    expect(last).toHaveLength(2)
    expect(last[0].x).toBeCloseTo(53.04, 1)
    expect((comp().vm as unknown as { pins: () => { z: number }[] }).pins()[1].z).toBeCloseTo(10.39, 2)
    await wrapper!.findAll('[data-pin-remove]')[0].trigger('click')
    expect(wrapper!.findAll('[data-pin-row]')).toHaveLength(1)
    wrapper!.unmount()
    mountIt({ pinnable: false })
    expect(wrapper!.find('[data-pin-optimum]').exists()).toBe(false)
    await wrapper!.find('[data-plot-area]').trigger('click')
    expect(wrapper!.find('[data-pin-panel]').exists()).toBe(false)
  })
})
