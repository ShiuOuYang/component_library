import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptMoldLife from '@/components/library/ui/ChptMoldLife.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Mold } from '@/components/library/shared/moldLife'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 12, 9, 0))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const base = (): Mold[] => [
  { id: 'M-01', name: '上蓋', cavities: 4, shots: 890, sincePm: 890, pmInterval: 1000, life: 50000 },
  { id: 'M-02', name: '底座', shots: 2000, sincePm: 1000, pmInterval: 1000, life: 50000 },
  { id: 'M-03', name: '按鍵', shots: 9998, sincePm: 100, pmInterval: 0, life: 10000 },
]
type Api = { scan: (c: string) => Mold | null; mount: (id: string) => Mold | null; unmount: () => Mold | null; count: (n?: number) => Mold | null; completePm: (id: string) => Mold | null }

function mountIt(props: Record<string, unknown> = {}) {
  const molds = ref<Mold[]>(base())
  const mounted = ref('')
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptMoldLife, {
          sound: false,
          ...props,
          modelValue: molds.value,
          mounted: mounted.value,
          'onUpdate:modelValue': (v: Mold[]) => (molds.value = v),
          'onUpdate:mounted': (v: string) => (mounted.value = v),
          onMount: (m: Mold) => events.push(['mount', m.id]),
          onUnmount: (m: Mold) => events.push(['unmount', m.id]),
          onShots: (m: Mold, n: number) => events.push(['shots', m.id, n, m.shots]),
          onPmDue: (m: Mold) => events.push(['pm-due', m.id]),
          onEndOfLife: (m: Mold) => events.push(['end-of-life', m.id]),
          onPm: (m: Mold) => events.push(['pm', m.id, m.sincePm]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptMoldLife).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-mold-life]')
  return { molds, mounted, events, api, root }
}

describe('ChptMoldLife', () => {
  it('mounts a mold, counts shots and warns before maintenance', async () => {
    const { molds, mounted, events, api, root } = mountIt()
    api.scan('m-01')
    await nextTick()
    expect(mounted.value).toBe('M-01')
    expect(root().find('[data-mold-current-shots]').text()).toBe('890')
    await root().find('[data-mold-count-one]').trigger('click')
    const input = root().find('[data-mold-count-input] input')
    await input.setValue('9')
    await input.trigger('blur')
    await root().find('[data-mold-count-add]').trigger('click')
    await nextTick()
    expect(molds.value[0]).toMatchObject({ shots: 900, sincePm: 900 })
    expect(root().find('[data-mold="M-01"]').attributes('data-state')).toBe('pmSoon')
    expect(root().find('[data-mold-panel]').attributes('data-tone')).toBe('warning')
    expect(root().find('[data-mold-current-pm]').text()).toBe('距保養 100 打')
    api.count(100)
    await nextTick()
    expect(events).toEqual([
      ['mount', 'M-01'],
      ['shots', 'M-01', 1, 891],
      ['shots', 'M-01', 9, 900],
      ['shots', 'M-01', 100, 1000],
      ['pm-due', 'M-01'],
    ])
    expect(root().find('[data-mold-message]').text()).toContain('上蓋 已到保養打數')
  })

  it('blocks molds that need maintenance until it is done', async () => {
    const { events, api, root } = mountIt()
    api.mount('M-02')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('底座 需要保養，不能上機')
    expect(root().find('[data-mold-mount="M-02"]').exists()).toBe(false)
    await root().find('[data-mold-pm-done="M-02"]').trigger('click')
    await nextTick()
    expect(root().find('[data-mold-pm="M-02"]').text()).toBe('0 / 1,000')
    await root().find('[data-mold-mount="M-02"]').trigger('click')
    api.scan('X-9')
    expect(events).toEqual([
      ['reject', 'pmDue', '底座'],
      ['pm', 'M-02', 0],
      ['mount', 'M-02'],
      ['reject', 'unknown', 'X-9'],
    ])
  })

  it('stops a mold at end of life and swaps molds', async () => {
    const { mounted, events, api, root } = mountIt()
    api.mount('M-01')
    api.mount('M-03')
    api.count(5)
    await nextTick()
    expect(root().find('[data-mold="M-03"]').attributes('data-state')).toBe('endOfLife')
    expect(root().find('[data-mold-life="M-03"]').text()).toBe('10,003 / 10,000')
    api.completePm('M-03')
    api.unmount()
    api.count()
    expect(mounted.value).toBe('')
    expect(events).toEqual([
      ['mount', 'M-01'],
      ['unmount', 'M-01'],
      ['mount', 'M-03'],
      ['shots', 'M-03', 5, 10003],
      ['end-of-life', 'M-03'],
      ['reject', 'endOfLife', '按鍵'],
      ['unmount', 'M-03'],
      ['reject', 'notMounted', ''],
    ])
  })

  it('shows counts per state and cavities', () => {
    const { root } = mountIt()
    expect(root().text()).toContain('正常 1 · 將到期 1 · 停用 1')
    expect(root().find('[data-mold="M-01"]').text()).toContain('M-01 · 4 穴')
    expect(root().find('[data-mold-life="M-03"]').text()).toBe('9,998 / 10,000')
    expect(root().find('[data-mold-pm="M-03"]').exists()).toBe(false)
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(api.mount('M-01')).toBeNull()
    expect(api.count()).toBeNull()
    expect(api.completePm('M-02')).toBeNull()
    await nextTick()
    expect(root().find('[data-mold-manual]').exists()).toBe(false)
    expect(events).toEqual([])
  })
})
