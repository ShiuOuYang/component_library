import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptFallClearance from '@/components/library/ui/ChptFallClearance.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { FallRecord } from '@/components/library/shared/fallClearance'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()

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

function mountIt(props: Record<string, unknown> = {}) {
  const records = ref<FallRecord[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptFallClearance, {
          operator: 'EHS',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: FallRecord[]) => (records.value = v),
          onRecord: (r: FallRecord) => events.push(['record', r.location, r.pass]),
          onFail: (r: FallRecord) => events.push(['fail', r.issues]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const fa = wrapper.findComponent(ChptFallClearance)
  return { records, events, fa }
}

async function num(fa: ReturnType<typeof mountIt>['fa'], key: string, v: number) {
  const inp = fa.find(`[data-fall-${key}] input`)
  await inp.setValue(String(v))
  await inp.trigger('blur')
}

describe('ChptFallClearance', () => {
  it('算出所需淨空與組成', async () => {
    const { fa } = mountIt()
    expect(fa.find('[data-fall-required]').text()).toBe('—')
    await num(fa, 'anchor', 2.5)
    await num(fa, 'lanyard', 1.8)
    expect(fa.find('[data-fall-required]').text()).toBe('3.17 m')
    expect(fa.findAll('[data-fall-part]')).toHaveLength(4)
    expect(fa.find('[data-fall-part="freeFall"]').text()).toContain('0.80')
    expect(fa.find('[data-fall-message]').text()).toContain('輸入下方實際淨空')
    await num(fa, 'available', 4)
    expect(fa.find('[data-fall-result]').attributes('data-tone')).toBe('ok')
    expect(fa.find('[data-fall-compare]').text()).toContain('差 0.83 m')
    await num(fa, 'available', 3)
    expect(fa.find('[data-fall-result]').attributes('data-tone')).toBe('bad')
    expect(fa.find('[data-fall-issue="insufficient"]').text()).toContain('至少要 3.17 m')
  })

  it('掛點在腳下時自由落下過長', async () => {
    const { fa } = mountIt({ initial: { anchorHeight: 0, lanyard: 1.8, available: 10 } })
    expect(fa.find('[data-fall-result]').attributes('data-tone')).toBe('bad')
    expect(fa.find('[data-fall-issue="freeFallOver"]').text()).toContain('3.30 m 超過 1.80 m')
    expect(fa.find('[data-fall-issue="anchorBelowDRing"]').exists()).toBe(true)
  })

  it('自動捲揚式不需繫索長度，偏移產生擺盪警示', async () => {
    const { fa } = mountIt({ initial: { device: 'srl', anchorHeight: 3, offset: 2, available: 4 } })
    expect(fa.find('[data-fall-lanyard]').exists()).toBe(false)
    expect(fa.find('[data-fall-required]').text()).toBe('3.50 m')
    expect(fa.find('[data-fall-part="swing"]').text()).toContain('1.00')
    expect(fa.find('[data-fall-result]').attributes('data-tone')).toBe('warn')
    await fa.findAll('[data-fall-device] [role="radio"]')[0].trigger('click')
    expect(fa.find('[data-fall-lanyard]').exists()).toBe(true)
    expect(fa.find('[data-fall-required]').text()).toBe('—')
  })

  it('可調整假設值', () => {
    const { fa } = mountIt({ margin: 0.6, dRing: 1.6, initial: { anchorHeight: 1.6, lanyard: 1.2 } })
    expect(fa.find('[data-fall-assume]').text()).toContain('1.60 m')
    // 1.2 + 1.07 + 0.3 + 0.6
    expect(fa.find('[data-fall-required]').text()).toBe('3.17 m')
  })

  it('記錄合格與不合格', async () => {
    const { fa, events, records } = mountIt({ initial: { location: '屋頂', worker: 'W1', anchorHeight: 2.5, lanyard: 1.8, available: 5 } })
    await fa.find('[data-fall-record]').trigger('click')
    expect(records.value[0]).toMatchObject({ id: 'FC-261218-001', location: '屋頂', worker: 'W1', available: 5, pass: true, by: 'EHS' })
    await num(fa, 'available', 2)
    await fa.find('[data-fall-record]').trigger('click')
    expect(events).toEqual([
      ['record', '屋頂', true],
      ['record', '屋頂', false],
      ['fail', ['insufficient']],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('屋頂：不符合')
    expect(fa.findAll('[data-fall-history] [data-fall-entry]')).toHaveLength(2)
  })

  it('欄位不完整時拒絕', async () => {
    const { fa, events } = mountIt()
    await fa.find('[data-fall-record]').trigger('click')
    await fa.find('[data-fall-location] input').setValue('A')
    await fa.find('[data-fall-record]').trigger('click')
    await num(fa, 'anchor', 2)
    await fa.find('[data-fall-record]').trigger('click')
    await num(fa, 'lanyard', 1.8)
    await fa.find('[data-fall-record]').trigger('click')
    expect(events).toEqual([['reject', 'noLocation'], ['reject', 'noAnchor'], ['reject', 'noLanyard'], ['reject', 'noAvailable']])
  })

  it('停用時不能記錄', () => {
    const { fa } = mountIt({ disabled: true })
    expect(fa.find('[data-fall-record]').exists()).toBe(false)
  })
})
