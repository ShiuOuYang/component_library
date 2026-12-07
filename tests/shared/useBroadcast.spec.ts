import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { tabId, useBroadcast, useTabLeader, type BroadcastChannelLike, type LockManagerLike } from '@/components/library/shared/useBroadcast'

/** 像真的 BroadcastChannel：送給同名的「其他」實例 */
class FakeChannel implements BroadcastChannelLike {
  static all: FakeChannel[] = []
  listeners = new Set<(e: MessageEvent) => void>()
  closed = false
  sent: unknown[] = []
  constructor(public name: string) {
    FakeChannel.all.push(this)
  }
  postMessage(message: unknown) {
    this.sent.push(message)
    for (const c of FakeChannel.all) if (c !== this && c.name === this.name && !c.closed) c.listeners.forEach((fn) => fn({ data: message } as MessageEvent))
  }
  addEventListener(_: 'message', fn: (e: MessageEvent) => void) {
    this.listeners.add(fn)
  }
  removeEventListener(_: 'message', fn: (e: MessageEvent) => void) {
    this.listeners.delete(fn)
  }
  close() {
    this.closed = true
  }
  /** 模擬另一個分頁送來的訊息 */
  static fromOtherTab(name: string, data: unknown, from = 'other-tab') {
    for (const c of FakeChannel.all) if (c.name === name && !c.closed) c.listeners.forEach((fn) => fn({ data: { chpt: 1, from, at: 123, data } } as MessageEvent))
  }
}

const scopes: ReturnType<typeof effectScope>[] = []
function inScope<T>(fn: () => T): T {
  const s = effectScope()
  scopes.push(s)
  return s.run(fn)!
}
afterEach(() => {
  scopes.splice(0).forEach((s) => s.stop())
  FakeChannel.all = []
  localStorage.clear()
})

describe('useBroadcast', () => {
  it('收其他分頁的訊息：data / meta / onMessage / on()；自己送的不收；不是我們格式的忽略', () => {
    const onMessage = vi.fn()
    const extra = vi.fn()
    const bc = inScope(() => useBroadcast<{ type: string }>('auth', { BroadcastChannel: FakeChannel, onMessage }))
    const off = bc.on(extra)
    expect(bc.supported).toBe(true)
    FakeChannel.fromOtherTab('chpt:broadcast:auth', { type: 'logout' })
    expect(bc.data.value).toEqual({ type: 'logout' })
    expect(bc.meta.value).toEqual({ from: 'other-tab', at: 123 })
    expect(onMessage).toHaveBeenCalledWith({ type: 'logout' }, { from: 'other-tab', at: 123 })
    expect(extra).toHaveBeenCalledTimes(1)
    off()
    FakeChannel.fromOtherTab('chpt:broadcast:auth', { type: 'x' }, tabId)
    FakeChannel.all[0].listeners.forEach((fn) => fn({ data: 'random' } as MessageEvent))
    FakeChannel.fromOtherTab('chpt:broadcast:auth', { type: 'y' })
    expect(onMessage).toHaveBeenCalledTimes(2)
    expect(extra).toHaveBeenCalledTimes(1)
  })

  it('post 送出帶來源與時間的訊息；只有同名頻道收到；close 後不再收送', () => {
    const a = inScope(() => useBroadcast('orders', { BroadcastChannel: FakeChannel }))
    const other = inScope(() => useBroadcast('alarms', { BroadcastChannel: FakeChannel }))
    a.post({ id: 'WO-1' })
    const [env] = FakeChannel.all[0].sent as { chpt: number; from: string; at: number; data: unknown }[]
    expect(env).toMatchObject({ chpt: 1, from: tabId, data: { id: 'WO-1' } })
    expect(typeof env.at).toBe('number')
    expect(other.data.value).toBeNull()
    a.close()
    expect(FakeChannel.all[0].closed).toBe(true)
    a.post('after')
    expect(FakeChannel.all[0].sent.length).toBe(1)
  })

  it('沒有 BroadcastChannel 時用 localStorage：寫入後立刻移除，收 storage 事件', () => {
    const onMessage = vi.fn()
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const bc = inScope(() => useBroadcast('sync', { BroadcastChannel: null, onMessage }))
    expect(bc.supported).toBe(true)
    bc.post({ n: 1 })
    expect(setItem).toHaveBeenCalledWith('chpt:broadcast:sync', expect.stringContaining('"n":1'))
    expect(localStorage.getItem('chpt:broadcast:sync')).toBeNull()
    window.dispatchEvent(new StorageEvent('storage', { key: 'chpt:broadcast:sync', newValue: JSON.stringify({ chpt: 1, from: 'b', at: 5, data: { n: 2 } }) }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'chpt:broadcast:sync', newValue: '{bad json' }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: JSON.stringify({ chpt: 1, from: 'b', at: 5, data: 0 }) }))
    expect(onMessage).toHaveBeenCalledTimes(1)
    expect(bc.data.value).toEqual({ n: 2 })
    setItem.mockRestore()
  })

  it('scope 結束時關閉頻道', () => {
    inScope(() => useBroadcast('x', { BroadcastChannel: FakeChannel }))
    scopes.splice(0).forEach((s) => s.stop())
    expect(FakeChannel.all[0].closed).toBe(true)
  })
})

/** 像 Web Locks：同名一次只給一個，釋放後交給排隊的下一個；signal abort 取消排隊 */
function fakeLocks(): LockManagerLike {
  const held = new Map<string, boolean>()
  const queue = new Map<string, { cb: () => Promise<unknown>; signal?: AbortSignal; reject: (e: unknown) => void; resolve: (v: unknown) => void }[]>()
  function grant(name: string) {
    if (held.get(name)) return
    const q = queue.get(name) ?? []
    const next = q.shift()
    if (!next) return
    held.set(name, true)
    next.cb().then((v) => {
      held.set(name, false)
      next.resolve(v)
      grant(name)
    })
  }
  return {
    request(name, options, cb) {
      return new Promise((resolve, reject) => {
        const entry = { cb: () => cb({}), signal: options.signal, resolve, reject }
        if (!queue.has(name)) queue.set(name, [])
        queue.get(name)!.push(entry)
        options.signal?.addEventListener('abort', () => {
          const q = queue.get(name)!
          const i = q.indexOf(entry)
          if (i >= 0) {
            q.splice(i, 1)
            reject(new DOMException('aborted', 'AbortError'))
          }
        })
        grant(name)
      })
    },
  }
}

describe('useTabLeader', () => {
  it('只有一個分頁負責；負責的 release 後交給排隊的下一個；排隊中的 release 不會變成負責', async () => {
    const locks = fakeLocks()
    const onChangeA = vi.fn()
    const a = inScope(() => useTabLeader('alarm', { locks, onChange: onChangeA }))
    const b = inScope(() => useTabLeader('alarm', { locks }))
    const c = inScope(() => useTabLeader('alarm', { locks }))
    await nextTick()
    expect([a.isLeader.value, b.isLeader.value, c.isLeader.value]).toEqual([true, false, false])
    expect(a.supported).toBe(true)
    expect(onChangeA).toHaveBeenCalledWith(true)
    b.release()
    a.release()
    expect(a.isLeader.value).toBe(false)
    expect(onChangeA).toHaveBeenLastCalledWith(false)
    await Promise.resolve()
    await Promise.resolve()
    await nextTick()
    expect([b.isLeader.value, c.isLeader.value]).toEqual([false, true])
  })

  it('不支援 Web Locks 時每個分頁都是負責的', () => {
    const t = inScope(() => useTabLeader('poll', { locks: null }))
    expect(t.supported).toBe(false)
    expect(t.isLeader.value).toBe(true)
    t.release()
    expect(t.isLeader.value).toBe(true)
  })
})
