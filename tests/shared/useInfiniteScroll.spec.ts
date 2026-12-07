import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useInfiniteScroll } from '@/components/library/shared/useInfiniteScroll'

let scope: ReturnType<typeof effectScope> | null = null
function run<T>(fn: () => T): T {
  scope = effectScope()
  return scope.run(fn)!
}
afterEach(() => {
  scope?.stop()
  scope = null
})
const flush = async () => {
  for (let i = 0; i < 6; i++) await Promise.resolve()
}
function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
/** 共 45 筆、每頁 20 筆的假 API */
const pageOf = (page: number, size = 20, total = 45) =>
  Array.from({ length: Math.max(0, Math.min(size, total - (page - 1) * size)) }, (_, i) => (page - 1) * size + i + 1)

describe('useInfiniteScroll', () => {
  it('建立時載第一頁；loadMore 接著載；拿到的比 pageSize 少就算到底', async () => {
    const load = vi.fn(async (page: number) => pageOf(page))
    const feed = run(() => useInfiniteScroll(load, { pageSize: 20 }))
    expect(feed.loading.value).toBe(true)
    await flush()
    expect(feed.items.value).toHaveLength(20)
    expect(feed.page.value).toBe(1)
    expect(feed.done.value).toBe(false)
    await feed.loadMore()
    await feed.loadMore()
    expect(feed.items.value).toHaveLength(45)
    expect(feed.items.value[44]).toBe(45)
    expect(feed.done.value).toBe(true)
    await expect(feed.loadMore()).resolves.toBe(false)
    expect(load).toHaveBeenCalledTimes(3)
    expect(load.mock.calls.map((c) => c[0])).toEqual([1, 2, 3])
  })

  it('載入中再呼叫拿到同一個 Promise，不會重複打', async () => {
    const d = deferred<number[]>()
    const load = vi.fn(() => d.promise)
    const feed = run(() => useInfiniteScroll(load))
    const a = feed.loadMore()
    const b = feed.loadMore()
    expect(a).toBe(b)
    expect(load).toHaveBeenCalledTimes(1)
    d.resolve([1, 2])
    await expect(a).resolves.toBe(true)
  })

  it('物件回傳：hasMore 與 total；沒有 pageSize 時 0 筆算到底', async () => {
    const load = vi.fn(async (page: number) => ({ items: [`p${page}`], hasMore: page < 2, total: 2 }))
    const feed = run(() => useInfiniteScroll(load))
    await flush()
    expect(feed.total.value).toBe(2)
    expect(feed.done.value).toBe(false)
    await feed.loadMore()
    expect(feed.items.value).toEqual(['p1', 'p2'])
    expect(feed.done.value).toBe(true)

    const empty = run(() => useInfiniteScroll(async () => [] as string[]))
    await flush()
    expect(empty.done.value).toBe(true)
    expect(empty.empty.value).toBe(true)
  })

  it('失敗停在 error；retry 再載同一頁', async () => {
    const onError = vi.fn()
    const load = vi.fn(async (page: number) => pageOf(page)).mockRejectedValueOnce(new Error('503'))
    const feed = run(() => useInfiniteScroll(load, { pageSize: 20, onError }))
    await flush()
    expect((feed.error.value as Error).message).toBe('503')
    expect(feed.items.value).toHaveLength(0)
    expect(onError).toHaveBeenCalledTimes(1)
    await feed.retry()
    expect(feed.error.value).toBeNull()
    expect(load.mock.calls.map((c) => c[0])).toEqual([1, 1])
    expect(feed.items.value).toHaveLength(20)
  })

  it('條件改變：取消進行中的請求、清空、從第一頁重新載入；舊結果不混進來', async () => {
    const line = ref('SMT')
    const pending: { line: string; d: ReturnType<typeof deferred<string[]>>; signal: AbortSignal }[] = []
    const load = vi.fn((page: number, { signal }: { signal: AbortSignal }) => {
      const d = deferred<string[]>()
      pending.push({ line: line.value, d, signal })
      return d.promise
    })
    const feed = run(() => useInfiniteScroll(load, { watch: line }))
    line.value = 'DIP'
    await nextTick()
    await flush()
    expect(pending).toHaveLength(2)
    expect(pending[0].signal.aborted).toBe(true)
    pending[1].d.resolve(['DIP-1'])
    pending[0].d.resolve(['SMT-1'])
    await flush()
    expect(feed.items.value).toEqual(['DIP-1'])
    expect(feed.page.value).toBe(1)
    expect(feed.loading.value).toBe(false)
  })

  it('initialPage 與 immediate=false；reset 回傳載入結果', async () => {
    const load = vi.fn(async (page: number) => [page])
    const feed = run(() => useInfiniteScroll(load, { initialPage: 0, immediate: false }))
    await flush()
    expect(load).not.toHaveBeenCalled()
    expect(feed.page.value).toBe(-1)
    await feed.loadMore()
    expect(load).toHaveBeenLastCalledWith(0, expect.anything())
    await feed.loadMore()
    expect(feed.items.value).toEqual([0, 1])
    await expect(feed.reset()).resolves.toBe(true)
    expect(feed.items.value).toEqual([0])
  })

  it('bind：可直接 v-bind 到 ChptList；有錯誤時 onLoadMore 走 retry', async () => {
    const load = vi.fn(async (page: number) => pageOf(page)).mockRejectedValueOnce(new Error('x'))
    const feed = run(() => useInfiniteScroll(load, { pageSize: 20 }))
    await flush()
    expect(feed.bind.value).toMatchObject({ items: [], loading: false, hasMore: true })
    expect(feed.bind.value.error).toBeInstanceOf(Error)
    feed.bind.value.onLoadMore()
    await flush()
    expect(feed.bind.value.items).toHaveLength(20)
    expect(feed.bind.value.error).toBeNull()
  })

  it('卸載時取消進行中的請求', async () => {
    let signal: AbortSignal | null = null
    run(() =>
      useInfiniteScroll((_p, ctx) => {
        signal = ctx.signal
        return new Promise<number[]>(() => {})
      }),
    )
    scope!.stop()
    scope = null
    expect(signal!.aborted).toBe(true)
  })
})
