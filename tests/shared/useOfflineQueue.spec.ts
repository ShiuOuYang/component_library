import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { isClientError, offlineRetryDelay, useOfflineQueue, type UseOfflineQueueOptions } from '@/components/library/shared/useOfflineQueue'

const scopes: ReturnType<typeof effectScope>[] = []
function setup<T>(opts: UseOfflineQueueOptions<T>) {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(() => useOfflineQueue<T>(opts))!
}
/** 讓 promise 與計時器都跑完 */
async function settle(ms = 0) {
  await vi.advanceTimersByTimeAsync(ms)
  await nextTick()
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
})
afterEach(() => {
  scopes.splice(0).forEach((s) => s.stop())
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('helpers', () => {
  it('isClientError treats 4xx (except 408/425/429) as permanent', () => {
    expect(isClientError({ status: 400 })).toBe(true)
    expect(isClientError({ status: 422 })).toBe(true)
    expect(isClientError({ response: { status: 409 } })).toBe(true)
    expect(isClientError({ status: 408 })).toBe(false)
    expect(isClientError({ status: 429 })).toBe(false)
    expect(isClientError({ status: 503 })).toBe(false)
    expect(isClientError(new TypeError('Failed to fetch'))).toBe(false)
    expect(isClientError(null)).toBe(false)
  })
  it('offlineRetryDelay doubles up to the cap', () => {
    expect(offlineRetryDelay(1)).toBe(2000)
    expect(offlineRetryDelay(2)).toBe(4000)
    expect(offlineRetryDelay(3, 1000)).toBe(4000)
    expect(offlineRetryDelay(20)).toBe(60_000)
  })
})

describe('useOfflineQueue', () => {
  it('sends items in order and removes them when done', async () => {
    const sent: number[] = []
    const onSent = vi.fn()
    const q = setup<number>({ send: async (n) => void sent.push(n), onSent })
    q.enqueue(1, { label: 'one' })
    q.enqueue(2)
    q.enqueue(3)
    await settle()
    expect(sent).toEqual([1, 2, 3])
    expect(q.items.value).toEqual([])
    expect(onSent).toHaveBeenCalledTimes(3)
    expect(onSent.mock.calls[0][0]).toMatchObject({ label: 'one', attempts: 1, payload: 1 })
  })

  it('waits while offline and flushes when back online', async () => {
    const online = ref(false)
    const send = vi.fn().mockResolvedValue('ok')
    const q = setup<string>({ send, online })
    q.enqueue('a')
    q.enqueue('b')
    await settle()
    expect(send).not.toHaveBeenCalled()
    expect(q.pendingCount.value).toBe(2)
    expect(q.online.value).toBe(false)
    online.value = true
    await settle()
    expect(send).toHaveBeenCalledTimes(2)
    expect(q.pendingCount.value).toBe(0)
  })

  it('follows window online/offline events by default', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    const q = setup<string>({ send })
    window.dispatchEvent(new Event('offline'))
    q.enqueue('a')
    await settle()
    expect(send).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('retries transient errors with backoff and keeps order', async () => {
    const calls: string[] = []
    let fail = 2
    const q = setup<string>({
      send: async (p) => {
        calls.push(p)
        if (p === 'a' && fail-- > 0) throw new TypeError('Failed to fetch')
      },
      retryDelay: 1000,
    })
    q.enqueue('a')
    q.enqueue('b')
    await settle()
    expect(calls).toEqual(['a'])
    const a = q.items.value[0]
    expect(a).toMatchObject({ status: 'pending', attempts: 1, error: 'Failed to fetch' })
    expect(a.nextAttemptAt).toBe(Date.now() + 1000)
    await settle(1000)
    expect(calls).toEqual(['a', 'a'])
    await settle(2000)
    expect(calls).toEqual(['a', 'a', 'a', 'b'])
    expect(q.items.value).toEqual([])
  })

  it('moves permanent errors to failed without blocking the rest', async () => {
    const onFailed = vi.fn()
    const q = setup<string>({
      send: async (p) => {
        if (p === 'bad') throw Object.assign(new Error('Unprocessable'), { status: 422 })
      },
      onFailed,
    })
    q.enqueue('bad')
    q.enqueue('good')
    await settle()
    expect(q.items.value).toHaveLength(1)
    expect(q.items.value[0]).toMatchObject({ payload: 'bad', status: 'failed', error: 'Unprocessable' })
    expect(q.failedCount.value).toBe(1)
    expect(q.pendingCount.value).toBe(0)
    expect(onFailed).toHaveBeenCalledTimes(1)
  })

  it('fails after maxAttempts', async () => {
    const q = setup<string>({ send: () => Promise.reject(new Error('down')), maxAttempts: 2, retryDelay: 100 })
    q.enqueue('x')
    await settle()
    expect(q.items.value[0].status).toBe('pending')
    await settle(100)
    expect(q.items.value[0]).toMatchObject({ status: 'failed', attempts: 2 })
  })

  it('without ordered, later items are not blocked by a waiting retry', async () => {
    const calls: string[] = []
    const q = setup<string>({
      send: async (p) => {
        calls.push(p)
        if (p === 'a') throw new Error('later')
      },
      ordered: false,
    })
    q.enqueue('a')
    q.enqueue('b')
    await settle()
    expect(calls).toEqual(['a', 'b'])
  })

  it('retry() resets failed items, flush() skips the wait, remove() and clearFailed()', async () => {
    let ok = false
    const q = setup<string>({
      send: async () => {
        if (!ok) throw { status: 400, statusText: 'Bad Request' }
      },
    })
    q.enqueue('a')
    q.enqueue('b')
    await settle()
    expect(q.failedCount.value).toBe(2)
    expect(q.items.value[0].error).toBe('HTTP 400 Bad Request')
    q.remove(q.items.value[0].id)
    expect(q.items.value).toHaveLength(1)
    ok = true
    await q.retry()
    expect(q.items.value).toEqual([])

    ok = false
    q.enqueue('c')
    await settle()
    q.clearFailed()
    expect(q.items.value).toEqual([])
  })

  it('flush() sends an item that is waiting for its retry right away', async () => {
    let fail = true
    const send = vi.fn(async () => {
      if (fail) throw new Error('x')
    })
    const q = setup<string>({ send, retryDelay: 60_000 })
    q.enqueue('a')
    await settle()
    fail = false
    await q.flush()
    expect(send).toHaveBeenCalledTimes(2)
    expect(q.items.value).toEqual([])
  })

  it('replaces a not-yet-sent item with the same key', async () => {
    const online = ref(false)
    const send = vi.fn().mockResolvedValue(undefined)
    const q = setup<{ v: number }>({ send, online })
    q.enqueue({ v: 1 }, { key: 'M-01' })
    q.enqueue({ v: 9 }, { key: 'other' })
    q.enqueue({ v: 2 }, { key: 'M-01' })
    expect(q.items.value.map((i) => i.payload.v)).toEqual([2, 9])
    online.value = true
    await settle()
    expect(send.mock.calls.map((c) => c[0].v)).toEqual([2, 9])
  })

  it('persists to localStorage and resumes after reload (sending → pending)', async () => {
    const online = ref(false)
    const q1 = setup<string>({ send: vi.fn(), storageKey: 'oq', online })
    const id = q1.enqueue('a', { label: 'A' })
    const stored = JSON.parse(localStorage.getItem('oq')!)
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({ id, payload: 'a', label: 'A', status: 'pending' })
    scopes.splice(0).forEach((s) => s.stop())

    // 模擬送到一半當機
    localStorage.setItem('oq', JSON.stringify([{ ...stored[0], status: 'sending', attempts: 1 }]))
    const send = vi.fn().mockResolvedValue(undefined)
    const q2 = setup<string>({ send, storageKey: 'oq' })
    await settle()
    expect(send).toHaveBeenCalledWith('a', expect.objectContaining({ id, attempts: 2 }))
    expect(JSON.parse(localStorage.getItem('oq')!)).toEqual([])
    expect(q2.pendingCount.value).toBe(0)
  })

  it('ignores corrupt storage', () => {
    localStorage.setItem('oq', '{not json')
    const q = setup<string>({ send: vi.fn(), storageKey: 'oq', autoFlush: false })
    expect(q.items.value).toEqual([])
    localStorage.setItem('oq2', JSON.stringify([{ nope: 1 }, 5]))
    const q2 = setup<string>({ send: vi.fn(), storageKey: 'oq2', autoFlush: false })
    expect(q2.items.value).toEqual([])
    expect(q.pendingCount.value + q2.failedCount.value).toBe(0)
  })

  it('picks up changes from other tabs via the storage event', async () => {
    const q = setup<string>({ send: vi.fn(), storageKey: 'oq', autoFlush: false })
    localStorage.setItem(
      'oq',
      JSON.stringify([{ id: 'x', payload: 'p', createdAt: 1, attempts: 0, status: 'pending', nextAttemptAt: 0 }]),
    )
    window.dispatchEvent(new StorageEvent('storage', { key: 'oq' }))
    expect(q.items.value.map((i) => i.id)).toEqual(['x'])
  })

  it('only one tab sends when Web Locks says the lock is taken', async () => {
    const request = vi.fn(async (_name: string, _opts: unknown, cb: (lock: unknown) => Promise<void>) => cb(null))
    vi.stubGlobal('navigator', { ...navigator, onLine: true, locks: { request } })
    const send = vi.fn().mockResolvedValue(undefined)
    const q = setup<string>({ send, storageKey: 'oq', retryDelay: 1000 })
    q.enqueue('a')
    await settle()
    expect(request).toHaveBeenCalledWith('chpt-offline-queue:oq', { ifAvailable: true }, expect.any(Function))
    expect(send).not.toHaveBeenCalled()
    // 鎖放開後由這個分頁接手
    request.mockImplementation(async (_n, _o, cb) => cb({}))
    await settle(1000)
    expect(send).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  it('an item removed while sending is not resurrected on failure', async () => {
    let reject!: (e: unknown) => void
    const q = setup<string>({ send: () => new Promise((_, r) => (reject = r)) })
    const id = q.enqueue('a')
    await settle()
    expect(q.items.value[0].status).toBe('sending')
    q.remove(id)
    reject(new Error('x'))
    await settle()
    expect(q.items.value).toEqual([])
  })

  it('stop() removes listeners and timers', async () => {
    const q = setup<string>({ send: () => Promise.reject(new Error('x')), retryDelay: 1000 })
    q.enqueue('a')
    await settle()
    expect(vi.getTimerCount()).toBe(1)
    q.stop()
    expect(vi.getTimerCount()).toBe(0)
  })
})
