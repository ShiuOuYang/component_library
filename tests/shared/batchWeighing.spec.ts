import { describe, expect, it } from 'vitest'
import {
  batchProgress,
  batchTotal,
  batchWeightStatus,
  currentNet,
  ingredientLimits,
  matchesMaterial,
  type BatchIngredient,
} from '@/components/library/shared/batchWeighing'

const flour: BatchIngredient = { id: 'f', name: 'Flour', code: 'RM-100', target: 500, tolerance: 5 }
const salt: BatchIngredient = { id: 's', name: 'Salt', code: 'RM-200', target: 10, tolerancePct: 2 }
const sugar: BatchIngredient = { id: 'g', name: 'Sugar', target: 100, tolerance: 3, tolerancePct: 1 }

describe('batchWeighing', () => {
  it('ingredientLimits uses the stricter tolerance', () => {
    expect(ingredientLimits(flour)).toEqual({ min: 495, max: 505 })
    expect(ingredientLimits(salt)).toEqual({ min: 9.8, max: 10.2 })
    expect(ingredientLimits(sugar)).toEqual({ min: 99, max: 101 })
    expect(ingredientLimits({ id: 'x', name: 'X', target: 7 })).toEqual({ min: 7, max: 7 })
  })

  it('batchWeightStatus: empty / under / ok / over, inclusive limits', () => {
    expect(batchWeightStatus(null, flour)).toBe('empty')
    expect(batchWeightStatus(4, flour)).toBe('empty')
    expect(batchWeightStatus(494.9, flour)).toBe('under')
    expect(batchWeightStatus(495, flour)).toBe('ok')
    expect(batchWeightStatus(505, flour)).toBe('ok')
    expect(batchWeightStatus(505.1, flour)).toBe('over')
    expect(batchWeightStatus(10.2, salt)).toBe('ok')
    expect(batchWeightStatus(Number.NaN, salt)).toBe('empty')
  })

  it('currentNet subtracts earlier lines only in cumulative mode', () => {
    const lines = [{ ingredientId: 'f', net: 501, at: 0 }]
    expect(batchTotal(lines)).toBe(501)
    expect(currentNet(511, lines, 'cumulative')).toBe(10)
    expect(currentNet(10, lines, 'tare')).toBe(10)
  })

  it('batchProgress follows recipe order and reports totals', () => {
    const ings = [flour, salt, sugar]
    let p = batchProgress(ings, [])
    expect(p.current?.id).toBe('f')
    expect(p).toMatchObject({ index: 0, done: 0, complete: false, targetTotal: 610, weighedTotal: 0 })
    p = batchProgress(ings, [{ ingredientId: 'f', net: 500, at: 0 }])
    expect(p.current?.id).toBe('s')
    expect(p.done).toBe(1)
    p = batchProgress(ings, [
      { ingredientId: 'f', net: 500, at: 0 },
      { ingredientId: 's', net: 10, at: 0 },
      { ingredientId: 'g', net: 100, at: 0 },
    ])
    expect(p).toMatchObject({ current: null, complete: true, done: 3, weighedTotal: 610 })
    expect(batchProgress([], []).complete).toBe(false)
  })

  it('matchesMaterial: prefix match, case-insensitive; no code accepts anything', () => {
    expect(matchesMaterial(' rm-100-LOT2026 ', flour)).toBe(true)
    expect(matchesMaterial('RM-200-LOT1', flour)).toBe(false)
    expect(matchesMaterial('anything', sugar)).toBe(true)
  })
})
