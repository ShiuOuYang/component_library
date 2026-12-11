import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptProgramCheck from '@/components/library/ui/ChptProgramCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ProgramCheckRecord, ProgramRequirement } from '@/components/library/shared/programCheck'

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

const base: ProgramRequirement[] = [
  { machine: 'SPI-1', label: 'SPI', program: 'BRD-100', rev: 'C' },
  { machine: 'AOI-1', program: 'BRD-100-AOI' },
]
type Api = { scan: (c: string) => ProgramCheckRecord | null; select: (m: string) => boolean; clear: () => void }

function mountPc(props: Record<string, unknown> = {}, initial: ProgramCheckRecord[] = []) {
  const records = ref<ProgramCheckRecord[]>(initial)
  const requirements = ref<ProgramRequirement[]>(base)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptProgramCheck, {
          sound: false,
          operator: 'OP',
          ...props,
          requirements: requirements.value,
          modelValue: records.value,
          'onUpdate:modelValue': (v: ProgramCheckRecord[]) => (records.value = v),
          onCheck: (r: ProgramCheckRecord) => events.push(['check', r.machine, r.result]),
          onFail: (r: ProgramCheckRecord) => events.push(['fail', r.machine, r.mismatch]),
          onReady: () => events.push(['ready']),
          onUnknown: (c: string) => events.push(['unknown', c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptProgramCheck).vm as unknown as Api
  const status = (m: string) => wrapper!.find(`[data-program-machine="${m}"]`).attributes('data-status')
  return { records, requirements, events, api, status }
}

describe('ChptProgramCheck', () => {
  it('machine then program: pass both and emit ready once', async () => {
    const { records, events, api, status } = mountPc()
    expect(status('SPI-1')).toBe('unchecked')
    await wrapper!.find('[data-program-machine="SPI-1"]').trigger('click')
    expect(wrapper!.find('[data-program-selected]').text()).toBe('SPI')
    api.scan('BRD-100@C')
    api.scan('aoi-1')
    api.scan('BRD-100-AOI')
    await nextTick()
    expect(events).toEqual([['check', 'SPI-1', 'pass'], ['check', 'AOI-1', 'pass'], ['ready']])
    expect(records.value[0]).toMatchObject({ machine: 'SPI-1', program: 'BRD-100', rev: 'C', loadedProgram: 'BRD-100', loadedRev: 'C', at: T0, by: 'OP' })
    expect(records.value[1]!.rev).toBeUndefined()
    expect(status('SPI-1')).toBe('pass')
    expect(wrapper!.find('[data-chpt-program-check]').attributes('data-ready')).toBe('true')
    expect(wrapper!.find('[data-program-summary]').text()).toContain('可以開工')
  })

  it('wrong program and wrong revision fail and keep the machine selected', async () => {
    const { events, api, status } = mountPc()
    api.select('SPI-1')
    api.scan('BRD-999@C')
    api.scan('BRD-100@B')
    await nextTick()
    expect(events).toEqual([
      ['check', 'SPI-1', 'fail'],
      ['fail', 'SPI-1', 'program'],
      ['check', 'SPI-1', 'fail'],
      ['fail', 'SPI-1', 'rev'],
    ])
    expect(status('SPI-1')).toBe('fail')
    expect(wrapper!.find('[data-chpt-program-check]').attributes('data-selected')).toBe('SPI-1')
    expect(wrapper!.find('[data-program-detail]').text()).toContain('BRD-100')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('SPI')
  })

  it('changed requirements make old checks stale', async () => {
    const { requirements, api, status } = mountPc()
    api.select('SPI-1')
    api.scan('BRD-100@C')
    await nextTick()
    expect(status('SPI-1')).toBe('pass')
    requirements.value = [{ ...base[0]!, rev: 'D' }, base[1]!]
    await nextTick()
    expect(status('SPI-1')).toBe('stale')
  })

  it('program before machine, and unreadable codes', async () => {
    const { events, api } = mountPc({ parse: (c: string) => (c.startsWith('BRD') ? { program: c } : null) })
    api.scan('BRD-100')
    await nextTick()
    expect(wrapper!.find('[data-program-message]').text()).toContain('先掃機台')
    api.select('AOI-1')
    api.scan('xyz')
    expect(events).toEqual([['unknown', 'xyz']])
  })

  it('cancel clears the selection', async () => {
    const { api } = mountPc()
    api.select('AOI-1')
    await nextTick()
    await wrapper!.find('[data-program-cancel]').trigger('click')
    expect(wrapper!.find('[data-chpt-program-check]').attributes('data-selected')).toBe('')
    expect(api.select('NOPE')).toBe(false)
  })

  it('manual entry and scan listener; disabled ignores input', async () => {
    const a = mountPc()
    await wrapper!.find('[data-program-manual] input').setValue('AOI-1')
    await wrapper!.find('form').trigger('submit')
    for (const ch of 'BRD-100-AOI') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await flushPromises()
    expect(a.events).toEqual([['check', 'AOI-1', 'pass']])
    wrapper!.unmount()
    const b = mountPc({ disabled: true })
    expect(b.api.select('SPI-1')).toBe(false)
    expect(b.api.scan('SPI-1')).toBeNull()
    expect(wrapper!.find('form').exists()).toBe(false)
  })
})
