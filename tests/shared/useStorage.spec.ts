import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useStorage, type StorageLike, type UseStorageOptions } from '@/components/library/shared/useStorage'

const scopes: ReturnType<typeof effectScope>[] = []
function run<T>(key: Parameters<typeof useStorage>[0], defaults: T, options?: UseStorageOptions<T>) {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(() => useStorage(key, defaults, options))!
}
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => {
  scopes.splice(0).forEach((s) => s.stop())
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useStorage', () => {
  it('沒存過用預設值且不寫入；改了才寫；回到預設值也照寫（使用者明確選的）', async () => {
    const { state, stored } = run('k', 'SMT-1')
    expect(state.value).toBe('SMT-1')
    expect(localStorage.getItem('k')).toBeNull()
    expect(stored.value).toBe(false)
    state.value = 'SMT-2'
    await nextTick()
    expect(localStorage.getItem('k')).toBe('SMT-2') // 字串原樣存
    expect(stored.value).toBe(true)
    state.value = 'SMT-1'
    await nextTick()
    expect(localStorage.getItem('k')).toBe('SMT-1')
  })

  it('依預設值推斷格式：數字、布林、Date、Map、Set、物件；格式不對時用預設值', async () => {
    localStorage.setItem('n', '42')
    localStorage.setItem('b', 'true')
    localStorage.setItem('d', '2026-12-01T00:00:00.000Z')
    localStorage.setItem('m', '[["a",1]]')
    localStorage.setItem('s', '["x","y"]')
    localStorage.setItem('o', '{"a":1}')
    localStorage.setItem('bad', 'abc')
    expect(run('n', 0).state.value).toBe(42)
    expect(run('b', false).state.value).toBe(true)
    expect(run('d', new Date(0)).state.value.toISOString()).toBe('2026-12-01T00:00:00.000Z')
    expect(run('m', new Map<string, number>()).state.value.get('a')).toBe(1)
    expect([...run('s', new Set<string>()).state.value]).toEqual(['x', 'y'])
    expect(run('o', {} as Record<string, number>).state.value).toEqual({ a: 1 })
    const onError = vi.fn()
    const bad = run('bad', 7, { onError })
    expect(bad.state.value).toBe(7)
    expect(bad.error.value?.type).toBe('read')
    expect(onError).toHaveBeenCalled()
    // 壞掉的資料不會因為讀取就被覆寫
    expect(localStorage.getItem('bad')).toBe('abc')

    const s = run('s2', new Set<string>())
    s.state.value.add('A')
    await nextTick()
    expect(localStorage.getItem('s2')).toBe('["A"]')
  })

  it('物件內部變更也寫入；預設值不會被改到', async () => {
    const defaults = { density: 'comfortable', pageSize: 20 }
    const { state, reset } = run('prefs', defaults)
    state.value.pageSize = 50
    await nextTick()
    expect(JSON.parse(localStorage.getItem('prefs')!)).toEqual({ density: 'comfortable', pageSize: 50 })
    expect(defaults.pageSize).toBe(20)
    reset()
    expect(state.value).toEqual({ density: 'comfortable', pageSize: 20 })
    expect(localStorage.getItem('prefs')).toBeNull()
    await nextTick()
    expect(localStorage.getItem('prefs')).toBeNull()
  })

  it('mergeDefaults 補上新欄位；validate 不合格用預設值', () => {
    localStorage.setItem('prefs', '{"pageSize":50}')
    expect(run('prefs', { density: 'compact', pageSize: 20 }, { mergeDefaults: true }).state.value).toEqual({ density: 'compact', pageSize: 50 })
    expect(run('prefs', { density: 'compact', pageSize: 20 }).state.value).toEqual({ pageSize: 50 })
    localStorage.setItem('list', '{"not":"array"}')
    expect(run('list', [] as string[], { validate: Array.isArray }).state.value).toEqual([])
  })

  it('version + migrate：舊資料轉新格式並寫回；沒有 migrate 就用預設值', async () => {
    localStorage.setItem('cols', '["a","b"]') // 沒有版本 = 第 0 版
    const migrate = vi.fn((data: unknown, from: number) => (from === 0 ? { order: data as string[], hidden: [] as string[] } : { order: [], hidden: [] }))
    const { state } = run('cols', { order: [] as string[], hidden: [] as string[] }, { version: 1, migrate })
    expect(migrate).toHaveBeenCalledWith(['a', 'b'], 0)
    expect(state.value).toEqual({ order: ['a', 'b'], hidden: [] })
    const env = JSON.parse(localStorage.getItem('cols')!)
    expect(env.v).toBe(1)
    expect(JSON.parse(env.d)).toEqual({ order: ['a', 'b'], hidden: [] })

    // 同版本直接讀
    migrate.mockClear()
    expect(run('cols', { order: [] as string[], hidden: [] as string[] }, { version: 1, migrate }).state.value.order).toEqual(['a', 'b'])
    expect(migrate).not.toHaveBeenCalled()

    // 升到第 2 版但沒有 migrate：用預設值
    expect(run('cols', { order: ['x'], hidden: [] as string[] }, { version: 2 }).state.value.order).toEqual(['x'])
  })

  it('ttl：過期就用預設值並刪除', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-07T08:00:00Z'))
    const a = run('draft', '', { ttl: 60_000 })
    a.state.value = '未送出的備註'
    await nextTick()
    expect(JSON.parse(localStorage.getItem('draft')!).e).toBe(Date.now() + 60_000)
    vi.setSystemTime(new Date('2026-12-07T08:00:30Z'))
    expect(run('draft', '', { ttl: 60_000 }).state.value).toBe('未送出的備註')
    vi.setSystemTime(new Date('2026-12-07T08:01:01Z'))
    expect(run('draft', '', { ttl: 60_000 }).state.value).toBe('')
    expect(localStorage.getItem('draft')).toBeNull()
  })

  it('其他分頁改了會同步過來，不會再寫回去；clear() 回到預設值', async () => {
    const { state } = run('line', 'SMT-1')
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    localStorage.setItem('line', 'SMT-3')
    setItem.mockClear()
    window.dispatchEvent(new StorageEvent('storage', { key: 'line', newValue: 'SMT-3', oldValue: null, storageArea: localStorage }))
    expect(state.value).toBe('SMT-3')
    await nextTick()
    expect(setItem).not.toHaveBeenCalled()
    // sessionStorage 的事件不相干
    window.dispatchEvent(new StorageEvent('storage', { key: 'line', newValue: 'X', storageArea: sessionStorage }))
    expect(state.value).toBe('SMT-3')
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }))
    expect(state.value).toBe('SMT-1')
  })

  it('同一頁兩個 useStorage 用同一個 key 會互相同步；reset 也會', async () => {
    const a = run('pageSize', 20)
    const b = run('pageSize', 20)
    a.state.value = 50
    await nextTick()
    expect(b.state.value).toBe(50)
    b.reset()
    expect(a.state.value).toBe(20)
    expect(localStorage.getItem('pageSize')).toBeNull()
  })

  it('debounce：延遲寫入，flush / 卸載時立刻寫；sessionStorage', async () => {
    vi.useFakeTimers()
    const { state, flush } = run('note', '', { storage: 'session', debounce: 500 })
    state.value = 'a'
    await nextTick()
    state.value = 'ab'
    await nextTick()
    expect(sessionStorage.getItem('note')).toBeNull()
    vi.advanceTimersByTime(500)
    expect(sessionStorage.getItem('note')).toBe('ab')
    state.value = 'abc'
    await nextTick()
    flush()
    expect(sessionStorage.getItem('note')).toBe('abc')
    state.value = 'abcd'
    await nextTick()
    scopes.splice(0).forEach((s) => s.stop())
    expect(sessionStorage.getItem('note')).toBe('abcd')
    expect(localStorage.getItem('note')).toBeNull()
  })

  it('空間滿了寫不進去：error = quota，值保留在畫面上', async () => {
    const onError = vi.fn()
    const { state, error, stored } = run('big', '', { onError })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    state.value = 'x'.repeat(10)
    await nextTick()
    expect(error.value?.type).toBe('quota')
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ type: 'quota' }))
    expect(state.value).toBe('x'.repeat(10))
    expect(stored.value).toBe(false)
  })

  it('key 是 ref：換 key 時先寫完舊的再讀新的', async () => {
    vi.useFakeTimers()
    localStorage.setItem('u:bob', '{"v":"B"}')
    const user = ref('alice')
    const { state } = run(() => `u:${user.value}`, { v: '' }, { debounce: 300 })
    state.value = { v: 'A' }
    await nextTick()
    user.value = 'bob'
    await nextTick()
    expect(localStorage.getItem('u:alice')).toBe('{"v":"A"}')
    expect(state.value).toEqual({ v: 'B' })
    vi.advanceTimersByTime(300)
    expect(localStorage.getItem('u:bob')).toBe('{"v":"B"}')
    state.value.v = 'B2'
    await nextTick()
    vi.advanceTimersByTime(300)
    expect(localStorage.getItem('u:bob')).toBe('{"v":"B2"}')
    expect(localStorage.getItem('u:alice')).toBe('{"v":"A"}')
  })

  it('自訂 storage 與 serializer；writeDefaults', () => {
    const mem = new Map<string, string>()
    const storage: StorageLike = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) }
    const { state } = run('ids', [1, 2], { storage, writeDefaults: true, serializer: { read: (raw) => raw.split(',').map(Number), write: (v) => v.join(',') } })
    expect(mem.get('ids')).toBe('1,2')
    expect(state.value).toEqual([1, 2])
  })

  it('localStorage 讀不到（停用儲存空間）：用預設值、不丟錯', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    const { state, error } = run('x', 5)
    expect(state.value).toBe(5)
    expect(error.value?.type).toBe('unavailable')
  })
})
