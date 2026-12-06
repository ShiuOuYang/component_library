import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptNetworkStatus from '@/components/library/ui/ChptNetworkStatus.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

let onLine = true
beforeEach(() => {
  onLine = true
  vi.useFakeTimers()
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => onLine)
})
const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptNetworkStatus, { props, attachTo: document.body })
  mounted.push(w)
  return w
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
  await nextTick()
}
const goOffline = async () => {
  onLine = false
  window.dispatchEvent(new Event('offline'))
  await flush()
}
const goOnline = async () => {
  onLine = true
  window.dispatchEvent(new Event('online'))
  await flush()
}
const banner = (w: VueWrapper) => w.find('[data-network-status]')
const alertLive = (w: VueWrapper) => w.find('[data-network-live-alert]').text()
const politeLive = (w: VueWrapper) => w.find('[data-network-live]').text()

describe('ChptNetworkStatus', () => {
  it('連線中不顯示；斷線時顯示橫幅並插話報讀', async () => {
    const w = mountIt()
    expect(banner(w).exists()).toBe(false)
    await goOffline()
    expect(banner(w).attributes('data-network-status')).toBe('offline')
    expect(banner(w).text()).toContain('目前沒有網路連線')
    expect(banner(w).classes()).toEqual(expect.arrayContaining(['fixed', 'top-0', 'bg-warning-subtle']))
    expect(alertLive(w)).toBe('目前沒有網路連線')
    expect(w.emitted('change')).toEqual([[false]])
  })

  it('恢復時短暫顯示「已恢復連線」並禮貌報讀，時間到自動收起', async () => {
    const w = mountIt({ restoredDuration: 2000 })
    await goOffline()
    await goOnline()
    expect(banner(w).attributes('data-network-status')).toBe('restored')
    expect(banner(w).text()).toContain('已恢復連線')
    expect(alertLive(w)).toBe('')
    expect(politeLive(w)).toBe('已恢復連線')
    vi.advanceTimersByTime(2000)
    await nextTick()
    expect(banner(w).exists()).toBe(false)
    expect(w.emitted('change')).toEqual([[false], [true]])
  })

  it('restoredDuration=0：恢復時不顯示橫幅（仍報讀）', async () => {
    const w = mountIt({ restoredDuration: 0 })
    await goOffline()
    await goOnline()
    expect(banner(w).exists()).toBe(false)
    expect(politeLive(w)).toBe('已恢復連線')
  })

  it('載入時就斷線：顯示橫幅但不插話', () => {
    onLine = false
    const w = mountIt()
    expect(banner(w).attributes('data-network-status')).toBe('offline')
    expect(alertLive(w)).toBe('')
  })

  it('重新檢查：檢查中停用按鈕，仍斷線時報讀「仍然無法連線」，連上時切到恢復', async () => {
    let answer = false
    let release: () => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((r) => (release = () => r({ ok: answer } as Response)))),
    )
    const w = mountIt({ pingUrl: '/api/health', interval: 0 })
    release()
    await flush()
    expect(banner(w).attributes('data-network-status')).toBe('offline') // 健康檢查失敗
    const btn = () => w.find('[data-network-retry]')
    expect(btn().text()).toContain('重新檢查')
    await btn().trigger('click')
    await nextTick()
    expect(btn().attributes('disabled')).toBeDefined()
    expect(btn().text()).toContain('檢查中…')
    release()
    await flush()
    expect(politeLive(w)).toBe('仍然無法連線')
    answer = true
    await btn().trigger('click')
    release()
    await flush()
    expect(banner(w).attributes('data-network-status')).toBe('restored')
    expect(politeLive(w)).toBe('已恢復連線')
  })

  it('placement、strategy、retry=false、自訂文字與 offline 插槽', async () => {
    onLine = false
    const w = mountIt({ placement: 'bottom', retry: false, offlineText: '連不到伺服器' })
    expect(banner(w).classes()).toEqual(expect.arrayContaining(['fixed', 'bottom-0']))
    expect(banner(w).text()).toContain('連不到伺服器')
    expect(w.find('[data-network-retry]').exists()).toBe(false)
    await w.setProps({ strategy: 'static' })
    expect(banner(w).classes()).not.toContain('fixed')
    const slotted = mount(ChptNetworkStatus, { slots: { offline: '離線模式：資料存在本機' }, attachTo: document.body })
    mounted.push(slotted)
    expect(banner(slotted).text()).toContain('離線模式：資料存在本機')
  })

  it('英文語系', async () => {
    onLine = false
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptNetworkStatus)) }, { attachTo: document.body })
    mounted.push(w)
    await nextTick()
    expect(w.find('[data-network-status]').text()).toContain('You are offline')
    expect(w.find('[data-network-retry]').text()).toContain('Check again')
  })
})
