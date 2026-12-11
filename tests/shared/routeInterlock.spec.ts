import { describe, expect, it } from 'vitest'
import { checkRoute, lastAtStation, nextStation, routeProgress, serialHistory, summarizeStation, type RoutePass, type RouteStation } from '@/components/library/shared/routeInterlock'

const route: RouteStation[] = [{ id: 'SMT' }, { id: 'AOI' }, { id: 'COAT', optional: true }, { id: 'ICT' }, { id: 'FCT' }]
let n = 0
const p = (serial: string, station: string, result: 'pass' | 'fail', at: number): RoutePass => ({ id: `p${++n}`, serial, station, result, at })

describe('routeInterlock', () => {
  it('reads history, last result per station and next station', () => {
    const passes = [p('S1', 'AOI', 'fail', 2), p('S1', 'SMT', 'pass', 1), p('s1', 'AOI', 'pass', 3), p('S2', 'SMT', 'pass', 1)]
    expect(serialHistory(passes, ' s1 ').map((x) => x.at)).toEqual([1, 2, 3])
    expect(lastAtStation(passes, 'S1', 'AOI')?.result).toBe('pass')
    expect(routeProgress(route, passes, 'S1').map((x) => x.status)).toEqual(['pass', 'pass', 'pending', 'pending', 'pending'])
    expect(nextStation(route, passes, 'S1')?.id).toBe('ICT')
  })

  it('blocks skipped stations, earlier failures, repeats and unknown stations', () => {
    const passes = [p('S1', 'SMT', 'pass', 1), p('S2', 'SMT', 'pass', 1), p('S2', 'AOI', 'fail', 2), p('S3', 'SMT', 'pass', 1), p('S3', 'AOI', 'pass', 2)]
    expect(checkRoute(route, passes, 'S1', 'ICT')).toEqual({ ok: false, kind: 'skipped', missing: ['AOI'] })
    expect(checkRoute(route, passes, 'S9', 'AOI')).toEqual({ ok: false, kind: 'skipped', missing: ['SMT'] })
    expect(checkRoute(route, passes, 'S2', 'ICT')).toMatchObject({ ok: false, kind: 'failed', last: { station: 'AOI' } })
    // 不良在原站重測可以
    expect(checkRoute(route, passes, 'S2', 'AOI')).toEqual({ ok: true })
    expect(checkRoute(route, passes, 'S3', 'AOI')).toMatchObject({ ok: false, kind: 'repeat' })
    expect(checkRoute(route, passes, 'S3', 'AOI', true)).toEqual({ ok: true })
    // 選配站沒做不算跳站
    expect(checkRoute(route, passes, 'S3', 'ICT')).toEqual({ ok: true })
    expect(checkRoute(route, passes, 'S3', 'PACK')).toEqual({ ok: false, kind: 'station' })
  })

  it('summarizes a station with first-pass yield', () => {
    const passes = [p('A', 'ICT', 'pass', 10), p('B', 'ICT', 'fail', 11), p('B', 'ICT', 'pass', 12), p('C', 'ICT', 'pass', 13), p('D', 'ICT', 'pass', 1), p('A', 'FCT', 'pass', 14)]
    expect(summarizeStation(passes, 'ICT', 5)).toEqual({ serials: 3, pass: 3, fail: 1, firstPassYield: 2 / 3 })
    expect(summarizeStation(passes, 'PACK').firstPassYield).toBeNull()
  })
})
