import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import SpaghettiDiagram from '@/components/library/charts/SpaghettiDiagram.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { SpaghettiRoute, SpaghettiStation } from '@/components/library/charts/utils/spaghetti'

const S: SpaghettiStation[] = [
  { id: 'A', label: '倉庫', x: 0, y: 0 },
  { id: 'B', label: '線一', x: 10, y: 0 },
  { id: 'C', label: '線二', x: 10, y: 10 },
  { id: 'D', label: '品保', x: 0, y: 10 },
]
const AFTER: SpaghettiRoute[] = [
  { id: 'feed', label: '補料', stops: ['A', 'B', 'A'], count: 4 },
  { id: 'qc', label: '巡檢', stops: ['D', 'C'], count: 1, color: 'rgb(1, 2, 3)' },
]
const BEFORE: SpaghettiRoute[] = [
  { id: 'feed', label: '補料', stops: ['A', 'C', 'A'], count: 4 },
  { id: 'qc', label: '巡檢', stops: ['D', 'B'], count: 1 },
  { id: 'old', label: '舊路線', stops: ['B', 'D'], count: 1 },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const comp = () => h(SpaghettiDiagram, { stations: S, routes: AFTER, width: 700, height: 400, ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return () => wrapper!.findComponent(SpaghettiDiagram)
}

describe('SpaghettiDiagram', () => {
  it('路線、粗細、箭頭、站點與統計', () => {
    mountIt({ title: '動線' })
    expect(wrapper!.find('[data-view]').exists()).toBe(false) // 沒有 baseline：不顯示切換
    expect(wrapper!.find('[data-total]').text()).toBe('90 m') // 補料 20 × 4 + 巡檢 10
    expect(wrapper!.find('[data-crossings]').text()).toBe('0')
    const feed = wrapper!.find('[data-line="feed:A-B"]')
    expect(feed.attributes('data-trips')).toBe('8')
    expect(Number(feed.find('path').attributes('stroke-width'))).toBeGreaterThan(Number(wrapper!.find('[data-line="qc:C-D"] path').attributes('stroke-width')))
    // 補料來回兩個方向：不畫箭頭；巡檢單向：有箭頭
    expect(feed.findAll('path:not([data-line-hit])')).toHaveLength(1)
    expect(wrapper!.find('[data-line="qc:C-D"]').findAll('path:not([data-line-hit])')).toHaveLength(2)
    expect(wrapper!.find('[data-line="qc:C-D"] path').attributes('stroke')).toBe('rgb(1, 2, 3)')
    expect(wrapper!.findAll('[data-station]')).toHaveLength(4)
    expect(wrapper!.find('svg').attributes('aria-label')).toBe('動線：2 條路線，總移動距離 90 m，0 處交叉')
    expect(wrapper!.find('[data-route-row="feed"]').text()).toContain('80 m')
    expect(wrapper!.find('[data-busiest]').text()).toContain('倉庫 ↔ 線一：8 趟 × 10 m')
  })

  it('點選圖例標示單一路線', async () => {
    mountIt()
    const btn = wrapper!.find('[data-route="qc"]')
    await btn.trigger('click')
    expect(btn.attributes('aria-pressed')).toBe('true')
    expect(wrapper!.find('[data-line="feed:A-B"]').attributes('opacity')).toBe('0.12')
    expect(wrapper!.find('[data-line="qc:C-D"]').attributes('opacity')).toBe('0.9')
    await btn.trigger('click')
    expect(wrapper!.find('[data-line="feed:A-B"]').attributes('opacity')).toBe('0.9')
  })

  it('改善前後：切換、並排比較、交叉與減少比例', async () => {
    const inner = mountIt({ baseline: BEFORE, zones: [{ label: '倉庫區', x: -1, y: -1, w: 3, h: 12 }] })
    expect(wrapper!.findAll('[data-scene]').map((s) => s.attributes('data-scene'))).toEqual(['after'])
    await wrapper!.find('[data-view="before"]').trigger('click')
    expect(inner().emitted('update:view')![0]).toEqual(['before'])
    expect(wrapper!.findAll('[data-scene]').map((s) => s.attributes('data-scene'))).toEqual(['before'])
    // 改善前：補料走對角線、巡檢 D–B 與舊路線同一段 → A–C 與 B–D 交叉
    expect(wrapper!.find('[data-crossings]').text()).toBe('1')
    expect(wrapper!.findAll('[data-crossing]')).toHaveLength(1)
    // 同一段兩條路線：線段左右錯開
    const q = wrapper!.find('[data-line="qc:B-D"] path').attributes('d')
    const o = wrapper!.find('[data-line="old:B-D"] path').attributes('d')
    expect(q).not.toBe(o)
    expect(wrapper!.find('[data-route-row="old"]').exists()).toBe(true)
    await wrapper!.find('[data-view="compare"]').trigger('click')
    expect(wrapper!.findAll('[data-scene]').map((s) => s.attributes('data-scene'))).toEqual(['before', 'after'])
    expect(wrapper!.find('[data-reduction]').text()).toMatch(/^距離減少 \d+%（少走 [\d.]+ m）$/)
    expect(wrapper!.find('[data-comparison]').text()).toContain('動線交叉 1 → 0')
    expect(wrapper!.find('[data-routes]').exists()).toBe(false)
    // 圖例包含兩邊的路線
    expect(wrapper!.findAll('[data-route]').map((b) => b.attributes('data-route'))).toEqual(['feed', 'qc', 'old'])
    const api = inner().vm as unknown as { summary: () => { trips: number }; comparison: () => { distanceSaved: number } | null }
    expect(api.summary().trips).toBe(5)
    expect(api.comparison()!.distanceSaved).toBeGreaterThan(0)
  })

  it('距離變長時顯示增加；受控 view；布置改變', () => {
    const moved = S.map((s) => (s.id === 'B' ? { ...s, x: 30 } : s))
    mountIt({ stations: moved, baseline: AFTER, baselineStations: S, view: 'compare', floor: { width: 32, depth: 12 } })
    expect(wrapper!.find('[data-reduction]').text()).toMatch(/^距離增加 \d+%（多走 [\d.,]+ m）$/)
    expect(wrapper!.findAll('[data-scene]')).toHaveLength(2)
  })

  it('直角距離、缺少的站點、沒有站點、英文', () => {
    mountIt({ metric: 'manhattan', routes: [{ id: 'x', label: 'X', stops: ['A', 'C', 'Z'] }], showCrossings: false })
    expect(wrapper!.find('[data-total]').text()).toBe('20 m')
    expect(wrapper!.find('[data-line="x:A-C"] path').attributes('d')!.split('L')).toHaveLength(3)
    expect(wrapper!.find('[data-warning]').text()).toBe('「X」有不存在的站點：Z')
    wrapper!.unmount()
    // 垂直優先的轉角（B 擋在先橫後直的路上）
    mountIt({ metric: 'manhattan', stations: [...S, { id: 'E', label: 'E', x: 20, y: 10 }], routes: [{ id: 'y', label: 'Y', stops: ['B', 'E'] }, { id: 'z', label: 'Z', stops: ['A', 'C'] }] })
    expect(wrapper!.find('[data-line="z:A-C"] path').attributes('d')).toBeTruthy()
    wrapper!.unmount()
    mountIt({ stations: [], routes: [] })
    expect(wrapper!.text()).toContain('沒有站點')
    wrapper!.unmount()
    mountIt({ stations: [], routes: [], emptyText: '尚未設定' })
    expect(wrapper!.text()).toContain('尚未設定')
    wrapper!.unmount()
    mountIt({ baseline: BEFORE, autoResize: true, unit: 'ft' }, enUS)
    expect(wrapper!.find('[data-total]').text()).toBe('90 ft')
    expect(wrapper!.find('[data-view="compare"]').text()).toBe('Compare')
    expect(wrapper!.find('[data-route="feed"]').attributes('aria-label')).toBe('Highlight "補料"')
  })
})

describe('SpaghettiDiagram：選取、提示與站點進出', () => {
  it('滑過路段顯示趟數與距離；點路段選取路線（再點取消）', async () => {
    const get = mountIt()
    const hit = wrapper!.find('[data-line="feed:A-B"] [data-line-hit]')
    await hit.trigger('mouseenter')
    const tip = wrapper!.find('[data-tooltip]')
    expect(tip.text()).toContain('補料')
    expect(tip.text()).toContain('倉庫 ↔ 線一（來回）')
    expect(tip.text()).toContain('8 趟 × 10 m = 80 m')
    await hit.trigger('click')
    expect(get().emitted('route-click')![0][0]).toMatchObject({ id: 'feed' })
    expect(get().emitted('update:selectedRoute')!.at(-1)).toEqual(['feed'])
    expect(wrapper!.find('[data-selected-text]').text()).toContain('已選：補料')
    expect(wrapper!.find('[data-line="qc:C-D"]').attributes('opacity')).toBe('0.12')
    await hit.trigger('click')
    expect(get().emitted('update:selectedRoute')!.at(-1)).toEqual([null])
    await wrapper!.find('svg').trigger('mouseleave')
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
  })

  it('點站點：列出進出路段，其他路段淡化；關閉按鈕清除', async () => {
    const get = mountIt()
    await wrapper!.find('[data-station="A"]').trigger('click')
    expect(get().emitted('station-click')![0][0]).toMatchObject({ id: 'A' })
    expect(get().emitted('update:selectedStation')!.at(-1)).toEqual(['A'])
    expect(wrapper!.find('[data-station="A"]').attributes('data-selected')).toBe('true')
    expect(wrapper!.find('[data-station-visits]').text()).toBe('進出 8 趟，連到 1 個站點')
    expect(wrapper!.find('[data-flow="B"]').text()).toBe('↔ 線一：8 趟 × 10 m（補料）')
    expect(wrapper!.find('[data-line="qc:C-D"]').attributes('opacity')).toBe('0.12')
    expect(wrapper!.find('[data-line="feed:A-B"]').attributes('opacity')).toBe('0.9')
    await wrapper!.find('[data-close-station]').trigger('click')
    expect(get().emitted('update:selectedStation')!.at(-1)).toEqual([null])
    expect(wrapper!.find('[data-station-panel]').exists()).toBe(false)
  })

  it('受控的 selectedRoute / selectedStation；清除按鈕一次清掉兩者', async () => {
    const get = mountIt({ selectedRoute: 'qc', selectedStation: 'D' })
    expect(wrapper!.find('[data-selected-text]').text()).toContain('巡檢、品保')
    expect(wrapper!.find('[data-route-row="qc"]').attributes('data-selected')).toBe('true')
    expect(wrapper!.find('[data-flow="C"]').exists()).toBe(true)
    await wrapper!.find('[data-clear-selection]').trigger('click')
    expect(get().emitted('update:selectedRoute')!.at(-1)).toEqual([null])
    expect(get().emitted('update:selectedStation')!.at(-1)).toEqual([null])
    expect(wrapper!.find('p[aria-live]').text()).toBe('已清除選取')
  })

  it('路線表的名稱按鈕可選取路線', async () => {
    const get = mountIt()
    await wrapper!.find('[data-pick-route="qc"]').trigger('click')
    expect(get().emitted('update:selectedRoute')!.at(-1)).toEqual(['qc'])
    expect(wrapper!.find('[data-pick-route="qc"]').attributes('aria-pressed')).toBe('true')
  })

  it('鍵盤：←→ 逐站、Enter 選取、↑↓ 切換路線、Esc 依序清除', async () => {
    const get = mountIt()
    const svg = wrapper!.find('svg')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper!.find('[data-tooltip]').text()).toContain('倉庫')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper!.find('[data-tooltip]').text()).toContain('線一')
    await svg.trigger('keydown', { key: 'Enter' })
    expect(get().emitted('update:selectedStation')!.at(-1)).toEqual(['B'])
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect(get().emitted('update:selectedRoute')!.at(-1)).toEqual(['feed'])
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect(get().emitted('update:selectedRoute')!.at(-1)).toEqual(['qc'])
    await svg.trigger('keydown', { key: 'Escape' }) // 先收起提示
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
    await svg.trigger('keydown', { key: 'Escape' }) // 再清站點
    expect(get().emitted('update:selectedStation')!.at(-1)).toEqual([null])
    await svg.trigger('keydown', { key: 'Escape' }) // 最後清路線
    expect(get().emitted('update:selectedRoute')!.at(-1)).toEqual([null])
  })

  it('滑過交叉點顯示是哪兩條路線；tooltip 插槽可自訂', async () => {
    const cross: SpaghettiRoute[] = [
      { id: 'h', label: '橫', stops: ['A', 'C'], count: 1 },
      { id: 'v', label: '縱', stops: ['B', 'D'], count: 1 },
    ]
    mountIt({ routes: cross })
    await wrapper!.find('[data-crossing]').trigger('mouseenter')
    const tip = wrapper!.find('[data-tooltip]').text()
    expect(tip).toContain('動線交叉')
    expect(tip).toContain('橫：倉庫 → 線二')
    expect(tip).toContain('縱：線一 → 品保')

    wrapper!.unmount()
    wrapper = mount(SpaghettiDiagram, {
      props: { stations: S, routes: AFTER, width: 700, height: 400 },
      slots: { tooltip: '<template #tooltip="{ tooltipData }"><div data-custom>{{ tooltipData?.kind }}</div></template>' },
      attachTo: document.body,
    })
    await wrapper.find('[data-station="C"]').trigger('mouseenter')
    expect(wrapper.find('[data-custom]').text()).toBe('station')
  })

  it('expose stationFlows；enableTooltip=false 不顯示預設提示', async () => {
    const get = mountIt({ enableTooltip: false })
    const vm = get().vm as unknown as { stationFlows: (id: string) => { visits: number; routes: string[] } }
    expect(vm.stationFlows('A')).toMatchObject({ visits: 8, routes: ['feed'] })
    await wrapper!.find('[data-station="A"]').trigger('mouseenter')
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
  })

  it('沒有標題、選取、前後切換時不留空的標題列', async () => {
    const root = () => wrapper!.find('.spaghetti-diagram').element
    mountIt()
    expect(root().firstElementChild!.querySelector('figure')).not.toBeNull()
    const get = mountIt({ selectedStation: 'A' })
    expect(get().find('[data-selected-text]').exists()).toBe(true)
    expect(root().firstElementChild!.contains(wrapper!.find('[data-selected-text]').element)).toBe(true)
  })
})
