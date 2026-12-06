import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { useIdle, type UseIdleOptions } from '@/components/library/shared/useIdle'

/** 同步的假 BroadcastChannel：同名頻道互相收得到，自己收不到 */
class FakeChannel {
  static all: FakeChannel[] = []
  listeners: ((e: { data: unknown }) => void)[] = []
  closed = false
  constructor(public name: string) {
    FakeChannel.all.push(this)
  }
  postMessage(data: unknown) {
    for (const c of FakeChannel.all) if (c !== this && !c.closed && c.name === this.name) c.listeners.forEach((l) => l({ data }))
  }
  addEventListener(_: string, l: (e: { data: unknown }) => void) {
    this.listeners.push(l)
  }
  removeEventListener() {}
  close() {
    this.closed = true
  }
}

const scopes: ReturnType<typeof effectScope>[] = []
function run(options: UseIdleOptions = {}) {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(() => useIdle({ timeout: 10_000, sync: false, ...options }))!
}
const move = () => window.dispatchEvent(new MouseEvent('mousemove'))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-06T08:00:00Z'))
  FakeChannel.all = []
})
afterEach(() => {
  scopes.splice(0).forEach((s) => s.stop())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useIdle', () => {
  it('timeout 內沒有動作變 idle，一動就恢復', async () => {
    const { idle } = run()
    expect(idle.value).toBe(false)
    vi.advanceTimersByTime(9_999)
    expect(idle.value).toBe(false)
    vi.advanceTimersByTime(1)
    expect(idle.value).toBe(true)
    move()
    await nextTick()
    expect(idle.value).toBe(false)
  })

  it('活動會往後延；節流期間的多次活動只記一次', () => {
    const { idle, lastActive } = run({ throttle: 1000 })
    const t0 = lastActive.value
    vi.advanceTimersByTime(500)
    move() // 節流中：不記
    expect(lastActive.value).toBe(t0)
    vi.advanceTimersByTime(600)
    move()
    expect(lastActive.value).toBe(t0 + 1100)
    vi.advanceTimersByTime(9_999)
    expect(idle.value).toBe(false)
    vi.advanceTimersByTime(1)
    expect(idle.value).toBe(true)
  })

  it('鍵盤、觸控、滾輪都算；自訂 events', () => {
    const a = run()
    vi.advanceTimersByTime(10_000)
    window.dispatchEvent(new KeyboardEvent('keydown'))
    expect(a.idle.value).toBe(false)
    const b = run({ events: ['keydown'] })
    vi.advanceTimersByTime(10_000)
    move()
    expect(b.idle.value).toBe(true)
  })

  it('pause 時本分頁的活動不算，resume 後恢復', () => {
    const { idle, pause, resume, paused } = run()
    pause()
    expect(paused.value).toBe(true)
    vi.advanceTimersByTime(10_000)
    move()
    expect(idle.value).toBe(true)
    resume()
    move()
    expect(idle.value).toBe(false)
  })

  it('reset、stop、immediate: false', () => {
    const a = run({ immediate: false })
    vi.advanceTimersByTime(20_000)
    expect(a.idle.value).toBe(false) // 還沒開始
    a.start()
    vi.advanceTimersByTime(10_000)
    expect(a.idle.value).toBe(true)
    a.reset()
    expect(a.idle.value).toBe(false)
    a.stop()
    vi.advanceTimersByTime(60_000)
    expect(a.idle.value).toBe(false)
    move()
    expect(a.lastActive.value).toBe(Date.now() - 60_000)
  })

  it('跨分頁：一個分頁有活動，另一個分頁也延後；不同名稱互不影響', () => {
    vi.stubGlobal('BroadcastChannel', FakeChannel)
    const tabA = run({ sync: 'app' })
    const tabB = run({ sync: 'app' })
    const other = run({ sync: 'other' })
    vi.advanceTimersByTime(9_000)
    tabA.reset() // A 有活動 → 廣播
    vi.advanceTimersByTime(1_000)
    expect(tabB.idle.value).toBe(false)
    expect(other.idle.value).toBe(true)
    vi.advanceTimersByTime(9_000)
    expect(tabA.idle.value).toBe(true)
    expect(tabB.idle.value).toBe(true)
    tabB.reset() // B 回來操作 → A 也恢復
    expect(tabA.idle.value).toBe(false)
  })

  it('暫停中仍接受其他分頁的活動', () => {
    vi.stubGlobal('BroadcastChannel', FakeChannel)
    const tabA = run({ sync: 'app' })
    const tabB = run({ sync: 'app' })
    vi.advanceTimersByTime(10_000)
    tabA.pause()
    expect(tabA.idle.value).toBe(true)
    tabB.reset()
    expect(tabA.idle.value).toBe(false)
  })

  it('沒有 BroadcastChannel 時退回 storage 事件', () => {
    vi.stubGlobal('BroadcastChannel', undefined)
    const tab = run({ sync: 'app' })
    vi.advanceTimersByTime(10_000)
    expect(tab.idle.value).toBe(true)
    expect(localStorage.getItem('chpt-idle:app')).not.toBeNull()
    window.dispatchEvent(new StorageEvent('storage', { key: 'chpt-idle:app', newValue: String(Date.now()) }))
    expect(tab.idle.value).toBe(false)
    window.dispatchEvent(new StorageEvent('storage', { key: 'chpt-idle:else', newValue: String(Date.now() + 5000) }))
    expect(tab.lastActive.value).toBe(Date.now())
  })

  it('切回前景時立刻重算，但切回前景本身不算活動', () => {
    const { idle } = run()
    // 模擬背景分頁計時器被延後：時間過了但計時器沒跑
    vi.setSystemTime(Date.now() + 30_000)
    expect(idle.value).toBe(false)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(idle.value).toBe(true)
  })

  it('離開 effect scope 時自動停止', () => {
    const scope = effectScope()
    const api = scope.run(() => useIdle({ timeout: 1000, sync: false }))!
    scope.stop()
    vi.advanceTimersByTime(5000)
    expect(api.idle.value).toBe(false)
  })
})
