import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptForkliftCapacity from '@/components/library/ui/ChptForkliftCapacity.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { FlRecord, FlTruck } from '@/components/library/shared/forkliftCapacity'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const TRUCKS: FlTruck[] = [
  {
    id: 'f1',
    name: 'FD25',
    ratedLoad: 2500,
    axleToFace: 400,
    derate: [
      { height: 3000, load: 2500 },
      { height: 4500, load: 2200 },
    ],
    attachments: [{ id: 'ss', name: '側移器', weight: 150, centerShift: 100 }],
  },
  { id: 'f2', name: 'FB15', ratedLoad: 1500 },
]

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 18, 10, 0))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountIt(props: Record<string, unknown> = {}) {
  const records = ref<FlRecord[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptForkliftCapacity, {
          trucks: TRUCKS,
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: FlRecord[]) => (records.value = v),
          onRecord: (r: FlRecord) => events.push(['record', r.id, r.capacity]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const root = () => wrapper!.find('[data-chpt-forklift-capacity]')
  return { records, events, root }
}
type Root = () => ReturnType<VueWrapper['find']>
async function num(root: Root, sel: string, v: string) {
  const i = root().find(`${sel} input`)
  await i.setValue(v)
  await i.trigger('blur')
}
async function pickTruck(id: string) {
  wrapper!.findComponent({ name: 'ChptSelect' }).vm.$emit('update:modelValue', id)
  await nextTick()
}

describe('ChptForkliftCapacity', () => {
  it('starts idle and fills the load centre from the depth', async () => {
    const { root } = mountIt()
    expect(root().find('[data-fc-result]').attributes('data-tone')).toBe('idle')
    expect(root().find('[data-fc-capacity]').text()).toContain('—')
    await pickTruck('f1')
    await num(root, '[data-fc-depth]', '1200')
    expect((root().find('[data-fc-center] input').element as HTMLInputElement).value).toBe('600')
    expect(root().find('[data-fc-capacity]').text()).toContain('2,250')
    expect(root().find('[data-fc-actual-center]').text()).toBe('實際荷重中心 600 mm')
  })

  it('shows the load chart and warns near the limit', async () => {
    const { root } = mountIt()
    await pickTruck('f1')
    await num(root, '[data-fc-center]', '600')
    await num(root, '[data-fc-weight]', '2100')
    expect(root().findAll('[data-fc-point]').map((p) => p.attributes('data-fc-point'))).toEqual(['500', '600', '700', '800', '900', '1000'])
    expect(root().find('[data-fc-point="600"]').attributes('data-current')).toBe('true')
    expect(root().find('[data-fc-point="800"]').text()).toContain('1,875 kg')
    expect(root().find('[data-fc-result]').attributes('data-tone')).toBe('warn')
    expect(root().find('[data-fc-message]').text()).toContain('接近上限（使用率 93.3%）')
  })

  it('applies height derating and attachments', async () => {
    const { root } = mountIt()
    await pickTruck('f1')
    await num(root, '[data-fc-center]', '500')
    await num(root, '[data-fc-weight]', '1500')
    await num(root, '[data-fc-height]', '4000')
    expect(root().find('[data-fc-base]').text()).toBe('此高度額定 2,200 kg')
    await root().findAll('[data-fc-attachment] [role="radio"]')[1].trigger('click')
    expect(root().find('[data-fc-attachment-note]').text()).toBe('側移器：扣 150 kg、荷重中心前推 100 mm')
    expect(root().find('[data-fc-capacity]').text()).toContain('1,830')
    await num(root, '[data-fc-height]', '5000')
    expect(root().find('[data-fc-result]').attributes('data-tone')).toBe('bad')
    expect(root().find('[data-fc-message]').text()).toContain('揚升高度 5,000 mm 超過這台堆高機的上限')
  })

  it('rejects an overload and records a valid lift', async () => {
    const { root, events, records } = mountIt({ operator: 'D01' })
    await root().find('[data-fc-confirm]').trigger('click')
    await pickTruck('f2')
    await num(root, '[data-fc-center]', '600')
    await num(root, '[data-fc-weight]', '1300')
    await root().find('[data-fc-confirm]').trigger('click')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('貨物 1,300 kg 超過可用荷重 1,250 kg')
    await num(root, '[data-fc-weight]', '1000')
    await num(root, '[data-fc-height]', '2500')
    await root().find('[data-fc-confirm]').trigger('click')
    expect(events).toEqual([['reject', 'noTruck'], ['reject', 'overload'], ['record', 'FL-261218-001', 1250]])
    expect(records.value[0]).toMatchObject({ truck: 'f2', truckName: 'FB15', weight: 1000, center: 600, height: 2500, utilization: 0.8, by: 'D01' })
    await nextTick()
    expect(root().find('[data-fc-record="FL-261218-001"]').text()).toContain('1,000 kg · FB15')
  })

  it('preselects a single truck and hides actions when disabled', () => {
    const { root } = mountIt({ trucks: [TRUCKS[1]], disabled: true })
    expect(root().findAll('[data-fc-point]')).toHaveLength(6)
    expect(root().find('[data-fc-confirm]').exists()).toBe(false)
    const api = wrapper!.findComponent(ChptForkliftCapacity).vm as unknown as { record: () => FlRecord | null }
    expect(api.record()).toBeNull()
  })
})
