/**
 * useSerialPort - 序列埠（Web Serial API）
 *
 * 電子秤、扭力扳手、量具、PLC、讀卡機常用 RS-232 / USB 虛擬序列埠，一行一筆資料。
 * 這裡處理：要求權限、開啟、逐行讀取、寫入、拔掉再插回自動重新開啟、記住上次授權的埠。
 *
 * const scale = useSerialPort({ baudRate: 9600, onLine: (line) => (weight.value = parseScaleReading(line)) })
 * <button @click="scale.connect()">連接電子秤</button>
 *
 * 注意：
 * - 只有 Chromium 系列（Chrome、Edge）的 https 或 localhost 頁面支援；`isSupported` 為 false 時請改用其他輸入方式
 * - `connect()` 會跳出選擇裝置的視窗，必須在使用者點擊時呼叫；之後授權會被記住，`remember` 讓下次開頁自動開啟
 */
import { getCurrentScope, onScopeDispose, readonly, ref, shallowRef, type Ref, type ShallowRef } from 'vue'

/** 與 Web Serial 的 SerialPort 相容的最小介面（測試、模擬裝置可自行實作） */
export interface SerialPortLike {
  readonly readable: ReadableStream<Uint8Array> | null
  readonly writable: WritableStream<Uint8Array> | null
  open(options: SerialOpenOptions): Promise<void>
  close(): Promise<void>
  getInfo?(): { usbVendorId?: number; usbProductId?: number }
}

export interface SerialOpenOptions {
  baudRate: number
  dataBits?: 7 | 8
  stopBits?: 1 | 2
  parity?: 'none' | 'even' | 'odd'
  flowControl?: 'none' | 'hardware'
  bufferSize?: number
}

export interface SerialPortFilter {
  usbVendorId?: number
  usbProductId?: number
}

/** 與 navigator.serial 相容的最小介面 */
export interface SerialLike {
  requestPort(options?: { filters?: SerialPortFilter[] }): Promise<SerialPortLike>
  getPorts(): Promise<SerialPortLike[]>
  addEventListener?(type: 'connect' | 'disconnect', listener: (event: Event) => void): void
  removeEventListener?(type: 'connect' | 'disconnect', listener: (event: Event) => void): void
}

export type SerialStatus = 'idle' | 'connecting' | 'open' | 'closed' | 'error'

export interface UseSerialPortOptions extends Partial<SerialOpenOptions> {
  /** 分行字元（預設 CR、LF 或 CRLF 都算一行結束） */
  delimiter?: string | RegExp
  /** 收到一行（不含分行字元、去掉前後空白、空行不送） */
  onLine?: (line: string) => void
  /** 收到原始資料（不分行，二進位協定用） */
  onData?: (chunk: Uint8Array) => void
  /** 選擇裝置視窗只列出這些 USB 裝置 */
  filters?: SerialPortFilter[]
  /** 開頁時自動開啟上次授權的埠（符合 filters 的第一個；預設 false） */
  remember?: boolean
  /** 裝置拔掉再插回時自動重新開啟（預設 true） */
  autoReconnect?: boolean
  /** 文字編碼（預設 utf-8；舊設備可能是 ascii / big5） */
  encoding?: string
  /** 替代 navigator.serial（測試、模擬裝置） */
  serial?: SerialLike | null
}

export interface UseSerialPortReturn {
  isSupported: boolean
  status: Readonly<Ref<SerialStatus>>
  error: Readonly<Ref<Error | null>>
  /** 最後一行 */
  lastLine: Readonly<Ref<string | null>>
  port: Readonly<ShallowRef<SerialPortLike | null>>
  /** 跳出選擇裝置視窗並開啟（需在使用者點擊時呼叫）；取消時回傳 false */
  connect: () => Promise<boolean>
  /** 開啟指定的埠（例如 getPorts() 取得的） */
  open: (port: SerialPortLike) => Promise<boolean>
  /** 關閉；不會自動重新開啟 */
  close: () => Promise<void>
  /** 寫入文字或位元組（例如送指令給秤要求重量） */
  write: (data: string | Uint8Array) => Promise<void>
}

/** 依分行字元切出完整的行，回傳 [完整的行, 剩下的不完整部分] */
export function splitSerialLines(buffer: string, delimiter: string | RegExp = /\r\n|\r|\n/): [string[], string] {
  const parts = buffer.split(delimiter)
  const rest = parts.pop() ?? ''
  return [parts, rest]
}

const matches = (port: SerialPortLike, filters?: SerialPortFilter[]): boolean => {
  if (!filters || !filters.length) return true
  const info = port.getInfo?.() ?? {}
  return filters.some(
    (f) =>
      (f.usbVendorId === undefined || f.usbVendorId === info.usbVendorId) &&
      (f.usbProductId === undefined || f.usbProductId === info.usbProductId),
  )
}

export function useSerialPort(options: UseSerialPortOptions = {}): UseSerialPortReturn {
  const serial: SerialLike | null =
    options.serial !== undefined
      ? options.serial
      : typeof navigator !== 'undefined' && 'serial' in navigator
        ? ((navigator as unknown as { serial: SerialLike }).serial ?? null)
        : null
  const isSupported = !!serial

  const status = ref<SerialStatus>('idle')
  const error = shallowRef<Error | null>(null)
  const lastLine = ref<string | null>(null)
  const port = shallowRef<SerialPortLike | null>(null)

  const openOptions = (): SerialOpenOptions => ({
    baudRate: options.baudRate ?? 9600,
    ...(options.dataBits ? { dataBits: options.dataBits } : {}),
    ...(options.stopBits ? { stopBits: options.stopBits } : {}),
    ...(options.parity ? { parity: options.parity } : {}),
    ...(options.flowControl ? { flowControl: options.flowControl } : {}),
    ...(options.bufferSize ? { bufferSize: options.bufferSize } : {}),
  })

  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
  let wantOpen = false
  let disposed = false

  const fail = (e: unknown): void => {
    error.value = e instanceof Error ? e : new Error(String(e))
    status.value = 'error'
  }

  async function readLoop(p: SerialPortLike): Promise<void> {
    const decoder = new TextDecoder(options.encoding ?? 'utf-8')
    let buffer = ''
    let stream = p.readable
    // 照 Web Serial 的建議寫法：可恢復的錯誤（例如框架錯誤）後 readable 會換成新的串流，繼續讀
    while (stream && wantOpen && port.value === p && !disposed) {
      reader = stream.getReader()
      let finished = false
      try {
        for (;;) {
          const { value, done } = await reader.read()
          if (done) {
            finished = true
            break
          }
          if (!value) continue
          options.onData?.(value)
          if (!options.onLine) continue
          buffer += decoder.decode(value, { stream: true })
          const [lines, rest] = splitSerialLines(buffer, options.delimiter)
          buffer = rest
          for (const raw of lines) {
            const line = raw.trim()
            if (!line) continue
            lastLine.value = line
            options.onLine(line)
          }
        }
      } catch (e) {
        // 同一個串流出錯 = 無法恢復；readable 變成 null = 裝置被拔掉
        if (wantOpen && port.value === p && p.readable === stream) {
          fail(e)
          finished = true
        }
      } finally {
        reader.releaseLock()
        reader = null
      }
      if (finished) break
      stream = p.readable
    }
    if (port.value === p && status.value === 'open') status.value = 'closed'
  }

  async function open(p: SerialPortLike): Promise<boolean> {
    if (!p) return false
    if (port.value && port.value !== p) await close()
    wantOpen = true
    port.value = p
    error.value = null
    status.value = 'connecting'
    try {
      await p.open(openOptions())
    } catch (e) {
      // 已經開啟的埠（例如另一個元件開的）會丟 InvalidStateError：當成已開啟
      if (!(e instanceof Error && e.name === 'InvalidStateError')) {
        fail(e)
        return false
      }
    }
    if (disposed) {
      await p.close().catch(() => undefined)
      return false
    }
    status.value = 'open'
    void readLoop(p)
    return true
  }

  async function connect(): Promise<boolean> {
    if (!serial) {
      fail(new Error('Web Serial is not supported'))
      return false
    }
    let picked: SerialPortLike
    try {
      picked = await serial.requestPort(options.filters?.length ? { filters: options.filters } : {})
    } catch (e) {
      // 使用者按取消：NotFoundError，不算錯誤
      if (e instanceof Error && e.name === 'NotFoundError') return false
      fail(e)
      return false
    }
    return open(picked)
  }

  async function close(): Promise<void> {
    wantOpen = false
    const p = port.value
    if (!p) return
    try {
      await reader?.cancel()
    } catch {
      /* 已經結束 */
    }
    try {
      await p.close()
    } catch {
      /* 已經關閉或被拔掉 */
    }
    status.value = 'closed'
  }

  async function write(data: string | Uint8Array): Promise<void> {
    const p = port.value
    if (!p || !p.writable || status.value !== 'open') throw new Error('Serial port is not open')
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
    const writer = p.writable.getWriter()
    try {
      await writer.write(bytes)
    } finally {
      writer.releaseLock()
    }
  }

  // 拔掉 / 插回
  const onDisconnect = (event: Event): void => {
    if (event.target === port.value || (event as unknown as { port?: unknown }).port === port.value) {
      if (status.value === 'open' || status.value === 'connecting') status.value = 'closed'
    }
  }
  const onConnect = (event: Event): void => {
    if (options.autoReconnect === false || !wantOpen) return
    const p = (event.target as unknown as SerialPortLike | null) ?? null
    if (p && p === port.value && status.value !== 'open') void open(p)
  }
  serial?.addEventListener?.('disconnect', onDisconnect)
  serial?.addEventListener?.('connect', onConnect)

  if (options.remember && serial) {
    void serial
      .getPorts()
      .then((ports) => {
        const p = ports.find((x) => matches(x, options.filters))
        if (p && !disposed && !port.value) return open(p)
        return undefined
      })
      .catch(() => undefined)
  }

  function dispose(): void {
    disposed = true
    serial?.removeEventListener?.('disconnect', onDisconnect)
    serial?.removeEventListener?.('connect', onConnect)
    void close()
  }
  if (getCurrentScope()) onScopeDispose(dispose)

  return {
    isSupported,
    status: readonly(status),
    error: readonly(error) as Readonly<Ref<Error | null>>,
    lastLine: readonly(lastLine),
    port: port as Readonly<ShallowRef<SerialPortLike | null>>,
    connect,
    open,
    close,
    write,
  }
}

// ---- 電子秤 ----

export interface ScaleReading {
  /** 重量（含正負號） */
  value: number
  /** 單位（g、kg、lb…）；沒有時為空字串 */
  unit: string
  /** 穩定（ST）/ 不穩定（US）；看不出來時為 null */
  stable: boolean | null
  /** 毛重 GS / 淨重 NT；看不出來時為 null */
  kind: 'gross' | 'net' | null
  /** 原始字串 */
  raw: string
}

/**
 * 解析常見電子秤的輸出行（A&D、Mettler、CAS 等大多是這幾種寫法）：
 *   'ST,GS,+0012.345 kg'  'US,NT,-  0.50kg'  '   123.4 g'  'S S     12.30 g'
 * 過載（OL）、看不到數字時回傳 null。
 */
export function parseScaleReading(line: string): ScaleReading | null {
  const raw = String(line ?? '')
  const text = raw.trim()
  if (!text || /\bOL\b/i.test(text)) return null
  const m = /([+-])?\s*(\d+(?:[.,]\d+)?)\s*([a-zA-Z]{1,3})?\s*$/.exec(text)
  if (!m) return null
  const value = Number(m[2].replace(',', '.')) * (m[1] === '-' ? -1 : 1)
  if (!Number.isFinite(value)) return null
  const head = text.slice(0, m.index).toUpperCase()
  let stable: boolean | null = null
  if (/\bST\b|^S\s+S\b/.test(head)) stable = true
  else if (/\bUS\b|^S\s+D\b/.test(head)) stable = false
  const kind = /\bNT\b|\bNET\b/.test(head) ? 'net' : /\bGS\b|\bGROSS\b/.test(head) ? 'gross' : null
  return { value: Object.is(value, -0) ? 0 : value, unit: m[3] ?? '', stable, kind, raw }
}

// ---- 模擬裝置 ----

export interface SimulatedSerialOptions {
  /** 每隔多久送出一行（毫秒，預設 500） */
  interval?: number
  /** 收到寫入的資料 */
  onWrite?: (text: string) => void
}

/**
 * 沒有實體設備時開發、測試、展示用：每隔 `interval` 呼叫 `next()` 取得一行送出（自動加 CRLF）。
 * const serial = createSimulatedSerial(() => `ST,GS,+${(1.2 + Math.random() / 100).toFixed(3)} kg`)
 * useSerialPort({ serial, onLine })
 */
export function createSimulatedSerial(next: () => string, options: SimulatedSerialOptions = {}): SerialLike {
  let device: SerialPortLike | null = null
  const makePort = (): SerialPortLike => {
    const encoder = new TextEncoder()
    let timer: ReturnType<typeof setInterval> | undefined
    let controller: ReadableStreamDefaultController<Uint8Array> | null = null
    const p: { -readonly [K in keyof SerialPortLike]: SerialPortLike[K] } = {
      readable: null,
      writable: null,
      async open() {
        if (p.readable) {
          const err = new Error('The port is already open.')
          err.name = 'InvalidStateError'
          throw err
        }
        p.readable = new ReadableStream<Uint8Array>({
          start(c) {
            controller = c
            timer = setInterval(() => c.enqueue(encoder.encode(`${next()}\r\n`)), Math.max(10, options.interval ?? 500))
          },
          cancel() {
            clearInterval(timer)
          },
        })
        p.writable = new WritableStream<Uint8Array>({
          write(chunk) {
            options.onWrite?.(new TextDecoder().decode(chunk))
          },
        })
      },
      async close() {
        clearInterval(timer)
        try {
          controller?.close()
        } catch {
          /* 已經被取消 */
        }
        controller = null
        p.readable = null
        p.writable = null
      },
      getInfo: () => ({}),
    }
    return p
  }
  return {
    async requestPort() {
      device ??= makePort()
      return device
    },
    async getPorts() {
      return device ? [device] : []
    },
  }
}
