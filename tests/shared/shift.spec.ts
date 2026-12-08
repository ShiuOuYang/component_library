import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import { formatShiftDuration, parseShiftTime, productionDate, resolveShift, type ShiftSpec } from '@/components/library/shared/shift'
import { useShift } from '@/components/library/shared/useShift'
import ChptShiftClock from '@/components/library/ui/ChptShiftClock.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const TWO: ShiftSpec[] = [
  { name: '早班', start: '08:00' },
  { name: '夜班', start: '20:00' },
]
const THREE: ShiftSpec[] = [
  { name: '大夜', start: '22:00' },
  { name: '早班', start: '06:00' },
  { name: '中班', start: '14:00' },
]
const GAPPED: ShiftSpec[] = [
  { name: '早班', start: '08:00', end: '17:00', color: '#16a34a' },
  { name: '晚班', start: '18:00', end: '02:00' },
]
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m)

describe('resolveShift', () => {
  it('finds the day shift with elapsed, remaining and progress', () => {
    const s = resolveShift(at(8, 11, 30), TWO)
    expect(s.current!.shift.name).toBe('早班')
    expect(s.current!.start).toEqual(at(8, 8))
    expect(s.current!.end).toEqual(at(8, 20))
    expect(s.current!.elapsed).toBe(3.5 * 3600_000)
    expect(s.current!.remaining).toBe(8.5 * 3600_000)
    expect(s.current!.progress).toBeCloseTo(3.5 / 12)
    expect(s.current!.productionDate).toBe('2026-12-08')
    expect(s.next.shift.name).toBe('夜班')
    expect(s.next.start).toEqual(at(8, 20))
    expect(s.previous.shift.name).toBe('夜班')
    expect(s.previous.start).toEqual(at(7, 20))
  })

  it('keeps the night shift on the previous production date after midnight', () => {
    const s = resolveShift(at(8, 3), TWO)
    expect(s.current!.shift.name).toBe('夜班')
    expect(s.current!.start).toEqual(at(7, 20))
    expect(s.current!.end).toEqual(at(8, 8))
    expect(s.current!.productionDate).toBe('2026-12-07')
    expect(productionDate(at(8, 3), TWO)).toBe('2026-12-07')
    expect(productionDate(at(8, 8), TWO)).toBe('2026-12-08')
  })

  it('handles three shifts and dayStart / dayNaming', () => {
    // 22:00 開始的大夜：預設以最早的 06:00 切日 → 算前一天
    const s = resolveShift(at(7, 23), THREE)
    expect(s.current!.shift.name).toBe('大夜')
    expect(s.current!.productionDate).toBe('2026-12-07')
    // 生產日從 22:00 開始、以結束那天命名 → 大夜算隔天
    expect(resolveShift(at(7, 23), THREE, { dayStart: '22:00', dayNaming: 'end' }).current!.productionDate).toBe('2026-12-08')
    expect(resolveShift(at(8, 7), THREE, { dayStart: '22:00', dayNaming: 'end' }).current!.productionDate).toBe('2026-12-08')
    expect(resolveShift(at(8, 7), THREE).current!.index).toBe(0)
  })

  it('reports the gap between shifts when shifts have an end', () => {
    const gap = resolveShift(at(8, 17, 20), GAPPED)
    expect(gap.current).toBeNull()
    expect(gap.next.shift.name).toBe('晚班')
    expect(gap.untilNext).toBe(40 * 60_000)
    expect(gap.previous.shift.name).toBe('早班')
    const late = resolveShift(at(9, 1), GAPPED)
    expect(late.current!.shift.name).toBe('晚班')
    expect(late.current!.end).toEqual(at(9, 2))
    expect(late.current!.productionDate).toBe('2026-12-08')
    const early = resolveShift(at(9, 5), GAPPED)
    expect(early.current).toBeNull()
    expect(early.next.start).toEqual(at(9, 8))
    expect(productionDate(at(9, 5), GAPPED)).toBe('2026-12-09')
  })

  it('validates times and formats durations', () => {
    expect(parseShiftTime('7:05')).toBe(425)
    expect(parseShiftTime('24:00')).toBe(1440)
    expect(() => parseShiftTime('25:00')).toThrow()
    expect(() => parseShiftTime('8am')).toThrow()
    expect(() => resolveShift(new Date(), [])).toThrow()
    expect(formatShiftDuration(3 * 3600_000 + 5 * 60_000 + 59_000)).toBe('3:05')
    expect(formatShiftDuration(-1)).toBe('0:00')
  })
})

describe('useShift', () => {
  afterEach(() => vi.useRealTimers())

  it('ticks with the clock and reports shift changes', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(at(8, 19, 59))
    const changes: (string | null)[] = []
    const scope = effectScope()
    const r = scope.run(() => useShift({ shifts: TWO, onChange: (cur, prev) => changes.push(`${prev?.shift.name}->${cur?.shift.name}`) }))!
    expect(r.current.value!.shift.name).toBe('早班')
    await vi.advanceTimersByTimeAsync(61_000)
    expect(r.current.value!.shift.name).toBe('夜班')
    expect(r.productionDate.value).toBe('2026-12-08')
    expect(changes).toEqual(['早班->夜班'])
    scope.stop()
    const t = r.now.value
    await vi.advanceTimersByTimeAsync(5000)
    expect(r.now.value).toEqual(t)
  })

  it('follows a fixed now', async () => {
    const now = ref<Date | number>(at(8, 9))
    const scope = effectScope()
    const r = scope.run(() => useShift({ shifts: TWO, now }))!
    expect(r.current.value!.shift.name).toBe('早班')
    now.value = at(8, 21).getTime()
    await nextTick()
    expect(r.current.value!.shift.name).toBe('夜班')
    scope.stop()
  })
})

describe('ChptShiftClock', () => {
  const mounted: VueWrapper[] = []
  afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))
  function mountClock(props: Record<string, unknown>) {
    const w = mount(ChptShiftClock, { props: { shifts: TWO, ...props } })
    mounted.push(w)
    return w
  }

  it('shows the current shift, time, progress and next shift', () => {
    const w = mountClock({ now: at(8, 11, 30), label: 'SMT-1' })
    expect(w.get('[data-shift-clock]').attributes('aria-label')).toBe('SMT-1 班別')
    expect(w.get('[data-shift-name]').text()).toBe('早班')
    expect(w.get('[data-shift-range]').text()).toBe('08:00–20:00')
    expect(w.get('[data-shift-time]').text()).toBe('11:30')
    expect(w.get('[data-shift-date]').text()).toContain('12/8（二）')
    const bar = w.get('[data-shift-progress]')
    expect(bar.attributes('aria-valuenow')).toBe('29')
    expect(bar.attributes('aria-valuetext')).toBe('已過 29%，剩餘 8:30')
    expect(w.get('[data-shift-elapsed]').text()).toBe('3:30')
    expect(w.get('[data-shift-next]').text()).toContain('夜班')
    expect(w.get('[data-shift-next]').text()).toBe('下一班 夜班 20:00')
  })

  it('shows the gap and countdown between shifts, with shift colors', () => {
    const w = mountClock({ shifts: GAPPED, now: at(8, 17, 20), showSeconds: true })
    expect(w.get('[data-shift-clock]').attributes('data-state')).toBe('off')
    expect(w.get('[data-shift-name]').text()).toBe('非上班時間')
    expect(w.get('[data-shift-time]').text()).toBe('17:20:00')
    expect(w.find('[data-shift-progress]').exists()).toBe(false)
    expect(w.get('[data-shift-next]').text()).toBe('晚班 18:00 開始（還有 0:40）')
  })

  it('inline variant, change event and announcements', async () => {
    const w = mountClock({ variant: 'inline', now: at(8, 19, 30), announce: true })
    expect(w.get('[data-shift-remaining]').text()).toBe('剩餘 0:30')
    await w.setProps({ now: at(8, 20, 1) })
    expect(w.get('[data-shift-name]').text()).toBe('夜班')
    const ev = w.emitted('change')!
    expect((ev[0][0] as { shift: ShiftSpec }).shift.name).toBe('夜班')
    expect((ev[0][1] as { shift: ShiftSpec }).shift.name).toBe('早班')
    await new Promise((r) => setTimeout(r, 200))
    expect(document.body.textContent).toContain('現在是夜班')
  })

  it('uses the English locale', () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptShiftClock, { shifts: TWO, now: at(8, 3) }) },
    })
    mounted.push(w)
    expect(w.get('[data-shift-date]').text()).toBe('Production date Mon 12/7')
  })
})
