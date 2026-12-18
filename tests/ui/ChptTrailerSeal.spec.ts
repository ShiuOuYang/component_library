import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptTrailerSeal from '@/components/library/ui/ChptTrailerSeal.vue'
import ChptSegmented from '@/components/library/ui/ChptSegmented.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { SealRecord } from '@/components/library/shared/trailerSeal'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const SEALED: SealRecord = { id: 'SH-261217-003', trailer: 'TGHU1234567', seals: ['CS-881001', 'CS-881002'], sealedAt: T0 - 20 * 3_600_000, status: 'sealed', destination: '台中物流中心' }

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
  addSeal: (s: string) => string | null
  removeSeal: (s: string) => void
  finishSeal: () => SealRecord | null
  verify: () => SealRecord | null
  select: (id: string) => void
  setTrailer: (v: string) => void
  setMode: (m: 'seal' | 'verify') => void
}

function mountIt(props: Record<string, unknown> = {}) {
  const list = ref<SealRecord[]>([SEALED])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptTrailerSeal, {
          operator: '張組長',
          ...props,
          modelValue: list.value,
          'onUpdate:modelValue': (v: SealRecord[]) => (list.value = v),
          'onUpdate:mode': (m: string) => events.push(['mode', m]),
          onSeal: (r: SealRecord) => events.push(['seal', r.id]),
          onVerify: (r: SealRecord) => events.push(['verify', r.id]),
          onException: (r: SealRecord) => events.push(['exception', r.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptTrailerSeal)
  return { list, events, w, api: w.vm as unknown as Api }
}

describe('ChptTrailerSeal', () => {
  it('seals a trailer through the form', async () => {
    const { w, list, events } = mountIt()
    await w.find('[data-seal-trailer] input').setValue('wanu 555 0001')
    await w.find('[data-seal-destination] input').setValue('高雄港')
    for (const c of ['cs-900001', 'CS-900002']) {
      await w.find('[data-seal-code] input').setValue(c)
      await w.find('[data-seal-scan]').trigger('submit')
    }
    expect(w.findAll('[data-seal-chip]').map((x) => x.attributes('data-seal-chip'))).toEqual(['CS-900001', 'CS-900002'])
    expect((w.find('[data-seal-code] input').element as HTMLInputElement).value).toBe('')
    await w.find('[data-seal-remove="CS-900002"]').trigger('click')
    await w.find('[data-seal-finish]').trigger('click')
    expect(events).toEqual([['seal', 'SH-261218-001']])
    expect(list.value[1]).toMatchObject({ trailer: 'WANU5550001', seals: ['CS-900001'], destination: '高雄港', sealedBy: '張組長', status: 'sealed', sealedAt: T0 })
    expect(w.find('[data-seal-message]').attributes('data-tone')).toBe('ok')
    expect((w.find('[data-seal-trailer] input').element as HTMLInputElement).value).toBe('')
  })

  it('rejects reused seals, duplicates and busy trailers', async () => {
    const { api, w, events } = mountIt()
    expect(api.addSeal('  ')).toBeNull()
    expect(api.addSeal('cs-881001')).toBeNull()
    expect(api.addSeal('N1')).toBe('N1')
    expect(api.addSeal('n1')).toBeNull()
    expect(api.finishSeal()).toBeNull()
    await w.find('[data-seal-trailer] input').setValue('TGHU 1234567')
    expect(api.finishSeal()).toBeNull()
    expect(events.map((e) => e[1])).toEqual(['noSeal', 'sealUsed', 'sealDuplicate', 'noTrailer', 'trailerBusy'])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('SH-261217-003')
  })

  it('verifies a matching shipment', async () => {
    const { w, list, events } = mountIt()
    w.findComponent(ChptSegmented).vm.$emit('update:modelValue', 'verify')
    await w.vm.$nextTick()
    expect(events).toEqual([['mode', 'verify']])
    w.findComponent(ChptSelect).vm.$emit('update:modelValue', 'SH-261217-003')
    await w.vm.$nextTick()
    expect(w.find('[data-seal-expected]').text()).toContain('2')
    expect(w.find('[data-seal-record="SH-261217-003"] [data-seal-numbers]').text()).not.toContain('CS-881001')
    await w.find('[data-seal-trailer] input').setValue('tghu1234567')
    for (const c of ['CS-881002', 'cs-881001']) {
      await w.find('[data-seal-code] input').setValue(c)
      await w.find('[data-seal-scan]').trigger('submit')
    }
    await w.find('[data-seal-verify]').trigger('click')
    expect(events.slice(1)).toEqual([['verify', 'SH-261217-003']])
    expect(list.value[0]).toMatchObject({ status: 'verified', checkedAt: T0, checkedBy: '張組長', found: ['CS-881002', 'CS-881001'], issues: [] })
    expect(w.find('[data-seal-record="SH-261217-003"]').attributes('data-status')).toBe('verified')
  })

  it('flags exceptions', async () => {
    const { api, w, list, events } = mountIt()
    api.select('SH-261217-003')
    await w.vm.$nextTick()
    api.setTrailer('TGHU7654321')
    api.addSeal('CS-881001')
    api.addSeal('ZZ-1')
    await w.find('[data-seal-damaged] button, [data-seal-damaged] input').trigger('click')
    const r = api.verify()
    expect(r?.status).toBe('exception')
    expect(events).toEqual([['mode', 'verify'], ['exception', 'SH-261217-003']])
    expect(list.value[0].issues?.map((i) => i.kind)).toEqual(['trailer', 'missing', 'unexpected', 'damaged'])
    await w.vm.$nextTick()
    expect(w.findAll('[data-seal-record="SH-261217-003"] [data-seal-issue]')).toHaveLength(4)
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('TGHU1234567')
    expect(api.verify()).toBeNull()
    expect(events[events.length - 1]).toEqual(['reject', 'notFound'])
  })

  it('rejects incomplete verification', async () => {
    const { api, w, events } = mountIt({ mode: 'verify' })
    expect(api.verify()).toBeNull()
    api.select('SH-261217-003')
    await w.vm.$nextTick()
    expect(api.verify()).toBeNull()
    api.setTrailer('TGHU1234567')
    expect(api.verify()).toBeNull()
    expect(events).toEqual([['reject', 'notFound'], ['reject', 'noTrailer'], ['reject', 'noSeal']])
  })

  it('is read-only when disabled', () => {
    const { api, w, events } = mountIt({ disabled: true, title: '出貨封條' })
    expect(w.text()).toContain('出貨封條')
    expect(w.find('[data-seal-form]').exists()).toBe(false)
    expect(w.find('[data-seal-mode]').exists()).toBe(false)
    expect(api.addSeal('X')).toBeNull()
    expect(api.finishSeal()).toBeNull()
    expect(api.verify()).toBeNull()
    expect(events).toEqual([])
  })
})
