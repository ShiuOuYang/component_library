import { describe, expect, it } from 'vitest'
import { changeStarts, diffHunks, diffInline, diffSequence, diffStats, diffText, splitLines, tokenize } from '@/components/library/shared/textDiff'

/** 套用編輯腳本：equal + insert 應該剛好組回 b，equal + delete 組回 a */
function check<T>(a: T[], b: T[]) {
  const ops = diffSequence(a, b)
  expect(ops.filter((o) => o.type !== 'insert').map((o) => a[o.a])).toEqual(a)
  expect(ops.filter((o) => o.type !== 'delete').map((o) => b[o.b])).toEqual(b)
  return ops
}

describe('diffSequence', () => {
  it('編輯腳本組得回兩邊，而且是最短的', () => {
    const ops = check([...'ABCABBA'], [...'CBABAC'])
    expect(ops.filter((o) => o.type !== 'equal').length).toBe(5)
    check([], [1, 2])
    check([1, 2], [])
    check([1, 2, 3], [1, 2, 3])
    expect(check([1, 2, 3], [1, 2, 3]).every((o) => o.type === 'equal')).toBe(true)
  })

  it('隨機序列都組得回來', () => {
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) % 4
    for (let t = 0; t < 50; t++) {
      const a = Array.from({ length: rnd() * 5 + rnd() }, rnd)
      const b = Array.from({ length: rnd() * 5 + rnd() }, rnd)
      check(a, b)
    }
  })

  it('差異超過 maxEdits 時退回整段刪除＋新增（結果仍正確）', () => {
    const a = Array.from({ length: 50 }, (_, i) => i)
    const b = Array.from({ length: 50 }, (_, i) => i + 100)
    const ops = diffSequence(a, b, Object.is, 10)
    expect(ops.filter((o) => o.type === 'delete').length).toBe(50)
    expect(ops.filter((o) => o.type === 'insert').length).toBe(50)
  })
})

describe('diffText', () => {
  const before = '1. 確認錫膏回溫 4 小時\n2. 印刷速度 40 mm/s\n3. 刮刀壓力 6 kg\n4. 目檢\n'
  const after = '1. 確認錫膏回溫 4 小時\n2. 印刷速度 45 mm/s\n3. 刮刀壓力 6 kg\n3.5 SPI 檢查厚度\n'

  it('相同、修改（行內逐字）、刪除＋新增配對；行號正確', () => {
    const lines = diffText(before, after)
    expect(lines.map((l) => [l.type, l.leftNo, l.rightNo])).toEqual([
      ['equal', 1, 1],
      ['changed', 2, 2],
      ['equal', 3, 3],
      ['changed', 4, 4],
    ])
    expect(lines[1].leftParts).toEqual([{ text: '2. 印刷速度 ', changed: false }, { text: '40', changed: true }, { text: ' mm/s', changed: false }])
    expect(lines[1].rightParts?.find((p) => p.changed)?.text).toBe('45')
    // 「4. 目檢」和「3.5 SPI 檢查厚度」幾乎不像：整行標示，不拆碎片
    expect(lines[3].leftParts).toEqual([{ text: '4. 目檢', changed: true }])
    expect(diffStats(lines)).toEqual({ added: 0, removed: 0, changed: 2 })
  })

  it('多出來的行維持新增 / 刪除', () => {
    const lines = diffText('a\nb', 'a\nB\nc\nd')
    expect(lines.map((l) => l.type)).toEqual(['equal', 'changed', 'added', 'added'])
    expect(diffText('a\nb\nc', 'a').map((l) => l.type)).toEqual(['equal', 'removed', 'removed'])
    expect(diffText('', '').length).toBe(0)
  })

  it('忽略空白 / 大小寫', () => {
    expect(diffText('a  b\nX', ' a b \nx', { ignoreWhitespace: true, ignoreCase: true }).every((l) => l.type === 'equal')).toBe(true)
    expect(diffText('a  b', 'a b').map((l) => l.type)).toEqual(['changed'])
  })

  it('splitLines / tokenize', () => {
    expect(splitLines('a\r\nb\rc\n')).toEqual(['a', 'b', 'c'])
    expect(tokenize('Temp 溫度=245℃')).toEqual(['Temp', ' ', '溫', '度', '=', '245', '℃'])
    expect(diffInline('abc', 'xyz')).toBeNull()
  })
})

describe('diffHunks / changeStarts', () => {
  const lines = diffText(Array.from({ length: 20 }, (_, i) => `L${i}`).join('\n'), Array.from({ length: 20 }, (_, i) => (i === 10 ? 'X' : `L${i}`)).join('\n'))

  it('只保留變更前後 context 行，其餘摺疊', () => {
    const items = diffHunks(lines, 2)
    expect(items[0]).toEqual({ kind: 'gap', from: 0, to: 8 })
    expect(items.filter((i) => i.kind === 'line').map((i) => (i.kind === 'line' ? i.index : -1))).toEqual([8, 9, 10, 11, 12])
    expect(items[items.length - 1]).toEqual({ kind: 'gap', from: 13, to: 20 })
  })

  it('只差 1 行的空檔不摺', () => {
    const l2 = diffText('a\nb\nc\nd\ne', 'A\nb\nc\nd\nE')
    expect(diffHunks(l2, 1).every((i) => i.kind === 'line')).toBe(true)
    expect(changeStarts(l2)).toEqual([0, 4])
  })
})
