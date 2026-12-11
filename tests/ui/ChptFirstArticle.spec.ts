import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptFirstArticle from '@/components/library/ui/ChptFirstArticle.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { FirstArticleRecord } from '@/components/library/shared/firstArticle'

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

type Api = {
  submit: (note?: string) => FirstArticleRecord | null
  approve: (by?: string) => FirstArticleRecord | null
  reject: (reason: string, by?: string, note?: string) => FirstArticleRecord | null
}

function mountFa(props: Record<string, unknown> = {}, initial: FirstArticleRecord[] = []) {
  const records = ref<FirstArticleRecord[]>(initial)
  const key = ref((props.orderKey as string) ?? 'WO-1001')
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptFirstArticle, {
          sound: false,
          operator: 'Amy',
          inspector: 'QC-Lin',
          ...props,
          orderKey: key.value,
          modelValue: records.value,
          'onUpdate:modelValue': (v: FirstArticleRecord[]) => (records.value = v),
          onSubmit: (r: FirstArticleRecord) => events.push(['submit', r.attempt, r.by]),
          onApprove: (r: FirstArticleRecord) => events.push(['approve', r.by]),
          onReject: (r: FirstArticleRecord) => events.push(['reject', r.reason, r.by]),
          onEscalate: (k: string, n: number) => events.push(['escalate', k, n]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptFirstArticle).vm as unknown as Api
  const status = () => wrapper!.find('[data-chpt-first-article]').attributes('data-status')
  return { records, events, api, status, key }
}

async function authorize(credential: string) {
  await nextTick()
  const input = document.querySelector<HTMLInputElement>('[data-authorize-credential]')!
  input.value = credential
  input.dispatchEvent(new Event('input'))
  input.closest('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

describe('ChptFirstArticle', () => {
  it('self-check items gate the submit button', async () => {
    const { records, events, status } = mountFa({ checks: ['Dimensions', 'Appearance'] })
    expect(status()).toBe('waiting')
    const btn = () => wrapper!.find('[data-first-submit]').element as HTMLButtonElement
    expect(btn().disabled).toBe(true)
    const boxes = wrapper!.findAll('[data-first-checks] input[type="checkbox"]')
    await boxes[0]!.setValue(true)
    expect(btn().disabled).toBe(true)
    await boxes[1]!.setValue(true)
    expect(btn().disabled).toBe(false)
    await wrapper!.find('[data-first-note] input').setValue(' first lot ')
    await wrapper!.find('[data-first-submit]').trigger('click')
    expect(events).toEqual([['submit', 1, 'Amy']])
    expect(records.value[0]).toMatchObject({ key: 'WO-1001', kind: 'submit', attempt: 1, note: 'first lot', at: T0 })
    await nextTick()
    expect(status()).toBe('submitted')
    expect(wrapper!.find('[data-first-submit-panel]').exists()).toBe(false)
    expect(wrapper!.find('[data-first-waiting]').text()).toContain('不到 1 分鐘')
    await vi.advanceTimersByTimeAsync(5 * 60_000)
    expect(wrapper!.find('[data-first-waiting]').text()).toContain('5 分鐘')
  })

  it('approve without verify uses the inspector', async () => {
    const { events, api, status } = mountFa()
    api.submit()
    await nextTick()
    await wrapper!.find('[data-first-approve]').trigger('click')
    expect(events.at(-1)).toEqual(['approve', 'QC-Lin'])
    expect(status()).toBe('approved')
    expect(wrapper!.find('[data-first-status]').text()).toContain('放行')
    expect(api.approve()).toBeNull()
    expect(api.submit()).toBeNull()
  })

  it('reject with reasons, resubmit, then escalate after two rejects', async () => {
    const { records, events, api, status } = mountFa({ rejectReasons: ['Burr', 'Scratch'] })
    api.submit()
    await nextTick()
    await wrapper!.find('[data-first-reject]').trigger('click')
    await wrapper!.find('[data-first-reason="Burr"]').trigger('click')
    expect(events.at(-1)).toEqual(['reject', 'Burr', 'QC-Lin'])
    await nextTick()
    expect(status()).toBe('rejected')
    expect(wrapper!.find('[data-first-reject-reason]').text()).toContain('Burr')
    expect(wrapper!.find('[data-first-submit]').text()).toContain('重新送檢')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('Burr')
    api.submit()
    api.reject('Scratch', 'QC-Wu', 'edge')
    await nextTick()
    expect(events.slice(-2)).toEqual([
      ['reject', 'Scratch', 'QC-Wu'],
      ['escalate', 'WO-1001', 2],
    ])
    expect(records.value.at(-1)).toMatchObject({ attempt: 2, note: 'edge' })
    expect(wrapper!.find('[data-first-escalated]').text()).toContain('2')
    expect(wrapper!.find('[data-first-attempts]').text()).toContain('2')
    expect(wrapper!.findAll('[data-first-row]').map((w) => w.attributes('data-first-row'))).toEqual(['reject', 'submit', 'reject', 'submit'])
  })

  it('reject without reasons uses the default reason', async () => {
    const { events, api } = mountFa()
    api.submit()
    await nextTick()
    await wrapper!.find('[data-first-reject]').trigger('click')
    expect(events.at(-1)).toEqual(['reject', '不符合規格', 'QC-Lin'])
  })

  it('verify: approve and reject go through ChptAuthorize', async () => {
    const verify = vi.fn((c: string) => (c === 'QC1' ? { id: 'QC1', name: 'Inspector Ko' } : null))
    const { events, api } = mountFa({ verify, rejectReasons: [] })
    api.submit()
    await nextTick()
    await wrapper!.find('[data-first-reject]').trigger('click')
    await authorize('QC1')
    expect(events.at(-1)).toEqual(['reject', '不符合規格', 'Inspector Ko'])
    api.submit()
    await nextTick()
    await wrapper!.find('[data-first-approve]').trigger('click')
    await authorize('QC1')
    expect(events.at(-1)).toEqual(['approve', 'Inspector Ko'])
    expect(verify).toHaveBeenCalledTimes(2)
  })

  it('judge=false hides the judging buttons; disabled blocks everything', async () => {
    const a = mountFa({ judge: false })
    a.api.submit()
    await nextTick()
    expect(wrapper!.find('[data-first-judge-panel]').exists()).toBe(false)
    wrapper!.unmount()
    const b = mountFa({ disabled: true })
    expect(b.api.submit('x')).toBeNull()
    expect((wrapper!.find('[data-first-submit]').element as HTMLButtonElement).disabled).toBe(true)
  })

  it('submitter=false hides the submit panel', async () => {
    const { api } = mountFa({ submitter: false })
    expect(wrapper!.find('[data-first-submit-panel]').exists()).toBe(false)
    expect(api.submit('remote')).not.toBeNull()
  })

  it('state follows the orderKey', async () => {
    const initial: FirstArticleRecord[] = [{ id: 'a', key: 'WO-1', kind: 'submit', at: T0 - 1000, attempt: 1 }, { id: 'b', key: 'WO-1', kind: 'approve', at: T0, attempt: 1 }]
    const { status, key } = mountFa({ orderKey: 'WO-1', showHistory: false }, initial)
    expect(status()).toBe('approved')
    expect(wrapper!.find('[data-first-history]').exists()).toBe(false)
    key.value = 'WO-2'
    await nextTick()
    expect(status()).toBe('waiting')
  })
})
