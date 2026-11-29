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
    expect(feed.findAll('path')).toHaveLength(1)
    expect(wrapper!.find('[data-line="qc:C-D"]').findAll('path')).toHaveLength(2)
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
