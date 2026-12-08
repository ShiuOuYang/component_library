import { describe, expect, it } from 'vitest'
import { applyScan, isScanItemDone, matchScanItem, nextScanItem, scanSequenceProgress, type ScanSequenceItem } from '@/components/library'

const items: ScanSequenceItem[] = [
  { key: 'base', label: 'Base', match: 'MB-100' },
  { key: 'screw', label: 'Screw', match: /^SC-\d+$/g, qty: 2 },
  { key: 'label', label: 'Label', match: (c) => c.startsWith('LBL-') },
]

describe('scanSequence', () => {
  it('matches strings, regexes (even global ones) and functions', () => {
    expect(matchScanItem(items[0], 'MB-100')).toBe(true)
    expect(matchScanItem(items[0], 'MB-1000')).toBe(false)
    expect(matchScanItem(items[1], 'SC-1')).toBe(true)
    expect(matchScanItem(items[1], 'SC-2')).toBe(true)
    expect(matchScanItem(items[2], 'LBL-9')).toBe(true)
  })

  it('walks the list in order and reports completion', () => {
    let record = {}
    const steps = ['MB-100', 'SC-1', 'SC-2', 'LBL-1']
    steps.forEach((code, i) => {
      const r = applyScan(items, record, ` ${code} `)
      expect(r.ok).toBe(true)
      if (!r.ok) return
      expect(r.complete).toBe(i === steps.length - 1)
      record = r.record
    })
    expect(record).toEqual({ base: ['MB-100'], screw: ['SC-1', 'SC-2'], label: ['LBL-1'] })
    expect(nextScanItem(items, record)).toBeNull()
    expect(scanSequenceProgress(items, record)).toEqual({ done: 4, total: 4 })
  })

  it('rejects unknown, out-of-order, duplicate and already-done codes', () => {
    const empty = {}
    expect(applyScan(items, empty, 'XX')).toMatchObject({ ok: false, reason: 'unknown', expected: items[0] })
    expect(applyScan(items, empty, '')).toMatchObject({ ok: false, reason: 'unknown' })
    expect(applyScan(items, empty, 'SC-1')).toMatchObject({ ok: false, reason: 'order', item: items[1], expected: items[0] })
    const r1 = { base: ['MB-100'], screw: ['SC-1'] }
    expect(applyScan(items, r1, 'SC-1')).toMatchObject({ ok: false, reason: 'duplicate', item: items[1] })
    expect(applyScan(items, r1, 'MB-100')).toMatchObject({ ok: false, reason: 'duplicate' })
    expect(applyScan(items, r1, 'MB-100', { allowDuplicate: true })).toMatchObject({ ok: false, reason: 'done', item: items[0] })
    // 原本的紀錄不被修改
    const ok = applyScan(items, r1, 'SC-2')
    expect(ok.ok).toBe(true)
    expect(r1.screw).toEqual(['SC-1'])
  })

  it('accepts any order when ordered is false', () => {
    const r = applyScan(items, {}, 'LBL-1', { ordered: false })
    expect(r).toMatchObject({ ok: true, item: items[2], complete: false })
    if (!r.ok) return
    expect(isScanItemDone(r.record, items[2])).toBe(true)
    expect(nextScanItem(items, r.record)).toBe(items[0])
    expect(applyScan(items, r.record, 'LBL-2', { ordered: false })).toMatchObject({ ok: false, reason: 'done' })
    expect(scanSequenceProgress(items, r.record)).toEqual({ done: 1, total: 4 })
  })
})
