import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptPartReplace from '@/components/library/ui/ChptPartReplace.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { PartPosition, PartReplacement } from '@/components/library/shared/partReplace'

const T0 = new Date(2026, 11, 11, 9, 0, 0).getTime()
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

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

const positions: PartPosition[] = [
  { id: 'BAT', label: 'Battery', pattern: 'BAT-*' },
  { id: 'U12', label: 'MCU', pattern: 'IC-*' },
  { id: 'FAN' },
]
type Api = {
  scan: (c: string) => void
  choose: (id: string) => boolean
  pickReason: (r: string) => PartReplacement | null
  back: () => void
  again: () => void
  reset: () => void
}

function mountPr(props: Record<string, unknown> = {}, initial: PartReplacement[] = []) {
  const history = ref<PartReplacement[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptPartReplace, {
          sound: false,
          positions,
          operator: 'R-01',
          ...props,
          modelValue: history.value,
          'onUpdate:modelValue': (v: PartReplacement[]) => (history.value = v),
          onSerial: (s: string) => events.push(['serial', s]),
          onReplace: (r: PartReplacement) => events.push(['replace', r.position, r.oldPart, r.newPart]),
          onReject: (k: string, c: string, p: PartPosition | null) => events.push(['reject', k, c, p?.id ?? null]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptPartReplace).vm as unknown as Api
  const step = () => wrapper!.find('[data-chpt-part-replace]').attributes('data-step')
  return { history, events, api, step }
}

const prior: PartReplacement[] = [{ id: 'p1', serial: 'SN100', position: 'BAT', oldPart: 'BAT-0001', newPart: 'BAT-0002', at: T0 - 86_400_000 }]

describe('ChptPartReplace', () => {
  it('serial → position → old → new records a replacement', async () => {
    const { history, events, api, step } = mountPr()
    api.scan('SN100')
    await nextTick()
    expect(step()).toBe('position')
    expect(wrapper!.find('[data-part-serial]').text()).toBe('SN100')
    await wrapper!.find('[data-part-choose="BAT"]').trigger('click')
    expect(step()).toBe('old')
    api.scan('BAT-0001')
    await nextTick()
    expect(step()).toBe('new')
    expect(wrapper!.find('[data-part-pattern]').text()).toContain('BAT-*')
    api.scan('BAT-0007')
    await nextTick()
    expect(step()).toBe('done')
    expect(events).toEqual([
      ['serial', 'SN100'],
      ['replace', 'BAT', 'BAT-0001', 'BAT-0007'],
    ])
    expect(history.value[0]).toMatchObject({ serial: 'SN100', position: 'BAT', at: T0, by: 'R-01' })
    expect(history.value[0]!.reason).toBeUndefined()
    expect(wrapper!.find('[data-part-done]').text()).toContain('Battery')
    expect(wrapper!.findAll('[data-part-row]')).toHaveLength(1)
  })

  it('new part rejects: same serial, wrong pattern, already used', async () => {
    const { events, api, step } = mountPr({}, prior)
    api.scan('SN100')
    api.choose('BAT')
    api.scan('BAT-0002')
    api.scan('bat-0002')
    api.scan('IC-1')
    api.scan('BAT-0001')
    await nextTick()
    expect(step()).toBe('new')
    expect(events.slice(1)).toEqual([
      ['reject', 'same', 'bat-0002', 'BAT'],
      ['reject', 'pattern', 'IC-1', 'BAT'],
      ['reject', 'used', 'BAT-0001', 'BAT'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('BAT-0001')
    expect(wrapper!.find('[data-part-message]').exists()).toBe(true)
  })

  it('old part must match the record when strictOld', async () => {
    const { events, api, step } = mountPr({}, prior)
    api.scan('SN100')
    api.choose('bat')
    await nextTick()
    expect(wrapper!.find('[data-part-expected]').text()).toContain('BAT-0002')
    api.scan('BAT-0001')
    await nextTick()
    expect(step()).toBe('old')
    expect(events[1]).toEqual(['reject', 'oldMismatch', 'BAT-0001', 'BAT'])
    api.scan('BAT-0002')
    await nextTick()
    expect(step()).toBe('new')
    expect(wrapper!.find('[data-part-message]').exists()).toBe(false)
  })

  it('strictOld=false only warns about the old part', async () => {
    const { events, api, step } = mountPr({ strictOld: false }, prior)
    api.scan('SN100')
    api.choose('BAT')
    api.scan('BAT-0009')
    await nextTick()
    expect(step()).toBe('new')
    expect(events).toEqual([['serial', 'SN100']])
    expect(wrapper!.find('[data-part-message]').text()).toContain('BAT-0002')
  })

  it('reasons: picks a reason before recording', async () => {
    const { history, api, step } = mountPr({ reasons: ['Dead', 'Burnt'] })
    api.scan('SN1')
    api.choose('U12')
    api.scan('IC-1')
    api.scan('IC-2')
    await nextTick()
    expect(step()).toBe('reason')
    expect(wrapper!.find('form').exists()).toBe(false)
    await wrapper!.find('[data-part-reason="Burnt"]').trigger('click')
    expect(history.value.at(-1)).toMatchObject({ position: 'U12', reason: 'Burnt' })
    expect(step()).toBe('done')
    expect(api.pickReason('Dead')).toBeNull()
  })

  it('single position skips the position step', async () => {
    const { api, step } = mountPr({ positions: [{ id: 'BAT' }] })
    api.scan('SN1')
    await nextTick()
    expect(step()).toBe('old')
    expect(wrapper!.findAll('[data-part-step]').map((w) => w.attributes('data-part-step'))).toEqual(['serial', 'old', 'new'])
  })

  it('position can be chosen by scanning its code; unknown codes are rejected', async () => {
    const { events, api, step } = mountPr()
    api.scan('SN1')
    api.scan('ZZZ')
    await nextTick()
    expect(step()).toBe('position')
    expect(events[1]).toEqual(['reject', 'position', 'ZZZ', null])
    api.scan('fan')
    await nextTick()
    expect(step()).toBe('old')
    expect(wrapper!.find('[data-part-position]').text()).toBe('FAN')
  })

  it('serialPattern rejects unexpected product serials', async () => {
    const { events, api, step } = mountPr({ serialPattern: 'SN*' })
    api.scan('BAT-0001')
    await nextTick()
    expect(step()).toBe('serial')
    expect(events).toEqual([['reject', 'serial', 'BAT-0001', null]])
  })

  it('back walks one step back; again keeps the serial; done-step scan starts the next product', async () => {
    const { api, step } = mountPr()
    api.scan('SN1')
    api.choose('BAT')
    api.scan('BAT-1')
    await nextTick()
    await wrapper!.find('[data-part-back]').trigger('click')
    expect(step()).toBe('old')
    api.back()
    await nextTick()
    expect(step()).toBe('position')
    api.back()
    await nextTick()
    expect(step()).toBe('serial')
    api.scan('SN1')
    api.choose('BAT')
    api.scan('BAT-1')
    api.scan('BAT-2')
    await nextTick()
    await wrapper!.find('[data-part-again]').trigger('click')
    expect(step()).toBe('position')
    expect(wrapper!.find('[data-part-serial]').text()).toBe('SN1')
    expect(wrapper!.find('[data-part-choose="BAT"]').text()).toContain('1')
    api.choose('FAN')
    api.scan('F-1')
    api.scan('F-2')
    await nextTick()
    api.scan('SN2')
    await nextTick()
    expect(step()).toBe('position')
    expect(wrapper!.find('[data-part-serial]').text()).toBe('SN2')
    expect(wrapper!.find('[data-part-history]').text()).toContain('還沒有換件紀錄')
    await wrapper!.find('[data-part-choose="FAN"]').trigger('click')
    api.reset()
    await nextTick()
    expect(step()).toBe('serial')
    expect(wrapper!.find('[data-part-history]').exists()).toBe(false)
  })

  it('back from reason and from the first step', async () => {
    const { api, step } = mountPr({ reasons: ['Dead'], positions: [{ id: 'BAT' }] })
    api.scan('SN1')
    api.scan('B-1')
    api.scan('B-2')
    await nextTick()
    expect(step()).toBe('reason')
    api.back()
    await nextTick()
    expect(step()).toBe('new')
    api.back()
    api.back()
    await nextTick()
    expect(step()).toBe('serial')
  })

  it('manual entry and the scan listener feed scan()', async () => {
    const { api, step } = mountPr()
    await wrapper!.find('[data-part-manual] input').setValue('SN5')
    await wrapper!.find('form').trigger('submit')
    expect(step()).toBe('position')
    api.choose('FAN')
    for (const ch of 'F-9') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await flushPromises()
    expect(step()).toBe('new')
  })

  it('disabled ignores input', async () => {
    const { events, api, step } = mountPr({ disabled: true })
    api.scan('SN1')
    expect(api.choose('BAT')).toBe(false)
    expect(events).toEqual([])
    expect(step()).toBe('serial')
    expect(wrapper!.find('form').exists()).toBe(false)
  })
})
