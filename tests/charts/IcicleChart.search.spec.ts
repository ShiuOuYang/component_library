import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import IcicleChart from '@/components/library/charts/IcicleChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { icicleLayout, icicleNodeId, searchIcicle } from '@/components/library/charts/utils/icicle'

const DATA = {
  name: '全廠',
  children: [
    { name: 'SMT', children: [{ name: 'L1', children: [{ name: '馬達', value: 20 }, { name: '氣壓', value: 10 }] }, { name: 'L2', value: 10 }] },
    { name: '組裝', value: 50 },
    { name: 'DIP', children: [{ name: 'W1', value: 10 }] },
  ],
}
const id = (...p: string[]) => icicleNodeId(p)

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
        h(IcicleChart, {
          data: DATA,
          width: 600,
          height: 300,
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
const input = () => w!.find('[data-icicle-search]')
const cell = (nid: string) => w!.find(`[data-node="${nid}"]`)
const dimmed = (nid: string) => cell(nid).attributes('style')?.includes('opacity: 0.45')
const crumbs = () => w!.findAll('[data-crumb]').map((c) => c.text())
const vm = () => w!.findComponent(IcicleChart).vm as unknown as { search: (q: string) => void; clearSearch: () => void; matches: () => { name: string }[] }

describe('IcicleChart 搜尋', () => {
  it('輸入關鍵字：符合的加框、祖先與子孫保留、其他淡化，列出結果', async () => {
    const t = mountIt()
    await input().setValue('l')
    expect(t.emitted.highlight).toEqual(['l'])
    expect(w!.find('[data-match-count]').text()).toBe('找到 2 個符合的節點')
    expect(w!.findAll('[data-match-row]').map((r) => r.attributes('data-match-row'))).toEqual([id('SMT', 'L1'), id('SMT', 'L2')])
    expect(w!.findAll('[data-match]').map((c) => c.attributes('data-node'))).toEqual([id('SMT', 'L1'), id('SMT', 'L2')])
    expect(cell(id('SMT', 'L1')).find('rect').attributes('stroke-width')).toBe('2')
    expect(dimmed(id('SMT'))).toBe(false)
    expect(dimmed(id('組裝'))).toBe(true)
    expect(dimmed(id('DIP', 'W1'))).toBe(true)
    expect(w!.find('[data-match-row]').attributes('aria-label')).toBe('SMT › L1，30 分，佔全部 30.0%，跳到這裡')
    expect(w!.find('p[aria-live]').text()).toBe('找到 2 個符合的節點')
  })

  it('點結果：放大到它的上一層並顯示 tooltip、聚焦圖；Enter 跳到第一筆', async () => {
    const t = mountIt()
    await input().setValue('馬')
    expect(cell(id('SMT', 'L1', '馬達')).exists()).toBe(false)
    await w!.find('[data-match-row]').trigger('click')
    expect(t.emitted.focus).toEqual([['SMT', 'L1']])
    expect(crumbs()).toEqual(['全廠', 'SMT', 'L1'])
    expect(cell(id('SMT', 'L1', '馬達')).attributes('data-match')).toBe('')
    expect(w!.find('[data-tooltip]').text()).toContain('馬達')
    expect(document.activeElement).toBe(w!.find('[data-plot]').element)

    await input().setValue('組')
    await input().trigger('keydown', { key: 'Enter' })
    expect(crumbs()).toEqual(['全廠'])
    expect(w!.find('[data-tooltip]').text()).toContain('組裝')
  })

  it('Esc 與「清除搜尋」清空；沒有符合時的訊息；v-model 初始值與外部更新；expose', async () => {
    const t = mountIt({ highlight: 'w' })
    expect(w!.findAll('[data-match]')).toHaveLength(1)
    await input().trigger('keydown', { key: 'Escape' })
    expect(t.emitted.highlight).toEqual([''])
    expect(w!.find('[data-match-panel]').exists()).toBe(false)
    expect(dimmed(id('組裝'))).toBe(false)

    t.hl.value = 'xyz'
    await nextTick()
    expect(w!.find('[data-match-count]').text()).toBe('沒有名稱包含「xyz」的節點')
    expect(dimmed(id('組裝'))).toBe(false)
    await w!.find('[data-clear-search]').trigger('click')
    expect(t.hl.value).toBe('')

    vm().search('氣')
    await nextTick()
    expect(vm().matches().map((m) => m.name)).toEqual(['氣壓'])
    vm().clearSearch()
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
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(IcicleChart, { data: DATA, width: 600, height: 300, highlight: 'L' })) }, { attachTo: document.body })
    expect(w.find('[data-match-count]').text()).toBe('2 matching nodes')
    expect(w.find('[data-clear-search]').text()).toBe('Clear search')
  })

  it('searchIcicle', () => {
    const nodes = icicleLayout(DATA)
    expect(searchIcicle(nodes, '  ')).toEqual([])
    expect(searchIcicle(nodes, 'L').map((n) => n.name)).toEqual(['L1', 'L2'])
    expect(searchIcicle(nodes, '全廠')).toEqual([])
    expect(searchIcicle(nodes, 'm').map((n) => n.name)).toEqual(['SMT'])
  })
})
