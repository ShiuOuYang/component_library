import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref, type Ref } from 'vue'
import ChptSyncQueue from '@/components/library/ui/ChptSyncQueue.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { useOfflineQueue, type UseOfflineQueueReturn } from '@/components/library/shared/useOfflineQueue'

interface Report {
  wo: string
  qty: number
}

const mounted: VueWrapper[] = []
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  document.body.innerHTML = ''
})

let queue: UseOfflineQueueReturn<Report>
let online: Ref<boolean>
function mountQueue(send: (r: Report) => unknown, props: Record<string, unknown> = {}, wrap = false) {
  online = ref(true)
  const Host = defineComponent({
    setup() {
      queue = useOfflineQueue<Report>({ send, online, retryDelay: 5000 })
      return () => h(ChptSyncQueue, { queue, ...props })
    },
  })
  const w = wrap
    ? mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(Host) }, attachTo: document.body })
    : mount(Host, { attachTo: document.body })
  mounted.push(w)
  return w
}
async function settle(ms = 0) {
  await vi.advanceTimersByTimeAsync(ms)
  await nextTick()
}
const trigger = (w: VueWrapper) => w.get('[data-sync-trigger]')
async function open(w: VueWrapper) {
  await trigger(w).trigger('click')
  await nextTick()
}
const panel = () => document.querySelector<HTMLElement>('[data-sync-panel]')!
const liveText = () =>
  Array.from(document.querySelectorAll('[aria-live]'))
    .map((el) => el.textContent)
    .join(' ')

describe('ChptSyncQueue', () => {
  it('shows the idle state when nothing is queued', async () => {
    const w = mountQueue(() => undefined)
    expect(trigger(w).attributes('data-state')).toBe('idle')
    expect(trigger(w).attributes('aria-label')).toBe('上傳佇列，全部已上傳')
    expect(w.find('[data-sync-badge]').exists()).toBe(false)
    await open(w)
    expect(panel().querySelector('[data-sync-empty]')?.textContent).toContain('沒有待上傳')
  })

  it('hideWhenEmpty hides the button only while online and empty', async () => {
    const w = mountQueue(() => undefined, { hideWhenEmpty: true })
    expect(trigger(w).isVisible()).toBe(false)
    online.value = false
    await nextTick()
    expect(trigger(w).isVisible()).toBe(true)
  })

  it('counts pending items while offline and uploads when back online', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    const w = mountQueue(send)
    online.value = false
    await nextTick()
    queue.enqueue({ wo: 'WO-1', qty: 20 }, { label: '報工 WO-1 × 20' })
    queue.enqueue({ wo: 'WO-2', qty: 5 })
    await settle()
    expect(trigger(w).attributes('data-state')).toBe('offline')
    expect(trigger(w).attributes('aria-label')).toBe('離線中，2 筆待上傳')
    expect(w.get('[data-sync-badge]').text()).toBe('2')
    await open(w)
    expect(panel().querySelector('[data-sync-offline]')).not.toBeNull()
    const items = panel().querySelectorAll('[data-sync-item]')
    expect(items[0].textContent).toContain('報工 WO-1 × 20')
    expect(items[1].textContent).toContain('第 2 筆')
    expect(items[0].querySelector('[data-sync-status]')?.textContent).toContain('等待上傳')
    expect(panel().querySelector<HTMLButtonElement>('[data-sync-flush]')!.disabled).toBe(true)

    online.value = true
    await settle()
    expect(send).toHaveBeenCalledTimes(2)
    expect(trigger(w).attributes('data-state')).toBe('idle')
    await settle(200)
    expect(liveText()).toContain('已全部送出')
  })

  it('shows a retry countdown and lets the user retry early', async () => {
    let fail = true
    const send = vi.fn(async () => {
      if (fail) throw new Error('Gateway Timeout')
    })
    const w = mountQueue(send, { itemLabel: (it: { payload: Report }) => it.payload.wo })
    queue.enqueue({ wo: 'WO-9', qty: 1 })
    await settle()
    await open(w)
    const status = () => panel().querySelector('[data-sync-status]')!.textContent!
    expect(status()).toContain('5 秒後重試')
    expect(status()).toContain('已嘗試 1 次')
    expect(status()).toContain('Gateway Timeout')
    await settle(2000)
    expect(status()).toContain('3 秒後重試')
    const retry = panel().querySelector<HTMLButtonElement>('[data-sync-retry]')!
    expect(retry.getAttribute('aria-label')).toBe('重試：WO-9')
    fail = false
    retry.click()
    await settle()
    expect(send).toHaveBeenCalledTimes(2)
    expect(panel().querySelector('[data-sync-item]')).toBeNull()
  })

  it('marks failures, announces them and removes after confirmation', async () => {
    const send = vi.fn(async (r: Report) => {
      if (r.qty < 0) throw Object.assign(new Error('數量不可為負'), { status: 422 })
    })
    const w = mountQueue(send)
    queue.enqueue({ wo: 'WO-3', qty: -1 }, { label: 'WO-3' })
    await settle()
    expect(trigger(w).attributes('data-state')).toBe('failed')
    expect(w.get('[data-sync-badge]').classes()).toContain('bg-danger-solid')
    await settle(200)
    expect(liveText()).toContain('1 筆資料上傳失敗')
    await open(w)
    expect(panel().querySelector('[data-sync-status]')!.textContent).toContain('數量不可為負')
    const remove = panel().querySelector<HTMLButtonElement>('[data-sync-remove]')!
    remove.click()
    await nextTick()
    expect(remove.getAttribute('aria-expanded')).toBe('true')
    expect(panel().querySelector('[data-sync-confirm]')!.textContent).toContain('確定移除「WO-3」')
    panel().querySelector<HTMLButtonElement>('[data-sync-confirm-remove]')!.click()
    await nextTick()
    expect(queue.items.value).toEqual([])
  })

  it('retries all failed items and clears failed after confirmation', async () => {
    let fail = true
    const send = vi.fn(async () => {
      if (fail) throw { status: 400 }
    })
    const w = mountQueue(send)
    queue.enqueue({ wo: 'A', qty: 1 })
    queue.enqueue({ wo: 'B', qty: 1 })
    await settle()
    await open(w)
    expect(queue.failedCount.value).toBe(2)
    panel().querySelector<HTMLButtonElement>('[data-sync-clear]')!.click()
    await nextTick()
    expect(panel().querySelector('[data-sync-confirm-clear]')!.textContent).toContain('確定清除 2 筆')
    fail = false
    panel().querySelector<HTMLButtonElement>('[data-sync-retry-all]')!.click()
    await settle()
    expect(queue.items.value).toEqual([])
    expect(send).toHaveBeenCalledTimes(4)

    fail = true
    queue.enqueue({ wo: 'C', qty: 1 })
    await settle()
    panel().querySelector<HTMLButtonElement>('[data-sync-clear]')!.click()
    await nextTick()
    panel().querySelector<HTMLButtonElement>('[data-sync-clear-confirm]')!.click()
    await nextTick()
    expect(queue.items.value).toEqual([])
  })

  it('uses the English locale', async () => {
    const w = mountQueue(() => undefined, {}, true)
    online.value = false
    queue.enqueue({ wo: 'X', qty: 1 })
    await nextTick()
    expect(w.get('[data-sync-trigger]').attributes('aria-label')).toBe('Offline, 1 pending')
  })
})
