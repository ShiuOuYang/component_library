import { describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import {
  createSimulatedNfcReader,
  decodeNfcRecord,
  isNfcSupported,
  nfcSerialToDecimal,
  normalizeNfcSerial,
  toNfcResult,
  useNfcReader,
  type NfcReadResult,
} from '@/components/library/shared/useNfcReader'

const view = (text: string): DataView => new DataView(new TextEncoder().encode(text).buffer)

describe('useNfcReader helpers', () => {
  it('normalizes serial numbers and converts to decimal', () => {
    expect(normalizeNfcSerial('04:a2:3b-4c 5d')).toBe('04A23B4C5D')
    expect(normalizeNfcSerial('')).toBe('')
    expect(nfcSerialToDecimal('')).toBe('')
    expect(nfcSerialToDecimal('00:00:01:00')).toBe('256')
    expect(nfcSerialToDecimal('00:00:01:00', { reverse: true })).toBe('65536')
    expect(nfcSerialToDecimal('01:02:03:04:05:06:07', { bytes: 4 })).toBe(String(0x01020304))
    expect(nfcSerialToDecimal('04:a2:3b:4c:5d:6e:80', { bytes: 4, reverse: true })).toBe(String(0x4c3ba204))
    expect(isNfcSupported()).toBe(false)
  })

  it('decodes text, url and json mime records; leaves binary alone', () => {
    expect(decodeNfcRecord({ recordType: 'text', lang: 'en', data: view('EMP-0042') })).toMatchObject({ type: 'text', text: 'EMP-0042', lang: 'en' })
    expect(decodeNfcRecord({ recordType: 'url', data: view('https://x.test/a') }).text).toBe('https://x.test/a')
    expect(decodeNfcRecord({ recordType: 'mime', mediaType: 'application/json', data: view('{"a":1}') }).text).toBe('{"a":1}')
    const bin = decodeNfcRecord({ recordType: 'mime', mediaType: 'image/png', data: view('x') })
    expect(bin.text).toBeUndefined()
    expect(bin.mediaType).toBe('image/png')
    // 不認得的編碼退回 utf-8
    expect(decodeNfcRecord({ recordType: 'text', encoding: 'nope-encoding', data: view('A1') }).text).toBe('A1')
  })

  it('builds a result with the first textual record', () => {
    const r = toNfcResult(
      { serialNumber: 'de:ad', message: { records: [{ recordType: 'mime', mediaType: 'image/png', data: view('x') }, { recordType: 'text', data: view('P-1') }] } },
      42,
    )
    expect(r).toMatchObject({ id: 'DEAD', serialNumber: 'de:ad', text: 'P-1', at: 42 })
    expect(r.records).toHaveLength(2)
    expect(toNfcResult({ message: { records: [] } }, 1)).toMatchObject({ id: '', text: '' })
  })
})

describe('useNfcReader', () => {
  it('reports unsupported when there is no reader', async () => {
    const onError = vi.fn()
    const nfc = useNfcReader({ onError })
    expect(nfc.isSupported).toBe(false)
    expect(await nfc.start()).toBe(false)
    expect(nfc.status.value).toBe('error')
    expect(nfc.error.value).toBe('unsupported')
    expect(await nfc.write('x')).toBe(false)
    expect(onError).toHaveBeenCalledWith('unsupported', null)
  })

  it('starts, reads cards, dedupes repeats and stops', async () => {
    vi.useFakeTimers()
    try {
      const sim = createSimulatedNfcReader()
      const reads: NfcReadResult[] = []
      const nfc = useNfcReader({ reader: sim, onRead: (r) => reads.push(r) })
      expect(nfc.isSupported).toBe(true)
      sim.tap('04:a2', 'E1') // 還沒開始，不算
      expect(reads).toHaveLength(0)

      expect(await nfc.start()).toBe(true)
      expect(await nfc.start()).toBe(true)
      expect(nfc.status.value).toBe('scanning')
      expect(nfc.scanning.value).toBe(true)
      expect(sim.scanning).toBe(true)

      sim.tap('04:a2', 'E1')
      sim.tap('04:a2', 'E1') // 同一張卡、太快，略過
      expect(reads.map((r) => r.id)).toEqual(['04A2'])
      expect(nfc.last.value?.text).toBe('E1')

      vi.advanceTimersByTime(1000)
      sim.tap('04:a2', 'E1') // 持續放著：計時重新開始
      vi.advanceTimersByTime(1000)
      sim.tap('04:a2', 'E1')
      expect(reads).toHaveLength(1)
      vi.advanceTimersByTime(1600)
      sim.tap('04:a2', 'E1')
      expect(reads).toHaveLength(2)

      sim.tap('ff:01')
      expect(reads[2]).toMatchObject({ id: 'FF01', text: '' })

      nfc.stop()
      expect(nfc.status.value).toBe('idle')
      expect(sim.scanning).toBe(false)
      sim.tap('aa:bb', 'X')
      expect(reads).toHaveLength(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('dedupeMs 0 keeps every read; read errors are reported', async () => {
    const sim = createSimulatedNfcReader()
    const onRead = vi.fn()
    const onError = vi.fn()
    const nfc = useNfcReader({ reader: sim, onRead, onError, dedupeMs: 0 })
    await nfc.start()
    sim.tap('01', 'A')
    sim.tap('01', 'A')
    expect(onRead).toHaveBeenCalledTimes(2)
    sim.fail()
    expect(nfc.error.value).toBe('read')
    expect(onError).toHaveBeenCalledWith('read', expect.anything())
    sim.tap('02', 'B')
    expect(nfc.error.value).toBeNull()
  })

  it('maps a permission refusal to denied', async () => {
    const onError = vi.fn()
    const nfc = useNfcReader({ reader: createSimulatedNfcReader({ deny: true }), onError })
    expect(await nfc.start()).toBe(false)
    expect(nfc.status.value).toBe('error')
    expect(nfc.scanning.value).toBe(false)
    expect(nfc.error.value).toBe('denied')
    expect(onError.mock.calls[0][0]).toBe('denied')
  })

  it('classifies other scan errors', async () => {
    const kinds: string[] = []
    for (const name of ['NotSupportedError', 'NotReadableError', 'InvalidStateError', 'SecurityError', 'Weird']) {
      const sim = createSimulatedNfcReader()
      sim.scan = async () => {
        throw Object.assign(new Error(name), { name })
      }
      const nfc = useNfcReader({ reader: sim })
      await nfc.start()
      kinds.push(nfc.error.value ?? '')
    }
    expect(kinds).toEqual(['unsupported', 'unavailable', 'unavailable', 'denied', 'failed'])
  })

  it('writes text records and reports write failures', async () => {
    const sim = createSimulatedNfcReader()
    const spy = vi.spyOn(sim, 'write')
    const nfc = useNfcReader({ reader: sim })
    expect(await nfc.write('EQ-07', { lang: 'zh' })).toBe(true)
    expect(sim.written).toEqual(['EQ-07'])
    expect(spy).toHaveBeenCalledWith({ records: [{ recordType: 'text', data: 'EQ-07', lang: 'zh' }] }, { overwrite: true })
    await nfc.write('EQ-08', { overwrite: false })
    expect(spy.mock.calls[1][1]).toEqual({ overwrite: false })

    sim.write = async () => {
      throw Object.assign(new Error('busy'), { name: 'NotReadableError' })
    }
    const nfc2 = useNfcReader({ reader: sim })
    expect(await nfc2.write('x')).toBe(false)
    expect(nfc2.error.value).toBe('unavailable')
  })

  it('stops and detaches listeners when the scope is disposed', async () => {
    const sim = createSimulatedNfcReader()
    const onRead = vi.fn()
    const scope = effectScope()
    const nfc = scope.run(() => useNfcReader({ reader: sim, onRead }))!
    await nfc.start()
    scope.stop()
    expect(sim.scanning).toBe(false)
    // 另一個使用者重新開始讀卡，舊的監聽器不會再收到
    await sim.scan()
    sim.tap('01', 'A')
    expect(onRead).not.toHaveBeenCalled()
  })

  it('uses window.NDEFReader when present', async () => {
    const sim = createSimulatedNfcReader()
    const Ctor = vi.fn(function () {
      return sim
    })
    ;(window as unknown as { NDEFReader?: unknown }).NDEFReader = Ctor
    try {
      expect(isNfcSupported()).toBe(true)
      const onRead = vi.fn()
      const nfc = useNfcReader({ onRead })
      expect(nfc.isSupported).toBe(true)
      expect(await nfc.start()).toBe(true)
      sim.tap('0a', 'Z')
      expect(onRead).toHaveBeenCalledTimes(1)
      expect(Ctor).toHaveBeenCalledTimes(1)
    } finally {
      delete (window as unknown as { NDEFReader?: unknown }).NDEFReader
    }
  })
})
