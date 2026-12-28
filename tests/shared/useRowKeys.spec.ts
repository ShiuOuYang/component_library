import { describe, expect, it } from 'vitest'
import { effectScope, reactive, ref, shallowRef } from 'vue'
import { matchRows, useRowKeys } from '@/components/library/shared/useRowKeys'

const words = (s: string) => s.split(' ').filter(Boolean)
const o = (names: string[]) => names.map((n) => ({ n }))

describe('matchRows：更新後的每一列原本是第幾列', () => {
  it.each([
    ['一樣', 'a b c', 'a b c', '0 1 2'],
    ['前面多一列', 'a b c', 'n a b c', '-1 0 1 2'],
    ['前面多一列、中間那一列改了', 'a b c', 'n a B c', '-1 0 1 2'],
    ['前面多一列、第一列改了', 'a b c', 'n A b c', '-1 0 1 2'],
    ['拿掉中間', 'a b c', 'a c', '0 2'],
    ['全部改了', 'a b c', 'A B C', '0 1 2'],
    ['最後一列改了', 'a b c', 'a b C', '0 1 2'],
    ['同樣的，後面多一列', 'x x x', 'x x x x', '0 1 2 -1'],
    ['同樣的，前面多一列別的', 'x y x y', 'n x y x y', '-1 0 1 2 3'],
    ['重新排', 'a b c d', 'd c b a', '3 2 1 0'],
    ['清空', 'a b', '', ''],
    ['從沒有開始', '', 'a b', '-1 -1'],
  ])('沒有編號：%s', (_, before, now, is) => {
    expect(matchRows(o(words(before)), o(words(now)))).toEqual(words(is).map(Number))
    expect(matchRows(words(before), words(now))).toEqual(words(is).map(Number))
  })

  it('有編號的只看編號：內容改了還是它，編號不同就是別的', () => {
    const idOf = (r: { id: number }) => r.id
    expect(matchRows([{ id: 1, n: 'a' }, { id: 2, n: 'b' }], [{ id: 2, n: 'B' }, { id: 1, n: 'a' }], idOf)).toEqual([1, 0])
    // 內容、位置都一樣也不認
    expect(matchRows([{ id: 1, n: 'a' }], [{ id: 9, n: 'a' }], idOf)).toEqual([-1])
  })
  it('有的有編號有的沒有：沒有的才用猜的，不會猜到有編號的那一列去', () => {
    const idOf = (r: { id?: number }) => r.id
    expect(matchRows([{ id: 1, n: 'a' }, { n: 'b' }], [{ n: '新' }, { id: 1, n: 'a' }, { n: 'b' }], idOf)).toEqual([-1, 0, 1])
    expect(matchRows([{ id: 1, n: 'a' }, { n: 'b' }], [{ id: 1, n: 'a' }, { n: 'B' }], idOf)).toEqual([0, 1])
    expect(matchRows([{ id: 1, n: 'a' }], [{ n: 'a' }], idOf)).toEqual([-1])
  })
  it('同一個物件：內容一樣的兩列對調也認得出來', () => {
    const [a, b] = o(['x', 'x'])
    expect(matchRows([a, b], [b, a])).toEqual([1, 0])
  })
  it('一萬列也認得完（最慢的：內容只有兩種）', () => {
    const big = (from: number) => Array.from({ length: 10000 }, (_, i) => ({ n: (i + from) % 2 }))
    const started = performance.now()
    expect(matchRows(big(0), big(1))[1]).toBe(0)
    expect(performance.now() - started).toBeLessThan(2000)
  })
})

describe('useRowKeys', () => {
  it('同一列的 key 不變，新的一列用新的，拿掉的不再用', () => {
    const rows = shallowRef(o(['a', 'b']))
    const scope = effectScope()
    const keys = scope.run(() => useRowKeys(() => rows.value))!
    expect(keys.value).toEqual([1, 2])
    rows.value = o(['n', 'a', 'b'])
    expect(keys.value).toEqual([3, 1, 2])
    rows.value = o(['a', 'b'])
    expect(keys.value).toEqual([1, 2])
    rows.value = o(['n', 'a', 'b'])
    expect(keys.value).toEqual([4, 1, 2])
    scope.stop()
  })
  it('直接在原本的陣列上增減也跟得上', () => {
    const rows = reactive(o(['a', 'b']))
    const version = ref(0)
    const scope = effectScope()
    const keys = scope.run(() => useRowKeys(() => (void version.value, rows)))!
    expect(keys.value).toEqual([1, 2])
    rows.unshift({ n: 'n' })
    expect(keys.value).toEqual([3, 1, 2])
    rows.splice(1, 1)
    expect(keys.value).toEqual([3, 2])
    scope.stop()
  })
  it('外面沒有保留：一開始就是空的', () => {
    const scope = effectScope()
    expect(scope.run(() => useRowKeys(() => []))!.value).toEqual([])
    scope.stop()
  })
})
