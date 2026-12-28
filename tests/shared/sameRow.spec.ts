import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { copyOf, firstKept, keepIndex, nearest, sameContent } from '@/components/library/shared/sameRow'

const id = (row: { id: string }) => row.id
const rows = (text: string) => text.split(' ').filter(Boolean).map((x) => ({ id: x }))

describe('nearest：離原本位置最近的那一筆', () => {
  it.each([
    ['還在原位', 'a b c', 1, 'b', 1],
    ['往後移了', 'n a b c', 1, 'b', 2],
    ['往前移了', 'b c', 1, 'b', 0],
    ['兩個一樣遠：前面的', 'x a x', 1, 'x', 0],
    ['兩個，近的在後面', 'x a b c x d', 3, 'x', 4],
    ['原本的位置已經超出去', 'a b', 9, 'a', 0],
    ['沒有', 'a b c', 1, 'z', -1],
    ['空的', '', 0, 'a', -1],
  ])('%s', (_, now, at, key, is) => {
    expect(nearest(rows(now), at, (r) => r.id === key)).toBe(is)
  })
})

describe('firstKept：從第 at 筆往後找第一筆還在的', () => {
  it.each([
    ['還在', 'a b c', 'n a b c', 1, { was: 1, is: 2 }],
    ['不見了：下一筆', 'a b c d', 'a d', 1, { was: 3, is: 1 }],
    ['後面都不見了：前一筆', 'a b c d', 'a b', 3, { was: 1, is: 1 }],
    ['全部換掉', 'a b', 'x y', 0, null],
    ['原本是空的', '', 'x y', 0, null],
    ['現在是空的', 'a b', '', 1, null],
  ])('%s', (_, before, now, at, is) => {
    expect(firstKept(rows(before), rows(now), at, id)).toEqual(is)
  })
  it('還是同一個物件的不用整份比', () => {
    const before = rows('a b c')
    let asked = 0
    const keyOf = (r: { id: string }) => (asked++, r.id)
    expect(firstKept(before, before.slice(1), 2, keyOf)).toEqual({ was: 2, is: 1 })
    expect(firstKept(before, [...before, ...rows('d')], 1, keyOf)).toEqual({ was: 1, is: 1 })
    expect(asked).toBe(0)
  })
  it('同樣的不只一筆：離原位最近的', () => {
    expect(firstKept(rows('x y x y x'), rows('n x y x y x'), 2, id)).toEqual({ was: 2, is: 1 })
    expect(firstKept(['a', 'b'], ['c', 'a', 'b'], 1, (x) => x)).toEqual({ was: 1, is: 2 })
  })
})

it.each([
  ['前面多一筆：跟著同一個鄰居', 'a b c', 'n a b c', 2, 3],
  ['最前面的還是最前面', 'a b', 'n a b', 0, 0],
  ['最後面的還是接在同一個後面', 'a b', 'a b n', 2, 2],
  ['前面那一個不見了：再往前一個', 'a b c', 'a c', 2, 1],
  ['前面的全部不見了', 'a b c', 'c', 2, 0],
  ['鄰居換了位置', 'a b c', 'c b a', 1, 3],
  ['超出去的', 'a b', 'a b', 9, 2],
])('keepIndex %s', (_, before, now, index, is) => {
  expect(keepIndex(before.split(' '), now.split(' '), index)).toBe(is)
})

describe('sameContent：內容一樣就算同一份', () => {
  const at = () => new Date('2026-12-28T08:00:00')
  const fn = () => 1
  it.each([
    [[{ a: 1, b: [1, 2] }], [{ a: 1, b: [1, 2] }], true],
    [[{ a: 1 }], [{ a: 2 }], false],
    [[{ a: 1 }], [{ a: 1 }, { a: 1 }], false],
    [{ a: undefined }, { b: undefined }, false],
    [{ a: 1, b: undefined }, { a: 1 }, false],
    [at(), at(), true],
    [at(), new Date(0), false],
    [at(), {}, false],
    [[], {}, false],
    [NaN, NaN, true],
    [null, {}, false],
    [null, undefined, false],
    ['1', 1, false],
    [{ on: fn }, { on: fn }, true],
    [{ on: () => 1 }, { on: () => 1 }, false],
  ])('%j ／ %j', (a, b, is) => {
    expect(sameContent(a, b)).toBe(is)
    expect(sameContent(b, a)).toBe(is)
  })
})

it('copyOf：只有會在原地增減的才抄一份', () => {
  const plain = [1, 2]
  expect(copyOf(plain)).toBe(plain)
  const live = reactive([1, 2])
  const before = copyOf(live)
  live.push(3)
  expect(before).toEqual([1, 2])
})
