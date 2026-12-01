import { describe, expect, it } from 'vitest'
import { lifeRatio, lifeStats, remainingHours, remainingUses, replaceTool, sortTools, toolStatus, toolSummary, type ToolItem } from '@/components/library/shared/toolLife'

const tool = (id: string, used: number, life: number, extra: Partial<ToolItem> = {}): ToolItem => ({ id, name: id, used, life, ...extra })

describe('toolLife', () => {
  it('比例、狀態、剩餘', () => {
    expect(lifeRatio(tool('a', 50, 100))).toBe(0.5)
    expect(lifeRatio(tool('a', -5, 100))).toBe(0)
    expect(lifeRatio(tool('a', 5, 0))).toBe(1)
    expect(toolStatus(tool('a', 80, 100))).toBe('ok')
    expect(toolStatus(tool('a', 85, 100))).toBe('warn')
    expect(toolStatus(tool('a', 100, 100))).toBe('expired')
    expect(toolStatus(tool('a', 60, 100, { warnAt: 0.6 }))).toBe('warn')
    expect(toolStatus(tool('a', 60, 100), 0.5)).toBe('warn')
    expect(remainingUses(tool('a', 120, 100))).toBe(0)
    expect(remainingUses(tool('a', Number.NaN, 100))).toBe(100)
    expect(remainingHours(tool('a', 40, 100, { ratePerHour: 20 }))).toBe(3)
    expect(remainingHours(tool('a', 40, 100))).toBeNull()
  })

  it('換刀紀錄與統計', () => {
    const t = tool('a', 90, 100, { history: [{ at: '2026-11-01T00:00:00Z', used: 100 }] })
    const next = replaceTool(t, { at: '2026-11-02T00:00:00Z', reason: '崩刃', by: 'A' })
    expect(next.used).toBe(0)
    expect(next.history).toEqual([
      { at: '2026-11-02T00:00:00Z', reason: '崩刃', by: 'A', used: 90 },
      { at: '2026-11-01T00:00:00Z', used: 100 },
    ])
    expect(t.used).toBe(90) // 不改原物件
    expect(replaceTool(tool('b', -3, 10), { at: 'x' }).history).toEqual([{ at: 'x', used: 0 }])
    const s = lifeStats({ ...next, history: [...next.history!, { at: 'y', used: Number.NaN }, { at: 'z', used: 40 }] })
    expect(s.changes).toBe(3)
    expect(s.avgActual).toBeCloseTo(230 / 3, 9)
    expect(s.avgRatio).toBeCloseTo(230 / 300, 9)
    expect(s.early).toBe(1) // 40 < 85
    expect(lifeStats(tool('c', 1, 0, { history: [{ at: 'x', used: 5 }] }))).toMatchObject({ avgRatio: null, early: 0 })
    expect(lifeStats(tool('d', 1, 10))).toEqual({ changes: 0, avgActual: null, avgRatio: null, early: 0 })
  })

  it('排序與摘要', () => {
    const tools = [tool('B2', 10, 100, { station: 'S2' }), tool('A10', 95, 100, { station: 'S1' }), tool('A2', 95, 100), tool('C', 120, 100, { station: 'S1' })]
    expect(sortTools(tools).map((t) => t.id)).toEqual(['C', 'A2', 'A10', 'B2'])
    expect(sortTools(tools, 'station').map((t) => t.id)).toEqual(['A2', 'A10', 'C', 'B2'])
    expect(sortTools(tools, 'name').map((t) => t.id)).toEqual(['A2', 'A10', 'B2', 'C'])
    expect(toolSummary(tools)).toEqual({ ok: 1, warn: 2, expired: 1 })
  })
})
