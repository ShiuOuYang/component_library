import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptToolLife from '@/components/library/ui/ChptToolLife.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { ToolItem } from '@/components/library/shared/toolLife'

const TOOLS: ToolItem[] = [
  { id: 'a', name: 'T01 端銑刀', station: '粗加工', used: 1800, life: 2000, ratePerHour: 100, history: [{ at: '2026-11-30T08:00:00Z', used: 2000, reason: '到壽命', by: '林' }, { at: '2026-11-29T08:00:00Z', used: 900 }] },
  { id: 'b', name: 'T02 鑽頭', used: 3100, life: 3000 },
  { id: 'c', name: 'T03 絲攻', station: '攻牙', used: 500, life: 2500, ratePerHour: 200 },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const tools = ref<ToolItem[]>(structuredClone(TOOLS))
  const comp = () => h(ChptToolLife, { tools: tools.value, 'onUpdate:tools': (v: ToolItem[]) => (tools.value = v), now: '2026-12-01T09:00:00Z', ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { tools, inner: () => wrapper!.findComponent(ChptToolLife) }
}
const card = (id: string) => wrapper!.find(`[data-tool="${id}"]`)
const ids = () => wrapper!.findAll('[data-tool]').map((c) => c.attributes('data-tool'))

describe('ChptToolLife', () => {
  it('狀態、進度、剩餘時間、摘要、排序與篩選', async () => {
    mountIt({ title: 'CNC' })
    expect(wrapper!.find('h3').text()).toBe('CNC')
    expect(wrapper!.find('[data-count="expired"]').text()).toBe('超過壽命 1')
    expect(wrapper!.find('[data-count="warn"]').text()).toBe('警戒 1')
    expect(ids()).toEqual(['b', 'a', 'c'])
    expect(card('a').attributes('data-status')).toBe('warn')
    expect(card('a').find('[data-used]').text()).toBe('1,800 / 2,000 次（90%）')
    expect(card('a').find('[data-remaining]').text()).toBe('剩 200 次，約 2 小時')
    expect(card('b').find('[data-remaining]').text()).toBe('超過壽命 100 次')
    expect(card('a').find('[role="meter"]').attributes('aria-valuetext')).toBe('1,800 / 2,000 次（90%）')
    expect(card('b').find('[role="meter"]').attributes('aria-valuenow')).toBe('3000')
    expect(card('a').find('[data-warn-mark]').attributes('style')).toContain('85%')
    expect(card('b').find('[data-locked]').exists()).toBe(false)
    await wrapper!.find('[data-sort="name"]').trigger('click')
    expect(ids()).toEqual(['a', 'b', 'c'])
    await wrapper!.find('[data-sort="station"]').trigger('click')
    expect(ids()).toEqual(['b', 'c', 'a']) // 沒有工站的在前，其餘依排序器的文字順序
    await wrapper!.find('[data-filter="attention"]').trigger('click')
    expect(ids()).toEqual(['b', 'a'])
  })

  it('換刀紀錄與統計', async () => {
    mountIt()
    expect(card('a').find('[data-history]').exists()).toBe(false)
    expect(card('c').find('[data-history-toggle]').exists()).toBe(false)
    await card('a').find('[data-history-toggle]').trigger('click')
    expect(card('a').find('[data-history-toggle]').attributes('aria-expanded')).toBe('true')
    expect(card('a').find('[data-stats]').text()).toBe('平均實際壽命 1,450 次（壽命的 73%），2 次中有 1 次提早換刀')
    expect(card('a').find('[data-history]').text()).toContain('換下時 2,000（100%）')
    expect(card('a').find('[data-history]').text()).toContain('到壽命')
    await card('a').find('[data-history-toggle]').trigger('click')
    expect(card('a').find('[data-history]').exists()).toBe(false)
  })

  it('換刀：選原因、備註、取消、確認', async () => {
    const { tools, inner } = mountIt({ operator: '王' })
    await card('b').find('[data-replace]').trigger('click')
    expect(card('b').find('[data-reason="到壽命"]').attributes('aria-pressed')).toBe('true') // 超過壽命時預設到壽命
    await card('b').find('[data-replace-cancel]').trigger('click')
    expect(card('b').find('[data-replace-form]').exists()).toBe(false)
    await card('c').find('[data-replace]').trigger('click')
    expect(card('c').find('[aria-pressed="true"]').exists()).toBe(false) // 正常狀態沒有預設原因
    await card('c').find('[data-reason="崩刃"]').trigger('click')
    card('c').findComponent(ChptInput).vm.$emit('update:modelValue', ' 第 3 刃 ')
    await nextTick()
    await card('c').find('[data-replace-confirm]').trigger('click')
    const c = tools.value.find((x) => x.id === 'c')!
    expect(c.used).toBe(0)
    expect(c.history).toEqual([{ at: '2026-12-01T09:00:00Z', reason: '崩刃，第 3 刃', by: '王', used: 500 }])
    expect((inner().emitted('replace')![0][0] as { tool: ToolItem }).tool.used).toBe(500)
    expect(wrapper!.text()).toContain('T03 絲攻 已換刀，用量歸零')
    // 沒有原因與人員時不帶這兩個欄位
    wrapper!.unmount()
    const m2 = mountIt()
    await card('c').find('[data-replace]').trigger('click')
    await card('c').find('[data-replace-confirm]').trigger('click')
    expect(m2.tools.value.find((x) => x.id === 'c')!.history).toEqual([{ at: '2026-12-01T09:00:00Z', used: 500 }])
  })

  it('鎖定、唯讀、空狀態、篩選沒有結果、expose、英文', async () => {
    const { inner } = mountIt({ lockExpired: true, readonly: true })
    expect(card('b').find('[data-locked]').exists()).toBe(true)
    expect(wrapper!.find('[data-replace]').exists()).toBe(false)
    const api = inner().vm as unknown as { summary: () => Record<string, number>; isLocked: (id: string) => boolean }
    expect(api.summary()).toEqual({ ok: 1, warn: 1, expired: 1 })
    expect(api.isLocked('b')).toBe(true)
    expect(api.isLocked('a')).toBe(false)
    expect(api.isLocked('zz')).toBe(false)
    wrapper!.unmount()
    mountIt({ tools: [] })
    expect(wrapper!.text()).toContain('沒有刀具資料')
    wrapper!.unmount()
    mountIt({ tools: [TOOLS[2]], emptyText: '-' })
    await wrapper!.find('[data-filter="attention"]').trigger('click')
    expect(wrapper!.find('[data-none]').text()).toBe('沒有需要注意的刀具')
    wrapper!.unmount()
    mountIt({ unit: 'shots', reasons: ['A'] }, enUS)
    expect(card('a').find('[data-remaining]').text()).toBe('200 shots left, about 2 h')
    expect(card('c').find('[data-remaining]').text()).toBe('2,000 shots left, about 10 h')
    expect(wrapper!.find('[data-count="ok"]').text()).toBe('OK 1')
    await card('a').find('[data-replace]').trigger('click')
    expect(card('a').findAll('[data-reason]').map((r) => r.attributes('data-reason'))).toEqual(['A'])
  })
})
