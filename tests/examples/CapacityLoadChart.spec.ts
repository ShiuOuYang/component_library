import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import CapacityLoadChart from '@/examples/CapacityLoadChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { LoadItem } from '@/examples/utils/capacityLoad'

const PERIODS = ['W1', 'W2', 'W3']
const ITEMS: LoadItem[] = [
  { id: 'a', order: 'O1', workCenter: 'SMT', period: 'W1', hours: 40 },
  { id: 'b', order: 'O2', workCenter: 'SMT', period: 'W2', hours: 80 },
  { id: 'c', order: 'O3', workCenter: 'SMT', period: 'W2', hours: 30 },
  { id: 'd', order: 'O1', workCenter: 'SMT', period: 'W2', hours: 10 },
  { id: 'e', order: 'O4', workCenter: 'TEST', period: 'W1', hours: 20 },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const items = ref<LoadItem[]>(structuredClone(ITEMS))
  const comp = () =>
    h(CapacityLoadChart, {
      items: items.value,
      'onUpdate:items': (v: LoadItem[]) => (items.value = v),
      periods: PERIODS,
      capacity: { SMT: 100, TEST: { W1: 40, W2: 40, W3: 0 } },
      width: 640,
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { items, inner: () => wrapper!.findComponent(CapacityLoadChart) }
}
const bar = (p: string) => wrapper!.find(`[data-period="${p}"]`)

describe('CapacityLoadChart', () => {
  it('每期堆疊、超載標示、利用率與摘要', () => {
    mountIt({ title: '負荷' })
    expect(wrapper!.findAll('[data-wc]').map((b) => b.attributes('data-wc'))).toEqual(['SMT', 'TEST'])
    expect(bar('W1').findAll('[data-seg]').map((s) => s.attributes('data-seg'))).toEqual(['O1'])
    expect(bar('W2').findAll('[data-seg]').map((s) => s.attributes('data-seg'))).toEqual(['O1', 'O2', 'O3'])
    expect(bar('W2').attributes('data-overload')).toBe('true')
    expect(bar('W2').find('[data-overload-mark]').exists()).toBe(true)
    expect(bar('W1').find('[data-overload-mark]').exists()).toBe(false)
    expect(bar('W2').text()).toContain('120%')
    expect(bar('W2').attributes('aria-label')).toBe('W2：負荷 120 h、產能 100 h、利用率 120%。O1 10 h、O2 80 h、O3 30 h')
    expect(wrapper!.find('[data-peak]').text()).toBe('120%')
    expect(wrapper!.find('[data-overloaded]').text()).toBe('1 期超載')
    expect(wrapper!.find('[data-capacity]').attributes('d')).toMatch(/^M/)
    expect(wrapper!.find('[data-legend]').text()).toContain('O3')
  })

  it('平準化建議：逐項套用、全部套用', async () => {
    const { items, inner } = mountIt()
    const moves = wrapper!.findAll('[data-move]')
    // W2 超 20：先試最小的 O1（10 h）→ W1，還超 10 → O3（30 h）→ W1 剩 50 放得下
    expect(moves.map((m) => m.attributes('data-move'))).toEqual(['d', 'c'])
    expect(moves[0].text()).toContain('O1（10 h）：W2 → W1')
    await moves[0].find('[data-apply]').trigger('click')
    expect(items.value.find((i) => i.id === 'd')!.period).toBe('W1')
    expect((inner().emitted('apply')![0][0] as { itemId: string }[])[0].itemId).toBe('d')
    expect(wrapper!.text()).toContain('已套用 1 項移動')
    // 剩下一項
    expect(wrapper!.findAll('[data-move]').map((m) => m.attributes('data-move'))).toEqual(['c'])
    expect(wrapper!.find('[data-apply-all]').exists()).toBe(false)
    wrapper!.unmount()
    const m2 = mountIt()
    await wrapper!.find('[data-apply-all]').trigger('click')
    expect(m2.items.value.filter((i) => i.period === 'W1' && i.workCenter === 'SMT').map((i) => i.id).sort()).toEqual(['a', 'c', 'd'])
    expect(wrapper!.find('[data-suggestions]').text()).toContain('沒有超載')
  })

  it('切換工作中心、無法消除的超載、唯讀', async () => {
    const { inner } = mountIt({ readonly: true })
    expect(wrapper!.find('[data-apply]').exists()).toBe(false)
    await wrapper!.find('[data-wc="TEST"]').trigger('click')
    expect(inner().emitted('update:workCenter')![0]).toEqual(['TEST'])
    expect(bar('W3').text()).toContain('—') // 產能 0：利用率無法計算
    wrapper!.unmount()
    mountIt({ items: [{ id: 'x', order: 'X', workCenter: 'SMT', period: 'W1', hours: 150, movable: false }], workCenter: 'SMT', showSuggestions: true })
    expect(wrapper!.find('[data-unresolved]').text()).toContain('還有 1 期無法消除超載')
  })

  it('提示框（滑過與鍵盤）', async () => {
    mountIt()
    await bar('W2').trigger('mouseenter')
    expect(wrapper!.find('[data-tooltip]').text()).toContain('W2')
    expect(wrapper!.find('[data-tooltip]').text()).toContain('120 h / 100 h')
    await bar('W2').trigger('mouseleave')
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
    const svg = wrapper!.find('svg')
    ;(bar('W1').element as SVGGElement).focus()
    await svg.trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-period')).toBe('W2')
    expect(wrapper!.find('[data-tooltip]').text()).toContain('W2')
    await svg.trigger('keydown', { key: 'End' })
    await svg.trigger('keydown', { key: 'ArrowRight' })
    await svg.trigger('keydown', { key: 'Home' })
    await svg.trigger('keydown', { key: 'ArrowLeft' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-period')).toBe('W1')
    await svg.trigger('keydown', { key: 'Escape' })
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
    await svg.trigger('keydown', { key: 'a' })
    await bar('W3').trigger('focus')
    expect(wrapper!.find('[data-tooltip]').text()).toContain('W3')
    await bar('W3').trigger('blur')
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
  })

  it('時間往前推（最舊的一期不見了）：提示框還是原本那一期的；那一期不見了就收起來', async () => {
    const weeks = ref(['W1', 'W2', 'W3'])
    const items = ['W1', 'W2', 'W3', 'W4'].map((period, i) => ({ id: period, order: 'O', workCenter: 'SMT', period, hours: 10 * (i + 1) }))
    wrapper = mount({ render: () => h(CapacityLoadChart, { items, periods: weeks.value, capacity: { SMT: 100 }, width: 640 }) }, { attachTo: document.body })
    const shown = () => (wrapper!.find('[data-tooltip]').exists() ? wrapper!.find('[data-tooltip] p').text() : '')
    // 滑鼠停在上面、鍵盤停在上面
    for (const how of ['mouseenter', 'focus']) {
      weeks.value = ['W1', 'W2', 'W3']
      await nextTick()
      await bar('W2').trigger(how)
      expect(shown()).toBe('W2')
      weeks.value = ['W2', 'W3', 'W4']
      await nextTick()
      expect(shown()).toBe('W2')
      weeks.value = ['W3', 'W4']
      await nextTick()
      expect(shown()).toBe('')
    }
  })

  it('沒有資料、自訂顏色、expose、英文', async () => {
    mountIt({ items: [] })
    expect(wrapper!.text()).toContain('沒有負荷資料')
    wrapper!.unmount()
    mountIt({ items: [], emptyText: '尚未排程' })
    expect(wrapper!.text()).toContain('尚未排程')
    wrapper!.unmount()
    const { inner } = mountIt({ orderColors: { O2: 'rgb(1, 2, 3)' }, workCenters: ['SMT'], autoResize: true }, enUS)
    expect(bar('W2').find('[data-seg="O2"]').attributes('style')).toContain('rgb(1, 2, 3)')
    expect(wrapper!.find('[data-wc]').exists()).toBe(false)
    const api = inner().vm as unknown as { loads: () => unknown[]; suggestions: () => unknown[]; applyMoves: (m: unknown[]) => void }
    expect(api.loads()).toHaveLength(3)
    expect(api.suggestions()).toHaveLength(2)
    api.applyMoves([])
    // 範例只有繁中文字：外層是外層為英文語系時，範例自己的文字仍是中文
    expect(wrapper!.text()).toMatch(/[\u4e00-\u9fff]/)
  })
})
