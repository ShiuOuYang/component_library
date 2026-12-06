import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptRefreshControl from '@/components/library/ui/ChptRefreshControl.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  localStorage.clear()
  vi.useRealTimers()
})
const flush = async () => {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve()
    await nextTick()
  }
}

function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptRefreshControl, { props: { refresh: vi.fn(async () => 'data'), ...props }, attachTo: document.body })
  mounted.push(w)
  return w
}
const status = (w: VueWrapper) => w.find('[data-refresh-status]').text().replace(/\s+/g, ' ')
const select = (w: VueWrapper) => w.find('[data-refresh-interval]').element as HTMLSelectElement

describe('ChptRefreshControl', () => {
  it('群組名稱、立即更新鈕、間隔選單（預設每 30 秒）；一開始就抓', async () => {
    const refresh = vi.fn(async () => 'data')
    const w = mountIt({ refresh })
    expect(w.attributes('role')).toBe('group')
    expect(w.attributes('aria-label')).toBe('資料更新')
    expect(w.find('[data-refresh-now]').attributes('aria-label')).toBe('立即更新')
    expect(Array.from(select(w).options).map((o) => o.text)).toEqual(['關閉', '每 10 秒', '每 30 秒', '每 1 分鐘', '每 5 分鐘'])
    expect(select(w).value).toBe('30000')
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(w.find('[data-refresh-now]').attributes('disabled')).toBeDefined()
    await flush()
    expect(status(w)).toContain('更新於')
    expect(w.emitted('success')![0]).toEqual(['data'])
  })

  it('依選的間隔自動更新；選「關閉」就停', async () => {
    const refresh = vi.fn(async () => {})
    const w = mountIt({ refresh, intervals: [0, 10_000] , interval: 10_000 })
    await flush()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(refresh).toHaveBeenCalledTimes(2)
    select(w).value = '0'
    await w.find('[data-refresh-interval]').trigger('change')
    expect(w.emitted('update:interval')!.slice(-1)[0]).toEqual([0])
    await vi.advanceTimersByTimeAsync(60_000)
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('手動更新會報讀結果；失敗顯示重試狀態並送 error', async () => {
    let fail = false
    const refresh = vi.fn(async () => {
      if (fail) throw new Error('x')
    })
    const w = mountIt({ refresh })
    await flush()
    await w.find('[data-refresh-now]').trigger('click')
    await flush()
    expect(w.find('[data-refresh-live]').text()).toBe('已更新')
    fail = true
    await w.find('[data-refresh-now]').trigger('click')
    await flush()
    expect(w.find('[data-refresh-live]').text()).toBe('更新失敗')
    expect(status(w)).toContain('更新失敗，稍後自動重試')
    expect(w.emitted('error')).toHaveLength(1)
  })

  it('persistKey 記住選的間隔', async () => {
    const w = mountIt({ persistKey: 'rc-test' })
    select(w).value = '60000'
    await w.find('[data-refresh-interval]').trigger('change')
    expect(localStorage.getItem('rc-test')).toBe('60000')
    const again = mountIt({ persistKey: 'rc-test' })
    expect(select(again).value).toBe('60000')
  })

  it('受控 interval + 記住的值：以記住的值為準並通知父層', async () => {
    localStorage.setItem('rc-ctl', '10000')
    const w = mountIt({ persistKey: 'rc-ctl', interval: 30_000 })
    await flush()
    expect(select(w).value).toBe('10000')
    expect(w.emitted('update:interval')![0]).toEqual([10_000])
    await w.setProps({ interval: 300_000 })
    expect(select(w).value).toBe('300000')
  })

  it('分頁在背景時顯示暫停', async () => {
    const w = mountIt()
    await flush()
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(status(w)).toContain('分頁在背景，已暫停')
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
  })

  it('只有一個間隔時不顯示選單；disabled 不抓', () => {
    const refresh = vi.fn()
    const w = mountIt({ refresh, intervals: [60_000], disabled: true })
    expect(w.find('[data-refresh-interval]').exists()).toBe(false)
    expect(refresh).not.toHaveBeenCalled()
    expect(w.find('[data-refresh-now]').attributes('disabled')).toBeDefined()
  })

  it('英文語系', () => {
    const w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptRefreshControl, { refresh: () => {}, immediate: false }) } })
    mounted.push(w)
    expect(w.find('[data-refresh-now]').attributes('aria-label')).toBe('Refresh now')
    expect(Array.from((w.find('select').element as HTMLSelectElement).options).map((o) => o.text)).toEqual(['Off', 'Every 10s', 'Every 30s', 'Every minute', 'Every 5 min'])
    expect(w.find('[data-refresh-status]').text()).toBe('Not updated yet')
  })
})
