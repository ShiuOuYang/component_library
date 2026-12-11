import { describe, expect, it } from 'vitest'
import {
  nextEmptyPosition,
  parseTrayPosition,
  rowLetter,
  setTrayMark,
  summarizeTray,
  trayOrder,
  trayPosition,
} from '@/components/library/shared/trayMap'

describe('trayMap', () => {
  it('names and parses positions', () => {
    expect([rowLetter(0), rowLetter(25), rowLetter(26), rowLetter(27), rowLetter(701)]).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ'])
    expect(trayPosition(2, 11)).toBe('C12')
    expect(trayPosition(2, 11, 'number')).toBe('R3C12')
    expect(parseTrayPosition('c12')).toEqual({ row: 2, col: 11 })
    expect(parseTrayPosition('AA3')).toEqual({ row: 26, col: 2 })
    expect(parseTrayPosition('R3C12')).toEqual({ row: 2, col: 11 })
    expect(parseTrayPosition('A0')).toBeNull()
    expect(parseTrayPosition('12')).toBeNull()
  })

  it('orders positions and finds the next empty one', () => {
    const layout = { rows: 2, cols: 3, missing: ['B2'] }
    expect(trayOrder(layout)).toEqual(['A1', 'A2', 'A3', 'B1', 'B3'])
    expect(trayOrder(layout, 'column')).toEqual(['A1', 'B1', 'A2', 'A3', 'B3'])
    expect(trayOrder(layout, 'serpentine')).toEqual(['A1', 'A2', 'A3', 'B3', 'B1'])
    const marks = { A1: 'good', A2: 'good', A3: 'ng' }
    expect(nextEmptyPosition(marks, layout)).toBe('B1')
    expect(nextEmptyPosition(marks, layout, 'serpentine')).toBe('B3')
    expect(nextEmptyPosition({ ...marks, B1: 'good', B3: 'good' }, layout)).toBeNull()
  })

  it('summarizes and updates marks', () => {
    const layout = { rows: 2, cols: 2, missing: ['B2'] }
    const marks = { A1: 'good', A2: 'ng', B2: 'good', Z9: 'good' }
    expect(summarizeTray(marks, layout)).toEqual({ total: 3, marked: 2, empty: 1, counts: { good: 1, ng: 1 } })
    const next = setTrayMark(marks, 'A1', '')
    expect(next).not.toHaveProperty('A1')
    expect(marks).toHaveProperty('A1', 'good')
    expect(setTrayMark({}, 'B1', 'skip')).toEqual({ B1: 'skip' })
  })
})
