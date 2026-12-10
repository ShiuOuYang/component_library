import { afterEach, describe, expect, it, vi } from 'vitest'
import { fitWithin, photoFileName, photoStampText, releasePhotos, type PhotoItem } from '@/components/library/shared/photoCapture'

describe('photoCapture helpers', () => {
  afterEach(() => vi.restoreAllMocks())

  it('fitWithin scales the longest edge down, never up', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 })
    expect(fitWithin(4000, 3000, 0)).toEqual({ width: 4000, height: 3000 })
    expect(fitWithin(0, 0, 100)).toEqual({ width: 1, height: 1 })
  })

  it('photoStampText and photoFileName use local time with zero padding', () => {
    const d = new Date(2026, 0, 2, 3, 4, 5)
    expect(photoStampText(d)).toBe('2026-01-02 03:04:05')
    expect(photoStampText(d, '  WO-77 ')).toBe('2026-01-02 03:04:05  WO-77')
    expect(photoFileName(d, 3)).toBe('photo-20260102-030405-3.jpg')
    expect(photoFileName(d, 1, 'image/webp', 'ncr')).toBe('ncr-20260102-030405-1.webp')
    expect(photoFileName(d, 1, 'image/png')).toBe('photo-20260102-030405-1.png')
  })

  it('releasePhotos revokes only blob urls', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const item = (url: string) => ({ url }) as PhotoItem
    releasePhotos([item('blob:1'), item('https://cdn/x.jpg'), item('blob:2')])
    expect(revoke.mock.calls.map((c) => c[0])).toEqual(['blob:1', 'blob:2'])
  })
})
