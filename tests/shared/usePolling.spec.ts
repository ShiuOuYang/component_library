import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { usePolling, backoffDelay } from '@/components/library/shared/usePolling'

let scope: ReturnType<typeof effectScope> | null = null
function run<T>(fn: () => T): T {
  scope = effectScope()
  return scope.run(fn)!
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}
function setVisibility(v: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
  document.dispatchEvent(new Event('visibilitychange'))
}
function setOnline(v: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => v })
  window.dispatchEvent(new Event(v ? 'online' : 'offline'))
}

beforeEach(() => {
  vi.useFakeTimers()
  setVisibility('visible')
  setOnline(true)
})
afterEach(() => {
  scope?.stop()
  scope = null
  vi.useRealTimers()
})

describe('backoffDelay', () => {
  it('失敗次數翻倍，有上限', () => {
    expect(backoffDelay(10_000, 0, 300_000)).toBe(10_000)
    expect(backoffDelay(10_000, 1, 300_000)).toBe(20_000)
    expect(backoffDelay(10_000, 3, 300_000)).toBe(80_000)
    expect(backoffDelay(10_000, 10, 300_000)).toBe(300_000)
    expect(backoffDelay(10_000, 3, 0)).toBe(10_000)
  })
})

describe('usePolling', () => {
  it('一開始抓一次，之後依間隔（從完成時算起）', async () => {
    const fn = vi.fn(async () => 'ok')
    const p = run(() => usePolling(fn, { interval: 1000 }))
    expect(fn).toHaveBeenCalledTimes(1)
    await flush()
    expect(p.lastUpdated.value).not.toBeNull()
    expect(p.nextAt.value).not.toBeNull()
    await vi.advanceTimersByTimeAsync(999)
    expect(fn).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('一開始那次就直接丟出錯誤：onError 裡讀得到 usePolling 回傳的東西', async () => {
    const seen: unknown[] = []
    const p = run(() =>
      usePolling(
        () => {
          throw new Error('沒有網址')
        },
        { interval: 1000, onError: () => void seen.push(p.failures.value, p.loading.value) },
      ),
    )
    await flush()
    expect(seen).toHaveLength(2)
    expect(p.error.value).toMatchObject({ message: '沒有網址' })
    expect(p.loading.value).toBe(false)
  })

  it('不重疊：還沒回來時 refresh 回傳同一個 Promise、不排下一次', async () => {
    let resolve!: () => void
    const fn = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    const p = run(() => usePolling(fn, { interval: 100 }))
    const a = p.refresh()
    const b = p.refresh()
    expect(a).toBe(b)
    expect(fn).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(500)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(p.loading.value).toBe(true)
    resolve()
    expect(await a).toBe(true)
    expect(p.loading.value).toBe(false)
  })

  it('失敗：記錯誤、拉長間隔；成功後恢復', async () => {
    let fail = true
    const onError = vi.fn()
    const fn = vi.fn(async () => {
      if (fail) throw new Error('boom')
    })
    const p = run(() => usePolling(fn, { interval: 1000, onError }))
    await flush()
    expect(p.failures.value).toBe(1)
    expect((p.error.value as Error).message).toBe('boom')
    expect(onError).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1999)
    expect(fn).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1) // 2000ms
    expect(fn).toHaveBeenCalledTimes(2)
    expect(p.failures.value).toBe(2)
    fail = false
    await vi.advanceTimersByTimeAsync(4000)
    expect(p.failures.value).toBe(0)
    expect(p.error.value).toBeNull()
  })

  it('分頁在背景時暫停；切回來時已過期就馬上抓', async () => {
    const fn = vi.fn(async () => {})
    const p = run(() => usePolling(fn, { interval: 1000 }))
    await flush()
    setVisibility('hidden')
    expect(p.pausedBy.value).toBe('hidden')
    expect(p.nextAt.value).toBeNull()
    await vi.advanceTimersByTimeAsync(5000)
    expect(fn).toHaveBeenCalledTimes(1)
    setVisibility('visible')
    expect(fn).toHaveBeenCalledTimes(2)
    expect(p.pausedBy.value).toBeNull()
  })

  it('切回前景但還沒到間隔：只重新排程', async () => {
    const fn = vi.fn(async () => {})
    run(() => usePolling(fn, { interval: 10_000 }))
    await flush()
    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(2000)
    setVisibility('visible')
    expect(fn).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('斷線暫停、恢復時抓；手動 pause / resume', async () => {
    const fn = vi.fn(async () => {})
    const p = run(() => usePolling(fn, { interval: 1000 }))
    await flush()
    setOnline(false)
    expect(p.pausedBy.value).toBe('offline')
    await vi.advanceTimersByTimeAsync(3000)
    expect(fn).toHaveBeenCalledTimes(1)
    setOnline(true)
    expect(fn).toHaveBeenCalledTimes(2)
    await flush()
    p.pause()
    expect(p.pausedBy.value).toBe('manual')
    await vi.advanceTimersByTimeAsync(3000)
    expect(fn).toHaveBeenCalledTimes(2)
    p.resume()
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('間隔 0 不自動更新；改成有間隔時已過期就抓；immediate=false', async () => {
    const fn = vi.fn(async () => {})
    const iv = ref(0)
    const p = run(() => usePolling(fn, { interval: iv, immediate: false }))
    expect(fn).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(fn).not.toHaveBeenCalled()
    expect(p.nextAt.value).toBeNull()
    iv.value = 5000
    await nextTick()
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('停止時 abort 進行中的請求，結果不寫入；之後不再抓', async () => {
    let signal: AbortSignal | undefined
    const fn = vi.fn((s: AbortSignal | undefined) => {
      signal = s
      return new Promise((_, reject) => s?.addEventListener('abort', () => reject(Object.assign(new Error('x'), { name: 'AbortError' }))))
    })
    const onError = vi.fn()
    const p = run(() => usePolling(fn, { interval: 100, onError }))
    scope!.stop()
    expect(signal!.aborted).toBe(true)
    await flush()
    expect(p.error.value).toBeNull()
    expect(onError).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(await p.refresh()).toBe(false)
  })
})
