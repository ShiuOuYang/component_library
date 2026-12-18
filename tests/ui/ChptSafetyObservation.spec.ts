import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptSafetyObservation from '@/components/library/ui/ChptSafetyObservation.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { SoRecord } from '@/components/library/shared/safetyObservation'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 18, 9, 30).getTime()

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = { submit: () => SoRecord | null; reset: () => void }

function mountIt(props: Record<string, unknown> = {}, initial: SoRecord[] = []) {
  const records = ref<SoRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptSafetyObservation, {
          areas: ['沖壓區', '倉庫'],
          observer: 'EHS1',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: SoRecord[]) => (records.value = v),
          onSubmit: (r: SoRecord) => events.push(['submit', r.area, r.counts]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptSafetyObservation).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-safety-observation]')
  return { records, events, api, root }
}
async function num(root: () => ReturnType<VueWrapper['find']>, sel: string, v: string) {
  const i = root().find(`${sel} input`)
  await i.setValue(v)
  await i.trigger('blur')
}
const pickArea = async (root: () => ReturnType<VueWrapper['find']>, w: VueWrapper, label: string) => {
  const sel = w.findComponent({ name: 'ChptSelect' })
  sel.vm.$emit('update:modelValue', label)
  await nextTick()
  void root
}

describe('ChptSafetyObservation', () => {
  it('lists the five default categories and updates the live ratio', async () => {
    const { root } = mountIt()
    expect(root().findAll('[data-so-row]').map((r) => r.attributes('data-so-row'))).toEqual(['ppe', 'position', 'tools', 'procedure', 'housekeeping'])
    expect(root().find('[data-so-live]').text()).toBe('還沒有觀察紀錄')
    await num(root, '[data-so-safe="ppe"]', '6')
    await num(root, '[data-so-risk="tools"]', '2')
    expect(root().find('[data-so-live]').text()).toBe('安全 6、不安全 2，安全行為 75%')
  })

  it('requires an area, an observation and a note for at-risk behaviour', async () => {
    const { api, root, events } = mountIt()
    expect(api.submit()).toBeNull()
    await pickArea(root, wrapper!, '沖壓區')
    expect(api.submit()).toBeNull()
    await num(root, '[data-so-risk="ppe"]', '1')
    expect(api.submit()).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('有不安全行為，請寫下說明')
    expect(events).toEqual([['reject', 'noArea'], ['reject', 'noObservation'], ['reject', 'noNote']])
  })

  it('submits a card, clears the form and summarises', async () => {
    const { root, records, events } = mountIt()
    await pickArea(root, wrapper!, '沖壓區')
    await root().find('[data-so-task] input').setValue('換模')
    await num(root, '[data-so-safe="ppe"]', '4')
    await num(root, '[data-so-risk="ppe"]', '1')
    await num(root, '[data-so-safe="tools"]', '3')
    await root().find('[data-so-note] textarea').setValue('未戴護目鏡，已提醒')
    await root().find('[data-so-feedback] input').setValue(true)
    await root().find('[data-so-submit]').trigger('click')
    expect(events[0][0]).toBe('submit')
    expect(records.value[0]).toMatchObject({ id: 'SO-261218-001', area: '沖壓區', task: '換模', feedback: true, note: '未戴護目鏡，已提醒', by: 'EHS1' })
    expect(records.value[0].counts.ppe).toEqual({ safe: 4, atRisk: 1 })
    expect(records.value[0].counts.position).toEqual({ safe: 0, atRisk: 0 })
    await nextTick()
    expect(root().find('[data-so-message]').text()).toBe('已送出 沖壓區 的觀察卡，安全行為 87.5%')
    expect(root().find('[data-so-summary]').text()).toBe('1 張觀察卡，安全行為 87.5%')
    expect(root().find('[data-so-worst]').text()).toBe('最需要加強：防護具')
    expect(root().find('[data-so-stat="ppe"]').text()).toContain('80%（不安全 1）')
    expect(root().find('[data-so-live]').text()).toBe('還沒有觀察紀錄')
    expect(root().find('[data-so-feedback-pct]').text()).toBe('回饋率 100%')
  })

  it('uses custom categories and only summarises cards since the given time', () => {
    const old: SoRecord = { id: 'o', at: START - 86_400_000, area: '倉庫', task: '', counts: { lift: { safe: 0, atRisk: 3 } }, feedback: false, note: 'x' }
    const today: SoRecord = { id: 't', at: START - 1000, area: '倉庫', task: '', counts: { lift: { safe: 3, atRisk: 1 } }, feedback: false, note: 'x' }
    const { root } = mountIt({ categories: [{ id: 'lift', label: '搬運' }], since: START - 3_600_000 }, [old, today])
    expect(root().findAll('[data-so-row]')).toHaveLength(1)
    expect(root().find('[data-so-summary]').text()).toBe('1 張觀察卡，安全行為 75%')
    expect(root().findAll('[data-so-record]')).toHaveLength(2)
  })

  it('hides the form when disabled and resets on demand', async () => {
    const { api, root } = mountIt()
    await num(root, '[data-so-safe="ppe"]', '2')
    api.reset()
    await nextTick()
    expect(root().find('[data-so-live]').text()).toBe('還沒有觀察紀錄')
    wrapper!.unmount()
    const d = mountIt({ disabled: true })
    expect(d.root().find('[data-so-card]').exists()).toBe(false)
    expect(d.api.submit()).toBeNull()
  })
})
