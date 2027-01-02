import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDetector } from '@/components/library/shared/codeDetector'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.doUnmock('jsqr')
})

describe('createDetector', () => {
  const frame = (data?: ImageData | null) => ({ source: {} as CanvasImageSource, getImageData: () => data ?? null })

  it('有 BarcodeDetector：用支援的格式交集', async () => {
    const detect = vi.fn().mockResolvedValue([{ rawValue: 'WO-1', format: 'code_128' }])
    const ctor = vi.fn().mockImplementation(() => ({ detect }))
    Object.assign(ctor, { getSupportedFormats: () => Promise.resolve(['qr_code', 'code_128']) })
    vi.stubGlobal('BarcodeDetector', ctor)
    const d = (await createDetector(['qr_code', 'code_128', 'ean_13']))!
    expect(d.native).toBe(true)
    expect(d.formats).toEqual(['qr_code', 'code_128'])
    expect(ctor).toHaveBeenCalledWith({ formats: ['qr_code', 'code_128'] })
    expect(await d.detect(frame())).toEqual([{ text: 'WO-1', format: 'code_128' }])
  })

  it('BarcodeDetector 不支援想要的格式、或建立時丟錯：退回 jsQR；不要 QR 時為 null', async () => {
    const ctor = vi.fn()
    Object.assign(ctor, { getSupportedFormats: () => Promise.resolve(['aztec']) })
    vi.stubGlobal('BarcodeDetector', ctor)
    expect((await createDetector(['qr_code']))!.native).toBe(false)
    expect(await createDetector(['code_128'])).toBeNull()
    const throwing = vi.fn().mockImplementation(() => {
      throw new Error('unsupported platform')
    })
    vi.stubGlobal('BarcodeDetector', throwing)
    expect((await createDetector(['qr_code']))!.native).toBe(false)
  })

  it('沒有 BarcodeDetector：jsQR 讀影格的像素；沒有影格或讀不到時為空', async () => {
    vi.doMock('jsqr', () => ({ default: vi.fn((_d: Uint8ClampedArray, w: number) => (w === 2 ? { data: 'LOT-7' } : w === 4 ? { data: '' } : null)) }))
    const d = (await createDetector(['qr_code', 'code_128']))!
    expect(d.native).toBe(false)
    expect(d.formats).toEqual(['qr_code'])
    const img = (w: number) => ({ data: new Uint8ClampedArray(w * 4), width: w, height: 1 }) as ImageData
    expect(await d.detect(frame(img(2)))).toEqual([{ text: 'LOT-7', format: 'qr_code' }])
    expect(await d.detect(frame(img(3)))).toEqual([])
    expect(await d.detect(frame(img(4)))).toEqual([]) // 認得出是 QR Code，但裡面沒有內容
    expect(await d.detect(frame(null))).toEqual([])
  })
})
