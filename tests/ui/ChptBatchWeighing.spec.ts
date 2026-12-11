import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptBatchWeighing from '@/components/library/ui/ChptBatchWeighing.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { BatchIngredient, BatchLine } from '@/components/library/shared/batchWeighing'
import type { ScaleReading } from '@/components/library/shared/useSerialPort'

const T0 = new Date(2026, 11, 11, 8, 0, 0).getTime()
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''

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

const ingredients: BatchIngredient[] = [
  { id: 'resin', name: 'Resin', code: 'RM-100', target: 500, tolerance: 5 },
  { id: 'hardener', name: 'Hardener', code: 'RM-200', target: 100, tolerance: 2 },
]
type Api = { scan: (code: string) => boolean; capture: (force?: boolean) => BatchLine | null; reset: () => void }

function mountBatch(props: Record<string, unknown> = {}, initial: BatchLine[] = []) {
  const lines = ref<BatchLine[]>(initial)
  const reading = ref<ScaleReading | number | null>(null)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptBatchWeighing, {
          sound: false,
          ingredients,
          ...props,
          reading: reading.value,
          modelValue: lines.value,
          'onUpdate:modelValue': (v: BatchLine[]) => (lines.value = v),
          onScan: (c: string, i: BatchIngredient) => events.push(['scan', c, i.id]),
          onWrongMaterial: (c: string, i: BatchIngredient) => events.push(['wrong', c, i.id]),
          onCapture: (l: BatchLine, i: BatchIngredient) => events.push(['capture', i.id, l.net, l.lot ?? null]),
          onComplete: (ls: BatchLine[]) => events.push(['complete', ls.length]),
          onReset: () => events.push(['reset']),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptBatchWeighing).vm as unknown as Api
  return { lines, reading, events, api }
}
const root = () => wrapper!.get('[data-chpt-batch-weighing]')
const scaleR = (value: number, stable = true): ScaleReading => ({ value, unit: 'g', stable }) as ScaleReading

describe('ChptBatchWeighing', () => {
  it('requires the right material before weighing', async () => {
    const { events, api } = mountBatch()
    expect(root().attributes('data-step')).toBe('scan')
    expect(wrapper!.get('[data-batch-name]').text()).toBe('Resin')
    expect(api.scan('RM-200-L1')).toBe(false)
    await nextTick()
    await vi.advanceTimersByTimeAsync(200)
    expect(events).toContainEqual(['wrong', 'RM-200-L1', 'resin'])
    expect(wrapper!.get('[data-batch-message]').text()).toContain('RM-200-L1')
    expect(assertive()).toContain('原料不對')
    expect(api.scan('rm-100-L7')).toBe(true)
    await nextTick()
    expect(root().attributes('data-step')).toBe('weigh')
    expect(wrapper!.get('[data-batch-lot]').text()).toContain('rm-100-L7')
    expect(events).toContainEqual(['scan', 'rm-100-L7', 'resin'])
  })

  it('cumulative mode: captures in tolerance with scale stable flag, then subtracts', async () => {
    const { events, api, reading, lines } = mountBatch()
    api.scan('RM-100-A')
    reading.value = scaleR(480)
    await nextTick()
    expect(wrapper!.get('[data-batch-status]').text()).toContain('不足 15.0 g')
    expect(wrapper!.get('[data-batch-capture]').attributes('disabled')).toBeDefined()
    expect(api.capture()).toBeNull()
    reading.value = scaleR(510)
    await nextTick()
    expect(wrapper!.get('[data-batch-status]').text()).toContain('超重 5.0 g')
    reading.value = scaleR(502.04, false)
    await nextTick()
    expect(wrapper!.get('[data-batch-capture]').attributes('disabled')).toBeDefined()
    reading.value = scaleR(502.04)
    await nextTick()
    await wrapper!.get('[data-batch-capture]').trigger('click')
    await nextTick()
    expect(events).toContainEqual(['capture', 'resin', 502, 'RM-100-A'])
    expect(lines.value).toHaveLength(1)
    // next ingredient: needs a new scan, gross includes the resin
    expect(root().attributes('data-step')).toBe('scan')
    expect(wrapper!.get('[data-batch-name]').text()).toBe('Hardener')
    api.scan('RM-200-B')
    reading.value = scaleR(603)
    await nextTick()
    expect(wrapper!.get('[data-batch-weight]').text()).toBe('101.0')
    expect(api.capture()).not.toBeNull()
    await nextTick()
    expect(events).toContainEqual(['complete', 2])
    expect(root().attributes('data-step')).toBe('done')
    expect(wrapper!.get('[data-batch-total]').text()).toContain('603.0 / 600.0 g')
    await wrapper!.get('[data-batch-reset]').trigger('click')
    expect(lines.value).toEqual([])
    expect(events).toContainEqual(['reset'])
  })

  it('without a stable flag waits stableMs of unchanged numeric readings', async () => {
    const { api, reading } = mountBatch({ requireLot: false, mode: 'tare', stableMs: 800 })
    expect(root().attributes('data-step')).toBe('weigh')
    reading.value = 500
    await nextTick()
    expect(api.capture()).toBeNull()
    await vi.advanceTimersByTimeAsync(500)
    expect(api.capture()).toBeNull()
    await vi.advanceTimersByTimeAsync(500)
    const line = api.capture()
    expect(line).toMatchObject({ ingredientId: 'resin', net: 500 })
    expect(line?.lot).toBeUndefined()
    await nextTick()
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toContain('Hardener')
  })

  it('resumes from v-model and accepts the manual barcode form', async () => {
    const { events } = mountBatch({}, [{ ingredientId: 'resin', net: 500, at: T0 }])
    expect(wrapper!.get('[data-batch-progress]').text()).toContain('1 / 2')
    expect(wrapper!.get('[data-batch-name]').text()).toBe('Hardener')
    await wrapper!.get('[data-batch-manual] input').setValue('RM-200-X')
    await wrapper!.get('form').trigger('submit')
    expect(events).toContainEqual(['scan', 'RM-200-X', 'hardener'])
    expect(wrapper!.get('[data-batch-row="resin"]').text()).toContain('500.0 / 500.0')
  })

  it('listens to the scanner and ignores everything when disabled', async () => {
    const { events } = mountBatch()
    for (const key of [...'RM-100-K', 'Enter']) {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      vi.advanceTimersByTime(5)
    }
    await nextTick()
    expect(events).toContainEqual(['scan', 'RM-100-K', 'resin'])
    wrapper!.unmount()
    wrapper = null
    const second = mountBatch({ disabled: true })
    expect(second.api.scan('RM-100-K')).toBe(false)
    expect(wrapper!.find('[data-batch-manual]').exists()).toBe(false)
  })
})
