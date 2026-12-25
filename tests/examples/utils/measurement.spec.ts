import { describe, expect, it } from 'vitest'
import { judgeMeasure, measureDecimals, measureLimits, parseMeasure, summarizeMeasure, tolerancePosition, type MeasureChar } from '@/examples/utils/measurement'

const len: MeasureChar = { id: 'len', label: '總長', nominal: 10, tolUpper: 0.05, tolLower: -0.05 }
const flat: MeasureChar = { id: 'flat', label: '平面度', upper: 0.05 }
const thk: MeasureChar = { id: 'thk', label: '壁厚', lower: 1.8, nominal: 2, tolUpper: 0.1 }
const burr: MeasureChar = { id: 'burr', label: '毛邊', type: 'attribute' }

describe('measurement 規格與判定', () => {
  it('上下限：公差、直接給的界限優先、單邊、沒有規格', () => {
    const l = measureLimits(len)
    expect(l.lsl).toBeCloseTo(9.95, 9)
    expect(l.usl).toBeCloseTo(10.05, 9)
    expect(measureLimits(flat)).toEqual({ lsl: null, usl: 0.05 })
    expect(measureLimits(thk).lsl).toBe(1.8)
    expect(measureLimits(thk).usl).toBeCloseTo(2.1, 9)
    expect(measureLimits({ id: 'x', label: 'x' })).toEqual({ lsl: null, usl: null })
    expect(measureDecimals(len)).toBe(2)
    expect(measureDecimals({ ...len, decimals: 3 })).toBe(3)
    expect(measureDecimals({ id: 'x', label: 'x', nominal: 5 })).toBe(0)
  })

  it('解析輸入', () => {
    expect(parseMeasure(len, ' 10.02 ')).toBe(10.02)
    expect(parseMeasure(len, '1,000.5')).toBe(1000.5)
    // 中文鍵盤：全形數字、句號當小數點
    expect(parseMeasure(len, '１０。０２')).toBe(10.02)
    expect(parseMeasure(len, '－１，０００．５')).toBe(-1000.5)
    expect(parseMeasure(len, '')).toBeNull()
    expect(parseMeasure(len, 'abc')).toBe('abc')
    expect(parseMeasure(burr, 'ng')).toBe('NG')
    expect(parseMeasure(burr, 'ok')).toBe('OK')
    expect(parseMeasure(burr, 'maybe')).toBe('maybe')
  })

  it('判定：界限上算合格、浮點誤差不誤判', () => {
    expect(judgeMeasure(len, 10.05)).toBe('ok')
    expect(judgeMeasure(len, 9.95)).toBe('ok')
    expect(judgeMeasure(len, 10 + 0.05)).toBe('ok') // 10.050000000000001
    expect(judgeMeasure(len, 10.051)).toBe('ng')
    expect(judgeMeasure(len, 9.94)).toBe('ng')
    expect(judgeMeasure(flat, 0.06)).toBe('ng')
    expect(judgeMeasure(flat, -1)).toBe('ok')
    expect(judgeMeasure(len, null)).toBe('empty')
    expect(judgeMeasure(len, '')).toBe('empty')
    expect(judgeMeasure(len, 'x')).toBe('invalid')
    expect(judgeMeasure(burr, 'OK')).toBe('ok')
    expect(judgeMeasure(burr, 'NG')).toBe('ng')
    expect(judgeMeasure(burr, 3)).toBe('invalid')
  })

  it('公差帶位置', () => {
    expect(tolerancePosition(len, 10)).toBeCloseTo(0, 9)
    expect(tolerancePosition(len, 10.05)).toBeCloseTo(1, 9)
    expect(tolerancePosition(len, 9.9)).toBeCloseTo(-2, 9)
    expect(tolerancePosition(flat, 0.01)).toBeNull()
  })

  it('統計：未完成、不合格、合格', () => {
    const chars = [len, flat, burr]
    const partial = summarizeMeasure(chars, { len: [10.01, 10.06], flat: [0.01], burr: ['OK', 'x'] }, 3)
    expect(partial.total).toBe(9)
    expect(partial.filled).toBe(5)
    expect(partial.ng).toBe(1)
    expect(partial.invalid).toBe(1)
    expect(partial.verdict).toBe('fail')
    expect(partial.ngSamples).toEqual([1])
    const lenS = partial.chars[0]
    expect(lenS).toMatchObject({ measured: 2, ng: 1, min: 10.01, max: 10.06 })
    expect(lenS.mean).toBeCloseTo(10.035, 9)
    expect(lenS.worst).toBeCloseTo(1.2, 9)
    expect(partial.chars[1]).toMatchObject({ worst: null, min: 0.01 })
    expect(partial.chars[2]).toMatchObject({ measured: 2, invalid: 1, min: null, mean: null })
    expect(summarizeMeasure(chars, { len: [10, 10.01] }, 2).verdict).toBe('incomplete')
    const done = summarizeMeasure([len, burr], { len: [10, 10.01], burr: ['OK', 'OK'] }, 2)
    expect(done.verdict).toBe('pass')
    // 有無法判讀的格子：不算合格
    expect(summarizeMeasure([burr], { burr: ['OK', '?'] }, 2).verdict).toBe('incomplete')
    expect(summarizeMeasure([], {}, 3).verdict).toBe('incomplete')
  })
})
