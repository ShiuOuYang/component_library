import { describe, expect, it } from 'vitest'
import { deviceSamples, errorProofState, startOfDay, summarizeErrorProof, type ErrorProofDevice, type ErrorProofRecord } from '@/components/library/shared/errorProof'

const a: ErrorProofDevice = { id: 'a', name: 'Screw height' }
const b: ErrorProofDevice = { id: 'b', name: 'Presence', samples: ['ng'] }
const r = (deviceId: string, sample: 'ok' | 'ng', correct: boolean, at: number): ErrorProofRecord => ({ deviceId, sample, correct, at })

describe('errorProof', () => {
  it('deviceSamples defaults to ok + ng', () => {
    expect(deviceSamples(a)).toEqual(['ok', 'ng'])
    expect(deviceSamples(b)).toEqual(['ng'])
    expect(deviceSamples({ id: 'c', name: 'C', samples: [] })).toEqual(['ok', 'ng'])
  })

  it('errorProofState: pending → partial → verified; failed; ignores old records; last wins', () => {
    expect(errorProofState(a, []).status).toBe('pending')
    expect(errorProofState(a, [r('a', 'ok', true, 10)]).status).toBe('partial')
    expect(errorProofState(a, [r('a', 'ok', true, 10), r('a', 'ng', true, 11)]).status).toBe('verified')
    expect(errorProofState(a, [r('a', 'ok', true, 10), r('a', 'ng', false, 11)]).status).toBe('failed')
    // re-test after repair: latest NG result wins
    const s = errorProofState(a, [r('a', 'ok', true, 10), r('a', 'ng', false, 11), r('a', 'ng', true, 20)])
    expect(s.status).toBe('verified')
    expect(s.last.ng?.at).toBe(20)
    // before since does not count
    expect(errorProofState(a, [r('a', 'ok', true, 10), r('a', 'ng', true, 11)], 15).status).toBe('pending')
    expect(errorProofState(b, [r('b', 'ng', true, 1)]).status).toBe('verified')
  })

  it('summarizeErrorProof and startOfDay', () => {
    const recs = [r('a', 'ok', true, 1), r('a', 'ng', true, 2), r('b', 'ng', false, 3)]
    expect(summarizeErrorProof([a, b], recs)).toEqual({ total: 2, verified: 1, failed: 1, pending: 0, ready: false })
    expect(summarizeErrorProof([a], recs).ready).toBe(true)
    expect(summarizeErrorProof([], []).ready).toBe(false)
    const d = new Date(startOfDay(new Date(2026, 11, 11, 15, 30).getTime()))
    expect([d.getHours(), d.getMinutes(), d.getDate()]).toEqual([0, 0, 11])
  })
})
