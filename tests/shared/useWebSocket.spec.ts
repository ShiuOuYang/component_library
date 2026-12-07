import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useWebSocket, type UseWebSocketOptions } from '@/components/library/shared/useWebSocket'

class FakeSocket {
  static instances: FakeSocket[] = []
  readyState = 0
  sent: unknown[] = []
  closedWith: { code?: number; reason?: string } | null = null
  onopen: ((e: Event) => void) | null = null
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: Event) => void) | null = null
  onclose: ((e: CloseEvent) => void) | null = null
  constructor(
    public url: string,
    public protocols?: string | string[],
  ) {
    FakeSocket.instances.push(this)
  }
  send(d: unknown) {
    if (this.readyState !== 1) throw new Error('not open')
    this.sent.push(d)
  }
  close(code?: number, reason?: string) {
    this.closedWith = { code, reason }
    this.readyState = 3
  }
  // ---- 模擬伺服器 ----
  serverOpen() {
    this.readyState = 1
    this.onopen?.(new Event('open'))
  }
  serverMessage(data: unknown) {
    this.onmessage?.({ data } as MessageEvent)
  }
  serverClose(code = 1006) {
    this.readyState = 3
    this.onclose?.({ code } as CloseEvent)
  }
}
const last = () => FakeSocket.instances.at(-1)!

let scope: ReturnType<typeof effectScope> | null = null
function run<T>(fn: () => T): T {
  scope = effectScope()
  return scope.run(fn)!
}
function connect<T = unknown>(url: Parameters<typeof useWebSocket>[0] = 'wss://mes.test/live', options: UseWebSocketOptions<T> = {}) {
  return run(() => useWebSocket<T>(url, { WebSocket: FakeSocket as unknown as typeof WebSocket, ...options }))
}

beforeEach(() => {
  FakeSocket.instances = []
  vi.useFakeTimers()
})
afterEach(() => {
  scope?.stop()
  scope = null
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useWebSocket', () => {
  it('建立時連線；json 解析訊息；物件自動 stringify', () => {
    const onMessage = vi.fn()
    const ws = connect<{ machine: string; state: string }>('wss://mes.test/live', { json: true, onMessage, protocols: 'v1' })
    expect(ws.status.value).toBe('connecting')
    expect(last().url).toBe('wss://mes.test/live')
    expect(last().protocols).toBe('v1')
    last().serverOpen()
    expect(ws.status.value).toBe('open')
    last().serverMessage('{"machine":"SMT-01","state":"run"}')
    expect(ws.data.value).toEqual({ machine: 'SMT-01', state: 'run' })
    expect(onMessage).toHaveBeenCalledWith({ machine: 'SMT-01', state: 'run' }, expect.anything())
    last().serverMessage('not json')
    expect(ws.data.value).toBe('not json')
    expect(ws.send({ type: 'subscribe' })).toBe(true)
    expect(ws.send('raw')).toBe(true)
    expect(last().sent).toEqual(['{"type":"subscribe"}', 'raw'])
    // ws 是原本的物件，不是 proxy
    expect(ws.ws.value).toBe(last())
  })

  it('連上之前 send 的訊息先暫存，連上後依序送出', () => {
    const ws = connect()
    expect(ws.send({ a: 1 })).toBe(false)
    expect(ws.send('b')).toBe(false)
    last().serverOpen()
    expect(last().sent).toEqual(['{"a":1}', 'b'])
  })

  it('斷線自動重連：1 秒、2 秒…，連上後歸零', () => {
    const ws = connect()
    last().serverOpen()
    last().serverClose()
    expect(ws.status.value).toBe('reconnecting')
    expect(ws.retries.value).toBe(1)
    expect(ws.nextRetryAt.value).toBe(Date.now() + 1000)
    vi.advanceTimersByTime(1000)
    expect(FakeSocket.instances).toHaveLength(2)
    expect(ws.status.value).toBe('reconnecting')
    last().serverClose()
    vi.advanceTimersByTime(1999)
    expect(FakeSocket.instances).toHaveLength(2)
    vi.advanceTimersByTime(1)
    expect(FakeSocket.instances).toHaveLength(3)
    last().serverOpen()
    expect(ws.status.value).toBe('open')
    expect(ws.retries.value).toBe(0)
    expect(ws.nextRetryAt.value).toBeNull()
  })

  it('重連次數用完就停在 closed；reconnect: false 不重連', () => {
    const ws = connect('wss://x', { reconnect: { retries: 2, delay: 100 } })
    last().serverClose()
    vi.advanceTimersByTime(100)
    last().serverClose()
    vi.advanceTimersByTime(200)
    last().serverClose()
    expect(ws.status.value).toBe('closed')
    vi.advanceTimersByTime(10_000)
    expect(FakeSocket.instances).toHaveLength(3)

    const once = connect('wss://y', { reconnect: false })
    last().serverOpen()
    last().serverClose()
    expect(once.status.value).toBe('closed')
  })

  it('close()：不再重連、清掉暫存，舊 socket 晚到的事件不影響', () => {
    const onMessage = vi.fn()
    const ws = connect('wss://x', { onMessage })
    const sock = last()
    ws.send('queued')
    ws.close(1000, 'bye')
    expect(sock.closedWith).toEqual({ code: 1000, reason: 'bye' })
    expect(ws.status.value).toBe('closed')
    sock.serverMessage('late')
    expect(onMessage).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.instances).toHaveLength(1)
    ws.open()
    last().serverOpen()
    expect(last().sent).toEqual([])
    // reconnect()：立刻換新連線
    ws.reconnect()
    expect(FakeSocket.instances).toHaveLength(3)
  })

  it('心跳：定時送 ping；pong 不當成訊息；等不到回應就換新連線', () => {
    const onMessage = vi.fn()
    const ws = connect('wss://x', { heartbeat: { interval: 1000, pongTimeout: 500 }, onMessage })
    const first = last()
    first.serverOpen()
    vi.advanceTimersByTime(1000)
    expect(first.sent).toEqual(['ping'])
    first.serverMessage('pong')
    expect(onMessage).not.toHaveBeenCalled()
    expect(ws.data.value).toBeNull()
    vi.advanceTimersByTime(500)
    expect(ws.status.value).toBe('open')
    vi.advanceTimersByTime(1000) // 第二次 ping，沒有回應
    vi.advanceTimersByTime(500)
    expect(first.closedWith).toEqual({ code: 4000, reason: 'heartbeat timeout' })
    expect(ws.status.value).toBe('reconnecting')
    vi.advanceTimersByTime(1000)
    expect(FakeSocket.instances).toHaveLength(2)
  })

  it('斷網時暫停（不累計重試），恢復連線馬上重連', () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    const ws = connect()
    const sock = last()
    sock.serverOpen()
    online.mockReturnValue(false)
    window.dispatchEvent(new Event('offline'))
    expect(ws.status.value).toBe('paused')
    expect(ws.pausedBy.value).toBe('offline')
    expect(sock.closedWith).not.toBeNull()
    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.instances).toHaveLength(1)
    online.mockReturnValue(true)
    window.dispatchEvent(new Event('online'))
    expect(FakeSocket.instances).toHaveLength(2)
    expect(ws.status.value).toBe('connecting')
    expect(ws.pausedBy.value).toBeNull()
  })

  it('closeWhenHidden：背景超過指定時間才斷，回前景再連', () => {
    let state: DocumentVisibilityState = 'visible'
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => state)
    const ws = connect('wss://x', { closeWhenHidden: 5000 })
    last().serverOpen()
    state = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(4999)
    expect(ws.status.value).toBe('open')
    vi.advanceTimersByTime(1)
    expect(ws.status.value).toBe('paused')
    expect(ws.pausedBy.value).toBe('hidden')
    state = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    expect(FakeSocket.instances).toHaveLength(2)
    expect(ws.status.value).toBe('connecting')
  })

  it('url 是 ref：改變時換連線；null 時不連', async () => {
    const line = ref<string | null>('SMT')
    const ws = connect(() => (line.value ? `wss://mes.test/${line.value}` : null))
    const first = last()
    line.value = 'DIP'
    await nextTick()
    expect(first.closedWith).not.toBeNull()
    expect(last().url).toBe('wss://mes.test/DIP')
    line.value = null
    await nextTick()
    expect(ws.status.value).toBe('closed')
    expect(FakeSocket.instances).toHaveLength(2)
    line.value = 'SMT'
    await nextTick()
    expect(last().url).toBe('wss://mes.test/SMT')
  })

  it('immediate: false 等 open()；scope 結束時關閉並清掉計時器', () => {
    const ws = connect('wss://x', { immediate: false })
    expect(FakeSocket.instances).toHaveLength(0)
    expect(ws.status.value).toBe('closed')
    ws.open()
    ws.open()
    expect(FakeSocket.instances).toHaveLength(1)
    last().serverClose()
    expect(ws.status.value).toBe('reconnecting')
    scope!.stop()
    scope = null
    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.instances).toHaveLength(1)
    expect(ws.status.value).toBe('closed')
  })
})
