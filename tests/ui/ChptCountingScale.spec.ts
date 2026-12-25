import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptCountingScale, { type CountingRecord } from '@/components/library/ui/ChptCountingScale.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ScaleReading } from '@/components/library/shared/useSerialPort'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const r = (value: number, stable = true): ScaleReading => ({ value, unit: 'kg', stable, kind: null, raw: '' })

function mountScale(props: Record<string, unknown> = {}) {
  const reading = ref<ScaleReading | number | null>(r(0))
  const unitWeight = ref<number | null>((props.unitWeight as number) ?? null)
  const tare = ref(0)
  const sampleSize = ref(10)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptCountingScale, {
          sound: false,
          ...props,
          reading: reading.value,
          unitWeight: unitWeight.value,
          'onUpdate:unitWeight': (v: number | null) => (unitWeight.value = v),
          tare: tare.value,
          'onUpdate:tare': (v: number) => (tare.value = v),
          sampleSize: sampleSize.value,
          'onUpdate:sampleSize': (v: number) => (sampleSize.value = v),
          onSample: (uw: number, n: number) => events.push(['sample', uw, n]),
          onReach: (n: number) => events.push(['reach', n]),
          onConfirm: (rec: CountingRecord) => events.push(['confirm', rec.count, rec.net]),
        }),
    },
    { attachTo: document.body },
  )
  return { reading, unitWeight, tare, sampleSize, events }
}

const countText = () => wrapper!.get('[data-counting-value]').attributes('aria-label') ?? wrapper!.get('[data-counting-value]').text()
const vm = () => wrapper!.findComponent(ChptCountingScale).vm as unknown as { count: { count: number } | null; takeSample: (n?: number) => boolean }

describe('ChptCountingScale', () => {
  it('samples a piece weight and counts', async () => {
    const { reading, unitWeight, events } = mountScale({ enhance: false })
    expect(wrapper!.find('[data-counting-hint]').exists()).toBe(true)
    reading.value = r(0.125)
    await nextTick()
    await wrapper!.get('[data-counting-sample]').trigger('click')
    expect(unitWeight.value).toBeCloseTo(0.0125)
    expect(events[0][0]).toBe('sample')
    expect(events[0][2]).toBe(10)
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('0.0125')
    reading.value = r(1.25)
    await nextTick()
    expect(vm().count?.count).toBe(100)
    expect(countText()).toContain('100')
    expect(wrapper!.get('[data-counting-net]').text()).toBe('1.250')
    expect(wrapper!.find('[data-counting-hint]').exists()).toBe(false)
  })

  it('uses the selected sample size', async () => {
    const { reading, unitWeight, sampleSize } = mountScale()
    const btn = wrapper!.findAll('[data-counting-sample-size] button, [data-counting-sample-size] [role="radio"]').find((b) => b.text() === '20')!
    await btn.trigger('click')
    expect(sampleSize.value).toBe(20)
    reading.value = r(0.25)
    await nextTick()
    expect(wrapper!.get('[data-counting-sample]').text()).toContain('20')
    await wrapper!.get('[data-counting-sample]').trigger('click')
    expect(unitWeight.value).toBeCloseTo(0.0125)
  })

  it('refuses to sample while unstable or empty', async () => {
    const { reading, unitWeight } = mountScale()
    reading.value = r(0.125, false)
    await nextTick()
    expect(wrapper!.get('[data-counting-sample]').attributes('disabled')).toBeDefined()
    expect(vm().takeSample()).toBe(false)
    vi.advanceTimersByTime(200)
    expect(assertive()).toContain('無法取樣')
    expect(unitWeight.value).toBeNull()
    expect(wrapper!.get('[data-counting-phase]').text()).toContain('晃動中')
  })

  it('judges stability from the series when the scale does not say', async () => {
    const { reading } = mountScale({ stableMs: 800 })
    reading.value = 0.125
    await nextTick()
    expect(wrapper!.get('[data-counting-phase]').text()).toContain('晃動中')
    await vi.advanceTimersByTimeAsync(1000)
    expect(wrapper!.get('[data-counting-phase]').text()).toContain('穩定')
  })

  it('enhances the piece weight as more pieces are added', async () => {
    const { reading, unitWeight } = mountScale()
    reading.value = r(0.126) // 樣品 10 個略重
    await nextTick()
    await wrapper!.get('[data-counting-sample]').trigger('click')
    expect(unitWeight.value).toBeCloseTo(0.0126)
    reading.value = r(0.225) // 實際 18 個
    await nextTick()
    await nextTick()
    expect(vm().count?.count).toBe(18)
    expect(unitWeight.value).toBeCloseTo(0.0125)
    reading.value = r(1.25)
    await nextTick()
    expect(vm().count?.count).toBe(100)
  })

  it('tracks a target, fires reach once, and confirms', async () => {
    const { reading, events } = mountScale({ unitWeight: 0.0125, target: 50 })
    reading.value = r(0.5)
    await nextTick()
    expect(wrapper!.get('[data-counting-target-status]').text()).toBe('還差 10 pcs')
    reading.value = r(0.6375)
    await nextTick()
    expect(wrapper!.get('[data-counting-target-status]').text()).toBe('多了 1 pcs')
    reading.value = r(0.625)
    await nextTick()
    expect(wrapper!.get('[data-counting-target-status]').text()).toBe('數量正確')
    reading.value = r(0.625, false)
    await nextTick()
    reading.value = r(0.625)
    await nextTick()
    expect(events.filter((e) => e[0] === 'reach')).toEqual([['reach', 50]])
    await wrapper!.get('[data-counting-confirm]').trigger('click')
    expect(events.at(-1)).toEqual(['confirm', 50, 0.625])
  })

  it('tares the container and warns about light samples and in-between weights', async () => {
    const { reading, tare } = mountScale({ decimals: 2 })
    // 還沒扣重時寫「—」，不是整行不見：扣重之後下面的按鈕不移位
    expect(wrapper!.get('[data-counting-tare-value]').text()).toBe('\u2014')
    reading.value = r(0.3)
    await nextTick()
    await wrapper!.get('[data-counting-tare]').trigger('click')
    expect(tare.value).toBe(0.3)
    await nextTick()
    expect(wrapper!.get('[data-counting-tare-value]').text()).toBe('0.30')
    reading.value = r(0.35) // 樣品只有 0.05 kg = 5 個刻度
    await nextTick()
    expect(wrapper!.get('[data-counting-net]').text()).toBe('0.05')
    await wrapper!.get('[data-counting-sample]').trigger('click')
    expect(wrapper!.get('[data-counting-warning]').text()).toContain('樣品太輕')
    wrapper!.unmount()
    const m = mountScale({ unitWeight: 0.01, enhance: false })
    m.reading.value = r(0.455)
    await nextTick()
    expect(wrapper!.get('[data-counting-warning]').text()).toContain('兩個整數之間')
  })

  it('clears the piece weight and hides controls when disabled', async () => {
    const { unitWeight } = mountScale({ unitWeight: 0.01 })
    await wrapper!.get('[data-counting-clear]').trigger('click')
    expect(unitWeight.value).toBeNull()
    wrapper!.unmount()
    mountScale({ disabled: true })
    expect(wrapper!.find('[data-counting-sample]').exists()).toBe(false)
  })
})
