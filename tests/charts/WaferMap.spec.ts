import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import WaferMap from '@/components/library/charts/WaferMap.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { dieRect, farthestCorner, layoutWafer, normalizeRegion, inRegion, summarizeRegion } from '@/components/library/charts/utils/waferMap'

/**
 * 5 × 5 的晶圓，四個角沒有晶粒（21 顆）。
 * bin 1 良品；中心 (2,2) 是 bin 3、(4,2) 是 bin 7。
 * 圖 200 × 200：jsdom 的 getBoundingClientRect 是 0，clientX / clientY 就是畫布座標。
 */
type Die = { id: string; x: number; y: number; bin: number; v: number }
const DIES: Die[] = []
for (let y = 0; y <= 4; y++)
  for (let x = 0; x <= 4; x++) {
    if ((x === 0 || x === 4) && (y === 0 || y === 4)) continue
    DIES.push({ id: `D${x}${y}`, x, y, bin: x === 2 && y === 2 ? 3 : x === 4 && y === 2 ? 7 : 1, v: x + y })
  }
const GRID = { minX: 0, maxX: 4, minY: 0, maxY: 4 }
const LAYOUT = layoutWafer({ width: 200, height: 200, grid: GRID, reach: farthestCorner(DIES, GRID) })
const centerOf = (x: number, y: number) => {
  const r = dieRect(LAYOUT, x, y)
  return { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }
}

let fills: Array<{ color: string; x: number; y: number }> = []
beforeEach(() => {
  fills = []
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function () {
    const ctx = {
      fillStyle: '',
      setTransform: () => {},
      clearRect: () => {},
      fillRect: (x: number, y: number) => fills.push({ color: ctx.fillStyle, x, y }),
    }
    return ctx as unknown as CanvasRenderingContext2D
  })
})

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

async function mountMap(props: Record<string, unknown> = {}) {
  wrapper = mount(WaferMap, { props: { data: DIES, width: 200, height: 200, keyField: 'id', ...props }, attachTo: document.body })
  await nextTick()
  await nextTick()
  return wrapper
}

const hit = (w: VueWrapper) => w.find('.wafer-hit')
/** 畫在某顆晶粒位置的顏色 */
const colorAt = (x: number, y: number) => {
  const r = dieRect(LAYOUT, x, y)
  return fills.filter((f) => Math.abs(f.x - r.x) < 1 && Math.abs(f.y - r.y) < 1).at(-1)?.color
}

describe('WaferMap', () => {
  it('每顆晶粒畫一次；良率與各 bin 顆數；外框與缺口', async () => {
    const w = await mountMap()
    expect(fills).toHaveLength(21)
    expect(w.find('.wafer-yield').text()).toContain('90.5%')
    expect(w.find('.wafer-yield').text()).toContain('19 / 21')
    const legend = w.findAll('.wafer-legend-item').map((b) => b.findAll('span').slice(1).map((s) => s.text()).join(' '))
    expect(legend).toEqual(['1 · 良品 19', '3 1', '7 1'])
    expect(w.find('circle.wafer-frame').exists()).toBe(true)
    expect(w.find('polygon.wafer-notch').exists()).toBe(true)
    expect(hit(w).attributes('aria-label')).toBe('晶圓圖，21 顆晶粒，良率 90.5%。方向鍵逐顆移動，Enter 選取')
  })

  it('bins 設定的顏色、標籤與 pass；沒設定的 bin 自動配色', async () => {
    const w = await mountMap({
      bins: [
        { value: 1, label: 'Good', color: '#00aa00' },
        { value: 3, label: '短路', color: '#ff0000' },
      ],
    })
    expect(colorAt(2, 2)).toBe('#ff0000')
    expect(colorAt(1, 1)).toBe('#00aa00')
    expect(colorAt(4, 2)).toMatch(/var\(--t-chart-2\)|rgb/)
    expect(w.findAll('.wafer-legend-item').map((b) => b.findAll('span')[1].text())).toEqual(['Good', '短路', '7'])
    // 設定裡沒寫 pass 的 bin 1 依 passBins 算良品
    expect(w.findAll('.wafer-legend-item')[0].text()).toContain('良品')
  })

  it('圖例點一下淡化該 bin（不移除）並送出 update:hiddenBins', async () => {
    const w = await mountMap({ bins: [{ value: 3, color: '#ff0000' }] })
    const item = w.findAll('.wafer-legend-item')[0]
    expect(item.attributes('aria-pressed')).toBe('true')
    fills = []
    await item.trigger('click')
    await nextTick()
    expect(w.emitted('update:hiddenBins')![0][0]).toEqual(['3'])
    expect(item.attributes('aria-pressed')).toBe('false')
    expect(colorAt(2, 2)).not.toBe('#ff0000')
    expect(fills.filter((f) => f.color === '#ff0000')).toHaveLength(0)
  })

  it('滑鼠移到晶粒上顯示提示框並送出 die-hover；點擊送出 die-click', async () => {
    const w = await mountMap()
    await hit(w).trigger('mousemove', centerOf(4, 2))
    expect(w.find('.wafer-tooltip').text()).toContain('座標 (4, 2)')
    expect(w.find('.wafer-tooltip').text()).toContain('Bin 7')
    const hover = w.emitted('die-hover')![0][0] as { x: number; y: number; bin: string; pass: boolean; datum: Die }
    expect(hover).toMatchObject({ x: 4, y: 2, bin: '7', pass: false })
    expect(hover.datum.id).toBe('D42')
    await hit(w).trigger('click', centerOf(1, 3))
    expect(w.emitted('die-click')![0][0]).toMatchObject({ x: 1, y: 3, pass: true })
    // 角落沒有晶粒
    await hit(w).trigger('mousemove', centerOf(0, 0))
    expect(w.find('.wafer-tooltip').exists()).toBe(false)
    expect(w.emitted('die-hover')!.at(-1)![0]).toBeNull()
    await hit(w).trigger('click', centerOf(0, 0))
    expect(w.emitted('die-click')).toHaveLength(1)
  })

  it('鍵盤：第一次按方向鍵到中心，之後逐顆移動並念出；Enter 選取、Escape 離開', async () => {
    const w = await mountMap()
    const live = () => w.find('[aria-live="polite"]').text()
    await hit(w).trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toBe('座標 (2, 2), Bin 3')
    expect(w.find('rect.wafer-cursor').exists()).toBe(true)
    await hit(w).trigger('keydown', { key: 'ArrowRight' })
    await hit(w).trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toBe('座標 (4, 2), Bin 7')
    await hit(w).trigger('keydown', { key: 'ArrowDown' }) // (4,3)
    await hit(w).trigger('keydown', { key: 'ArrowDown' }) // (4,4) 是空的角落 → 停在原地
    expect(live()).toBe('座標 (4, 3), Bin 1 · 良品')
    await hit(w).trigger('keydown', { key: 'Enter' })
    expect(w.emitted('die-click')![0][0]).toMatchObject({ x: 4, y: 3 })
    await hit(w).trigger('keydown', { key: 'Escape' })
    expect(w.find('rect.wafer-cursor').exists()).toBe(false)
    await hit(w).trigger('keydown', { key: 'a' })
    expect(w.emitted('die-click')).toHaveLength(1)
  })

  it('數值模式：依數值上色、顯示色階；沒有良率與 bin 圖例', async () => {
    const w = await mountMap({ valueField: 'v', valueColors: ['#000000', '#ffffff'], valueFormat: (v: number) => v.toFixed(1) })
    // 角落沒有晶粒：v 的範圍是 1..7
    expect(colorAt(0, 1)).toBe('rgb(0, 0, 0)')
    expect(colorAt(2, 2)).toBe('rgb(128, 128, 128)')
    expect(colorAt(4, 3)).toBe('rgb(255, 255, 255)')
    expect(w.find('.wafer-yield').exists()).toBe(false)
    expect(w.find('.wafer-legend-item').exists()).toBe(false)
    expect(w.findAll('.wafer-scale > span').map((s) => s.text())).toEqual(['1.0', '', '7.0'])
    await hit(w).trigger('mousemove', centerOf(3, 3))
    expect(w.find('.wafer-tooltip').text()).toContain('數值: 6.0')
  })

  it('數值模式預設 viridis；缺值畫成淡色；所有值相同時不會除以零', async () => {
    const data = DIES.map((d) => ({ ...d, v: d.x === 2 && d.y === 2 ? null : 5 }))
    await mountMap({ data, valueField: 'v' })
    const colors = new Set(fills.map((f) => f.color))
    expect(colors.size).toBe(2)
  })

  it('rings：分區良率與同心圓分界', async () => {
    const w = await mountMap({ rings: 2 })
    const zones = w.findAll('.wafer-ring-yield > div').map((d) => d.text())
    expect(zones).toHaveLength(2)
    expect(zones[0]).toMatch(/^中心/)
    expect(zones[1]).toMatch(/^外圈/)
    // 分區良率清單由 dl 外的 sr-only 標題命名（dl 裡只能放 dt / dd）
    const dl = w.find('dl')
    const title = w.find(`#${dl.attributes('aria-labelledby')}`)
    expect(title.exists()).toBe(true)
    expect(title.text()).not.toBe('')
    expect(w.findAll('.wafer-rings circle')).toHaveLength(1)
  })

  it('panel 外形、flipY、highlightKey、title', async () => {
    const w = await mountMap({ shape: 'panel', flipY: true, highlightKey: 'D13', title: 'Lot A / #07' })
    expect(w.find('rect.wafer-frame').exists()).toBe(true)
    expect(w.find('polygon.wafer-notch').exists()).toBe(false)
    expect(w.find('h3').text()).toBe('Lot A / #07')
    expect(hit(w).attributes('aria-label')).toMatch(/^Lot A \/ #07：晶圓圖/)
    const l = layoutWafer({ width: 200, height: 200, grid: { minX: 0, maxX: 4, minY: 0, maxY: 4 }, shape: 'panel', flipY: true })
    expect(Number(w.find('rect.wafer-highlight').attributes('y'))).toBeCloseTo(dieRect(l, 1, 3).y - 1)
  })

  it('grid 固定範圍；tooltipFormatter；enableTooltip=false', async () => {
    const w = await mountMap({ grid: { minX: -2, maxX: 6, minY: -2, maxY: 6 }, tooltipFormatter: (i: { x: number; datum: Die }) => [`#${i.datum.id}`] })
    const l = layoutWafer({ width: 200, height: 200, grid: { minX: -2, maxX: 6, minY: -2, maxY: 6 } })
    const r = dieRect(l, 2, 2)
    await hit(w).trigger('mousemove', { clientX: r.x + 1, clientY: r.y + 1 })
    expect(w.find('.wafer-tooltip').text()).toBe('#D22')
    await w.setProps({ enableTooltip: false })
    await hit(w).trigger('mousemove', centerOf(1, 1))
    expect(w.find('.wafer-tooltip').exists()).toBe(false)
  })

  it('沒有資料時顯示空狀態', async () => {
    const w = await mountMap({ data: [] })
    expect(w.text()).toContain('沒有晶粒資料')
    expect(w.find('canvas').exists()).toBe(false)
  })

  it('語系：enUS', async () => {
    wrapper = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(WaferMap, { data: DIES, width: 200, height: 200, rings: 3 })) }, { attachTo: document.body })
    await nextTick()
    expect(wrapper.find('.wafer-yield').text()).toContain('Yield')
    expect(wrapper.find('.wafer-yield').text()).toContain('(19 / 21 dies)')
    expect(wrapper.find('.wafer-hit').attributes('aria-label')).toMatch(/^Wafer map, 21 dies, yield 90.5%/)
    expect(wrapper.findAll('.wafer-ring-yield > div').map((d) => d.text().split(/\d/)[0])).toEqual(['Center', 'Ring ', 'Edge'])
  })

  it('ref summary() / redraw()', async () => {
    const w = await mountMap()
    const vm = w.vm as unknown as { summary: () => { pass: number; total: number }; redraw: () => void }
    expect(vm.summary()).toMatchObject({ pass: 19, total: 21 })
    fills = []
    vm.redraw()
    expect(fills).toHaveLength(21)
  })
  describe('框選區域', () => {
    const winMouse = (type: string, pt: { clientX: number; clientY: number }) =>
      window.dispatchEvent(new MouseEvent(type, { clientX: pt.clientX, clientY: pt.clientY, button: 0 }))

    it('拖曳框選：預覽框、放開送出 update:region、區域良率與全片差距；拖曳後的 click 不算點晶粒', async () => {
      const w = await mountMap({ regionSelect: true })
      expect(w.find('[data-region-hint]').text()).toBe('拖曳框選一塊區域看良率（或聚焦後按 Shift + 方向鍵）')
      await hit(w).trigger('mousedown', { ...centerOf(2, 1), button: 0 })
      winMouse('mousemove', centerOf(4, 3))
      await nextTick()
      const preview = w.find('[data-wafer-region]')
      expect(preview.exists()).toBe(true)
      const a = dieRect(LAYOUT, 2, 1)
      const b = dieRect(LAYOUT, 4, 3)
      expect(Number(preview.attributes('x'))).toBeCloseTo(a.x)
      expect(Number(preview.attributes('width'))).toBeCloseTo(b.x + b.width - a.x)
      expect(w.emitted('update:region')).toBeFalsy()
      winMouse('mouseup', centerOf(4, 3))
      await nextTick()
      await hit(w).trigger('click', centerOf(4, 3))
      expect(w.emitted('die-click')).toBeFalsy()
      expect(w.emitted('update:region')!.at(-1)).toEqual([{ x0: 2, y0: 1, x1: 4, y1: 3 }])
      expect(w.find('[data-region-label]').text()).toBe('選取區域 X 2–4、Y 1–3')
      expect(w.find('[data-region-stats]').text()).toBe('9 顆，良率 77.8%（全片 90.5%，低 12.7 個百分點）')
      expect(w.find('.wafer-map > .sr-only[aria-live]').text()).toBe('選取區域 X 2–4、Y 1–3 9 顆，良率 77.8%（全片 90.5%，低 12.7 個百分點）')
      // 之後一般的點擊照常是點晶粒
      await hit(w).trigger('mousedown', { ...centerOf(1, 3), button: 0 })
      winMouse('mouseup', centerOf(1, 3))
      await hit(w).trigger('click', centerOf(1, 3))
      expect(w.emitted('die-click')).toHaveLength(1)
      expect(w.emitted('update:region')).toHaveLength(1)
    })

    it('拖出格子範圍時夾在邊上；清除區域；沒開 regionSelect 時拖曳沒有作用', async () => {
      const w = await mountMap({ regionSelect: true })
      await hit(w).trigger('mousedown', { ...centerOf(1, 1), button: 0 })
      winMouse('mousemove', { clientX: 9999, clientY: -50 })
      winMouse('mouseup', { clientX: 9999, clientY: -50 })
      await nextTick()
      expect(w.emitted('update:region')!.at(-1)).toEqual([{ x0: 1, y0: 0, x1: 4, y1: 1 }])
      await w.find('[data-clear-region]').trigger('click')
      expect(w.emitted('update:region')!.at(-1)).toEqual([null])
      expect(w.find('[data-wafer-region]').exists()).toBe(false)
      wrapper!.unmount()
      const w2 = await mountMap()
      await hit(w2).trigger('mousedown', { ...centerOf(1, 1), button: 0 })
      winMouse('mousemove', centerOf(3, 3))
      winMouse('mouseup', centerOf(3, 3))
      await nextTick()
      expect(w2.emitted('update:region')).toBeFalsy()
      expect(w2.find('[data-region-panel]').exists()).toBe(false)
    })

    it('鍵盤：Shift + 方向鍵從游標框選；Esc 先清除區域、再收掉游標', async () => {
      const w = await mountMap({ regionSelect: true })
      await hit(w).trigger('keydown', { key: 'ArrowRight' }) // 游標到中心 (2,2)
      await hit(w).trigger('keydown', { key: 'ArrowRight', shiftKey: true }) // (3,2)
      await hit(w).trigger('keydown', { key: 'ArrowDown', shiftKey: true }) // (3,3)
      expect(w.emitted('update:region')!.at(-1)).toEqual([{ x0: 2, y0: 2, x1: 3, y1: 3 }])
      expect(w.find('[data-region-stats]').text()).toBe('4 顆，良率 75.0%（全片 90.5%，低 15.5 個百分點）')
      // 放開 Shift 移動：不改區域；再按 Shift 以新位置為一角
      await hit(w).trigger('keydown', { key: 'ArrowLeft' }) // (2,3)
      expect(w.emitted('update:region')).toHaveLength(2)
      await hit(w).trigger('keydown', { key: 'ArrowLeft', shiftKey: true }) // (1,3)
      expect(w.emitted('update:region')!.at(-1)).toEqual([{ x0: 1, y0: 3, x1: 2, y1: 3 }])
      await hit(w).trigger('keydown', { key: 'Escape' })
      expect(w.emitted('update:region')!.at(-1)).toEqual([null])
      expect(w.find('.wafer-cursor').exists()).toBe(true)
      await hit(w).trigger('keydown', { key: 'Escape' })
      expect(w.find('.wafer-cursor').exists()).toBe(false)
    })

    it('v-model:region 初始值與外部更新（自動排序兩角）；數值模式顯示平均、最小、最大；expose', async () => {
      const w = await mountMap({ regionSelect: true, valueField: 'v', region: { x0: 1, y0: 1, x1: 0, y1: 0 } })
      expect(w.find('[data-region-label]').text()).toBe('選取區域 X 0–1、Y 0–1')
      expect(w.find('[data-region-stats]').text()).toBe('3 顆，平均 1.333、最小 1、最大 2')
      await w.setProps({ region: { x0: 0, y0: 0, x1: 0, y1: 0 } })
      expect(w.find('[data-region-stats]').text()).toBe('這塊區域沒有晶粒')
      const vm = w.vm as unknown as {
        setRegion: (r: { x0: number; y0: number; x1: number; y1: number } | null) => void
        clearRegion: () => void
        regionSummary: () => { total: number; mean: number } | null
      }
      vm.setRegion({ x0: 4, y0: 3, x1: 3, y1: 1 })
      await nextTick()
      expect(w.emitted('update:region')!.at(-1)).toEqual([{ x0: 3, y0: 1, x1: 4, y1: 3 }])
      expect(vm.regionSummary()).toMatchObject({ total: 6, mean: 5.5 })
      vm.clearRegion()
      await nextTick()
      expect(vm.regionSummary()).toBeNull()
    })

    it('英文語系', async () => {
      wrapper = mount(() => h(ChptConfigProvider, { locale: enUS }, () => h(WaferMap, { data: DIES, width: 200, height: 200, regionSelect: true, region: { x0: 2, y0: 1, x1: 4, y1: 3 } })), { attachTo: document.body })
      await nextTick()
      expect(wrapper.find('[data-region-stats]').text()).toBe('9 dies, yield 77.8% (wafer 90.5%, −12.7 pts)')
      expect(wrapper.find('[data-clear-region]').text()).toBe('Clear area')
    })

    it('utils：normalizeRegion / inRegion / summarizeRegion', () => {
      expect(normalizeRegion({ x: 3, y: 0 }, { x: 1, y: 2 })).toEqual({ x0: 1, y0: 0, x1: 3, y1: 2 })
      const r = { x0: 0, y0: 0, x1: 1, y1: 1 }
      expect(inRegion(r, 1, 1)).toBe(true)
      expect(inRegion(r, 2, 1)).toBe(false)
      const s = summarizeRegion([{ x: 0, y: 0, pass: true, value: 2 }, { x: 1, y: 1, pass: false, value: null }, { x: 5, y: 5, pass: true, value: 9 }], r)
      expect(s).toEqual({ total: 2, pass: 1, yield: 0.5, valued: 1, mean: 2, min: 2, max: 2 })
      const e = summarizeRegion([], r)
      expect(e.yield).toBeNull()
      expect(Number.isNaN(e.mean)).toBe(true)
    })
  })
})
