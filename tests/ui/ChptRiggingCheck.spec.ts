import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptRiggingCheck from '@/components/library/ui/ChptRiggingCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { RigRecord } from '@/components/library/shared/riggingCheck'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const NOW = new Date(2026, 11, 18, 9, 0).getTime()
const SLINGS = [
  { id: 'c2', name: '鏈條吊索 2t', wll: 2000, inspectedUntil: NOW + 30 * 86_400_000 },
  { id: 'w1', name: '吊帶 1t', wll: 1000, inspectedUntil: NOW - 86_400_000 },
  { id: 'c5', name: '鏈條吊索 5t', wll: 5000 },
]

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountIt(props: Record<string, unknown> = {}) {
  const records = ref<RigRecord[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptRiggingCheck, {
          slings: SLINGS,
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: RigRecord[]) => (records.value = v),
          onRecord: (r: RigRecord) => events.push(['record', r.id, r.tension]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const root = () => wrapper!.find('[data-chpt-rigging-check]')
  return { records, events, root }
}
type Root = () => ReturnType<VueWrapper['find']>
async function num(root: Root, sel: string, v: string) {
  const i = root().find(`${sel} input`)
  await i.setValue(v)
  await i.trigger('blur')
}
async function pickSling(id: string) {
  wrapper!.findComponent({ name: 'ChptSelect' }).vm.$emit('update:modelValue', id)
  await nextTick()
}
async function pickLegs(root: Root, n: number) {
  await root().findAll('[data-rg-legs] [role="radio"]')[n - 1].trigger('click')
}

describe('ChptRiggingCheck', () => {
  it('shows the starting state and marks expired slings', () => {
    const { root } = mountIt()
    expect(root().find('[data-rg-result]').attributes('data-tone')).toBe('idle')
    expect(root().find('[data-rg-message]').text()).toContain('輸入吊物重量並選擇吊索')
    const labels = (wrapper!.findComponent({ name: 'ChptSelect' }).props('options') as { label: string }[]).map((o) => o.label)
    expect(labels).toEqual(['鏈條吊索 2t（WLL 2,000 kg）', '吊帶 1t（WLL 1,000 kg）・檢查過期', '鏈條吊索 5t（WLL 5,000 kg）'])
  })

  it('calculates tension live and warns about shallow angles', async () => {
    const { root } = mountIt()
    await num(root, '[data-rg-load]', '3000')
    await pickSling('c2')
    expect(root().find('[data-rg-tension]').text()).toContain('1,732')
    expect(root().find('[data-rg-factor]').text()).toBe('角度係數 ×1.15')
    expect(root().find('[data-rg-result]').attributes('data-tone')).toBe('ok')
    expect(root().find('[data-rg-utilization]').text()).toContain('86.6%')
    await num(root, '[data-rg-angle]', '50')
    expect(root().find('[data-rg-message]').text()).toContain('吊角偏小')
    await num(root, '[data-rg-angle]', '40')
    expect(root().find('[data-rg-result]').attributes('data-tone')).toBe('bad')
    expect(root().find('[data-rg-message]').text()).toContain('鏈條吊索 2t 每支受力 2,334 kg，超過額定 2,000 kg')
  })

  it('rates four legs as two and checks the crane', async () => {
    const { root } = mountIt({ craneWll: 5000 })
    await num(root, '[data-rg-load]', '5000')
    await num(root, '[data-rg-rigging]', '80')
    await pickLegs(root, 4)
    await pickSling('c5')
    expect(root().find('[data-rg-bearing]').text()).toBe('4 支吊索，以 2 支受力計算')
    expect(root().findAll('[data-rg-diagram] line')).toHaveLength(4)
    expect(root().find('[data-rg-hook]').text()).toBe('吊車荷重：5,080 / 5,000 kg')
    expect(root().find('[data-rg-message]').text()).toContain('吊車荷重 5,080 kg 超過額定 5,000 kg')
  })

  it('rejects invalid lifts and records a good one', async () => {
    const { root, records, events } = mountIt({ operator: '吊掛手 A' })
    await root().find('[data-rg-confirm]').trigger('click')
    await num(root, '[data-rg-load]', '800')
    await pickSling('w1')
    await root().find('[data-rg-confirm]').trigger('click')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('吊帶 1t 檢查已過期，不可使用')
    await pickLegs(root, 1)
    await pickSling('c2')
    expect(root().find('[data-rg-angle] input').attributes('disabled')).toBeDefined()
    await root().find('[data-rg-note] input').setValue('單點吊環')
    await root().find('[data-rg-confirm]').trigger('click')
    expect(events).toEqual([['reject', 'noLoad'], ['reject', 'slingExpired'], ['record', 'RG-261218-001', 800]])
    expect(records.value[0]).toMatchObject({ legs: 1, angle: 90, sling: 'c2', utilization: 0.4, note: '單點吊環', by: '吊掛手 A' })
    await nextTick()
    expect(root().find('[data-rg-record="RG-261218-001"]').text()).toContain('800 kg · 鏈條吊索 2t')
  })

  it('shares load across all legs when not conservative and hides actions when disabled', async () => {
    const first = mountIt({ conservative: false })
    expect(first.root().find('[data-rg-rule]').text()).toContain('所有吊索平均受力')
    await num(first.root, '[data-rg-load]', '4000')
    await pickLegs(first.root, 4)
    await pickSling('c5')
    expect(first.root().find('[data-rg-bearing]').text()).toBe('4 支吊索受力')
    expect(first.root().find('[data-rg-tension]').text()).toContain('1,155')
    wrapper!.unmount()
    const { root } = mountIt({ disabled: true })
    expect(root().find('[data-rg-confirm]').exists()).toBe(false)
    const api = wrapper!.findComponent(ChptRiggingCheck).vm as unknown as { record: () => RigRecord | null }
    expect(api.record()).toBeNull()
  })
})
