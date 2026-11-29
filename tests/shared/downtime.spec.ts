import { describe, expect, it } from 'vitest'
import {
  downtimeId,
  downtimeToOeeLosses,
  eventDuration,
  eventsInWindow,
  findReason,
  flattenReasons,
  formatDuration,
  isOpen,
  summarizeDowntime,
  validateEvent,
  type DowntimeEvent,
  type DowntimeReason,
} from '@/components/library/shared/downtime'

const M = 60_000
const REASONS: DowntimeReason[] = [
  { id: 'equip', label: '設備', oeeLoss: 'breakdown', children: [{ id: 'nozzle', label: '吸嘴' }, { id: 'feeder', label: '飛達', oeeLoss: 'minorStops' }] },
  { id: 'change', label: '換線', oeeLoss: 'setup', children: [{ id: 'model', label: '換機種', children: [{ id: 'fp', label: '首件' }] }] },
  { id: 'other', label: '其他' },
]
const E: DowntimeEvent[] = [
  { id: 'a', start: 0, end: 10 * M, reasonId: 'nozzle' },
  { id: 'b', start: 20 * M, end: 25 * M, reasonId: 'fp' },
  { id: 'c', start: 30 * M, end: 32 * M, reasonId: null },
  { id: 'd', start: 50 * M, end: null, reasonId: 'feeder' },
]

describe('downtime', () => {
  it('展開原因樹：路徑、深度、葉節點、繼承 OEE 損失', () => {
    const flat = flattenReasons(REASONS)
    expect(flat.map((f) => f.reason.id)).toEqual(['equip', 'nozzle', 'feeder', 'change', 'model', 'fp', 'other'])
    const fp = flat.find((f) => f.reason.id === 'fp')!
    expect(fp).toMatchObject({ path: ['change', 'model', 'fp'], labels: ['換線', '換機種', '首件'], depth: 2, leaf: true, oeeLoss: 'setup' })
    expect(flat.find((f) => f.reason.id === 'feeder')!.oeeLoss).toBe('minorStops')
    expect(flat.find((f) => f.reason.id === 'other')!.oeeLoss).toBeUndefined()
    expect(findReason(REASONS, 'nozzle')!.labels).toEqual(['設備', '吸嘴'])
    expect(findReason(REASONS, 'x')).toBeNull()
    expect(findReason(REASONS, null)).toBeNull()
  })

  it('時間長度：進行中算到 now，時段外不算', () => {
    expect(eventDuration(E[0], 99 * M)).toBe(10 * M)
    expect(eventDuration(E[3], 60 * M)).toBe(10 * M)
    expect(eventDuration(E[0], 99 * M, 5 * M)).toBe(5 * M)
    expect(eventDuration(E[0], 99 * M, 0, 4 * M)).toBe(4 * M)
    expect(eventDuration({ id: 'x', start: 'bad' }, 0)).toBe(0)
    expect(isOpen(E[3])).toBe(true)
    expect(isOpen({ id: 'x', start: 0 })).toBe(true)
    expect(isOpen(E[0])).toBe(false)
  })

  it('時段內的事件（新到舊）與統計', () => {
    expect(eventsInWindow(E, { from: 9 * M, to: 31 * M, now: 60 * M }).map((e) => e.id)).toEqual(['c', 'b', 'a'])
    expect(eventsInWindow([{ id: 'x', start: 'bad' }], {})).toEqual([])
    const s = summarizeDowntime(E, REASONS, { now: 60 * M })
    expect(s.total).toBe((10 + 5 + 2 + 10) * M)
    expect(s.count).toBe(4)
    expect(s.unassigned).toBe(1)
    expect(s.open!.id).toBe('d')
    expect(s.longest!.id).toBe('d') // 10 分（d 在 a 之前出現：新到舊）
    expect(s.byReason.map((r) => [r.id, r.total / M])).toEqual([['feeder', 10], ['nozzle', 10], ['fp', 5], ['', 2]])
    expect(s.byCategory.map((r) => [r.id, r.labels, r.total / M])).toEqual([['equip', ['設備'], 20], ['change', ['換線'], 5], ['', [], 2]])
    // 時段：只算 from 之後
    expect(summarizeDowntime(E, REASONS, { from: 22 * M, now: 60 * M }).total).toBe((3 + 2 + 10) * M)
    expect(summarizeDowntime([], REASONS).open).toBeNull()
  })

  it('換算 OEE 損失（分鐘），沒對應的算在 fallback', () => {
    expect(downtimeToOeeLosses(E, REASONS, { now: 60 * M })).toEqual({ breakdown: 12, setup: 5, minorStops: 10 })
    expect(downtimeToOeeLosses(E.slice(2, 3), REASONS, { now: 60 * M }, 'minorStops')).toEqual({ minorStops: 2 })
    // now 無法解析時退回系統時間（進行中的停機算到現在，數字會很大，但不會是 NaN）
    expect(Number.isFinite(downtimeToOeeLosses(E, REASONS, { now: 'bad' }).minorStops)).toBe(true)
    expect(Number.isFinite(summarizeDowntime(E, REASONS, { now: 'bad' }).total)).toBe(true)
    expect(eventsInWindow(E, { now: 'bad' })).toHaveLength(4)
  })

  it('檢查：先後、未來、重疊', () => {
    expect(validateEvent({ id: 'n', start: 11 * M, end: 19 * M }, E, 60 * M)).toEqual({ ok: true })
    expect(validateEvent({ id: 'n', start: 11 * M, end: 11 * M }, E, 60 * M).reason).toBe('order')
    expect(validateEvent({ id: 'n', start: 70 * M, end: null }, [], 60 * M).reason).toBe('future') // 開始在未來優先於先後順序
    expect(validateEvent({ id: 'n', start: 'bad', end: 1 }, [], 60 * M).reason).toBe('order')
    expect(validateEvent({ id: 'n', start: 61 * M, end: 70 * M }, [], 60 * M).reason).toBe('future')
    const ov = validateEvent({ id: 'n', start: 5 * M, end: 21 * M }, E, 60 * M)
    expect(ov).toMatchObject({ ok: false, reason: 'overlap', with: { id: 'a' } })
    expect(validateEvent({ ...E[0], end: 12 * M }, E, 60 * M).ok).toBe(true) // 跟自己不算重疊
    expect(validateEvent({ id: 'n', start: 55 * M, end: 58 * M }, E, 60 * M).reason).toBe('overlap') // 與進行中的重疊
    expect(validateEvent({ id: 'n', start: 1, end: 2 }, [{ id: 'z', start: 'bad' }], 60 * M).ok).toBe(true)
  })

  it('時間格式與 id', () => {
    expect(formatDuration(65_000)).toBe('1:05')
    expect(formatDuration(3_725_000)).toBe('1:02:05')
    expect(formatDuration(-5)).toBe('0:00')
    expect(downtimeId()).not.toBe(downtimeId())
  })
})
