import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import CirclePackChart from '@/components/library/charts/CirclePackChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { packLayout, packNodeId, searchPack } from '@/components/library/charts/utils/circlePack'

const DATA = {
  name: '全廠',
  children: [
    { name: 'SMT', children: [{ name: 'L1', children: [{ name: '馬達', value: 20 }, { name: '氣壓', value: 10 }] }, { name: 'L2', value: 10 }] },
    { name: '組裝', value: 40 },
    { name: 'DIP', children: [{ name: 'W1', value: 20 }] },
  ],
}
const id = (...p: string[]) => packNodeId(p)

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
function mountIt(props: Record<string, unknown> = {}) {
  const hl = ref((props.highlight as string) ?? '')
  const emitted: Record<string, unknown[]> = {}
  const rec = (n: string) => (v: unknown) => (emitted[n] ??= []).push(v)
  w = mount(
    {
      render: () =>
        h(CirclePackChart, {
          data: DATA,
          size: 400,
          width: 400,
          duration: 0,
          unit: '分',
          ...props,
          highlight: hl.value,
          'onUpdate:highlight': (v: string) => (rec('highlight')(v), (hl.value = v)),
          'onUpdate:focusPath': rec('focus'),
        }),
    },
    { attachTo: document.body },
  )
  return { hl, emitted }
}
const input = () => w!.find('[data-pack-search]')
const node = (nid: string) => w!.find(`circle[data-node="${nid}"]`)
const fillOpacity = (nid: string) => Number(/fill-opacity:\s*([\d.]+)/.exec(node(nid).attributes('style') ?? '')?.[1])
const crumbs = () => w!.findAll('[data-crumb]').map((c) => c.text())

describe('CirclePackChart 搜尋', () => {
  it('輸入關鍵字：符合的圓加粗框、祖先與子孫保留、其他淡化，列出結果', async () => {
    const t = mountIt()
    await input().setValue('l')
    expect(t.emitted.highlight).toEqual(['l'])
    expect(w!.find('[data-match-count]').text()).toBe('找到 2 個符合的節點')
    expect(w!.findAll('[data-match-row]').map((r) => r.attributes('data-match-row'))).toEqual([id('SMT', 'L1'), id('SMT', 'L2')])
    expect(node(id('SMT', 'L1')).attributes('data-match')).toBe('')
    expect(node(id('SMT', 'L1')).attributes('stroke-width')).toBe('2.5')
    expect(fillOpacity(id('組裝'))).toBeLessThan(0.3)
    expect(fillOpacity(id('SMT'))).toBeGreaterThan(0.1)
    expect(fillOpacity(id('SMT', 'L2'))).toBeCloseTo(0.72)
    expect(w!.find('[data-match-row]').attributes('aria-label')).toBe('SMT › L1，30 分，佔全部 30%，跳到這裡')
    expect(w!.find('p[aria-live]').text()).toBe('找到 2 個符合的節點')
  })

  it('點結果：放大到它的上一層並顯示 tooltip、聚焦圖；Enter 跳到第一筆', async () => {
    const t = mountIt()
    await input().setValue('馬')
    expect(node(id('SMT', 'L1', '馬達')).exists()).toBe(false)
    await w!.find('[data-match-row]').trigger('click')
    expect(t.emitted.focus).toEqual([['SMT', 'L1']])
    expect(crumbs()).toEqual(['全廠', 'SMT', 'L1'])
    expect(node(id('SMT', 'L1', '馬達')).attributes('data-match')).toBe('')
    expect(w!.find('[data-tooltip]').text()).toContain('馬達')
    expect(document.activeElement).toBe(w!.find('[data-plot]').element)

    await input().setValue('組')
    await input().trigger('keydown', { key: 'Enter' })
    expect(crumbs()).toEqual(['全廠'])
    expect(w!.find('[data-tooltip]').text()).toContain('組裝')
  })

  it('Esc 與「清除搜尋」清空；沒有符合時不淡化；v-model 初始值與外部更新；expose', async () => {
    const t = mountIt({ highlight: 'w' })
    expect(w!.findAll('[data-match]')).toHaveLength(1)
    await input().trigger('keydown', { key: 'Escape' })
    expect(t.emitted.highlight).toEqual([''])
    expect(w!.find('[data-match-panel]').exists()).toBe(false)
    expect(fillOpacity(id('組裝'))).toBeCloseTo(0.72)

    t.hl.value = 'xyz'
    await nextTick()
    expect(w!.find('[data-match-count]').text()).toBe('沒有名稱包含「xyz」的節點')
    expect(fillOpacity(id('組裝'))).toBeCloseTo(0.72)
    await w!.find('[data-clear-search]').trigger('click')
    expect(t.hl.value).toBe('')

    const vm = w!.findComponent(CirclePackChart).vm as unknown as { search: (q: string) => void; clearSearch: () => void; matches: () => { name: string }[] }
    vm.search('氣')
    await nextTick()
    expect(vm.matches().map((m) => m.name)).toEqual(['氣壓'])
    vm.clearSearch()
    await nextTick()
    expect(w!.find('[data-match-panel]').exists()).toBe(false)
  })

  it('超過 8 筆顯示還有幾個；searchable=false 沒有搜尋框；英文語系', async () => {
    const many = { name: 'root', children: Array.from({ length: 10 }, (_, i) => ({ name: `item ${i}`, value: i + 1 })) }
    mountIt({ data: many, highlight: 'item' })
    expect(w!.findAll('[data-match-row]')).toHaveLength(8)
    expect(w!.find('[data-more-matches]').text()).toBe('還有 2 個')
    w!.unmount()
    mountIt({ searchable: false })
    expect(input().exists()).toBe(false)
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(CirclePackChart, { data: DATA, size: 400, width: 400, highlight: 'L' })) }, { attachTo: document.body })
    expect(w.find('[data-match-count]').text()).toBe('2 matching nodes')
    expect(w.find('[data-clear-search]').text()).toBe('Clear search')
  })

  it('符合的節點還在沒畫出來的深層時，標示畫得到的上層；放大後改標節點本身', async () => {
    const deep = { name: 'root', children: [{ name: 'A', children: [{ name: 'A1', children: [{ name: 'x', value: 5 }, { name: 'y', value: 3 }] }] }, { name: 'B', children: [{ name: 'B1', children: [{ name: 'z', value: 4 }] }] }] }
    mountIt({ data: deep, highlight: 'x' })
    const inside = () => w!.findAll('[data-match-inside]')
    expect(w!.findAll('[data-match]')).toHaveLength(0)
    expect(inside()).toHaveLength(1)
    expect(inside()[0].attributes('data-depth')).toBe('2')
    expect(inside()[0].attributes('stroke-dasharray')).toBe('5 3')
    await w!.setProps({ focusPath: ['A', 'A1'] })
    await vi.waitFor(() => expect(w!.findAll('[data-match]')).toHaveLength(1))
    expect(inside()).toHaveLength(0)
  })

  it('searchPack', () => {
    const nodes = packLayout(DATA, 1000)
    expect(searchPack(nodes, '  ')).toEqual([])
    expect(searchPack(nodes, 'L').map((n) => n.name)).toEqual(['L1', 'L2'])
    expect(searchPack(nodes, '全廠')).toEqual([])
  })
})
