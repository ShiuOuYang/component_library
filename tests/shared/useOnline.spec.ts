import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useOnline, type UseOnlineOptions } from '@/components/library/shared/useOnline'

let onLine = true
let hidden = false
beforeEach(() => {
  onLine = true
  hidden = false
  vi.useFakeTimers()
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => onLine)
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => (hidden ? 'hidden' : 'visible'))
})
const scopes: ReturnType<typeof effectScope>[] = []
afterEach(() => {
  scopes.splice(0).forEach((s) => s.stop())
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
function run(options: UseOnlineOptions = {}) {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(() => useOnline(options))!
}
const goOffline = () => {
  onLine = false
  window.dispatchEvent(new Event('offline'))
}
const goOnline = () => {
  onLine = true
  window.dispatchEvent(new Event('online'))
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}
/** fetch 假回應：ok 決定成敗；pending 時要手動 resolve */
function stubFetch(result: () => boolean | 'error' | 'hang') {
  const fn = vi.fn((_url: string, init: RequestInit) => {
    const r = result()
    if (r === 'error') return Promise.reject(new TypeError('Failed to fetch'))
    if (r === 'hang')
      return new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
    return Promise.resolve({ ok: r } as Response)
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('useOnline', () => {
  it('沒有 pingUrl：跟著 navigator.onLine 與 online / offline 事件', async () => {
    const fetchFn = stubFetch(() => true)
    const { online, since } = run()
    expect(online.value).toBe(true)
    const t0 = since.value
    vi.advanceTimersByTime(1000)
    goOffline()
    expect(online.value).toBe(false)
    expect(since.value).toBe(t0 + 1000)
    goOnline()
    await flush()
    expect(online.value).toBe(true)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('一開始就斷線', () => {
    onLine = false
    expect(run().online.value).toBe(false)
  })

  it('有 pingUrl：開始時與 online 事件都實際檢查；非 2xx、網路錯誤都算斷線', async () => {
    let answer: boolean | 'error' = false
    const fetchFn = stubFetch(() => answer)
    const { online, checking } = run({ pingUrl: '/api/health', interval: 0 })
    expect(checking.value).toBe(true)
    await flush()
    expect(fetchFn).toHaveBeenCalledWith('/api/health', expect.objectContaining({ method: 'HEAD', cache: 'no-store' }))
    expect(online.value).toBe(false) // 連得上 Wi-Fi 但伺服器回非 2xx
    expect(checking.value).toBe(false)
    answer = true
    goOnline()
    await flush()
    expect(online.value).toBe(true)
    answer = 'error'
    goOnline()
    await flush()
    expect(online.value).toBe(false)
  })

  it('逾時算斷線', async () => {
    stubFetch(() => 'hang')
    const { online, checking } = run({ pingUrl: '/api/health', timeout: 2000, interval: 0 })
    await flush()
    expect(checking.value).toBe(true)
    vi.advanceTimersByTime(2000)
    await flush()
    expect(online.value).toBe(false)
    expect(checking.value).toBe(false)
  })

  it('定期檢查；背景分頁暫停，切回前景立刻檢查並恢復輪詢', async () => {
    const fetchFn = stubFetch(() => true)
    run({ pingUrl: '/h', interval: 10_000 })
    await flush()
    expect(fetchFn).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(10_000)
    await flush()
    expect(fetchFn).toHaveBeenCalledTimes(2)
    hidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(60_000)
    await flush()
    expect(fetchFn).toHaveBeenCalledTimes(2)
    hidden = false
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(fetchFn).toHaveBeenCalledTimes(3)
    vi.advanceTimersByTime(10_000)
    await flush()
    expect(fetchFn).toHaveBeenCalledTimes(4)
  })

  it('offline 事件立即生效，不等健康檢查；navigator 說斷線時 check 不打網路', async () => {
    const fetchFn = stubFetch(() => true)
    const { online, check } = run({ pingUrl: '/h', interval: 0 })
    await flush()
    goOffline()
    expect(online.value).toBe(false)
    expect(await check()).toBe(false)
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it('舊的慢回應不會蓋掉後來的結果', async () => {
    const resolvers: ((v: Response) => void)[] = []
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => resolvers.push(r))))
    const { online, check } = run({ pingUrl: '/h', interval: 0 })
    const second = check()
    resolvers[1]({ ok: false } as Response)
    expect(await second).toBe(false)
    resolvers[0]({ ok: true } as Response) // 第一次（較舊）比較晚回來
    await flush()
    expect(online.value).toBe(false)
  })

  it('stop 後不再監聽、不再輪詢；離開 scope 自動 stop', async () => {
    const fetchFn = stubFetch(() => true)
    const scope = effectScope()
    const api = scope.run(() => useOnline({ pingUrl: '/h', interval: 1000 }))!
    await flush()
    scope.stop()
    vi.advanceTimersByTime(10_000)
    goOffline()
    await flush()
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(api.online.value).toBe(true)
  })
})
