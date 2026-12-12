import { describe, expect, it } from 'vitest'
import {
  checkPatrolHit,
  findCheckpoint,
  patrolPointStates,
  patrolProgress,
  patrolResult,
  type PatrolCheckpoint,
  type PatrolHit,
} from '@/components/library/shared/patrolRoute'

const M = 60_000
const points: PatrolCheckpoint[] = [
  { id: 'CP1', name: '大門' },
  { id: 'CP2', name: '倉庫' },
  { id: 'CP3', name: '配電室' },
  { id: 'CP4', name: '後門' },
]
const hit = (checkpoint: string, at: number, ok = true): PatrolHit => ({ checkpoint, at, ok })

describe('patrolRoute', () => {
  it('finds checkpoints and gives each a state', () => {
    expect(findCheckpoint(points, ' cp3 ')?.name).toBe('配電室')
    expect(findCheckpoint(points, 'X')).toBeNull()
    expect(patrolPointStates(points, [])).toEqual(['next', 'pending', 'pending', 'pending'])
    expect(patrolPointStates(points, [hit('cp1', 0), hit('CP3', M, false)])).toEqual(['done', 'skipped', 'abnormal', 'next'])
  })

  it('tracks progress and completion', () => {
    const p = patrolProgress(points, [hit('CP1', 0), hit('CP3', M, false)])
    expect(p).toMatchObject({ done: 2, total: 4, abnormal: 1, complete: false })
    expect(p.next?.id).toBe('CP4')
    expect(p.skipped.map((s) => s.id)).toEqual(['CP2'])
    expect(patrolProgress(points, points.map((x, i) => hit(x.id, i))).complete).toBe(true)
    expect(patrolProgress([], []).complete).toBe(false)
  })

  it('checks scans in order and reports the result', () => {
    const hits = [hit('CP1', 0)]
    expect(checkPatrolHit(points, hits, 'X')).toBe('unknown')
    expect(checkPatrolHit(points, hits, 'cp1')).toBe('duplicate')
    expect(checkPatrolHit(points, hits, 'CP3')).toBe('outOfOrder')
    expect(checkPatrolHit(points, hits, 'CP3', false)).toBeNull()
    expect(checkPatrolHit(points, hits, 'CP2')).toBeNull()
    const r = patrolResult(points, [hit('CP1', 0), hit('CP2', 7 * M, false), hit('CP4', 19 * M)])
    expect(r.missing.map((m) => m.id)).toEqual(['CP3'])
    expect(r.abnormal.map((a) => a.checkpoint)).toEqual(['CP2'])
    expect(r.minutes).toBe(19)
    expect(patrolResult(points, [hit('CP1', 5)]).minutes).toBe(0)
  })
})
