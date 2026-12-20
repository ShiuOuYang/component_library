import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import SlopeChart from '@/components/library/charts/SlopeChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { slopeItems, slopeMovers, slopeSelectionStats } from '@/components/library/charts/utils/slope'

const DATA = [
  { name: 'L1', from: 90, to: 95 },
  { name: 'L2', from: 92, to: 88 },
  { name: 'L3', from: 91, to: 91 },
  { name: 'L4', from: 80, to: 86 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
function mountIt(props: Record<string, unknown> = {}) {
  const selected = ref<string[]>((props.selected as string[]) ?? [])
  const hidden = ref<string[]>((props.hiddenDirections as string[]) ?? [])
  const emitted: Record<string, unknown[]> = {}
  const rec = (n: string) => (v: unknown) => (emitted[n] ??= []).push(v)
  w = mount(
    {
      render: () =>
        h(SlopeChart, {
          data: DATA,
          width: 560,
          showMovers: true,
          ...props,
          selected: selected.value,
          hiddenDirections: hidden.value,
          'onUpdate:selected': (v: string[]) => (rec('selected')(v), (selected.value = v)),
          'onUpdate:hiddenDirections': (v: string[]) => (rec('hidden')(v), (hidden.value = v)),
        }),
    },
    { attachTo: document.body },
  )
  return { selected, hidden, emitted }
}
const group = (k: string) => w!.findAll(`[data-mover-group="${k}"] [data-mover]`).map((b) => b.attributes('data-mover'))
const chart = () => w!.findComponent(SlopeChart)

describe('SlopeChart 變化最大與選取平均', () => {
  it('列出改善與惡化最多的項目（依變化量），點一筆選取／取消', async () => {
    const t = mountIt({ unit: '%' })
    expect(w!.find('[data-mover-group="gains"]').attributes('aria-label')).toBe('改善最多')
    expect(group('gains')).toEqual(['L4', 'L1'])
    expect(group('losses')).toEqual(['L2'])
    const l4 = w!.find('[data-mover="L4"]')
    expect(l4.attributes('aria-label')).toBe('L4：+6 %（+7.5%），按一下選取')
    expect(l4.text().replace(/\s+/g, ' ')).toBe('L4▲ +6 %')
    await l4.trigger('click')
    expect(t.emitted.selected).toEqual([['L4']])
    expect(l4.attributes('aria-pressed')).toBe('true')
    expect(chart().emitted('item-click')).toHaveLength(1)
    await l4.trigger('click')
    expect(t.emitted.selected!.at(-1)).toEqual([])
  })

  it('選取兩項以上時顯示前後平均；Esc 先關閉 tooltip 再清除選取', async () => {
    const t = mountIt({ selected: ['L1'] })
    expect(w!.find('[data-selection-stats]').exists()).toBe(false)
    await w!.find('[data-mover="L4"]').trigger('click')
    expect(w!.find('[data-selection-stats]').text()).toBe('平均 85 → 90.5，+5.5（+6.5%）')
    const plot = w!.find('[data-plot]')
    await plot.trigger('keydown', { key: 'Home' })
    expect(w!.find('[data-tooltip]').exists()).toBe(true)
    await plot.trigger('keydown', { key: 'Escape' })
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    expect(t.selected.value).toEqual(['L1', 'L4'])
    await plot.trigger('keydown', { key: 'Escape' })
    expect(t.selected.value).toEqual([])
    expect(w!.find('p[aria-live]').text()).toBe('已清除選取')
  })

  it('v-model:hiddenDirections：圖例切換送出、外部給值；隱藏的方向不列入清單', async () => {
    const t = mountIt({ hiddenDirections: ['up'] })
    expect(w!.findAll('[data-item]')).toHaveLength(2)
    expect(w!.find('[data-mover-group="gains"]').exists()).toBe(false)
    expect(group('losses')).toEqual(['L2'])
    await w!.find('[data-dir="down"]').trigger('click')
    expect(t.emitted.hidden).toEqual([['up', 'down']])
    expect(w!.find('[data-no-movers]').text()).toBe('沒有明顯的變化')
    t.hidden.value = []
    await nextTick()
    expect(w!.findAll('[data-item]')).toHaveLength(4)
    expect(w!.find('[data-dir="up"]').attributes('aria-pressed')).toBe('true')
  })

  it('不分好壞時改稱上升／下降最多；showMovers=false 沒有清單；moverCount；expose', async () => {
    mountIt({ higherIsBetter: null, moverCount: 1 })
    expect(w!.find('[data-mover-group="gains"]').attributes('aria-label')).toBe('上升最多')
    expect(w!.find('[data-mover-group="losses"]').attributes('aria-label')).toBe('下降最多')
    expect(group('gains')).toEqual(['L4'])
    const vm = chart().vm as unknown as { movers: () => { gains: { name: string }[] }; selectionStats: () => unknown }
    expect(vm.movers().gains.map((m) => m.name)).toEqual(['L4'])
    expect(vm.selectionStats()).toBeNull()
    w!.unmount()
    mountIt({ showMovers: false })
    expect(w!.find('[data-movers]').exists()).toBe(false)
  })

  it('英文語系', () => {
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(SlopeChart, { data: DATA, width: 560, showMovers: true, selected: ['L1', 'L4'] })) }, { attachTo: document.body })
    expect(w.find('[data-mover-group="gains"]').attributes('aria-label')).toBe('Most improved')
    expect(w.find('[data-selection-stats]').text()).toBe('Mean 85 → 90.5, +5.5 (+6.5%)')
  })

  it('slopeMovers、slopeSelectionStats', () => {
    const items = slopeItems(DATA)
    expect(slopeMovers(items, 1)).toEqual({ gains: [items[3]], losses: [items[1]] })
    expect(slopeMovers(items, 0)).toEqual({ gains: [], losses: [] })
    expect(slopeSelectionStats(items, ['L2', 'nope'])).toEqual({ count: 1, fromMean: 92, toMean: 88, delta: -4, pct: -4 / 92 })
    expect(slopeSelectionStats(items, [])).toBeNull()
    expect(slopeSelectionStats(slopeItems([{ name: 'a', from: 0, to: 2 }]), ['a'])!.pct).toBeNull()
  })
})
