import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, reactive } from 'vue'
import { useAsync, isEmptyData } from '@/components/library/shared/useAsync'

let scope: ReturnType<typeof effectScope> | null = null
function run<T>(fn: () => T): T {
  scope = effectScope()
  return scope.run(fn)!
}
afterEach(() => {
  scope?.stop()
  scope = null
  vi.useRealTimers()
})
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}
function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)))
  return { promise, resolve, reject }
}

describe('isEmptyData', () => {
  it('null、空陣列、items / rows / list 為空', () => {
    expect(isEmptyData(null)).toBe(true)
    expect(isEmptyData([])).toBe(true)
    expect(isEmptyData({ items: [], total: 0 })).toBe(true)
    expect(isEmptyData({ rows: [1] })).toBe(false)
    expect(isEmptyData(0)).toBe(false)
    expect(isEmptyData({ a: 1 })).toBe(false)
  })
})

describe('useAsync', () => {
  it('loading → success；第一次是 initialLoading、之後重新載入是 refreshing（保留資料）', async () => {
    let d = deferred<number[]>()
    const api = run(() => useAsync(() => d.promise))
    expect(api.status.value).toBe('loading')
    expect(api.initialLoading.value).toBe(true)
    d.resolve([1, 2])
    await flush()
    expect(api.status.value).toBe('success')
    expect(api.data.value).toEqual([1, 2])
    d = deferred()
    void api.reload()
    expect(api.refreshing.value).toBe(true)
    expect(api.initialLoading.value).toBe(false)
    expect(api.status.value).toBe('success')
    expect(api.data.value).toEqual([1, 2])
    d.resolve([])
    await flush()
    expect(api.status.value).toBe('empty')
  })

  it('錯誤：status=error、保留舊資料；重試成功後清掉錯誤', async () => {
    let fail = true
    const onError = vi.fn()
    const api = run(() => useAsync(async () => {
      if (fail) throw new Error('500')
      return ['ok']
    }, { onError }))
    await flush()
    expect(api.status.value).toBe('error')
    expect((api.error.value as Error).message).toBe('500')
    expect(onError).toHaveBeenCalledTimes(1)
    fail = false
    expect(await api.reload()).toEqual(['ok'])
    expect(api.error.value).toBeNull()
    expect(api.status.value).toBe('success')
  })

  it('只採用最後一次：新的呼叫 abort 舊的，舊的晚回來也不會蓋掉', async () => {
    const calls: { d: ReturnType<typeof deferred<string>>; signal?: AbortSignal; q: string }[] = []
    const api = run(() => useAsync((signal, q: string) => {
      const d = deferred<string>()
      calls.push({ d, signal, q })
      return d.promise
    }, { immediate: false }))
    const a = api.execute('a')
    const b = api.execute('b')
    expect(calls[0].signal!.aborted).toBe(true)
    calls[1].d.resolve('B')
    calls[0].d.resolve('A')
    expect(await a).toBeUndefined()
    expect(await b).toBe('B')
    expect(api.data.value).toBe('B')
    expect(api.loading.value).toBe(false)
  })

  it('reload 用上一次的參數；immediate=false 時是 idle', async () => {
    const fn = vi.fn(async (_s: AbortSignal | undefined, n: number) => n * 2)
    const api = run(() => useAsync(fn, { immediate: false }))
    expect(api.status.value).toBe('idle')
    await api.execute(21)
    expect(await api.reload()).toBe(42)
    expect(fn).toHaveBeenLastCalledWith(expect.anything(), 21)
  })

  it('watch 來源改變時重抓（深層）；debounce', async () => {
    vi.useFakeTimers()
    const filters = reactive({ line: 'SMT', tags: [] as string[] })
    const fn = vi.fn(async () => [filters.line])
    run(() => useAsync(fn, { watch: () => filters, debounce: 300 }))
    expect(fn).toHaveBeenCalledTimes(1)
    filters.line = 'DIP'
    await nextTick()
    filters.tags.push('x')
    await nextTick()
    await vi.advanceTimersByTimeAsync(299)
    expect(fn).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('keepPrevious=false 一開始載入就清空；reset；initialData 算已載入', async () => {
    const api = run(() => useAsync(async () => [3], { initialData: [1], keepPrevious: false, immediate: false }))
    expect(api.status.value).toBe('success')
    const p = api.execute()
    expect(api.data.value).toBeUndefined()
    expect(api.status.value).toBe('loading')
    await p
    expect(api.data.value).toEqual([3])
    api.reset()
    expect(api.data.value).toEqual([1])
  })

  it('卸載時 abort 進行中的請求', () => {
    let signal: AbortSignal | undefined
    run(() => useAsync((s) => {
      signal = s
      return new Promise(() => {})
    }))
    scope!.stop()
    expect(signal!.aborted).toBe(true)
  })

  it('回傳的資料不是唯讀代理（可以直接改）', async () => {
    const api = run(() => useAsync(async () => ({ items: [{ qty: 1 }] })))
    await flush()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    api.data.value!.items[0].qty = 2
    expect(api.data.value!.items[0].qty).toBe(2)
    expect(warn).not.toHaveBeenCalled()
  })
})
