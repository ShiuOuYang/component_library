import { describe, expect, it } from 'vitest'
import { ringLabels, ringSide } from '@/components/library/charts/utils/ringLabels'
import { estimateTextWidth } from '@/components/library/charts/utils/chartText'

const SIZE = 10
const ring = (names: string[], extra: Partial<Parameters<typeof ringLabels>[1]> = {}) =>
  ringLabels(names, { angle: (i) => ((i + 0.5) / names.length) * Math.PI * 2, radius: 80, offset: 10, half: 150, fontSize: SIZE, ...extra })
const box = (l: { x: number; y: number; text: string }) => {
  const w = estimateTextWidth(l.text, SIZE) / 2
  return { left: l.x - w, right: l.x + w, top: l.y - SIZE / 2, bottom: l.y + SIZE / 2 }
}

describe('圓外面的名稱', () => {
  it('短的名稱全部標，放在圓外的正中間', () => {
    const list = ring(['一', '二', '三', '四'])
    expect(list.map((l) => l.text)).toEqual(['一', '二', '三', '四'])
    expect(list.every((l) => l.full === null)).toBe(true)
    expect(list[0].x).toBeGreaterThan(0)
    expect(list[0].y).toBeLessThan(0)
    expect(list[2].x).toBeLessThan(0)
    expect(list[2].y).toBeGreaterThan(0)
  })

  it('不管幾個、多長：不超出圖、不壓到圓、不相疊', () => {
    for (const n of [1, 2, 3, 4, 7, 12, 24])
      for (const tail of ['', ' 二期東側高速貼片生產線設備', ' North building high-speed line'])
        for (const half of [110, 150, 320]) {
          const names = Array.from({ length: n }, (_, i) => `${i + 1}${tail}`)
          const list = ring(names, { half })
          expect(list.length, `${n} 個、${half}`).toBeGreaterThan(0)
          const boxes = list.map(box)
          for (const [k, b] of boxes.entries()) {
            expect(b.left).toBeGreaterThanOrEqual(-half + 1.99)
            expect(b.right).toBeLessThanOrEqual(half - 1.99)
            // 最靠近圓心的那一點
            const near = [b.left > 0 ? b.left : b.right < 0 ? b.right : 0, b.top > 0 ? b.top : b.bottom < 0 ? b.bottom : 0]
            expect(Math.hypot(near[0], near[1]), `${names[list[k].i]} 離圓心`).toBeGreaterThanOrEqual(79.9)
            for (const o of boxes.slice(k + 1)) expect(b.left < o.right && o.left < b.right && b.top < o.bottom && o.top < b.bottom).toBe(false)
          }
          for (const l of list) expect(l.full).toBe(l.text === names[l.i] ? null : names[l.i])
        }
  })

  it('前面都一樣的名稱截短後仍分得出是哪一個', () => {
    for (const half of [130, 150, 170]) {
      const names = Array.from({ length: 6 }, (_, i) => `SMT_LINE_02_REFLOW_${i + 1}`)
      const texts = ring(names, { half }).map((l) => l.text)
      expect(texts.length).toBeGreaterThan(3)
      expect(texts.some((s) => s.includes('…')), String(half)).toBe(true)
      expect(new Set(texts).size, texts.join()).toBe(texts.length)
    }
  })

  it('滑到的那一個一定標，壓到它的讓開；every 隔幾個標一個', () => {
    const names = Array.from({ length: 24 }, (_, i) => `${i} 點`)
    expect(ring(names, { every: 6 }).map((l) => l.i)).toEqual([0, 6, 12, 18])
    const list = ring(names, { every: 6, front: 7 })
    expect(list.map((l) => l.i)).toContain(7)
    const long = names.map((s) => `${s} 二期東側高速貼片`)
    for (const front of [0, 5, 11, 12, 23]) expect(ring(long, { front }).map((l) => l.i)).toContain(front)
    expect(ring(names, { every: 6, front: 99 }).map((l) => l.i), '已經不在的不管').toEqual([0, 6, 12, 18])
  })

  it('左右要留多寬：照最長的，至少 min，最多圖寬的 22%', () => {
    expect(ringSide(['一'], 10, { min: 30, beside: 6, width: 400 })).toBe(30)
    expect(ringSide(['一', '自動光學檢查'], 10, { min: 30, beside: 6, width: 400 })).toBe(66)
    expect(ringSide(['自動光學檢查機二號線'], 10, { min: 30, beside: 6, width: 300 })).toBeCloseTo(66)
    expect(ringSide([], 10, { min: 18, beside: 6, width: 300 })).toBe(18)
  })
})
