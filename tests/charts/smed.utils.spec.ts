import { describe, expect, it } from 'vitest'
import { smedLayout, smedReduction, toggleSmedType, type SmedElement } from '@/components/library/charts/utils/smed'

const EL: SmedElement[] = [
  { id: 'a', name: '備料', duration: 10, type: 'external' },
  { id: 'b', name: '拆模', duration: 8, type: 'internal', fixed: true },
  { id: 'c', name: '清潔', duration: 4, type: 'internal', crew: 1 },
  { id: 'd', name: '裝模', duration: 6, type: 'internal' },
  { id: 'e', name: '送回', duration: 5, type: 'external', phase: 'after', crew: 1 },
  { id: 'f', name: '工具', duration: 3, type: 'external', crew: 1 },
  { id: 'g', name: '壞資料', duration: Number.NaN, type: 'internal', crew: -2 },
]

describe('smed', () => {
  it('時間軸配置：停機取最忙的人、外部作業在停機前後', () => {
    const l = smedLayout(EL)
    expect(l.lanes).toBe(2)
    expect(l.downtime).toBe(14) // 人員 0：8 + 6；人員 1：4
    expect(l.pre).toBe(10)
    expect(l.post).toBe(5)
    expect(l.internalWork).toBe(18)
    expect(l.externalWork).toBe(18)
    expect(l.totalWork).toBe(36)
    const at = (id: string) => l.items.find((i) => i.element.id === id)!
    expect(at('a')).toMatchObject({ lane: 0, start: -10, end: 0, phase: 'before' })
    expect(at('b')).toMatchObject({ lane: 0, start: 0, end: 8, phase: 'during' })
    expect(at('d')).toMatchObject({ start: 8, end: 14 })
    expect(at('c')).toMatchObject({ lane: 1, start: 0, end: 4 })
    expect(at('f')).toMatchObject({ lane: 1, start: -3, end: 0 })
    expect(at('e')).toMatchObject({ lane: 1, start: 14, end: 19, phase: 'after' })
    expect(at('g')).toMatchObject({ lane: 0, start: 14, end: 14 }) // 無效時間當 0、無效人員當 0
    expect(smedLayout([])).toMatchObject({ lanes: 1, downtime: 0, pre: 0, post: 0, totalWork: 0 })
  })

  it('切換與縮短比例', () => {
    const next = toggleSmedType(EL, 'd')
    expect(next.find((e) => e.id === 'd')!.type).toBe('external')
    expect(EL.find((e) => e.id === 'd')!.type).toBe('internal') // 不改原陣列
    expect(toggleSmedType(next, 'd').find((e) => e.id === 'd')!.type).toBe('internal')
    expect(toggleSmedType(EL, 'b')).toEqual(EL) // 固定的不變
    const r = smedReduction(smedLayout(EL), smedLayout(next))
    expect(r).toBeCloseTo((14 - 8) / 14, 9)
    expect(smedReduction(smedLayout([]), smedLayout(EL))).toBeNull()
  })
})
