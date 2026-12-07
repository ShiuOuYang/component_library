import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useEventSource, type UseEventSourceOptions } from '@/components/library/shared/useEventSource'

class FakeES {
  static instances: FakeES[] = []
  readyState = 0
  closed = false
  listeners = new Map<string, Set<(e: MessageEvent) => void>>()
  onopen: ((e: Event) => void) | null = null
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: Event) => void) | null = null
  constructor(
    public url: string,
    public init?: { withCredentials?: boolean },
  ) {
    FakeES.instances.push(this)
  }
  addEventListener(type: string, fn: (e: MessageEvent) => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type)!.add(fn)
  }
  removeEventListener(type: string, fn: (e: MessageEvent) => void) {
    this.listeners.get(type)?.delete(fn)
  }
  close() {
    this.closed = true
    this.readyState = 2
  }
  // ---- 模擬伺服器 ----
  serverOpen() {
    this.readyState = 1
    this.onopen?.(new Event('open'))
  }
  serverSend(data: string, name = 'message', id = '') {
    const ev = { data, lastEventId: id, type: name } as MessageEvent
    if (name === 'message') this.onmessage?.(ev)
    else this.listeners.get(name)?.forEach((fn) => fn(ev))
  }
  serverFail() {
    this.readyState = 2
    this.onerror?.(new Event('error'))
  }
}
const last = () => FakeES.instances[FakeES.instances.length - 1]

let scope: ReturnType<typeof effectScope> | null = null
function connect<T = unknown>(url: Parameters<typeof useEventSource>[0] = '/api/jobs/1/events', options: UseEventSourceOptions<T> = {}) {
  scope = effectScope()
  return scope.run(() => useEventSource<T>(url, { EventSource: FakeES, ...options }))!
}

beforeEach(() => {
  FakeES.instances = []
  vi.useFakeTimers()
})
afterEach(() => {
  scope?.stop()
  scope = null
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useEventSource', () => {
  it('連線、收 message（json）、具名事件、withCredentials', () => {
    const onMessage = vi.fn()
    const onEvent = vi.fn()
    const sse = connect<{ p: number }>('/e', { json: true, events: ['progress'], withCredentials: true, onMessage, onEvent })
    expect(sse.status.value).toBe('connecting')
    expect(last().init).toEqual({ withCredentials: true })
    last().serverOpen()
    expect(sse.status.value).toBe('open')
    last().serverSend('{"p":1}')
    expect(sse.data.value).toEqual({ p: 1 })
    expect(onMessage).toHaveBeenCalledWith({ p: 1 }, expect.anything())
    last().serverSend('{"p":40}', 'progress', '7')
    expect(sse.event.value).toBe('progress')
    expect(sse.lastEventId.value).toBe('7')
    expect(onEvent).toHaveBeenLastCalledWith('progress', { p: 40 }, expect.anything())
    expect(onMessage).toHaveBeenCalledTimes(1)
    last().serverSend('not json')
    expect(sse.data.value).toBe('not json')
  })

  it('錯誤時自己退避重連（1、2、4 秒），帶上最後的事件 id；連上後歸零', () => {
    const sse = connect('/e?job=1', { lastEventIdParam: 'lastEventId', reconnect: { delay: 1000, maxDelay: 4000 } })
    last().serverOpen()
    last().serverSend('a', 'message', '42')
    const first = last()
    first.serverFail()
    expect(first.closed).toBe(true)
    expect(sse.status.value).toBe('reconnecting')
    expect(sse.retries.value).toBe(1)
    vi.advanceTimersByTime(999)
    expect(FakeES.instances.length).toBe(1)
    vi.advanceTimersByTime(1)
    expect(last().url).toBe('/e?job=1&lastEventId=42')
    last().serverFail()
    vi.advanceTimersByTime(1999)
    expect(FakeES.instances.length).toBe(2)
    vi.advanceTimersByTime(1)
    expect(FakeES.instances.length).toBe(3)
    last().serverOpen()
    expect(sse.retries.value).toBe(0)
    expect(sse.status.value).toBe('open')
  })

  it('重連次數用完就關閉；reconnect() 立刻重連', () => {
    const sse = connect('/e', { reconnect: { retries: 1, delay: 10 } })
    last().serverFail()
    vi.advanceTimersByTime(10)
    last().serverFail()
    expect(sse.status.value).toBe('closed')
    sse.reconnect()
    expect(sse.status.value).toBe('connecting')
    expect(FakeES.instances.length).toBe(3)
  })

  it('on() 動態加事件（連著時馬上掛上，重連後也還在），回傳取消函式', () => {
    const sse = connect('/e')
    last().serverOpen()
    const fn = vi.fn()
    const off = sse.on('done', fn)
    last().serverSend('ok', 'done')
    expect(fn).toHaveBeenCalledWith('ok', expect.anything())
    last().serverFail()
    vi.advanceTimersByTime(1000)
    last().serverOpen()
    last().serverSend('again', 'done')
    expect(fn).toHaveBeenCalledTimes(2)
    off()
    last().serverSend('x', 'done')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('close() 不再重連；換 url 時換連線並清掉事件 id；null 不連', async () => {
    const url = ref<string | null>('/a')
    const sse = connect(url, { lastEventIdParam: 'since' })
    last().serverOpen()
    last().serverSend('x', 'message', '9')
    url.value = '/b'
    await nextTick()
    expect(last().url).toBe('/b')
    expect(FakeES.instances[0].closed).toBe(true)
    last().serverOpen()
    last().serverSend('y', 'message', '12')
    expect(sse.lastEventId.value).toBe('12')
    sse.close()
    expect(last().closed).toBe(true)
    vi.advanceTimersByTime(60_000)
    expect(FakeES.instances.length).toBe(2)
    expect(sse.status.value).toBe('closed')
    // 關閉中換網址再 open()：不帶舊的事件 id
    url.value = '/c'
    sse.open()
    expect(last().url).toBe('/c')
    sse.close()
    url.value = null
    sse.open()
    expect(sse.status.value).toBe('closed')
  })

  it('斷網暫停、恢復連線馬上連；scope 結束時關閉', () => {
    const sse = connect('/e')
    last().serverOpen()
    window.dispatchEvent(new Event('offline'))
    expect(sse.status.value).toBe('paused')
    expect(sse.pausedBy.value).toBe('offline')
    expect(last().closed).toBe(true)
    window.dispatchEvent(new Event('online'))
    expect(FakeES.instances.length).toBe(2)
    scope!.stop()
    scope = null
    expect(last().closed).toBe(true)
  })

  it('immediate: false 時不連，open() 才連', () => {
    const sse = connect('/e', { immediate: false })
    expect(FakeES.instances.length).toBe(0)
    sse.open()
    sse.open()
    expect(FakeES.instances.length).toBe(1)
  })
})
