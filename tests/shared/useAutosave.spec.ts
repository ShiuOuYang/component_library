import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, reactive, ref } from 'vue'
import { useAutosave } from '@/components/library/shared/useAutosave'

let scope: ReturnType<typeof effectScope> | null = null
function run<T>(fn: () => T): T {
  scope = effectScope()
  return scope.run(fn)!
}
const flush = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve()
}
function setOnline(v: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => v })
  window.dispatchEvent(new Event(v ? 'online' : 'offline'))
}
function deferred() {
  let resolve!: () => void
  let reject!: (e: unknown) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.useFakeTimers()
  setOnline(true)
})
afterEach(() => {
  scope?.stop()
  scope = null
  vi.useRealTimers()
})

describe('useAutosave', () => {
  it('停止變更 debounce 毫秒後儲存，送出的是當下內容的副本', async () => {
    const form = reactive({ title: 'a', tags: ['x'] })
    const save = vi.fn()
    const auto = run(() => useAutosave(() => form, save, { debounce: 1000 }))
    expect(auto.status.value).toBe('idle')

    form.title = 'b'
    await flush()
    expect(auto.status.value).toBe('pending')
    expect(auto.dirty.value).toBe(true)
    vi.advanceTimersByTime(999)
    expect(save).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    await flush()
    expect(save).toHaveBeenCalledTimes(1)
    const sent = save.mock.calls[0][0]
    expect(sent).toEqual({ title: 'b', tags: ['x'] })
    form.tags.push('y')
    expect(sent.tags).toEqual(['x'])
    expect(auto.status.value).toBe('saved')
    expect(auto.lastSavedAt.value).toBeTypeOf('number')
  })

  it('一直變更時最久 maxWait 也會存一次', async () => {
    const text = ref('')
    const save = vi.fn()
    run(() => useAutosave(text, save, { debounce: 1000, maxWait: 2000 }))
    for (let i = 1; i <= 5; i++) {
      text.value += 'k'
      await flush()
      vi.advanceTimersByTime(500)
      await flush()
    }
    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0][0]).toBe('kkkk')
  })

  it('改回原值不算變更，不送', async () => {
    const text = ref('same')
    const save = vi.fn()
    const auto = run(() => useAutosave(text, save, { debounce: 100 }))
    text.value = 'changed'
    await flush()
    text.value = 'same'
    await flush()
    expect(auto.dirty.value).toBe(false)
    vi.advanceTimersByTime(500)
    await flush()
    expect(save).not.toHaveBeenCalled()
    expect(auto.status.value).toBe('idle')
  })

  it('儲存中又改了：存完再送最新的一版，中間版本略過', async () => {
    const text = ref('v0')
    const first = deferred()
    const save = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(undefined)
    const auto = run(() => useAutosave(text, save, { debounce: 100 }))
    text.value = 'v1'
    await flush()
    vi.advanceTimersByTime(100)
    await flush()
    expect(auto.status.value).toBe('saving')

    text.value = 'v2'
    await flush()
    text.value = 'v3'
    await flush()
    vi.advanceTimersByTime(100)
    await flush()
    // 第一個還沒回來，不會同時送第二個
    expect(save).toHaveBeenCalledTimes(1)

    first.resolve()
    await flush()
    vi.advanceTimersByTime(100)
    await flush()
    expect(save).toHaveBeenCalledTimes(2)
    expect(save.mock.calls[1][0]).toBe('v3')
    expect(auto.status.value).toBe('saved')
    expect(auto.dirty.value).toBe(false)
  })

  it('失敗自動重試，間隔加倍；成功後回到已儲存', async () => {
    const text = ref('')
    const onError = vi.fn()
    const save = vi.fn().mockRejectedValueOnce(new Error('500')).mockRejectedValueOnce(new Error('502')).mockResolvedValue(undefined)
    const auto = run(() => useAutosave(text, save, { debounce: 10, retryDelay: 100, onError }))
    text.value = 'x'
    await flush()
    vi.advanceTimersByTime(10)
    await flush()
    expect(auto.status.value).toBe('error')
    expect((auto.error.value as Error).message).toBe('500')

    vi.advanceTimersByTime(99)
    await flush()
    expect(save).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    await flush()
    expect(save).toHaveBeenCalledTimes(2)

    vi.advanceTimersByTime(199)
    await flush()
    expect(save).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(1)
    await flush()
    expect(save).toHaveBeenCalledTimes(3)
    expect(auto.status.value).toBe('saved')
    expect(auto.error.value).toBeNull()
    expect(onError).toHaveBeenCalledTimes(2)
  })

  it('重試用完停在 error，手動 retry 再送', async () => {
    const text = ref('')
    const save = vi.fn().mockRejectedValueOnce(new Error('a')).mockRejectedValueOnce(new Error('b')).mockResolvedValue(undefined)
    const auto = run(() => useAutosave(text, save, { debounce: 10, retries: 1, retryDelay: 100 }))
    text.value = 'x'
    await flush()
    vi.advanceTimersByTime(10)
    await flush()
    vi.advanceTimersByTime(100)
    await flush()
    expect(save).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(10_000)
    await flush()
    expect(save).toHaveBeenCalledTimes(2)
    expect(auto.status.value).toBe('error')

    await expect(auto.retry()).resolves.toBe(true)
    expect(save).toHaveBeenCalledTimes(3)
    expect(auto.status.value).toBe('saved')
  })

  it('離線時不送，恢復連線立刻補存', async () => {
    const text = ref('')
    const save = vi.fn()
    const auto = run(() => useAutosave(text, save, { debounce: 10 }))
    setOnline(false)
    text.value = 'offline edit'
    await flush()
    vi.advanceTimersByTime(1000)
    await flush()
    expect(save).not.toHaveBeenCalled()
    expect(auto.status.value).toBe('offline')

    setOnline(true)
    await flush()
    expect(save).toHaveBeenCalledWith('offline edit', expect.anything())
    expect(auto.status.value).toBe('saved')
  })

  it('reset 把目前內容當成已儲存；enabled 關閉時不送', async () => {
    const text = ref('')
    const enabled = ref(false)
    const save = vi.fn()
    const auto = run(() => useAutosave(text, save, { debounce: 10, enabled }))
    text.value = 'draft'
    await flush()
    vi.advanceTimersByTime(100)
    await flush()
    expect(save).not.toHaveBeenCalled()
    expect(auto.dirty.value).toBe(true)

    auto.reset()
    expect(auto.dirty.value).toBe(false)
    enabled.value = true
    await flush()
    vi.advanceTimersByTime(100)
    await flush()
    expect(save).not.toHaveBeenCalled()

    text.value = 'draft 2'
    await flush()
    vi.advanceTimersByTime(10)
    await flush()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('有沒存的變更時擋 beforeunload；卸載時把變更送出去', async () => {
    const text = ref('')
    const save = vi.fn()
    run(() => useAutosave(text, save, { debounce: 5000 }))
    const clean = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(clean)
    expect(clean.defaultPrevented).toBe(false)

    text.value = 'unsaved'
    await flush()
    const dirty = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(dirty)
    expect(dirty.defaultPrevented).toBe(true)

    scope!.stop()
    scope = null
    await flush()
    expect(save).toHaveBeenCalledWith('unsaved', expect.anything())
  })

  it('flush 立刻儲存並回傳結果；沒有變更回傳 true', async () => {
    const text = ref('')
    const save = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(undefined)
    const auto = run(() => useAutosave(text, save, { debounce: 5000, retries: 0 }))
    await expect(auto.flush()).resolves.toBe(true)
    expect(save).not.toHaveBeenCalled()
    text.value = 'a'
    await flush()
    await expect(auto.flush()).resolves.toBe(false)
    await expect(auto.flush()).resolves.toBe(true)
    expect(save).toHaveBeenCalledTimes(2)
  })
})
