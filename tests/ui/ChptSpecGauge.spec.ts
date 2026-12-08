import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import ChptSpecGauge from '@/components/library/ui/ChptSpecGauge.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { isSpecNg, normalizeSpec, specDomain, specStatus, specTolerance } from '@/components/library/shared/spec'

const OD = { lsl: 9.9, usl: 10.1, target: 10 }

describe('spec helpers', () => {
  it('judges two-sided specs with a warning band', () => {
    expect(specStatus(10.02, OD)).toBe('ok')
    expect(specStatus(10.09, OD)).toBe('warn')
    expect(specStatus(9.905, OD)).toBe('warn')
    expect(specStatus(10.1, OD)).toBe('warn')
    expect(specStatus(10.11, OD)).toBe('high')
    expect(specStatus(9.89, OD)).toBe('low')
    expect(specStatus(10.09, OD, { warnBand: 0 })).toBe('ok')
    expect(specStatus(null, OD)).toBe('none')
    expect(specStatus(Number.NaN, OD)).toBe('none')
    expect(specStatus(5, {})).toBe('none')
    expect(isSpecNg('high')).toBe(true)
    expect(isSpecNg('warn')).toBe(false)
  })

  it('handles one-sided specs and swapped limits', () => {
    expect(specStatus(49, { lsl: 50 })).toBe('low')
    expect(specStatus(1000, { lsl: 50 })).toBe('ok')
    // 有目標值：目標到界限為公差，51 距下限不到 10% → warn
    expect(specStatus(50.5, { lsl: 50, target: 60 })).toBe('warn')
    expect(specStatus(1.7, { usl: 1.6 })).toBe('high')
    expect(normalizeSpec({ lsl: 5, usl: 1 })).toEqual({ lsl: 1, usl: 5, target: null })
    expect(specStatus(0.5, { lsl: 5, usl: 1 })).toBe('low')
    expect(specTolerance({ lsl: 1, usl: 3 })).toBe(2)
    expect(specTolerance({ usl: 10, target: 7 })).toBe(3)
    expect(specTolerance({ usl: 10 })).toBe(0)
  })

  it('computes a padded display domain', () => {
    const [lo, hi] = specDomain(OD)
    expect(lo).toBeCloseTo(9.85)
    expect(hi).toBeCloseTo(10.15)
    expect(specDomain({ lsl: 50, target: 60 })).toEqual([47.5, 62.5])
    const [a, b] = specDomain({ usl: 1.6 })
    expect(b).toBeGreaterThan(1.6)
    expect(a).toBeLessThan(1.6)
    const [x, y] = specDomain({ lsl: 3, usl: 3 })
    expect(y).toBeGreaterThan(x)
  })
})

describe('ChptSpecGauge', () => {
  const mounted: VueWrapper[] = []
  afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))
  function mountGauge(props: Record<string, unknown>) {
    const w = mount(ChptSpecGauge, { props: { ...OD, ...props } })
    mounted.push(w)
    return w
  }
  const left = (w: VueWrapper, sel: string) => parseFloat((w.get(sel).element as HTMLElement).style.left)

  it('shows value, status and an accessible summary', () => {
    const w = mountGauge({ value: 10.06, decimals: 2, unit: 'mm', label: '外徑' })
    const root = w.get('[data-spec-gauge]')
    expect(root.attributes('role')).toBe('img')
    expect(root.attributes('data-status')).toBe('ok')
    expect(root.attributes('aria-label')).toBe('外徑, 10.06 mm, 合格, 規格 9.90 ~ 10.10')
    expect(w.get('[data-spec-value]').text()).toBe('10.06mm')
    expect(w.get('[data-spec-status]').text()).toBe('合格')
    expect(w.get('[data-spec-limits]').text()).toContain('LSL 9.90')
    expect(w.get('[data-spec-limits]').text()).toContain('目標 10.00')
    expect(w.get('[data-spec-limits]').text()).toContain('USL 10.10')
  })

  it('positions zones, limit lines and the marker on the domain', () => {
    const w = mountGauge({ value: 10 })
    // 範圍 9.85–10.15：LSL 在 1/6、USL 在 5/6、目標在中間
    expect(left(w, '[data-spec-line="lsl"]')).toBeCloseTo(100 / 6)
    expect(left(w, '[data-spec-line="usl"]')).toBeCloseTo(500 / 6)
    expect(left(w, '[data-spec-line="target"]')).toBeCloseTo(50)
    expect(left(w, '[data-spec-marker]')).toBeCloseTo(50)
    // 警戒帶：公差 0.2 的 10% → 綠色從 9.92 到 10.08
    expect(left(w, '[data-spec-zone="ok"]')).toBeCloseTo(((9.92 - 9.85) / 0.3) * 100)
    expect(left(w, '[data-spec-zone="warn"]')).toBeCloseTo(100 / 6)
  })

  it('colors the marker by status and pins out-of-range values', async () => {
    const w = mountGauge({ value: 10.09 })
    expect(w.get('[data-spec-marker]').classes()).toContain('text-warning-solid')
    expect(w.get('[data-spec-status]').text()).toBe('接近界限')
    await w.setProps({ value: 12 })
    expect(w.get('[data-spec-gauge]').attributes('data-status')).toBe('high')
    expect(w.get('[data-spec-marker]').classes()).toContain('text-danger-solid')
    expect(w.get('[data-spec-marker]').attributes('data-out')).toBe('true')
    expect(left(w, '[data-spec-marker]')).toBe(100)
    expect(w.get('[data-spec-status]').text()).toBe('超出上限')
    await w.setProps({ value: 9 })
    expect(left(w, '[data-spec-marker]')).toBe(0)
    expect(w.get('[data-spec-status]').text()).toBe('低於下限')
  })

  it('shows "not measured" without a value and supports one-sided specs', () => {
    const empty = mountGauge({ value: null, label: 'OD' })
    expect(empty.find('[data-spec-marker]').exists()).toBe(false)
    expect(empty.get('[data-spec-value]').text()).toBe('—')
    expect(empty.get('[data-spec-gauge]').attributes('aria-label')).toBe('OD, 未量測, 規格 9.9 ~ 10.1')
    const pull = mount(ChptSpecGauge, { props: { value: 55, lsl: 50, unit: 'N' } })
    mounted.push(pull)
    expect(pull.find('[data-spec-line="usl"]').exists()).toBe(false)
    expect(pull.get('[data-spec-gauge]').attributes('aria-label')).toBe('55 N, 合格, 規格 ≥ 50')
    const ra = mount(ChptSpecGauge, { props: { value: 1.2, usl: 1.6, showValue: false, showLimits: false } })
    mounted.push(ra)
    expect(ra.find('[data-spec-value]').exists()).toBe(false)
    expect(ra.find('[data-spec-limits]').exists()).toBe(false)
    expect(ra.get('[data-spec-gauge]').attributes('aria-label')).toBe('1.2, 合格, 規格 ≤ 1.6')
  })

  it('uses the English locale', () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptSpecGauge, { value: 10.2, ...OD, label: 'OD' }) },
    })
    mounted.push(w)
    expect(w.get('[data-spec-gauge]').attributes('aria-label')).toBe('OD, 10.2, Above USL, Spec 9.9 to 10.1')
  })
})
