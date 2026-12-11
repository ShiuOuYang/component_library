import { describe, expect, it } from 'vitest'
import { checkTorque, gridLayout, pointSpec, torqueProgress, type TorqueAttempt } from '@/components/library/shared/torqueSequence'

const spec = { min: 2, max: 2.4, angleMin: 30, angleMax: 90 }
const pts = [{ id: 'a' }, { id: 'b', min: 3, max: 3.5 }, { id: 'c' }]
const at = (pointId: string, check: TorqueAttempt['check']): TorqueAttempt => ({ pointId, check, torque: 0 })

describe('torqueSequence', () => {
  it('checks torque and angle against the point spec', () => {
    expect(checkTorque({ torque: 2.2 }, spec)).toBe('ok')
    expect(checkTorque({ torque: 2 }, spec)).toBe('ok')
    expect(checkTorque({ torque: 2.4 }, spec)).toBe('ok')
    expect(checkTorque({ torque: 1.9 }, spec)).toBe('low')
    expect(checkTorque({ torque: 2.5 }, spec)).toBe('high')
    expect(checkTorque({ torque: 2.2, angle: 20 }, spec)).toBe('angle-low')
    expect(checkTorque({ torque: 2.2, angle: 95 }, spec)).toBe('angle-high')
    expect(checkTorque({ torque: 2.2, angle: 95 }, { min: 2, max: 2.4 })).toBe('ok')
    expect(pointSpec(pts[1], spec)).toEqual({ min: 3, max: 3.5, angleMin: 30, angleMax: 90 })
  })

  it('walks through the points in order with retries', () => {
    let p = torqueProgress(pts, [])
    expect(p).toMatchObject({ current: 'a', done: 0, result: 'running' })
    expect(p.states).toEqual({ a: 'current', b: 'pending', c: 'pending' })
    p = torqueProgress(pts, [at('a', 'ok'), at('b', 'low')])
    expect(p).toMatchObject({ current: 'b', done: 1, result: 'running' })
    expect(p.states).toEqual({ a: 'ok', b: 'retry', c: 'pending' })
    expect(p.attempts).toEqual({ a: 1, b: 1 })
    p = torqueProgress(pts, [at('a', 'ok'), at('b', 'low'), at('b', 'ok'), at('c', 'ok')])
    expect(p).toMatchObject({ current: null, done: 3, result: 'pass' })
    expect(torqueProgress([], []).result).toBe('running')
  })

  it('fails the part when a point runs out of attempts', () => {
    const p = torqueProgress(pts, [at('a', 'high'), at('a', 'high'), at('a', 'low')], 3)
    expect(p).toMatchObject({ current: null, result: 'fail' })
    expect(p.states.a).toBe('ng')
    expect(torqueProgress(pts, [at('a', 'high'), at('a', 'high'), at('a', 'low')], 0).result).toBe('running')
    const g = gridLayout(4)
    expect(g).toEqual([
      { x: 0.25, y: 0.25 },
      { x: 0.75, y: 0.25 },
      { x: 0.25, y: 0.75 },
      { x: 0.75, y: 0.75 },
    ])
  })
})
