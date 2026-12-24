import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptTaktTimer from '@/components/library/ui/ChptTaktTimer.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { formatTaktTime, taktPace, taktStatus, taktTime } from '@/components/library/shared/takt'

describe('takt helpers', () => {
  it('computes takt time, status and pace', () => {
    expect(taktTime(450 * 60, 300)).toBe(90)
    expect(taktTime(0, 10)).toBe(0)
    expect(taktTime(100, 0)).toBe(0)
    expect(taktStatus(60_000, 90_000)).toBe('ok')
    expect(taktStatus(72_000, 90_000)).toBe('warn')
    expect(taktStatus(90_001, 90_000)).toBe('over')
    expect(taktStatus(50_000, 90_000, 0.5)).toBe('warn')
    expect(taktStatus(5, 0)).toBe('ok')
    expect(taktPace(10, 960_000, 90_000)).toEqual({ expected: 10, delta: 0 })
    expect(taktPace(8, 960_000, 90_000)).toEqual({ expected: 10, delta: -2 })
    expect(taktPace(3, 100_000, 90_000).delta).toBe(2)
  })
  it('formats remaining and overtime', () => {
    expect(formatTaktTime(90_000)).toBe('1:30')
    expect(formatTaktTime(200, { ceil: true })).toBe('0:01')
    expect(formatTaktTime(-12_500, { signed: true, ceil: true })).toBe('+0:12')
    expect(formatTaktTime(-12_500)).toBe('0:12')
    expect(formatTaktTime(3_725_000)).toBe('62:05')
  })
})

describe('ChptTaktTimer', () => {
  let clock = 0
  const mounted: VueWrapper[] = []
  beforeEach(() => {
    vi.useFakeTimers()
    clock = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => clock)
  })
  afterEach(() => {
    mounted.splice(0).forEach((w) => w.unmount())
    vi.restoreAllMocks()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })
  async function advance(ms: number) {
    clock += ms
    await vi.advanceTimersByTimeAsync(ms)
    await nextTick()
  }
  function mountTimer(props: Record<string, unknown> = {}) {
    const w = mount(ChptTaktTimer, { props: { takt: 60, ...props }, attachTo: document.body })
    mounted.push(w)
    return w
  }
  const text = (w: VueWrapper, sel: string) => w.get(`[data-takt-${sel}]`).text()

  it('shows the takt before starting and counts down after start', async () => {
    const w = mountTimer({ target: 10, label: 'ST-3' })
    expect(w.get('[data-takt]').attributes('aria-label')).toBe('ST-3')
    expect(w.get('[data-takt]').attributes('data-status')).toBe('idle')
    expect(text(w, 'time')).toBe('1:00')
    expect(text(w, 'done')).toBe('0 / 10')
    expect(text(w, 'pace')).toBe('—')
    await w.get('[data-takt-start]').trigger('click')
    expect(w.emitted('start')).toHaveLength(1)
    await advance(20_400)
    expect(text(w, 'time')).toBe('0:40')
    expect(w.get('[data-takt]').attributes('data-status')).toBe('ok')
    expect(text(w, 'pace')).toBe('準時')
    expect(document.activeElement).toBe(w.get('[data-takt-complete]').element)
    expect(w.get('[data-takt-complete]').attributes('aria-label')).toBe('完成一件（第 1 件）')
  })

  it('turns warn then over, emitting over once per unit', async () => {
    const w = mountTimer()
    await w.get('[data-takt-start]').trigger('click')
    await advance(49_000)
    expect(w.get('[data-takt]').attributes('data-status')).toBe('warn')
    await advance(11_000)
    expect(w.emitted('over')).toBeUndefined()
    await advance(2_000)
    expect(w.get('[data-takt]').attributes('data-status')).toBe('over')
    expect(text(w, 'time')).toBe('+0:02')
    expect(document.body.textContent).toContain('第 1 件超過節拍')
    await advance(5_000)
    expect(w.emitted('over')).toEqual([[1]])
  })

  it('completes units, tracks last / average and pace', async () => {
    const w = mountTimer({ modelValue: 0, target: 3 })
    await w.get('[data-takt-start]').trigger('click')
    await advance(50_000)
    await w.get('[data-takt-complete]').trigger('click')
    expect(w.emitted('complete')![0]).toEqual([50_000, 1])
    expect(w.emitted('update:modelValue')![0]).toEqual([1])
    expect(text(w, 'time')).toBe('1:00')
    expect(text(w, 'last')).toBe('0:50')
    await advance(70_000)
    await w.get('[data-takt-complete]').trigger('click')
    expect(w.get('[data-takt-last]').classes()).toContain('text-danger-on-subtle')
    expect(text(w, 'average')).toBe('1:00')
    // 120 秒做了 2 件 → 準時；再過 70 秒還沒做完 → 落後 1 件
    expect(text(w, 'pace')).toBe('準時')
    await advance(70_000)
    expect(text(w, 'pace')).toBe('落後 1 件')
    await w.get('[data-takt-complete]').trigger('click')
    expect(w.emitted('target')).toEqual([[3]])
    expect(text(w, 'done')).toBe('3 / 3')
  })

  it('does not count paused time', async () => {
    const w = mountTimer()
    await w.get('[data-takt-start]').trigger('click')
    await advance(30_000)
    await w.get('[data-takt-pause]').trigger('click')
    expect(w.emitted('pause')).toHaveLength(1)
    expect(w.find('[data-takt-paused]').exists()).toBe(true)
    // 焦點還在這裡：先標成停用，離開後才真的停用
    expect(w.get('[data-takt-complete]').attributes('aria-disabled')).toBe('true')
    await advance(600_000)
    expect(text(w, 'time')).toBe('0:30')
    await w.get('[data-takt-resume]').trigger('click')
    await advance(10_000)
    expect(text(w, 'time')).toBe('0:20')
    expect(w.emitted('over')).toBeUndefined()
    await w.get('[data-takt-complete]').trigger('click')
    expect(w.emitted('complete')![0]).toEqual([40_000, 1])
    expect(text(w, 'pace')).toBe('超前 1 件')
  })

  it('resets, continues from v-model and exposes methods', async () => {
    const w = mountTimer({ modelValue: 5 })
    expect(text(w, 'done')).toBe('5')
    const vm = w.vm as unknown as { start(): void; complete(): void; pause(): void; reset(): void; state: string; cycles: number[] }
    vm.start()
    await advance(10_000)
    vm.complete()
    await nextTick()
    expect(text(w, 'done')).toBe('6')
    expect(vm.cycles).toEqual([10_000])
    vm.pause()
    await nextTick()
    await w.get('[data-takt-reset]').trigger('click')
    expect(vm.state).toBe('idle')
    expect(text(w, 'done')).toBe('0')
    expect(text(w, 'last')).toBe('—')
    expect(w.emitted('reset')).toHaveLength(1)
    await w.setProps({ modelValue: 12 })
    expect(text(w, 'done')).toBe('12')
  })

  it('cannot start without a valid takt or when disabled', async () => {
    const w = mountTimer({ takt: 0 })
    expect(w.get('[data-takt-start]').attributes('disabled')).toBeDefined()
    ;(w.vm as unknown as { start(): void }).start()
    await nextTick()
    expect(w.emitted('start')).toBeUndefined()
    await w.setProps({ takt: 30, disabled: true })
    expect(w.get('[data-takt-start]').attributes('disabled')).toBeDefined()
  })

  it('uses the English locale', async () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptTaktTimer, { takt: 45 }) },
      attachTo: document.body,
    })
    mounted.push(w)
    expect(w.get('[data-takt]').attributes('aria-label')).toBe('Takt timer')
    await w.get('[data-takt-start]').trigger('click')
    expect(w.get('[data-takt-complete]').attributes('aria-label')).toBe('Unit done (unit 1)')
    expect(w.get('[data-takt-pace]').text()).toBe('On pace')
  })
})
