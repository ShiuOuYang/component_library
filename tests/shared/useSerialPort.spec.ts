import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import {
  createSimulatedSerial,
  parseScaleReading,
  splitSerialLines,
  useSerialPort,
  type SerialLike,
  type SerialPortLike,
} from '@/components/library'

/** 可以手動送資料、拔插的假序列埠 */
function fakePort(info: { usbVendorId?: number; usbProductId?: number } = {}) {
  let controller: ReadableStreamDefaultController<Uint8Array> | null = null
  const written: string[] = []
  const port = {
    readable: null as ReadableStream<Uint8Array> | null,
    writable: null as WritableStream<Uint8Array> | null,
    open: vi.fn(async () => {
      port.readable = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) })
      port.writable = new WritableStream<Uint8Array>({ write: (chunk) => void written.push(new TextDecoder().decode(chunk)) })
    }),
    close: vi.fn(async () => {
      port.readable = null
      port.writable = null
    }),
    getInfo: () => info,
  }
  return {
    port: port as SerialPortLike & typeof port,
    written,
    send: (text: string) => controller?.enqueue(new TextEncoder().encode(text)),
    /** 拔掉：串流出錯、readable 變成 null */
    unplug: () => {
      const c = controller
      port.readable = null
      port.writable = null
      c?.error(new Error('device lost'))
    },
  }
}

function fakeSerial(ports: SerialPortLike[], picked?: SerialPortLike | Error) {
  const listeners: Record<string, ((e: Event) => void)[]> = { connect: [], disconnect: [] }
  const serial: SerialLike & { fire: (type: string, target: SerialPortLike) => void } = {
    requestPort: vi.fn(async () => {
      if (picked instanceof Error) throw picked
      return picked ?? ports[0]
    }),
    getPorts: vi.fn(async () => ports),
    addEventListener: (type, fn) => void listeners[type].push(fn),
    removeEventListener: (type, fn) => void (listeners[type] = listeners[type].filter((f) => f !== fn)),
    fire: (type, target) => listeners[type].forEach((fn) => fn({ target } as unknown as Event)),
  }
  return serial
}

const flush = async (n = 6) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0))
}

describe('splitSerialLines', () => {
  it('splits on CR, LF and CRLF and keeps the unfinished rest', () => {
    expect(splitSerialLines('a\r\nb\nc\rd')).toEqual([['a', 'b', 'c'], 'd'])
    expect(splitSerialLines('abc')).toEqual([[], 'abc'])
    expect(splitSerialLines('x;y;', ';')).toEqual([['x', 'y'], ''])
  })
})

describe('parseScaleReading', () => {
  it('reads common scale formats', () => {
    expect(parseScaleReading('ST,GS,+0012.345 kg')).toEqual({ value: 12.345, unit: 'kg', stable: true, kind: 'gross', raw: 'ST,GS,+0012.345 kg' })
    expect(parseScaleReading('US,NT,-  0.50kg')).toMatchObject({ value: -0.5, unit: 'kg', stable: false, kind: 'net' })
    expect(parseScaleReading('   123.4 g')).toMatchObject({ value: 123.4, unit: 'g', stable: null, kind: null })
    expect(parseScaleReading('S S     12.30 g')).toMatchObject({ value: 12.3, stable: true })
    expect(parseScaleReading('S D     12,30 g')).toMatchObject({ value: 12.3, stable: false })
    expect(parseScaleReading('-0.000 kg')).toMatchObject({ value: 0 })
  })

  it('returns null for overload and lines without a number', () => {
    expect(parseScaleReading('ST,GS,  OL   kg')).toBeNull()
    expect(parseScaleReading('ERROR')).toBeNull()
    expect(parseScaleReading('')).toBeNull()
  })
})

describe('useSerialPort', () => {
  it('connects, splits lines across chunks and tracks the last line', async () => {
    const dev = fakePort()
    const serial = fakeSerial([dev.port])
    const lines: string[] = []
    const onData = vi.fn()
    const scope = effectScope()
    const s = scope.run(() => useSerialPort({ serial, baudRate: 2400, parity: 'even', onLine: (l) => lines.push(l), onData }))!

    expect(s.isSupported).toBe(true)
    expect(s.status.value).toBe('idle')
    expect(await s.connect()).toBe(true)
    expect(dev.port.open).toHaveBeenCalledWith({ baudRate: 2400, parity: 'even' })
    expect(s.status.value).toBe('open')

    dev.send('ST,GS,+001')
    dev.send('2.345 kg\r\n\r\nUS,GS,+0001.0')
    await flush()
    expect(lines).toEqual(['ST,GS,+0012.345 kg'])
    dev.send('00 kg\n')
    await flush()
    expect(lines).toEqual(['ST,GS,+0012.345 kg', 'US,GS,+0001.000 kg'])
    expect(s.lastLine.value).toBe('US,GS,+0001.000 kg')
    expect(onData).toHaveBeenCalledTimes(3)
    scope.stop()
  })

  it('treats a cancelled picker as no error', async () => {
    const cancelled = Object.assign(new Error('No port selected'), { name: 'NotFoundError' })
    const scope = effectScope()
    const s = scope.run(() => useSerialPort({ serial: fakeSerial([], cancelled) }))!
    expect(await s.connect()).toBe(false)
    expect(s.status.value).toBe('idle')
    expect(s.error.value).toBeNull()
    scope.stop()
  })

  it('reports an error when the port cannot be opened', async () => {
    const dev = fakePort()
    dev.port.open.mockRejectedValueOnce(Object.assign(new Error('Failed to open serial port.'), { name: 'NetworkError' }))
    const scope = effectScope()
    const s = scope.run(() => useSerialPort({ serial: fakeSerial([dev.port]) }))!
    expect(await s.connect()).toBe(false)
    expect(s.status.value).toBe('error')
    expect(s.error.value?.message).toContain('Failed to open')
    scope.stop()
  })

  it('is unsupported without navigator.serial', async () => {
    const s = useSerialPort({ serial: null })
    expect(s.isSupported).toBe(false)
    expect(await s.connect()).toBe(false)
    expect(s.status.value).toBe('error')
  })

  it('writes text and bytes only while open, and closes', async () => {
    const dev = fakePort()
    const scope = effectScope()
    const s = scope.run(() => useSerialPort({ serial: fakeSerial([dev.port]) }))!
    await expect(s.write('Z\r\n')).rejects.toThrow('not open')
    await s.connect()
    await s.write('Z\r\n')
    await s.write(new Uint8Array([80, 13, 10]))
    expect(dev.written).toEqual(['Z\r\n', 'P\r\n'])
    await s.close()
    expect(dev.port.close).toHaveBeenCalled()
    expect(s.status.value).toBe('closed')
    await expect(s.write('Z')).rejects.toThrow('not open')
    scope.stop()
  })

  it('opens the remembered port that matches the filters', async () => {
    const other = fakePort({ usbVendorId: 1 })
    const scale = fakePort({ usbVendorId: 0x0403, usbProductId: 0x6001 })
    const serial = fakeSerial([other.port, scale.port])
    const scope = effectScope()
    const s = scope.run(() => useSerialPort({ serial, remember: true, filters: [{ usbVendorId: 0x0403 }] }))!
    await flush()
    expect(s.port.value).toBe(scale.port)
    expect(s.status.value).toBe('open')
    expect(other.port.open).not.toHaveBeenCalled()
    scope.stop()
  })

  it('marks the port closed when unplugged and reopens it when plugged back in', async () => {
    const dev = fakePort()
    const serial = fakeSerial([dev.port])
    const lines: string[] = []
    const scope = effectScope()
    const s = scope.run(() => useSerialPort({ serial, onLine: (l) => lines.push(l) }))!
    await s.connect()

    dev.unplug()
    serial.fire('disconnect', dev.port)
    await flush()
    expect(s.status.value).toBe('closed')
    expect(s.error.value).toBeNull()

    serial.fire('connect', dev.port)
    await flush()
    expect(dev.port.open).toHaveBeenCalledTimes(2)
    expect(s.status.value).toBe('open')
    dev.send('again\n')
    await flush()
    expect(lines).toEqual(['again'])
    scope.stop()
  })

  it('does not reopen after close() or with autoReconnect off', async () => {
    const dev = fakePort()
    const serial = fakeSerial([dev.port])
    const scope = effectScope()
    const s = scope.run(() => useSerialPort({ serial, autoReconnect: false }))!
    await s.connect()
    dev.unplug()
    serial.fire('disconnect', dev.port)
    serial.fire('connect', dev.port)
    await flush()
    expect(dev.port.open).toHaveBeenCalledTimes(1)
    expect(s.status.value).toBe('closed')
    scope.stop()
  })

  it('closes the port when the scope is disposed', async () => {
    const dev = fakePort()
    const scope = effectScope()
    const s = scope.run(() => useSerialPort({ serial: fakeSerial([dev.port]) }))!
    await s.connect()
    scope.stop()
    await flush()
    expect(dev.port.close).toHaveBeenCalled()
    expect(s.status.value).toBe('closed')
  })
})

describe('createSimulatedSerial', () => {
  it('streams lines from next() and passes writes to onWrite', async () => {
    let n = 0
    const onWrite = vi.fn()
    const serial = createSimulatedSerial(() => `ST,GS,+${(++n).toFixed(3)} kg`, { interval: 10, onWrite })
    const readings: number[] = []
    const scope = effectScope()
    const s = scope.run(() =>
      useSerialPort({ serial, onLine: (l) => void readings.push(parseScaleReading(l)?.value ?? NaN) }),
    )!
    expect(await serial.getPorts()).toEqual([])
    await s.connect()
    expect(await serial.getPorts()).toHaveLength(1)
    await vi.waitFor(() => expect(readings.length).toBeGreaterThanOrEqual(3))
    expect(readings.slice(0, 3)).toEqual([1, 2, 3])
    await s.write('Z\r\n')
    expect(onWrite).toHaveBeenCalledWith('Z\r\n')
    await s.close()
    const count = readings.length
    await new Promise((r) => setTimeout(r, 40))
    await nextTick()
    expect(readings.length).toBe(count)
    expect(s.status.value).toBe('closed')
    scope.stop()
  })
})
