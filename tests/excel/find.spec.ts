import { describe, expect, it } from 'vitest'
import { textFinder } from '@/components/library/excel/editor/find'

/** 尋找的比對：照打的字找，不是萬用字元，也不是正規表示式 */

const has = (find: string, text: string, options = {}) => textFinder(find, options)!.has(text)
const swap = (find: string, text: string, to: string, options = {}) => textFinder(find, options)!.swap(text, to)

describe('textFinder', () => {
  it('沒有打字：不找', () => {
    expect(textFinder('')).toBeNull()
  })

  it('不分大小寫、全形半形；空格也一樣', () => {
    expect(['smt-1', 'SMT-1', 'ＳＭＴ－１', '重工 ｓｍｔ-1 完成'].map((text) => has('Smt-1', text))).toEqual([true, true, true, true])
    expect(has('ＳＭＴ－１', 'smt-1')).toBe(true)
    expect([has('A B', 'A　B'), has('A　B', 'A B')]).toEqual([true, true])
    expect(has('SMT-1', 'SMT1')).toBe(false)
    // 中文標點也有全形、半形
    expect([has('(主)', '電源（主）'), has('10％', '10%')]).toEqual([true, true])
  })

  it('要一模一樣：差一個都不算', () => {
    const exact = { exact: true }
    expect([has('SMT', 'SMT-1', exact), has('SMT', 'smt-1', exact), has('SMT', 'ＳＭＴ-1', exact)]).toEqual([true, false, false])
  })

  it('整格：前後不能有別的字', () => {
    const whole = { whole: true }
    expect([has('5', '5', whole), has('5', '15', whole), has('5', '5 ', whole), has('ok', 'OK', whole)]).toEqual([true, false, false, true])
    expect(has('ok', 'OK', { whole: true, exact: true })).toBe(false)
  })

  it('* ? . \\ [ $ 都是那個字本身', () => {
    expect([has('10*20', '尺寸 10*20'), has('10*20', '尺寸 1020'), has('a?c', 'abc'), has('3.3', '313')]).toEqual([true, false, false, false])
    for (const sign of [...'.*+?^${}()|[]\\/-']) for (const exact of [true, false]) expect([has(sign, `a${sign}b`, { exact }), has(sign, 'ab', { exact })], sign).toEqual([true, false])
  })

  it('換掉每一處；換成的字裡有 $& 也是照打的', () => {
    expect(swap('smt', 'SMT-1、smt-2、ＳＭＴ-3', 'DIP')).toBe('DIP-1、DIP-2、DIP-3')
    expect(swap('A', 'A-A', '$&$1')).toBe('$&$1-$&$1')
    expect(swap('A', 'A-a', '', { exact: true })).toBe('-a')
    expect([swap('5', '5', '7', { whole: true }), swap('5', '15', '7', { whole: true })]).toEqual(['7', '15'])
  })

  it('一個字佔兩個碼位的（罕用字、表情符號）不會切成一半', () => {
    expect([has('𠮷', '𠮷野家'), has('👍', '合格👍'), swap('𠮷', '𠮷野家', '吉')]).toEqual([true, true, '吉野家'])
    // 😀 的前半跟 😁 一樣
    expect(has('😀', '😁')).toBe(false)
  })
})
