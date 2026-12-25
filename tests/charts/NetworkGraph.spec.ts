import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import NetworkGraph from '@/components/library/charts/NetworkGraph.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { NetworkGraphData, NetworkLinkInput, NetworkNodeInput } from '@/components/library/charts/utils/network'
import { buildNetwork, searchNetwork } from '@/components/library/charts/utils/network'
import { mouse, pointer, swipe } from './plotMouse'

const nodes: NetworkNodeInput[] = [
  { id: 'air', label: '空壓機', group: '公用', value: 8 },
  { id: 'n2', label: '氮氣', group: '公用', value: 3 },
  { id: 'pp', label: '貼片機', group: 'SMT', value: 5 },
  { id: 'reflow', label: '迴焊爐', group: 'SMT', value: 4 },
  { id: 'mes', label: 'MES', group: '資訊', value: 6 },
  { id: 'lonely', label: '孤兒', value: 1 },
]
const links: NetworkLinkInput[] = [
  { source: 'pp', target: 'air', value: 3 },
  { source: 'reflow', target: 'n2' },
  { source: 'n2', target: 'air' },
  { source: 'pp', target: 'mes', value: 2 },
  { source: 'mes', target: 'air' },
  { source: 'pp', target: 'ghost' },
]

type Exposed = {
  fit: () => void
  zoomBy: (f: number) => void
  showPath: (a: string, b: string) => string[] | null
  relayout: () => void
  graph: () => NetworkGraphData
  view: () => { k: number; x: number; y: number }
}

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
})


/** 名稱很長的三個節點，離得夠開 */
const LONG: NetworkNodeInput[] = ['貼片機', '空壓機', '迴焊爐'].map((s, i) => ({ id: 'abc'[i], label: `${s} North building high-speed placement line`, value: 5 }))
const LONG_LINKS: NetworkLinkInput[] = [{ source: 'a', target: 'b' }, { source: 'a', target: 'c' }]

function mountIt(props: Record<string, unknown> = {}, wrap?: (n: ReturnType<typeof h>) => ReturnType<typeof h>) {
  const selected = ref<string | null>((props.selected as string | null) ?? null)
  const emitted: Record<string, unknown[]> = {}
  const rec = (n: string) => (v: unknown) => (emitted[n] ??= []).push(v)
  const chart = ref<Exposed | null>(null)
  const node = () =>
    h(NetworkGraph, {
      ref: chart,
      nodes,
      links,
      width: 602,
      height: 402,
      ...props,
      selected: selected.value,
      'onUpdate:selected': (v: string | null) => (rec('selected')(v), (selected.value = v)),
      onNodeClick: rec('click'),
      onPath: rec('path'),
      onDroppedLinks: rec('dropped'),
    })
  const w = mount({ render: () => (wrap ? wrap(node()) : node()) }, { attachTo: document.body })
  mounted.push(w)
  const g = (id: string) => w.find(`[data-node="${id}"]`)
  const opacity = (id: string) => Number(/opacity: ([\d.]+)/.exec(g(id).attributes('style') ?? '')![1])
  const vm = () => chart.value!
  /** 節點在畫面上的座標 */
  const screen = (id: string) => {
    const n = vm().graph().byId.get(id)!
    const v = vm().view()
    return [v.x + n.x * v.k, v.y + n.y * v.k] as const
  }
  return { w, g, opacity, vm, emitted, selected, screen }
}

describe('NetworkGraph', () => {
  it('節點、連線、群組圖例、aria、資料表；略過的連線回報', async () => {
    const { w, g, emitted, vm } = mountIt({ title: '相依' })
    await nextTick()
    expect(w.findAll('[data-node]')).toHaveLength(6)
    expect(w.findAll('[data-link]')).toHaveLength(5)
    expect(w.find('svg').attributes('aria-label')).toBe('相依：6 個節點、5 條連線，+ − 縮放、0 重設')
    expect(g('pp').attributes('aria-label')).toBe('貼片機，群組：SMT，連線 2 條，數值 5')
    expect(g('lonely').attributes('aria-label')).toBe('孤兒，連線 0 條，數值 1')
    expect(w.findAll('[role="group"] button').map((b) => b.text())).toEqual(['公用', 'SMT', '資訊'])
    expect(w.findAll('tbody tr')).toHaveLength(5)
    expect(w.find('tbody tr').text()).toBe('貼片機空壓機3')
    expect(emitted.dropped).toEqual([[links[5]]])
    // 版面已全覽：所有節點都在畫面裡
    for (const n of vm().graph().nodes) {
      const v = vm().view()
      const x = v.x + n.x * v.k
      const y = v.y + n.y * v.k
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(600)
      expect(y).toBeGreaterThan(0)
      expect(y).toBeLessThan(400)
    }
    // 大小：value 越大越大
    const r = (id: string) => Number(g(id).findAll('circle').at(-1)!.attributes('r'))
    expect(r('air')).toBeGreaterThan(r('n2'))
  })

  it('小節點：周圍補到 24px 都點得到，跟節點一樣；放大到夠大之後就不用補', async () => {
    const { w, g, emitted, vm } = mountIt({ nodes, nodeSize: [4, 6] })
    await nextTick()
    const hits = () => w.findAll('[data-hit-of]')
    const small = nodes.map((n) => n.id).filter((id) => Number(g(id).find('circle').attributes('r')) * vm().view().k < 12)
    expect(small).toContain('mes')
    expect(hits().map((c) => c.attributes('data-hit-of')).sort()).toEqual(small.sort())
    expect(Number(hits()[0].attributes('r')) * vm().view().k).toBeCloseTo(12)
    await w.find('[data-hit-of="mes"]').trigger('click')
    expect(emitted.selected).toEqual(['mes'])
    vm().zoomBy(4)
    await nextTick()
    await nextTick()
    expect(hits()).toHaveLength(0)
  })

  it('滑過高亮鄰居；點選 / 再點取消；Shift + 點找最短路徑；沒有路徑', async () => {
    const { w, g, opacity, emitted, selected } = mountIt()
    await g('pp').trigger('mouseenter')
    expect(opacity('air')).toBe(1)
    expect(opacity('mes')).toBe(1)
    expect(opacity('n2')).toBe(0.2)
    expect(w.find('.pointer-events-none.absolute').text()).toContain('貼片機')
    await g('pp').trigger('mouseleave')
    expect(opacity('n2')).toBe(1)
    await g('reflow').trigger('click')
    expect(selected.value).toBe('reflow')
    expect(emitted.click).toEqual([{ id: 'reflow', label: '迴焊爐', group: 'SMT', value: 4, degree: 1 }])
    expect(g('reflow').attributes('aria-pressed')).toBe('true')
    expect(opacity('pp')).toBe(0.2)
    await g('mes').trigger('click', { shiftKey: true })
    expect(emitted.path).toEqual([['reflow', 'n2', 'air', 'mes']])
    expect(w.find('[data-path]').text()).toBe('最短路徑（3 步）：迴焊爐 → 氮氣 → 空壓機 → MES')
    expect(opacity('lonely')).toBe(0.2)
    expect(opacity('air')).toBe(1)
    await g('lonely').trigger('click', { shiftKey: true })
    expect(emitted.path[1]).toBeNull()
    expect(w.find('[aria-live="polite"]').text()).toBe('兩者之間沒有路徑')
    await g('reflow').trigger('click')
    expect(selected.value).toBeNull()
    // Shift + 點但還沒選取：當成一般點選
    await g('mes').trigger('click', { shiftKey: true })
    expect(selected.value).toBe('mes')
  })

  it('圖例隱藏群組；縮放按鈕、全覽、Ctrl + 滾輪、平移', async () => {
    const { w, vm } = mountIt()
    const legend = () => w.findAll('[role="group"] button')
    await legend()[0].trigger('click')
    expect(w.findAll('[data-node]').map((x) => x.attributes('data-node')).sort()).toEqual(['lonely', 'mes', 'pp', 'reflow'])
    expect(w.findAll('[data-link]')).toHaveLength(1)
    expect(legend()[0].attributes('aria-pressed')).toBe('false')
    await legend()[0].trigger('click')
    expect(w.findAll('[data-node]')).toHaveLength(6)
    const k0 = vm().view().k
    await w.find('button[aria-label="放大"]').trigger('click')
    expect(vm().view().k).toBeCloseTo(k0 * 1.3)
    await w.find('button[aria-label="縮小"]').trigger('click')
    await w.find('button[aria-label="縮小"]').trigger('click')
    expect(vm().view().k).toBeCloseTo(k0 / 1.3)
    await w.find('button[aria-label="全覽"]').trigger('click')
    expect(vm().view().k).toBeCloseTo(k0)
    // 沒按 Ctrl 的滾輪不縮放（讓頁面捲動）
    const svg = w.find('svg')
    const wheel = (init: WheelEventInit) => svg.element.dispatchEvent(new WheelEvent('wheel', { cancelable: true, ...init }))
    wheel({ deltaY: -100 })
    expect(vm().view().k).toBeCloseTo(k0)
    wheel({ deltaY: -100, ctrlKey: true, clientX: 300, clientY: 200 })
    expect(vm().view().k).toBeCloseTo(k0 * Math.exp(0.2))
    // 平移
    const v0 = { ...vm().view() }
    pointer(svg.element, 'pointerdown', 10, 10)
    pointer(window, 'pointermove', 11, 10) // 太小不算
    pointer(window, 'pointermove', 60, 40)
    pointer(window, 'pointerup', 60, 40)
    expect(vm().view().x).toBeCloseTo(v0.x + 50)
    expect(vm().view().y).toBeCloseTo(v0.y + 30)
    // 右鍵不平移
    pointer(svg.element, 'pointerdown', 10, 10, { button: 2 })
    pointer(window, 'pointermove', 100, 100)
    expect(vm().view().x).toBeCloseTo(v0.x + 50)
    vm().zoomBy(100)
    expect(vm().view().k).toBe(8)
  })

  it('拖曳節點釘住並抑制點擊；雙擊放開；relayout', async () => {
    const { g, vm, screen, selected } = mountIt()
    const [sx, sy] = screen('lonely')
    pointer(g('lonely').element, 'pointerdown', sx, sy)
    pointer(window, 'pointermove', sx + 40, sy + 20)
    pointer(window, 'pointerup', sx + 40, sy + 20)
    await nextTick()
    const n = vm().graph().byId.get('lonely')!
    const v = vm().view()
    expect(n.fx).toBeCloseTo((sx + 40 - v.x) / v.k)
    expect(n.fy).toBeCloseTo((sy + 20 - v.y) / v.k)
    expect(g('lonely').find('[data-pin]').exists()).toBe(true)
    expect(g('lonely').attributes('aria-label')).toContain('已釘住')
    await g('lonely').trigger('click')
    expect(selected.value).toBeNull()
    await new Promise((r) => setTimeout(r))
    await g('lonely').trigger('dblclick')
    expect(n.fx).toBeNull()
    expect(g('lonely').find('[data-pin]').exists()).toBe(false)
    // 再拖一次後 relayout 清掉釘住
    pointer(g('air').element, 'pointerdown', 0, 0)
    pointer(window, 'pointermove', 30, 30)
    pointer(window, 'pointerup', 30, 30)
    expect(vm().graph().byId.get('air')!.fx).toEqual(expect.any(Number))
    vm().relayout()
    await nextTick()
    expect(vm().graph().byId.get('air')!.fx).toBeUndefined()
    // 右鍵不拖曳
    pointer(g('mes').element, 'pointerdown', 0, 0, { button: 2 })
    pointer(window, 'pointermove', 50, 50)
    expect(vm().graph().byId.get('mes')!.fx).toBeUndefined()
  })

  it('鍵盤：Alt + 方向鍵搬動節點並釘住（加 Shift 搬多一點），到邊緣停住；Delete 放開', async () => {
    const { w, g, vm, screen, selected } = mountIt()
    const key = async (name: string, more: KeyboardEventInit = {}) => {
      const e = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more })
      g('air').element.dispatchEvent(e)
      await nextTick()
      return e.defaultPrevented
    }
    const n = vm().graph().byId.get('air')!
    ;(g('air').element as unknown as HTMLElement).focus()
    // 沒有釘住的節點：Delete 不攔下來
    expect(await key('Delete')).toBe(false)
    const [x0, y0] = screen('air')
    const across = x0 < 300 ? 'ArrowRight' : 'ArrowLeft'
    const down = y0 < 200 ? 'ArrowDown' : 'ArrowUp'
    const [sx, sy] = [x0 < 300 ? 1 : -1, y0 < 200 ? 1 : -1]
    // 攔下來：Alt + ← 在瀏覽器是上一頁
    expect(await key(across, { altKey: true })).toBe(true)
    expect(screen('air')).toEqual([expect.closeTo(x0 + 10 * sx), expect.closeTo(y0)])
    expect(await key(down, { altKey: true, shiftKey: true })).toBe(true)
    expect(screen('air')).toEqual([expect.closeTo(x0 + 10 * sx), expect.closeTo(y0 + 50 * sy)])
    expect([n.fx, n.fy]).toEqual([n.x, n.y])
    expect(g('air').attributes('aria-label')).toMatch(/已釘住（按 Delete/)
    expect(w.find('[aria-live]').text()).toContain('已釘住')
    // 只搬動，不換到別的節點、也不選取
    expect([document.activeElement, selected.value]).toEqual([g('air').element, null])
    // 一直搬：停在看得到的地方，連外面的焦點圈一起
    const r = Number(g('air').findAll('circle').find((c) => c.attributes('fill') !== 'none')!.attributes('r')) * vm().view().k
    for (let i = 0; i < 20; i++) await key('ArrowRight', { altKey: true, shiftKey: true })
    expect(screen('air')[0]).toBeCloseTo(600 - r - 6)
    for (let i = 0; i < 20; i++) await key('ArrowUp', { altKey: true, shiftKey: true })
    expect(screen('air')[1]).toBeCloseTo(r + 6)
    expect(await key('Delete')).toBe(true)
    expect(n.fx).toBeNull()
    expect(g('air').attributes('aria-label')).not.toContain('已釘住')
  })

  it('放大之後用方向鍵走到畫面外的節點：畫面跟過去；沒有放大時不動', async () => {
    const { g, vm, screen } = mountIt()
    const walk = async (then: (id: string) => void) => {
      for (let i = 0; i < 6; i++) {
        const el = document.activeElement as HTMLElement
        then(el.dataset.node!)
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await nextTick()
        await nextTick()
      }
      ;(document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
      await nextTick()
      await nextTick()
    }
    ;(g('air').element as unknown as HTMLElement).focus()
    const v0 = vm().view()
    await walk(() => expect(vm().view()).toBe(v0))
    vm().zoomBy(4)
    await nextTick()
    const seen = new Set<string>()
    let outside = 0
    await walk((id) => {
      seen.add(id)
      const [x, y] = screen(id)
      if (x < 0 || x > 600 || y < 0 || y > 400) outside++
    })
    // 第一個是放大前就停著的，之後的都看得到
    expect([seen.size, outside <= 1]).toEqual([6, true])
    const [x, y] = screen('air')
    expect(x > 0 && x < 600 && y > 0 && y < 400).toBe(true)
  })

  it('拖到一半取消（Esc、手指改成捲動頁面）：節點、被它拉走的鄰居、畫面都回到原位，也不釘住', async () => {
    const { w, g, vm, screen, selected } = mountIt()
    const where = () => JSON.stringify([...vm().graph().byId.values()].map((n) => [n.id, n.x, n.y, n.fx, n.fy]))
    const before = where()
    const [x, y] = screen('air')
    pointer(g('air').element, 'pointerdown', x, y)
    pointer(window, 'pointermove', x + 90, y + 60)
    expect(where()).not.toBe(before)
    await w.find('svg').trigger('keydown', { key: 'Escape' })
    expect(where()).toBe(before)
    pointer(window, 'pointerup', x + 90, y + 60)
    await g('air').trigger('click')
    expect(selected.value).toBeNull()

    await swipe(g('air').element, [x, y], [x, y - 80], 'pointercancel')
    expect(where()).toBe(before)
    expect(g('air').find('[data-pin]').exists()).toBe(false)

    const view = { ...vm().view() }
    await swipe(w.find('svg').element, [10, 10], [80, 60], 'pointercancel')
    expect(vm().view()).toEqual(view)
  })

  it('鍵盤：方向鍵依連線數順序、Home / End、Enter 選取、Escape 取消', async () => {
    const { w, selected, emitted } = mountIt()
    const stop = () => w.find('[data-node][tabindex="0"]')
    // 連線數最多的是空壓機（3 條）
    expect(stop().attributes('data-node')).toBe('air')
    ;(stop().element as SVGGElement).focus()
    await stop().trigger('focus')
    expect(w.find('[aria-live="polite"]').text()).toBe('空壓機，群組：公用，連線 3 條，數值 8，相鄰：貼片機、氮氣、MES')
    await stop().trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    const second = stop().attributes('data-node')
    expect(['pp', 'n2', 'mes']).toContain(second)
    expect(document.activeElement?.getAttribute('data-node')).toBe(second)
    await stop().trigger('keydown', { key: 'End' })
    await nextTick()
    expect(stop().attributes('data-node')).toBe('lonely')
    await stop().trigger('focus')
    expect(w.find('[aria-live="polite"]').text()).toContain('沒有相鄰節點')
    await stop().trigger('keydown', { key: 'ArrowRight' }) // 已是最後
    await stop().trigger('keydown', { key: 'Home' })
    await nextTick()
    expect(stop().attributes('data-node')).toBe('air')
    await stop().trigger('keydown', { key: 'ArrowUp' }) // 已是第一個
    await stop().trigger('keydown', { key: 'ArrowLeft' })
    await stop().trigger('keydown', { key: 'Enter' })
    expect(selected.value).toBe('air')
    await stop().trigger('keydown', { key: 'x' })
    await stop().trigger('keydown', { key: 'Escape' })
    expect(selected.value).toBeNull()
    expect(emitted.selected).toEqual(['air', null])
    await stop().trigger('blur')
  })

  it('有方向：箭頭與縮短的線段；外部改 selected；大小與名稱選項；空資料', async () => {
    const { w } = mountIt({ directed: true, labels: 'always', sizeBy: 'none' })
    expect(w.find('marker').exists()).toBe(true)
    expect(w.find('[data-link]').attributes('marker-end')).toMatch(/^url\(#.+-arrow\)$/)
    expect(w.findAll('[data-node] text')).toHaveLength(6)
    const rs = new Set(w.findAll('[data-node]').map((x) => x.findAll('circle').at(-1)!.attributes('r')))
    expect(rs.size).toBe(1)
    const never = mountIt({ labels: 'never', sizeBy: 'degree', selected: 'air' })
    expect(never.w.findAll('[data-node] text')).toHaveLength(0)
    expect(never.g('air').attributes('aria-pressed')).toBe('true')
    never.selected.value = 'mes'
    await nextTick()
    expect(never.g('mes').attributes('aria-pressed')).toBe('true')
    expect(never.g('mes').attributes('aria-label')).not.toContain('數值')
    // 沒有 value 時 auto 用連線數
    const auto = mountIt({ nodes: nodes.map(({ value: _v, ...n }) => n) })
    expect(auto.g('pp').attributes('aria-label')).not.toContain('數值')
    const empty = mountIt({ nodes: [], links: [], emptyText: '沒東西' })
    expect(empty.w.text()).toContain('沒東西')
    expect(empty.w.find('svg').exists()).toBe(false)
  })

  it('資料小改保留位置；showPath；連線一樣粗時用中間值；群組顏色與數值格式；英文', async () => {
    const data = ref({ nodes, links })
    const chart = ref<Exposed | null>(null)
    const w = mount(
      () => h(NetworkGraph, { ref: chart, nodes: data.value.nodes, links: data.value.links, width: 600, height: 400, groupColors: { SMT: 'hotpink' }, valueFormat: (v: number) => `${v}台` }),
      { attachTo: document.body }
    )
    mounted.push(w)
    const before = chart.value!.graph().byId.get('air')!
    const bx = before.x
    data.value = { nodes: [...nodes, { id: 'new', label: '新', group: 'SMT' }], links: [...links, { source: 'new', target: 'pp' }] }
    await nextTick()
    const after = chart.value!.graph().byId.get('air')!
    expect(Math.abs(after.x - bx)).toBeLessThan(60)
    expect(w.find('[data-node="pp"]').findAll('circle').at(-1)!.attributes('style')).toContain('hotpink')
    expect(w.find('[data-node="pp"]').attributes('aria-label')).toContain('5台')
    expect(chart.value!.showPath('reflow', 'pp')).toEqual(['reflow', 'n2', 'air', 'pp'])
    await nextTick()
    expect(w.find('[data-path]').exists()).toBe(true)
    const same = mountIt({ links: [{ source: 'air', target: 'pp' }, { source: 'pp', target: 'mes' }] })
    const sw = same.w.findAll('[data-link]').map((l) => l.attributes('style'))
    expect(sw[0]).toBe(sw[1])
    const en = mountIt({}, (n) => h(ChptConfigProvider, { locale: enUS }, () => n))
    expect(en.g('pp').attributes('aria-label')).toBe('貼片機, Group: SMT, 2 links, Value 5')
    expect(en.g('lonely').attributes('aria-label')).toBe('孤兒, 0 links, Value 1')
    await en.g('n2').trigger('click')
    await en.g('mes').trigger('click', { shiftKey: true })
    expect(en.w.find('[data-path]').text()).toBe('Shortest path (2 steps): 氮氣 → 空壓機 → MES')
    await en.g('reflow').trigger('click')
    await en.g('n2').trigger('click', { shiftKey: true })
    expect(en.w.find('[data-path]').text()).toBe('Shortest path (1 step): 迴焊爐 → 氮氣')
    expect(en.g('lonely').attributes('aria-label')).toBe('孤兒, 0 links, Value 1')
    expect(en.g('reflow').attributes('aria-label')).toBe('迴焊爐, Group: SMT, 1 link, Value 4')
  })

  it('找最短路徑：打開後依序點起點、終點，不用按住 Shift（手指也能用）；沒有路徑時畫面上也寫出來', async () => {
    const { w, g, selected, emitted } = mountIt()
    const toggle = w.find('[data-find-path]')
    const hint = () => w.find('[data-path-hint]')
    expect(hint().exists()).toBe(false)
    await toggle.trigger('click')
    expect(toggle.attributes('aria-pressed')).toBe('true')
    expect(hint().text()).toBe('點一個節點當起點')
    await g('reflow').trigger('click')
    expect(hint().text()).toBe('起點是 迴焊爐，再點終點')
    expect(w.find('[aria-live="polite"]').text()).toBe('起點是 迴焊爐，再點終點')
    await g('mes').trigger('click')
    expect(emitted.path).toEqual([['reflow', 'n2', 'air', 'mes']])
    expect(w.find('[data-path]').text()).toBe('最短路徑（3 步）：迴焊爐 → 氮氣 → 空壓機 → MES')
    // 起點不變，換一個終點
    await g('lonely').trigger('click')
    expect(selected.value).toBe('reflow')
    expect(w.find('[data-path]').text()).toBe('兩者之間沒有路徑')
    // 再點一次起點：重新開始
    await g('reflow').trigger('click')
    expect(selected.value).toBeNull()
    expect(hint().text()).toBe('點一個節點當起點')
    // Esc：先清掉選的，再關掉
    await g('mes').trigger('keydown', { key: 'Enter' })
    await g('mes').trigger('keydown', { key: 'Escape' })
    expect(selected.value).toBeNull()
    expect(toggle.attributes('aria-pressed')).toBe('true')
    await g('mes').trigger('keydown', { key: 'Escape' })
    expect(toggle.attributes('aria-pressed')).toBe('false')
    expect(hint().exists()).toBe(false)
    // 沒有連線的圖沒有路徑可找
    expect(mountIt({ links: [] }).w.find('[data-find-path]').exists()).toBe(false)
  })

  it('找過的兩點原本沒有路徑：資料更新後接起來了就畫出來；其中一個不在了就不再提', async () => {
    const w = mount(NetworkGraph, { props: { nodes, links, width: 602, height: 402 }, attachTo: document.body })
    mounted.push(w)
    const vm = w.vm as unknown as Exposed
    expect(vm.showPath('reflow', 'lonely')).toBeNull()
    await nextTick()
    expect(w.find('[data-path]').text()).toBe('兩者之間沒有路徑')
    expect(w.emitted('path')).toBeUndefined()
    await w.setProps({ links: [...links, { source: 'mes', target: 'lonely' }] })
    expect(w.emitted('path')).toEqual([[['reflow', 'n2', 'air', 'mes', 'lonely']]])
    expect(w.find('[data-path]').text()).toContain('（4 步）')
    await w.setProps({ nodes: nodes.filter((n) => n.id !== 'lonely') })
    expect(w.emitted('path')!.at(-1)).toEqual([null])
    expect(w.find('[data-path]').exists()).toBe(false)
  })

  it('節點多時改用 Canvas：繪製、滑過、點選、拖曳空白處、雙擊放開', async () => {
    const calls: string[] = []
    const ctx = new Proxy(
      {},
      {
        get: (_t, k) => (typeof k === 'string' && ['canvas'].includes(k) ? undefined : (...args: unknown[]) => calls.push(`${String(k)}:${args.length}`)),
        set: () => true,
      }
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    const { w, vm, screen, selected, emitted } = mountIt({ canvasThreshold: 3, labels: 'always' })
    await nextTick()
    await nextTick()
    const canvas = w.find('canvas')
    expect(canvas.exists()).toBe(true)
    expect(w.find('svg').exists()).toBe(false)
    expect(canvas.attributes('aria-label')).toBe('關係圖：6 個節點、5 條連線')
    expect(calls.filter((c) => c.startsWith('arc')).length).toBeGreaterThanOrEqual(6)
    expect(calls.filter((c) => c.startsWith('fillText')).length % 6).toBe(0)
    const [x, y] = screen('mes')
    mouse(canvas.element, 'mousemove', x, y)
    await nextTick()
    expect(w.find('.pointer-events-none.absolute').text()).toContain('MES')
    mouse(canvas.element, 'mousemove', -500, -500)
    await nextTick()
    expect(w.find('.pointer-events-none.absolute').exists()).toBe(false)
    // 點節點（沒移動）＝選取
    pointer(canvas.element, 'pointerdown', x, y)
    pointer(window, 'pointerup', x, y)
    expect(selected.value).toBe('mes')
    expect(emitted.click).toHaveLength(1)
    calls.length = 0
    await nextTick()
    await nextTick()
    expect(calls.some((c) => c.startsWith('stroke'))).toBe(true)
    // Shift + 點另一個節點＝找最短路徑
    const [px, py] = screen('n2')
    pointer(canvas.element, 'pointerdown', px, py)
    pointer(window, 'pointerup', px, py, { shiftKey: true })
    expect(selected.value).toBe('mes')
    expect(emitted.path).toEqual([['mes', 'air', 'n2']])
    // 點空白處＝取消選取
    pointer(canvas.element, 'pointerdown', -500, -500)
    pointer(window, 'pointerup', -500, -500)
    expect(selected.value).toBeNull()
    // 拖節點 → 釘住，雙擊放開
    const [ax, ay] = screen('air')
    pointer(canvas.element, 'pointerdown', ax, ay)
    pointer(window, 'pointermove', ax + 30, ay)
    pointer(window, 'pointerup', ax + 30, ay)
    expect(vm().graph().byId.get('air')!.fx).not.toBeNull()
    const [bx, by] = screen('air')
    await canvas.trigger('dblclick', { clientX: bx, clientY: by })
    expect(vm().graph().byId.get('air')!.fx).toBeNull()
    await canvas.trigger('dblclick', { clientX: -500, clientY: -500 })
    mouse(canvas.element, 'mouseleave', 0, 0)
    // 切深色模式會重畫
    calls.length = 0
    document.documentElement.classList.add('dark')
    await new Promise((r) => setTimeout(r))
    await nextTick()
    document.documentElement.classList.remove('dark')
    expect(calls.some((c) => c.startsWith('clearRect'))).toBe(true)
  })
  describe('搜尋', () => {
    it('輸入關鍵字：update:highlight、符合的節點加框並顯示名稱、其他淡化、列出結果（依連線數）', async () => {
      const queries: string[] = []
      const { w, g, opacity } = mountIt({ 'onUpdate:highlight': (q: string) => queries.push(q) })
      await nextTick()
      expect(w.find('[data-match-panel]').exists()).toBe(false)
      await w.find('[data-network-search]').setValue('機')
      expect(queries).toEqual(['機'])
      expect(w.find('[data-match-count]').text()).toBe('找到 2 個節點')
      expect(w.findAll('[data-match-row]').map((b) => b.attributes('data-match-row'))).toEqual(['air', 'pp'])
      expect(w.find('[data-match-row="air"]').attributes('aria-label')).toBe('空壓機，群組：公用，連線 3 條，選取並移到畫面中央')
      expect(g('air').attributes('data-match')).toBe('')
      expect(g('n2').attributes('data-match')).toBeUndefined()
      expect(opacity('air')).toBe(1)
      expect(opacity('n2')).toBe(0.2)
      expect(g('pp').find('text').exists()).toBe(true)
      await nextTick()
      expect(w.find('[aria-live="polite"]').text()).toBe('找到 2 個節點')
      // id 也找得到；找不到時的訊息
      await w.find('[data-network-search]').setValue('N2')
      expect(w.findAll('[data-match-row]').map((b) => b.attributes('data-match-row'))).toEqual(['n2'])
      await w.find('[data-network-search]').setValue('xyz')
      expect(w.find('[data-match-count]').text()).toBe('沒有名稱包含「xyz」的節點')
    })

    it('點結果：選取並移到畫面中央；Enter 跳到第一筆；Esc 與「清除搜尋」清空', async () => {
      const queries: string[] = []
      const { w, vm, selected, screen } = mountIt({ 'onUpdate:highlight': (q: string) => queries.push(q) })
      await nextTick()
      const input = w.find('[data-network-search]')
      await input.setValue('機')
      await w.find('[data-match-row="pp"]').trigger('click')
      expect(selected.value).toBe('pp')
      const [x, y] = screen('pp')
      expect(x).toBeCloseTo(300)
      expect(y).toBeCloseTo(200)
      expect(w.find('[data-match-row="pp"]').attributes('aria-pressed')).toBe('true')
      await input.trigger('keydown', { key: 'Enter' })
      expect(selected.value).toBe('air')
      expect(screen('air')[0]).toBeCloseTo(300)
      // 縮放倍率不變
      expect(vm().view().k).toBeGreaterThan(0)
      await input.trigger('keydown', { key: 'Escape' })
      expect(queries.at(-1)).toBe('')
      expect(w.find('[data-match-panel]').exists()).toBe(false)
      await input.setValue('MES')
      await w.find('[data-clear-search]').trigger('click')
      expect(queries.at(-1)).toBe('')
    })

    it('v-model:highlight 初始值與外部更新；隱藏的群組不列入；expose；searchable=false', async () => {
      const q = ref('公')
      const chart = ref<{ search: (s: string) => void; clearSearch: () => void; matches: () => { id: string }[]; focusNode: (id: string) => void; view: () => { x: number; k: number }; graph: () => NetworkGraphData } | null>(null)
      const w = mount({ render: () => h(NetworkGraph, { ref: chart, nodes, links, width: 602, height: 402, highlight: q.value }) }, { attachTo: document.body })
      mounted.push(w)
      await nextTick()
      // 「公」只出現在群組名稱，不比對群組
      expect(w.find('[data-match-count]').text()).toBe('沒有名稱包含「公」的節點')
      q.value = '爐'
      await nextTick()
      expect(chart.value!.matches().map((n) => n.id)).toEqual(['reflow'])
      await w.findAll('[role="group"] button').find((b) => b.text() === 'SMT')!.trigger('click')
      expect(chart.value!.matches()).toEqual([])
      chart.value!.search('MES')
      await nextTick()
      expect(chart.value!.matches().map((n) => n.id)).toEqual(['mes'])
      chart.value!.focusNode('mes')
      const n = chart.value!.graph().byId.get('mes')!
      const v = chart.value!.view()
      expect(v.x + n.x * v.k).toBeCloseTo(300)
      chart.value!.clearSearch()
      await nextTick()
      expect(chart.value!.matches()).toEqual([])
      const { w: w2 } = mountIt({ searchable: false })
      expect(w2.find('[data-network-search]').exists()).toBe(false)
    })

    it('超過 12 筆顯示還有幾個；英文語系；searchNetwork', async () => {
      const many = Array.from({ length: 14 }, (_, i) => ({ id: `s${i}`, label: `Station ${i}` }))
      const { w } = mountIt({ nodes: many, links: [{ source: 's0', target: 's1' }], highlight: 'station' }, (n) => h(ChptConfigProvider, { locale: enUS }, () => n))
      await nextTick()
      expect(w.findAll('[data-match-row]')).toHaveLength(12)
      expect(w.find('[data-more-matches]').text()).toBe('2 more')
      expect(w.find('[data-match-count]').text()).toBe('14 nodes found')
      const g = buildNetwork(nodes, links)
      expect(searchNetwork(g.nodes, ' ')).toEqual([])
      expect(searchNetwork(g.nodes, 'm').map((n) => n.id)).toEqual(['mes'])
      expect(searchNetwork(g.nodes, '機').map((n) => n.id)).toEqual(['air', 'pp'])
    })
  })

  it('指到、點到名稱跟節點一樣；滑到時名稱寫完整，範圍不跟著變大', async () => {
    const { w, g, vm, selected, screen } = mountIt({ nodes: LONG, links: LONG_LINKS, labels: 'always' })
    await nextTick()
    const area = () => w.find('[data-label-of="a"]')
    const tip = () => w.find('.pointer-events-none.absolute')
    const width = area().attributes('width')
    expect(g('a').find('text').text()).toMatch(/^貼片機 .*…$/)
    await area().trigger('mouseenter')
    expect(g('a').find('text').text()).toBe(LONG[0].label)
    expect(tip().text()).toContain(LONG[0].label)
    expect(area().attributes('width')).toBe(width)
    await area().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    // 名稱的範圍畫在節點下面，不擋住別的節點，讀屏也不唸
    expect(area().element.compareDocumentPosition(g('b').element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(area().element.closest('[aria-hidden="true"]')).not.toBeNull()

    await area().trigger('click')
    expect(selected.value).toBe('a')
    // 按著名稱拖：搬動節點，不是平移整張圖
    const [x, y] = screen('a')
    const { x: panned } = vm().view()
    pointer(area().element, 'pointerdown', x, y + 20)
    pointer(window, 'pointermove', x + 60, y + 50)
    pointer(window, 'pointerup', x + 60, y + 50)
    await nextTick()
    expect(screen('a')[0]).toBeCloseTo(x + 60)
    expect(vm().view().x).toBe(panned)
  })

  it('節點多、用 Canvas 畫時，指到名稱也一樣', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { w, vm, screen } = mountIt({ nodes: LONG, links: LONG_LINKS, labels: 'always', canvasThreshold: 1, nodeSize: [10, 10] })
    await nextTick()
    const [x, y] = screen('a')
    const r = 10 * vm().view().k
    const hoverAt = async (dx: number, dy: number) => {
      mouse(w.find('canvas').element, 'mousemove', x + dx, y + dy)
      await nextTick()
      return w.find('.pointer-events-none.absolute').exists() ? w.find('.pointer-events-none.absolute').text() : ''
    }
    expect(await hoverAt(30, r + 7)).toContain(LONG[0].label)
    expect(await hoverAt(30, r + 25), '名稱下面').toBe('')
  })
})
