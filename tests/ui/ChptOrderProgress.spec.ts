import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptOrderProgress from '@/components/library/ui/ChptOrderProgress.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const MIN = 60_000
const HOUR = 3600_000
const T0 = new Date(2026, 11, 10, 8, 0, 0).getTime()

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

function mountOrder(props: Record<string, unknown> = {}) {
  const good = ref((props.good as number) ?? 0)
  const ng = ref((props.ng as number) ?? 0)
  const events: string[] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptOrderProgress, {
          target: 100,
          title: 'WO-1',
          unit: 'pcs',
          ...props,
          good: good.value,
          ng: ng.value,
          onComplete: () => events.push('complete'),
          onStatus: (s: string) => events.push(`status:${s}`),
        }),
    },
    { attachTo: document.body },
  )
  const root = () => wrapper!.find('[data-chpt-order-progress]')
  return { good, ng, events, root }
}

const text = (sel: string) => wrapper!.find(sel).text()

describe('ChptOrderProgress', () => {
  it('顯示數量、百分比、剩餘、良率與進度條', () => {
    const { root } = mountOrder({ good: 40, ng: 10 })
    expect(text('[data-order-count]')).toContain('40')
    expect(text('[data-order-count]')).toContain('100')
    expect(text('[data-order-percent]')).toBe('40%')
    expect(text('[data-order-remaining]')).toBe('60 pcs')
    expect(text('[data-order-ng]')).toContain('良率 80%')
    const bar = wrapper!.find('[data-order-bar]')
    expect(bar.attributes('role')).toBe('progressbar')
    expect(bar.attributes('aria-valuenow')).toBe('40')
    expect(wrapper!.find<HTMLElement>('[data-order-bar-good]').element.style.width).toBe('40%')
    expect(wrapper!.find<HTMLElement>('[data-order-bar-ng]').element.style.width).toBe('10%')
    expect(root().attributes('data-order-status')).toBe('unknown')
    expect(text('[data-order-rate]')).toBe('—')
  })

  it('由數量變化計算速率與預計完成時間', async () => {
    const { good, root } = mountOrder({ good: 0 })
    vi.setSystemTime(T0 + 10 * MIN)
    good.value = 20 // 10 分鐘 20 個 = 120/時
    await nextTick()
    expect(text('[data-order-rate]')).toBe('120 pcs/時')
    expect(root().attributes('data-order-status')).toBe('onTrack')
    // 剩 80 個 / 120 每小時 = 40 分鐘 → 08:50
    expect(text('[data-order-eta]')).toContain('08:50')
    expect(text('[data-order-eta]')).toContain('還要 40 分')
  })

  it('停機時速率往下掉、低於計畫速率顯示落後', async () => {
    const { good, root, events } = mountOrder({ good: 0, planRate: 120 })
    vi.setSystemTime(T0 + 10 * MIN)
    good.value = 20
    await nextTick()
    expect(root().attributes('data-order-status')).toBe('onTrack')
    await vi.advanceTimersByTimeAsync(10 * MIN) // 停了 10 分鐘：20 個 / 20 分鐘 = 60/時
    expect(text('[data-order-rate]')).toContain('60 pcs/時')
    expect(root().attributes('data-order-status')).toBe('behind')
    expect(events).toContain('status:behind')
  })

  it('預計完成超過交期顯示將逾期，已過交期顯示已逾期', async () => {
    const { good, root } = mountOrder({ good: 0, rate: 60, dueAt: T0 + 30 * MIN })
    expect(root().attributes('data-order-status')).toBe('late')
    expect(text('[data-order-eta]')).toContain('超過交期 1 小時 10 分')
    good.value = 1
    await vi.advanceTimersByTimeAsync(HOUR)
    expect(text('[data-order-eta]')).toContain('已逾期')
  })

  it('達到目標時送出 complete、報讀並顯示完成時間', async () => {
    const { good, root, events } = mountOrder({ good: 99, rate: 100 })
    good.value = 100
    await nextTick()
    await vi.advanceTimersByTimeAsync(200)
    expect(root().attributes('data-order-status')).toBe('done')
    expect(events.filter((e) => e === 'complete')).toHaveLength(1)
    expect(polite()).toContain('WO-1 已完成，良品 100')
    expect(text('[data-order-eta]')).toBe('08:00')
    expect(wrapper!.find('[data-order-expected]').exists()).toBe(false)
  })

  it('依開工時間與計畫速率標出應有進度，showNg=false 隱藏不良', () => {
    mountOrder({ good: 10, ng: 5, planRate: 60, startedAt: T0 - 30 * MIN, showNg: false })
    // 30 分鐘 × 60/時 = 30 個 → 30%
    expect(wrapper!.find<HTMLElement>('[data-order-expected]').element.style.left).toBe('calc(30% - 1px)')
    expect(wrapper!.find('[data-order-ng]').exists()).toBe(false)
    expect(wrapper!.find('[data-order-bar-ng]').exists()).toBe(false)
  })

  it('resetRate 清除速率紀錄', async () => {
    const { good } = mountOrder({ good: 0 })
    vi.setSystemTime(T0 + 10 * MIN)
    good.value = 20
    await nextTick()
    expect(text('[data-order-rate]')).not.toBe('—')
    ;(wrapper!.findComponent(ChptOrderProgress).vm as unknown as { resetRate: () => void }).resetRate()
    await nextTick()
    expect(text('[data-order-rate]')).toBe('—')
  })
})
