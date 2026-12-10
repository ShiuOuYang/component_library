import { describe, expect, it } from 'vitest'
import { checkQualification, checkRequirement } from '@/components/library/shared/qualification'

const DAY = 86_400_000
const now = Date.UTC(2026, 11, 10)

describe('qualification', () => {
  it('classifies each requirement', () => {
    const skills = {
      solder: { level: 3, expiresAt: now + 100 * DAY },
      ipc: { level: 4, expiresAt: now + 10 * DAY },
      esd: { level: 3, expiresAt: now - DAY },
      aoi: 2,
    }
    const st = (skill: string, level?: number) => checkRequirement(skills, { skill, level }, { now }).status
    expect(st('solder')).toBe('ok')
    expect(st('ipc')).toBe('expiring')
    expect(st('esd')).toBe('expired')
    expect(st('aoi')).toBe('low')
    expect(st('aoi', 2)).toBe('ok')
    expect(st('xray')).toBe('missing')
    expect(checkRequirement(skills, { skill: 'ipc' }, { now }).daysLeft).toBe(10)
    expect(checkRequirement({ ipc: { level: 0 } }, { skill: 'ipc' }, { now }).status).toBe('missing')
  })

  it('summarizes blocking items and warnings', () => {
    const skills = { a: 3, b: { level: 3, expiresAt: now + 5 * DAY } }
    expect(checkQualification(skills, [{ skill: 'a' }], { now }).status).toBe('ok')
    const warn = checkQualification(skills, [{ skill: 'a' }, { skill: 'b' }, { skill: 'c', required: false }], { now })
    expect(warn.status).toBe('warn')
    expect(warn.warnings.map((i) => i.requirement.skill)).toEqual(['b', 'c'])
    const blocked = checkQualification(skills, [{ skill: 'a', level: 4 }, { skill: 'b' }], { now, warnDays: 3 })
    expect(blocked.status).toBe('blocked')
    expect(blocked.blocking.map((i) => [i.requirement.skill, i.status])).toEqual([['a', 'low']])
    expect(blocked.warnings).toEqual([])
  })

  it('uses defaultLevel when the requirement has none', () => {
    expect(checkQualification({ a: 2 }, [{ skill: 'a' }], { now, defaultLevel: 2 }).status).toBe('ok')
    expect(checkQualification({ a: 2 }, [{ skill: 'a' }], { now }).status).toBe('blocked')
  })
})
