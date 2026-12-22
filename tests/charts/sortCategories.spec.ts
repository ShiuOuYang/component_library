import { describe, expect, it } from 'vitest'
import { sortCategories, sortCategoryLabels } from '@/components/library/charts/utils/sortCategories'

describe('sortCategories', () => {
  it('整組都是數字時照數值排，保留原本的型別', () => {
    expect(sortCategories([10, 9, 2])).toEqual([2, 9, 10])
    expect(sortCategories(['10', 9, '-1.5'])).toEqual(['-1.5', 9, '10'])
  })

  it('文字裡的數字也照大小排', () => {
    expect(sortCategoryLabels(['W10', 'W2', 'W1', 'W11'])).toEqual(['W1', 'W2', 'W10', 'W11'])
    expect(sortCategoryLabels(['第 12 站', '第 3 站', '第 1 站'])).toEqual(['第 1 站', '第 3 站', '第 12 站'])
    expect(sortCategoryLabels(['2026-W10', '2025-W52', '2026-W9'])).toEqual(['2025-W52', '2026-W9', '2026-W10'])
  })

  it('有一個不是數字就當文字；空字串不算數字', () => {
    expect(sortCategories(['10', 'B', '9'])).toEqual(['9', '10', 'B'])
    expect(sortCategories(['', '10', '9'])).toEqual(['', '9', '10'])
    // 當成數字的話是 0，會排到負數後面
    expect(sortCategories(['10', '-5', ''])).toEqual(['', '-5', '10'])
  })

  it('不改到傳進來的陣列', () => {
    const values = ['b', 'a']
    sortCategories(values)
    expect(values).toEqual(['b', 'a'])
  })
})
