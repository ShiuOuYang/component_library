import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptStackStrength from '@/components/library/ui/ChptStackStrength.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { StackRecord } from '@/components/library/shared/stackStrength'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const BOX = { length: 400, width: 300, caliper: 4, ect: 7, weight: 12, layers: 5 }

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

function mountIt(props: Record<string, unknown> = {}) {
  const records = ref<StackRecord[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptStackStrength, {
          operator: 'PKG',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: StackRecord[]) => (records.value = v),
          onRecord: (r: StackRecord) => events.push(['record', r.sku, r.result.maxLayers]),
          onFail: (r: StackRecord) => events.push(['fail', r.sku]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const ss = wrapper.findComponent(ChptStackStrength)
  return { records, events, ss }
}

type W = ReturnType<typeof mountIt>['ss']
async function num(ss: W, key: string, v: number) {
  const inp = ss.find(`[data-ss-${key}] input`)
  await inp.setValue(String(v))
  await inp.trigger('blur')
}

describe('ChptStackStrength', () => {
  it('輸入後算出可堆層數', async () => {
    const { ss } = mountIt()
    expect(ss.find('[data-ss-max]').text()).toBe('—')
    await num(ss, 'length', 400)
    await num(ss, 'width', 300)
    await num(ss, 'caliper', 4)
    await num(ss, 'ect', 7)
    await num(ss, 'weight', 12)
    await num(ss, 'layers', 5)
    expect(ss.find('[data-ss-bct]').text()).toBe('3075 N')
    expect(ss.find('[data-ss-max]').text()).toBe('18')
    expect(ss.find('[data-ss-ratio]').text()).toContain('需 1.5 倍')
    expect(ss.find('[data-ss-result]').attributes('data-tone')).toBe('ok')
    expect(ss.findAll('[data-ss-diagram] rect')).toHaveLength(12)
  })

  it('環境條件降低強度', async () => {
    const { ss } = mountIt({ initial: BOX })
    await num(ss, 'days', 30)
    await num(ss, 'humidity', 80)
    await ss.findAll('[data-ss-pattern] [role="radio"]')[1].trigger('click')
    await ss.findAll('[data-ss-overhang] [role="radio"]')[1].trigger('click')
    expect(ss.find('[data-ss-effective]').text()).toBe('581 N')
    expect(ss.find('[data-ss-max]').text()).toBe('4')
    expect(ss.find('[data-ss-factor="pattern"]').text()).toContain('× 0.6')
    expect(ss.find('[data-ss-result]').attributes('data-tone')).toBe('bad')
    expect(ss.find('[data-ss-message]').text()).toContain('最多 4 層')
    expect(ss.findAll('[data-ss-diagram] rect.text-danger')).toHaveLength(1)
  })

  it('改用實測值', async () => {
    const { ss } = mountIt({ initial: { weight: 10, layers: 3 }, safety: 1 })
    await ss.findAll('[data-ss-source] [role="radio"]')[1].trigger('click')
    expect(ss.find('[data-ss-length]').exists()).toBe(false)
    await num(ss, 'measured', 500)
    // 500 ÷ 98.1 = 5.09 → 6 層
    expect(ss.find('[data-ss-max]').text()).toBe('6')
  })

  it('記錄合格與不合格', async () => {
    const { ss, events, records } = mountIt({ initial: { sku: 'CTN-A', ...BOX } })
    await ss.find('[data-ss-record]').trigger('click')
    expect(records.value[0]).toMatchObject({ id: 'SS-261218-001', sku: 'CTN-A', by: 'PKG' })
    await num(ss, 'layers', 20)
    await ss.find('[data-ss-record]').trigger('click')
    expect(events).toEqual([
      ['record', 'CTN-A', 18],
      ['record', 'CTN-A', 18],
      ['fail', 'CTN-A'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('最多堆 18 層')
    expect(ss.findAll('[data-ss-history] [data-ss-entry]')).toHaveLength(2)
  })

  it('欄位不完整時拒絕', async () => {
    const { ss, events } = mountIt()
    await ss.find('[data-ss-record]').trigger('click')
    await ss.find('[data-ss-sku] input').setValue('X')
    await ss.find('[data-ss-record]').trigger('click')
    expect(events).toEqual([['reject', 'noSku'], ['reject', 'noBox']])
  })

  it('停用時不能記錄', () => {
    const { ss } = mountIt({ disabled: true })
    expect(ss.find('[data-ss-record]').exists()).toBe(false)
  })
})
