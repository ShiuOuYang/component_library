import { describe, expect, it } from 'vitest'
import {
  applyColumnSettings,
  defaultColumnSettings,
  normalizeColumnSettings,
  orderedColumnKeys,
  sameColumnSettings,
} from '@/components/library/shared/columnSettings'

const cols = [
  { key: 'wo', label: '工單', locked: true },
  { key: 'line', label: '產線' },
  { key: 'qty', label: '數量' },
  { key: 'note', label: '備註', hidden: true },
]

describe('columnSettings', () => {
  it('預設值：順序照欄位、預設隱藏、預設固定', () => {
    expect(defaultColumnSettings([...cols, { key: 'op', label: '操作', fixed: 'end' }])).toEqual({
      order: ['wo', 'line', 'qty', 'note', 'op'],
      hidden: ['note'],
      fixed: { op: 'end' },
    })
    expect(normalizeColumnSettings(cols, null)).toEqual(defaultColumnSettings(cols))
  })

  it('normalize：去掉不存在的欄、新欄插在預設順序的前一欄後面、鎖定欄不能隱藏', () => {
    const s = normalizeColumnSettings(
      [...cols.slice(0, 2), { key: 'spec', label: '規格' }, ...cols.slice(2)],
      { order: ['qty', 'gone', 'line', 'wo', 'qty', 'note'], hidden: ['wo', 'gone', 'line'], fixed: { line: 'start', gone: 'end', qty: null, note: 'middle' as never } },
    )
    expect(s.order).toEqual(['qty', 'line', 'spec', 'wo', 'note'])
    expect(s.hidden).toEqual(['line'])
    expect(s.fixed).toEqual({ line: 'start', qty: null })
  })

  it('normalize：壞掉的資料當預設；全部隱藏時拿回前面的欄', () => {
    expect(normalizeColumnSettings(cols, 'oops' as never)).toEqual(defaultColumnSettings(cols))
    const free = cols.map((c) => ({ ...c, locked: false }))
    const s = normalizeColumnSettings(free, { order: ['qty', 'wo', 'line', 'note'], hidden: ['wo', 'line', 'qty', 'note'] }, 2)
    expect(s.hidden).toEqual(['line', 'note'])
  })

  it('sameColumnSettings：hidden 不看順序；fixed 的 null 與沒有不同', () => {
    const a = { order: ['a', 'b'], hidden: ['a', 'b'], fixed: {} }
    expect(sameColumnSettings(a, { order: ['a', 'b'], hidden: ['b', 'a'], fixed: {} })).toBe(true)
    expect(sameColumnSettings(a, { order: ['b', 'a'], hidden: ['a', 'b'], fixed: {} })).toBe(false)
    expect(sameColumnSettings(a, { ...a, fixed: { a: null } })).toBe(false)
    expect(sameColumnSettings(null, null)).toBe(true)
    expect(sameColumnSettings(a, null)).toBe(false)
  })

  it('orderedColumnKeys：固定在左的在前、右的在後', () => {
    expect(orderedColumnKeys({ order: ['a', 'b', 'c', 'd'], hidden: [], fixed: { c: 'start', a: 'end', b: null } })).toEqual(['c', 'b', 'd', 'a'])
  })

  it('applyColumnSettings：隱藏、排序、固定；沒設定的欄跟著原本的前一欄；沒有 state 時原樣', () => {
    const table = [
      { type: 'selection', key: '__sel', title: '' },
      { key: 'wo', title: '工單' },
      { key: 'line', title: '產線', fixed: 'start' as const },
      { key: 'qty', title: '數量' },
      { key: '__op', title: '操作' },
      { key: 'note', title: '備註' },
    ]
    const state = { order: ['qty', 'wo', 'line', 'note'], hidden: ['note'], fixed: { line: null, wo: 'start' as const } }
    const out = applyColumnSettings(table, state)
    expect(out.map((c) => c.key)).toEqual(['wo', '__sel', 'qty', '__op', 'line'])
    expect(out[0]).toMatchObject({ key: 'wo', fixed: 'start' })
    expect(out.find((c) => c.key === 'line')!.fixed).toBeUndefined()
    // 沒動到的欄是原本的物件
    expect(out.find((c) => c.key === 'qty')).toBe(table[3])
    expect(table[2].fixed).toBe('start')
    expect(applyColumnSettings(table, null)).toEqual(table)
  })

  it('applyColumnSettings：自訂 keyOf；沒有 key 時用 title', () => {
    const table = [{ title: 'A' }, { title: 'B' }]
    expect(applyColumnSettings(table, { order: ['B', 'A'], hidden: [], fixed: {} }).map((c) => c.title)).toEqual(['B', 'A'])
    const fields = [{ field: 'x' }, { field: 'y' }]
    expect(applyColumnSettings(fields, { order: ['y', 'x'], hidden: ['x'], fixed: {} }, { keyOf: (c) => c.field })).toEqual([{ field: 'y' }])
  })
})
