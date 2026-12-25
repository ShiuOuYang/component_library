import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptStopwatch from '@/components/library/ui/ChptStopwatch.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

let clock = 0
const mounted: VueWrapper[] = []
beforeEach(() => {
  clock = 1000
  vi.useFakeTimers()
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

function mountWatch(props: Record<string, unknown> = {}) {
  const w = mount(ChptStopwatch, { props, attachTo: document.body })
  mounted.push(w)
  return w
}
async function advance(ms: number) {
  clock += ms
  vi.advanceTimersByTime(ms)
  await nextTick()
}
const display = (w: VueWrapper) => w.get('[data-stopwatch-display]').text()
async function click(w: VueWrapper, sel: string) {
  await w.get(sel).trigger('click')
  await nextTick()
}

describe('ChptStopwatch', () => {
  it('starts, records laps and shows stats', async () => {
    const w = mountWatch()
    expect(display(w)).toBe('0:00.0')
    expect(w.get('[role="timer"]').exists()).toBe(true)
    expect(w.text()).toContain('開始後按')
    await click(w, '[data-stopwatch-primary]')
    expect(w.emitted('start')).toHaveLength(1)
    await advance(3_250)
    expect(display(w)).toBe('0:03.2')
    await click(w, '[data-stopwatch-primary]')
    await advance(4_000)
    await click(w, '[data-stopwatch-primary]')
    expect(w.emitted('lap')).toEqual([[3250, 1], [4000, 2]])
    expect(w.emitted('update:laps')!.slice(-1)[0]).toEqual([[3250, 4000]])
    const rows = w.findAll('[data-stopwatch-laps] tbody tr')
    expect(rows).toHaveLength(2)
    // 最新的在最上面
    expect(rows[0].text()).toContain('0:04.0')
    expect(rows[0].text()).toContain('0:07.2')
    const stats = w.get('[data-stopwatch-stats]').text()
    expect(stats).toContain('0:03.6') // mean 3625
    expect(stats).toContain('0:03.2')
  })

  it('pause excludes the paused time and resume continues the same lap', async () => {
    const w = mountWatch()
    await click(w, '[data-stopwatch-primary]')
    await advance(1_000)
    await click(w, '[data-stopwatch-toggle]')
    expect(w.emitted('pause')).toEqual([[1000]])
    expect(w.get('[data-stopwatch-primary]').attributes('disabled')).toBeDefined()
    await advance(10_000)
    expect(display(w)).toBe('0:01.0')
    await click(w, '[data-stopwatch-toggle]')
    await advance(500)
    await click(w, '[data-stopwatch-primary]')
    expect(w.emitted('lap')).toEqual([[1500, 1]])
  })

  it('marks laps over the target and the fastest lap', async () => {
    const w = mountWatch({ laps: [3000, 5000, 4000], target: 4000 })
    const cells = w.findAll('[data-stopwatch-laps] tbody tr td:nth-child(2)')
    // 由新到舊：4000, 5000, 3000
    expect(cells[1].classes()).toContain('text-danger')
    expect(cells[2].classes()).toContain('text-success')
    expect(cells[0].classes()).not.toContain('text-danger')
    expect(w.get('[data-stopwatch-stats]').text()).toContain('1')
  })

  it('stops automatically at maxLaps and emits complete', async () => {
    const w = mountWatch({ maxLaps: 2 })
    await click(w, '[data-stopwatch-primary]')
    await advance(1_000)
    await click(w, '[data-stopwatch-primary]')
    await advance(2_000)
    await click(w, '[data-stopwatch-primary]')
    expect(w.emitted('complete')).toEqual([[[1000, 2000]]])
    expect(w.get('[data-stopwatch-primary]').attributes('disabled')).toBeDefined()
    expect(w.get('[data-stopwatch-toggle]').attributes('disabled')).toBeDefined()
    await advance(5_000)
    expect(display(w)).toBe('0:03.0')
  })

  it('continues from laps passed through v-model', async () => {
    const laps = ref<number[]>([2000, 3000])
    const w = mount(
      {
        render: () =>
          h(ChptStopwatch, {
            laps: laps.value,
            'onUpdate:laps': (v: number[]) => (laps.value = v),
          }),
      },
      { attachTo: document.body },
    )
    mounted.push(w)
    await w.get('[data-stopwatch-primary]').trigger('click')
    await advance(1_500)
    expect(w.get('[data-stopwatch-display]').text()).toBe('0:06.5')
    await w.get('[data-stopwatch-primary]').trigger('click')
    await nextTick()
    expect(laps.value).toEqual([2000, 3000, 1500])
    // 父層換掉紀錄時跟著更新
    laps.value = [100]
    await nextTick()
    expect(w.findAll('[data-stopwatch-laps] tbody tr')).toHaveLength(1)
  })

  it('removes a lap and resets everything', async () => {
    const w = mountWatch({ laps: [1000, 2000, 3000] })
    const removeButtons = w.findAll('[data-stopwatch-laps] tbody button')
    expect(removeButtons[1].attributes('aria-label')).toBe('刪除第 2 段')
    await removeButtons[1].trigger('click')
    expect(w.emitted('update:laps')![0]).toEqual([[1000, 3000]])
    await click(w, '[data-stopwatch-reset]')
    expect(w.emitted('reset')).toHaveLength(1)
    expect(w.emitted('update:laps')!.slice(-1)[0]).toEqual([[]])
    expect(w.find('[data-stopwatch-laps]').exists()).toBe(false)
  })

  it('copies the laps as TSV', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    const w = mountWatch({ laps: [1234, 2000] })
    await click(w, '[data-stopwatch-copy]')
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(writeText.mock.calls[0][0]).toBe('#\t時間\t累計\r\n1\t1.2\t1.2\r\n2\t2.0\t3.2\r\n')
  })

  it('announces laps and completion', async () => {
    const w = mountWatch({ maxLaps: 1 })
    await click(w, '[data-stopwatch-primary]')
    await advance(2_000)
    await click(w, '[data-stopwatch-primary]')
    await advance(200)
    const live = Array.from(document.querySelectorAll('[aria-live]'))
      .map((el) => el.textContent)
      .join(' ')
    expect(live).toContain('0:02.0')
  })

  it('does nothing while disabled and hides remove buttons', async () => {
    const w = mountWatch({ disabled: true, laps: [1000] })
    expect(w.get('[data-stopwatch-primary]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-stopwatch-laps] tbody button').exists()).toBe(false)
    ;(w.vm as unknown as { start: () => void }).start()
    expect(w.emitted('start')).toBeUndefined()
  })

  it('exposes controls for external triggers (foot switch, scanner)', async () => {
    const w = mountWatch()
    const vm = w.vm as unknown as { start: () => void; lap: () => void; status: string; elapsed: number }
    vm.start()
    await advance(800)
    vm.lap()
    await nextTick()
    expect(vm.status).toBe('running')
    expect(w.emitted('lap')).toEqual([[800, 1]])
  })

  it('🔧 開始前「目前這一段」的位置先留著：按下開始後按鈕不會往下移', async () => {
    const w = mountWatch()
    expect(w.get('[data-stopwatch-current]').classes()).toContain('invisible')
    await click(w, '[data-stopwatch-primary]')
    expect(w.get('[data-stopwatch-current]').classes()).not.toContain('invisible')
  })

  it('stops ticking on unmount', async () => {
    const w = mountWatch()
    await click(w, '[data-stopwatch-primary]')
    w.unmount()
    mounted.splice(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('uses the English locale', async () => {
    const w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptStopwatch, { laps: [1000] }) }, attachTo: document.body })
    mounted.push(w)
    expect(w.text()).toContain('Start')
    expect(w.get('[role="group"]').attributes('aria-label')).toBe('Stopwatch')
  })
})
