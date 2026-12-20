import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptInsulationTest from '@/components/library/ui/ChptInsulationTest.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { InsulationEquipment, InsulationEvaluation, InsulationRecord } from '@/components/library/shared/insulation'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const EQ: InsulationEquipment[] = [
  { id: 'p1', name: '冷卻水泵 P-101', ratedVoltage: 380, winding: 'random' },
  { id: 'c1', name: '空壓機 C-1', ratedVoltage: 6600, winding: 'form' },
]
const PREV: InsulationRecord = {
  id: 'IR-261101-001',
  equipmentId: 'c1',
  at: T0 - 47 * 86_400_000,
  testVoltage: 2500,
  readings: { temp: 40, r1: 2000, r10: 6000 },
  r1c: 2000,
  minIr: 100,
  pi: 3,
  dar: null,
  piApplicable: true,
  drop: null,
  verdict: 'pass',
  reasons: [],
}

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(T0)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = {
  record: () => InsulationRecord | null
  select: (id: string) => void
  setReadings: (r: Record<string, number | null>) => void
  evaluation: InsulationEvaluation | null
}

function mountIt(props: Record<string, unknown> = {}) {
  const list = ref<InsulationRecord[]>([PREV])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptInsulationTest, {
          equipment: EQ,
          operator: '王電工',
          ...props,
          modelValue: list.value,
          'onUpdate:modelValue': (v: InsulationRecord[]) => (list.value = v),
          onRecord: (r: InsulationRecord) => events.push(['record', r.verdict]),
          onFail: (r: InsulationRecord) => events.push(['fail', r.equipmentId]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptInsulationTest)
  return { list, events, w, api: w.vm as unknown as Api }
}

describe('ChptInsulationTest', () => {
  it('lists equipment with the last result', () => {
    const { w } = mountIt()
    expect(w.find('[data-ins-eq="c1"]').attributes('data-verdict')).toBe('pass')
    expect(w.find('[data-ins-eq="c1"]').text()).toContain('PI 3')
    expect(w.find('[data-ins-eq="p1"]').attributes('data-verdict')).toBe('never')
    expect(w.find('[data-ins-result]').attributes('data-tone')).toBe('idle')
    expect(w.find('[data-ins-entry="IR-261101-001"]').exists()).toBe(true)
  })

  it('selects from the select and fills the recommended voltage', async () => {
    const { w } = mountIt()
    w.findComponent(ChptSelect).vm.$emit('update:modelValue', 'c1')
    await w.vm.$nextTick()
    expect(w.find('[data-ins-spec]').text()).toContain('100')
    expect(w.find('[data-ins-voltage-hint]').text()).toContain('2500')
    expect((w.find('[data-ins-voltage] input').element as HTMLInputElement).value).toBe('2500')
  })

  it('evaluates typed readings and records a pass', async () => {
    const { w, list, events } = mountIt()
    await w.find('[data-ins-eq="p1"]').trigger('click')
    for (const [k, v] of [['temp', '30'], ['r30', '160'], ['r1', '240'], ['r10', '600']] as const) {
      const input = w.find(`[data-ins-reading="${k}"] input`)
      await input.setValue(v)
      await input.trigger('blur')
    }
    expect(w.find('[data-ins-value]').text()).toBe('120 MΩ')
    expect(w.find('[data-ins-index="pi"]').text()).toContain('2.5')
    expect(w.find('[data-ins-index="dar"]').text()).toContain('1.5')
    expect(w.find('[data-ins-result]').attributes('data-tone')).toBe('ok')
    await w.find('[data-ins-record]').trigger('click')
    expect(events).toEqual([['record', 'pass']])
    const rec = list.value[1]
    expect(rec).toMatchObject({ id: 'IR-261218-001', equipmentId: 'p1', testVoltage: 500, by: '王電工', readings: { temp: 30, r30: 160, r1: 240, r10: 600 } })
    await w.vm.$nextTick()
    expect((w.find('[data-ins-reading="r1"] input').element as HTMLInputElement).value).toBe('')
    expect(w.find('[data-ins-eq="p1"]').attributes('data-verdict')).toBe('pass')
  })

  it('fails low PI and flags the drop from last time', async () => {
    const { api, w, events } = mountIt()
    api.select('c1')
    await w.vm.$nextTick()
    api.setReadings({ temp: 40, r1: 800, r10: 1200 })
    await w.vm.$nextTick()
    expect(api.evaluation).toMatchObject({ pi: 1.5, drop: 60, verdict: 'fail' })
    expect(w.findAll('[data-ins-reason]').map((x) => x.attributes('data-ins-reason'))).toEqual(['lowPi', 'drop'])
    expect(w.find('[data-ins-index="drop"]').text()).toContain('60%')
    expect(w.find('[data-ins-result]').attributes('data-tone')).toBe('bad')
    api.record()
    expect(events).toEqual([['record', 'fail'], ['fail', 'c1']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('空壓機 C-1')
  })

  it('shows caution for a questionable DAR and N/A PI above 5000 MΩ', async () => {
    const { api, w } = mountIt()
    api.select('p1')
    await w.vm.$nextTick()
    api.setReadings({ temp: 40, r30: 100, r1: 110 })
    await w.vm.$nextTick()
    expect(w.find('[data-ins-result]').attributes('data-tone')).toBe('warn')
    api.setReadings({ r30: null, r1: 7000, r10: 7100 })
    await w.vm.$nextTick()
    expect(w.find('[data-ins-index="pi"]').text()).not.toContain('1.01')
    expect(api.evaluation?.verdict).toBe('pass')
  })

  it('rejects missing equipment, readings and voltage', async () => {
    const { api, w, events } = mountIt()
    expect(api.record()).toBeNull()
    api.select('p1')
    await w.vm.$nextTick()
    expect(api.record()).toBeNull()
    api.setReadings({ temp: 25, r1: 100, voltage: null })
    await w.vm.$nextTick()
    expect(api.record()).toBeNull()
    expect(events).toEqual([['reject', 'noEquipment'], ['reject', 'noReadings'], ['reject', 'badVoltage']])
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-ins-result]').attributes('data-tone')).toBe('ok')
  })

  it('is read-only when disabled', async () => {
    const { api, w, events } = mountIt({ disabled: true, title: '馬達絕緣' })
    expect(w.text()).toContain('馬達絕緣')
    expect(w.find('[data-ins-record]').exists()).toBe(false)
    api.select('p1')
    await w.vm.$nextTick()
    expect(w.find('[data-ins-spec]').exists()).toBe(false)
    expect(api.record()).toBeNull()
    expect(events).toEqual([])
  })
})
