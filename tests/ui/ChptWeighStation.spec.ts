import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptWeighStation, { type WeighRecord } from '@/components/library/ui/ChptWeighStation.vue'
import type { ScaleReading } from '@/components/library/shared/useSerialPort'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'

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

function mountStation(props: Record<string, unknown> = {}) {
  const reading = ref<ScaleReading | number | null>(null)
  const records = ref<WeighRecord[]>([])
  const tare = ref(0)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptWeighStation, {
          unit: 'kg',
          sound: false,
          ...props,
          reading: reading.value,
          modelValue: records.value,
          tare: tare.value,
          'onUpdate:modelValue': (v: WeighRecord[]) => (records.value = v),
          'onUpdate:tare': (v: number) => (tare.value = v),
          onCapture: (r: WeighRecord) => events.push(['capture', r.net, r.source]),
          onReject: (net: number, status: string) => events.push(['reject', net, status]),
          onZero: () => events.push(['zero']),
        }),
    },
    { attachTo: document.body },
  )
  return { reading, records, tare, events }
}

const root = () => wrapper!.find('[data-chpt-weigh-station]')
const st = () => root().attributes('data-weigh-state')
const captureBtn = () => wrapper!.find('[data-weigh-capture]')

/** 每 100ms 送同一個讀值，持續 ms */
async function hold(reading: { value: number | ScaleReading | null }, value: number, ms: number) {
  for (let t = 0; t < ms; t += 100) {
    reading.value = value + (t % 200 === 0 ? 0 : 0.0005)
    await vi.advanceTimersByTimeAsync(100)
  }
}

describe('ChptWeighStation', () => {
  it('沒有讀值時顯示無讀值；數字讀值依變動判斷穩定', async () => {
    const { reading } = mountStation()
    expect(st()).toBe('none')
    expect(wrapper!.find('[data-weigh-hint]').text()).toContain('沒有讀到電子秤')
    reading.value = 0.3
    await nextTick()
    expect(st()).toBe('moving')
    await hold(reading, 0.5, 400)
    expect(st()).toBe('moving')
    await hold(reading, 0.5, 900)
    expect(st()).toBe('stable')
    reading.value = 0.6
    await nextTick()
    expect(st()).toBe('moving')
  })

  it('秤有送穩定旗標時直接用', async () => {
    const { reading } = mountStation()
    reading.value = { value: 1.2, unit: 'kg', stable: true, kind: 'gross', raw: '' }
    await nextTick()
    expect(st()).toBe('stable')
    reading.value = { value: 1.2, unit: 'kg', stable: false, kind: 'gross', raw: '' }
    await nextTick()
    expect(st()).toBe('moving')
  })

  it('扣重後顯示淨重；歸零送出事件', async () => {
    const { reading, tare, events } = mountStation({ decimals: 3 })
    reading.value = { value: 0.08, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    await wrapper!.find('[data-weigh-tare-button]').trigger('click')
    expect(tare.value).toBe(0.08)
    await nextTick()
    expect(wrapper!.find('[data-weigh-net-badge]').exists()).toBe(true)
    expect(wrapper!.find('[data-weigh-tare]').text()).toBe('扣重 0.080 kg')
    reading.value = { value: 0.58, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    expect((wrapper!.findComponent(ChptWeighStation).vm as unknown as { net: number }).net).toBe(0.5)
    await wrapper!.find('[data-weigh-clear-tare]').trigger('click')
    expect(tare.value).toBe(0)
    await wrapper!.find('[data-weigh-zero]').trigger('click')
    expect(events).toEqual([['zero']])
  })

  it('🔧 一件接一件地秤：判定、扣重沒內容時位置也留著，按鈕不會每秤一次就跳一次', async () => {
    const { reading } = mountStation({ spec: { lsl: 0.4, usl: 0.6 } })
    const slot = () => wrapper!.find('.min-h-\\[2\\.125rem\\]')
    expect(slot().exists()).toBe(true)
    expect(wrapper!.find('[data-weigh-verdict-chip]').exists()).toBe(false)
    reading.value = { value: 0.5, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    expect(slot().find('[data-weigh-verdict-chip]').exists()).toBe(true)
    // 扣重的那一行：窄畫面留著，寬畫面跟別的排在同一行，不用留
    expect(wrapper!.find('[data-weigh-tare]').exists()).toBe(false)
    expect(wrapper!.findAll('span').some((s) => s.classes().includes('min-h-5') && s.classes().includes('sm:hidden'))).toBe(true)
    await wrapper!.find('[data-weigh-tare-button]').trigger('click')
    await nextTick()
    expect(wrapper!.find('[data-weigh-tare]').element.parentElement!.className).not.toContain('sm:hidden')
    // 沒有規格就沒有判定，不佔位置
    wrapper!.unmount()
    mountStation()
    expect(slot().exists()).toBe(false)
  })

  it('穩定且有放東西才能記錄；記錄後要拿走才能記下一筆', async () => {
    const { reading, records, events } = mountStation({ minWeight: 0.02 })
    reading.value = { value: 0.01, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    expect(captureBtn().attributes('disabled')).toBeDefined()
    expect(wrapper!.find('[data-weigh-hint]').text()).toBe('請放上物品')
    reading.value = { value: 0.5, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    expect(wrapper!.find('[data-weigh-hint]').text()).toBe('已穩定，可以記錄')
    await captureBtn().trigger('click')
    expect(records.value).toHaveLength(1)
    expect(records.value[0]).toMatchObject({ net: 0.5, gross: 0.5, tare: 0, unit: 'kg', status: 'none', source: 'manual' })
    await nextTick()
    expect(captureBtn().attributes('disabled')).toBeDefined()
    expect(wrapper!.find('[data-weigh-hint]').text()).toBe('已記錄，請拿走物品')
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toContain('第 1 筆，0.500 kg')
    reading.value = { value: 0, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    reading.value = { value: 0.51, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    expect(captureBtn().attributes('disabled')).toBeUndefined()
    expect(events).toEqual([['capture', 0.5, 'manual']])
    expect(wrapper!.find('[data-weigh-total]').text()).toBe('合計 0.500 kg')
  })

  it('依規格判定；不合格不能記錄，allow-ng 可以', async () => {
    const spec = { lsl: 0.49, usl: 0.51 }
    const { reading, records, events } = mountStation({ spec })
    reading.value = { value: 0.52, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    expect(root().attributes('data-weigh-verdict')).toBe('high')
    expect(wrapper!.find('[data-weigh-verdict-chip]').text()).toContain('過重')
    expect(wrapper!.find('[data-weigh-spec]').text()).toBe('規格 0.490 ~ 0.510 kg')
    await captureBtn().trigger('click')
    expect(records.value).toEqual([])
    expect(events).toEqual([['reject', 0.52, 'high']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('過重，0.520 kg，不能記錄')
    await wrapper!.setProps({})
    wrapper!.unmount()
    const s2 = mountStation({ spec, allowNg: true })
    s2.reading.value = { value: 0.48, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    await captureBtn().trigger('click')
    expect(s2.records.value[0].status).toBe('low')
  })

  it('auto-capture：穩定自動記錄；不合格時等重量變動再穩定才重試', async () => {
    const { reading, records, events } = mountStation({ autoCapture: true, spec: { lsl: 0.49, usl: 0.51 }, minWeight: 0.02 })
    reading.value = { value: 0.53, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    await nextTick()
    expect(events).toEqual([['reject', 0.53, 'high']])
    reading.value = { value: 0.53, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    expect(events).toHaveLength(1)
    // 作業員拿掉一些：先晃動再穩定
    reading.value = { value: 0.5, unit: 'kg', stable: false, kind: null, raw: '' }
    await nextTick()
    reading.value = { value: 0.5, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    await nextTick()
    expect(records.value.map((r) => [r.net, r.source])).toEqual([[0.5, 'auto']])
  })

  it('刪除紀錄', async () => {
    const { reading, records } = mountStation()
    reading.value = { value: 1, unit: 'kg', stable: true, kind: null, raw: '' }
    await nextTick()
    await captureBtn().trigger('click')
    await nextTick()
    await wrapper!.find('[data-weigh-remove]').trigger('click')
    expect(records.value).toEqual([])
  })
})
