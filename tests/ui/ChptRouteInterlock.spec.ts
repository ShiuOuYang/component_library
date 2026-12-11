import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptRouteInterlock from '@/components/library/ui/ChptRouteInterlock.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { RouteCheck, RoutePass, RouteStation } from '@/components/library/shared/routeInterlock'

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

const route: RouteStation[] = [
  { id: 'SMT', name: '打件' },
  { id: 'AOI', name: '光學檢查' },
  { id: 'ICT', name: '電測' },
]
const hist = (serial: string, station: string, result: 'pass' | 'fail', at = T0 - 60_000): RoutePass => ({ id: `${serial}-${station}-${at}`, serial, station, result, at })
type Api = { scan: (c: string) => RouteCheck | null; record: (r: 'pass' | 'fail') => RoutePass | null; cancel: () => void }

function mountRi(props: Record<string, unknown> = {}, initial: RoutePass[] = []) {
  const passes = ref<RoutePass[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptRouteInterlock, {
          sound: false,
          route,
          station: 'ICT',
          operator: 'OP',
          ...props,
          modelValue: passes.value,
          'onUpdate:modelValue': (v: RoutePass[]) => (passes.value = v),
          onBlock: (k: string, s: string) => events.push(['block', k, s]),
          onRecord: (p: RoutePass) => events.push(['record', p.serial, p.result]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptRouteInterlock).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-route-interlock]')
  return { passes, events, api, root }
}

describe('ChptRouteInterlock', () => {
  it('clears a serial that passed earlier stations and records the result', async () => {
    const { passes, events, api, root } = mountRi({}, [hist('B1', 'SMT', 'pass'), hist('B1', 'AOI', 'pass')])
    expect(api.scan('B1')).toEqual({ ok: true })
    await nextTick()
    expect(root().attributes('data-phase')).toBe('result')
    expect(root().find('[data-route-station="AOI"]').attributes('data-status')).toBe('pass')
    await root().find('[data-route-pass]').trigger('click')
    expect(root().attributes('data-phase')).toBe('recorded')
    expect(passes.value[2]).toMatchObject({ serial: 'B1', station: 'ICT', result: 'pass', at: T0, by: 'OP' })
    expect(events).toEqual([['record', 'B1', 'pass']])
    expect(root().find('[data-route-counts]').text()).toBe('良品 1 · 不良 0 · 一次良率 100%')
    expect(root().find('[data-route-record="B1"]').text()).toContain('良品')
  })

  it('blocks a skipped station and names it', async () => {
    const { events, api, root } = mountRi({}, [hist('B2', 'SMT', 'pass')])
    api.scan('B2')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('blocked')
    expect(root().find('[data-route-message]').text()).toContain('跳站：還沒完成 光學檢查')
    expect(root().find('[data-route-station="AOI"] span.rounded-full').classes()).toContain('bg-danger-subtle')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('跳站')
    expect(events).toEqual([['block', 'skipped', 'B2']])
    expect(root().find('[data-route-pass]').exists()).toBe(false)
  })

  it('blocks a serial that failed earlier and one that already passed', async () => {
    const { events, api, root } = mountRi({}, [hist('B3', 'SMT', 'pass'), hist('B3', 'AOI', 'fail'), hist('B4', 'SMT', 'pass'), hist('B4', 'AOI', 'pass'), hist('B4', 'ICT', 'pass', T0 - 30 * 60_000)])
    api.scan('B3')
    await nextTick()
    expect(root().find('[data-route-message]').text()).toContain('光學檢查 判定不良')
    api.scan('B4')
    await nextTick()
    expect(root().find('[data-route-message]').text()).toContain('已經在 08:30 過站')
    expect(events).toEqual([['block', 'failed', 'B3'], ['block', 'repeat', 'B4']])
  })

  it('records a fail and lets the unit retest at the same station', async () => {
    const { passes, api, root } = mountRi({}, [hist('B5', 'SMT', 'pass'), hist('B5', 'AOI', 'pass')])
    api.scan('B5')
    expect(api.record('fail')).toMatchObject({ result: 'fail' })
    await nextTick()
    expect(root().find('[data-route-message]').text()).toContain('請送修')
    vi.setSystemTime(T0 + 60_000)
    expect(api.scan('B5')).toEqual({ ok: true })
    api.record('pass')
    expect(passes.value.filter((p) => p.station === 'ICT').map((p) => p.result)).toEqual(['fail', 'pass'])
    await nextTick()
    expect(root().find('[data-route-counts]').text()).toBe('良品 1 · 不良 1 · 一次良率 0%')
  })

  it('records pass directly in pass mode and ignores record outside the result phase', () => {
    const { passes, api } = mountRi({ resultMode: 'pass', station: 'SMT' })
    expect(api.record('pass')).toBeNull()
    api.scan('N1')
    expect(passes.value).toHaveLength(1)
    expect(passes.value[0]).toMatchObject({ serial: 'N1', station: 'SMT', result: 'pass' })
  })

  it('scans from the scanner listener and resets on station change', async () => {
    const { root } = mountRi({ station: 'SMT' })
    for (const ch of 'N-22') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await nextTick()
    expect(root().find('[data-route-serial]').text()).toBe('N-22')
    expect(root().attributes('data-phase')).toBe('result')
  })
})
