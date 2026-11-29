import { describe, expect, it } from 'vitest'
import {
  diffRecipe,
  goldenDiff,
  groupRecipeParams,
  recipeAuditEntry,
  sameRecipeValue,
  validateRecipe,
  validateRecipeValue,
  type RecipeParam,
} from '@/components/library/shared/recipe'

const P: RecipeParam[] = [
  { key: 't', label: 'Temp', group: 'Zone', min: 100, max: 200, tolerance: 2, critical: true },
  { key: 'n2', label: 'N2', type: 'boolean' },
  { key: 'fan', label: 'Fan', group: 'Zone', type: 'select', options: [{ value: 'lo', label: 'Low' }, { value: 'hi', label: 'High' }] },
  { key: 'memo', label: 'Memo', type: 'text', optional: true },
  { key: 'name', label: 'Name', type: 'text' },
]

describe('recipe 驗證', () => {
  it('各型別的檢查', () => {
    expect(validateRecipeValue(P[0], 150)).toBeNull()
    expect(validateRecipeValue(P[0], '150')).toBeNull()
    expect(validateRecipeValue(P[0], '')).toBe('required')
    expect(validateRecipeValue(P[0], 'abc')).toBe('type')
    expect(validateRecipeValue(P[0], {})).toBe('type')
    expect(validateRecipeValue(P[0], 99)).toBe('min')
    expect(validateRecipeValue(P[0], 201)).toBe('max')
    expect(validateRecipeValue(P[1], undefined)).toBeNull()
    expect(validateRecipeValue(P[1], 'yes')).toBe('type')
    expect(validateRecipeValue(P[2], 'hi')).toBeNull()
    expect(validateRecipeValue(P[2], 'mid')).toBe('option')
    expect(validateRecipeValue({ key: 'x', label: 'x', type: 'select' }, 'a')).toBe('option')
    expect(validateRecipeValue(P[3], null)).toBeNull()
    expect(validateRecipeValue(P[4], null)).toBe('required')
    expect(validateRecipeValue(P[4], 'ok')).toBeNull()
    expect(validateRecipe(P, { t: 300, n2: true, fan: 'lo', name: 'a' })).toEqual({ t: 'max' })
  })

  it('比較值、差異與分組', () => {
    expect(sameRecipeValue(1, '1.0')).toBe(true)
    expect(sameRecipeValue('', null)).toBe(true)
    expect(sameRecipeValue('', 0)).toBe(false)
    expect(sameRecipeValue(1, 'x')).toBe(false)
    expect(sameRecipeValue('a', 'a')).toBe(true)
    const d = diffRecipe(P, { t: 150, n2: true, fan: 'lo' }, { t: '151', n2: true, fan: 'hi', memo: '' })
    expect(d).toEqual([
      { key: 't', label: 'Temp', from: 150, to: '151', critical: true },
      { key: 'fan', label: 'Fan', from: 'lo', to: 'hi', critical: false },
    ])
    expect(groupRecipeParams(P).map((g) => [g.group, g.params.length])).toEqual([
      ['Zone', 2],
      ['', 3],
    ])
  })

  it('與標準值比較', () => {
    expect(goldenDiff(P[0], 150, undefined)).toEqual({ state: 'none', delta: null })
    expect(goldenDiff(P[0], 150, 150)).toEqual({ state: 'match', delta: 0 })
    expect(goldenDiff(P[0], 151.5, 150)).toEqual({ state: 'within', delta: 1.5 })
    expect(goldenDiff(P[0], 147, 150)).toEqual({ state: 'off', delta: -3 })
    expect(goldenDiff({ key: 'x', label: 'x' }, 0.3, 0.1 + 0.2).state).toBe('match')
    expect(goldenDiff({ key: 'x', label: 'x' }, 1, 2).state).toBe('off') // 沒有容許差
    expect(goldenDiff(P[0], '', 150)).toEqual({ state: 'off', delta: null })
    expect(goldenDiff(P[0], 'abc', 150)).toEqual({ state: 'off', delta: null })
    expect(goldenDiff(P[2], 'lo', 'lo')).toEqual({ state: 'match', delta: null })
    expect(goldenDiff(P[1], false, true).state).toBe('off')
  })

  it('轉成變更紀錄', () => {
    const changes = [
      { key: 't', label: 'Temp', from: 150, to: 160, critical: true, reason: ' new paste ' },
      { key: 'fan', label: 'Fan', from: 'lo', to: 'hi', critical: false },
    ]
    const e = recipeAuditEntry(changes, { user: 'amy', at: 5, target: 'R-1', note: ' trial ' })
    expect(e).toMatchObject({
      at: 5,
      user: 'amy',
      action: 'update',
      target: 'R-1',
      changes: [
        { field: 't', label: 'Temp', from: 150, to: 160 },
        { field: 'fan', label: 'Fan', from: 'lo', to: 'hi' },
      ],
      note: 'trial\nTemp: new paste',
    })
    expect(e.id).toMatch(/^rc/)
    const plain = recipeAuditEntry([changes[1]], { user: 'b', id: 'x1', action: 'approve' }, () => 'never')
    expect(plain).toMatchObject({ id: 'x1', action: 'approve' })
    expect(plain.note).toBeUndefined()
    expect(plain.target).toBeUndefined()
    expect(typeof plain.at).toBe('number')
  })
})
