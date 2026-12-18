import { describe, expect, it } from 'vitest'
import { LADDER_IDEAL_ANGLE, ladderBaseRange, ladderGeometry, ladderIssues, nextLadderId } from '@/components/library/shared/ladderSetup'

const all = { feet: true, secured: true, condition: true, ground: true, clear: true }

describe('ladderSetup', () => {
  it('由梯長與底距算角度、高度與高出平台', () => {
    expect(LADDER_IDEAL_ANGLE).toBeCloseTo(75.52, 2)
    expect(ladderGeometry(4, 1)).toEqual({ angle: 75.5, height: 3.87, extension: null })
    expect(ladderGeometry(4, 1, 3)).toEqual({ angle: 75.5, height: 3.87, extension: 0.87 })
    expect(ladderGeometry(4, 4)).toBeNull()
    expect(ladderGeometry(0, 1)).toBeNull()
    expect(ladderGeometry(4, 0)).toBeNull()
  })

  it('建議底距範圍', () => {
    expect(ladderBaseRange(4)).toEqual({ min: 0.69, ideal: 1, max: 1.37 })
  })

  it('列出不合格原因', () => {
    expect(ladderIssues(ladderGeometry(4, 1, 2.5)!, all)).toEqual([])
    expect(ladderIssues(ladderGeometry(4, 0.5)!, all)).toEqual(['tooSteep'])
    expect(ladderIssues(ladderGeometry(4, 1.6, 3)!, { ...all, secured: false })).toEqual(['tooShallow', 'shortTop', 'secured'])
    expect(ladderIssues(ladderGeometry(4, 1.6)!, all, { minAngle: 65, maxAngle: 80, extension: 1 })).toEqual([])
  })

  it('編號', () => {
    const at = new Date(2026, 11, 18).getTime()
    expect(nextLadderId([], at)).toBe('LD-261218-001')
  })
})
