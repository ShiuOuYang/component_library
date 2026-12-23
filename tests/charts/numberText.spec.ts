import { describe, expect, it, vi } from 'vitest'
import * as d3 from 'd3'
import { countTicks, decimalsIn, numberText, spanDecimals, ticksFormat, tidyNumber, wholeTicks } from '@/components/library/charts/utils/numberText'

describe('numberText：一個數值', () => {
  it('整數部分一位都不少，不縮成科學記號', () => {
    expect(numberText(12345, 4)).toBe('12,345')
    expect(numberText(1234567, 6)).toBe('1,234,567')
    expect(numberText(9123456.4, 4)).toBe('9,123,456')
    expect(numberText(-12345.6, 4)).toBe('−12,346')
  })

  it('小數留到指定的有效位數，去掉尾巴的 0', () => {
    expect(numberText(12.3456, 4)).toBe('12.35')
    expect(numberText(12.3456)).toBe('12.3456')
    expect(numberText(12.5, 4)).toBe('12.5')
    expect(numberText(0.0123456, 4)).toBe('0.01235')
    expect(numberText(0.0000001234, 4)).toBe('0.0000001234')
    expect(numberText(1.234e-10, 4, 1e-10)).toBe('0.0000000001234')
  })

  it('剛好一半時進位（1.45 在電腦裡是 1.44999…）', () => {
    expect(numberText(1.45, 2)).toBe('1.5')
    expect(numberText(2.675, 3)).toBe('2.68')
    expect(numberText(-1.005, 3, 0, 2)).toBe('−1.01')
    expect(numberText(1234.5, 3)).toBe('1,235')
  })

  it('浮點數的雜訊不寫出來', () => {
    expect(numberText(0.1 + 0.2)).toBe('0.3')
    expect(numberText(0.1 + 0.2, 20)).toBe('0.3')
    expect(numberText(1234567.1 + 0.2, 20)).toBe('1,234,567.3')
    expect(numberText(0.3 - 0.1 - 0.2)).toBe('0')
    expect(numberText(10000.3 - 10000.2 - 0.1, 4, 0.5)).toBe('0')
  })

  it('範圍很窄時多留幾位，看得出差別；範圍寬時不變', () => {
    expect(numberText(10000.24, 4)).toBe('10,000')
    expect(numberText(10000.24, 4, 0.5)).toBe('10,000.24')
    expect(numberText(10000.24, 4, 50)).toBe('10,000.2')
    expect(numberText(10000.24, 4, 8000)).toBe('10,000')
    expect(numberText(12.3456, 4, 1)).toBe('12.35')
    expect(numberText(0.1234, 4, 8000)).toBe('0.1234')
  })

  it('可以指定至少留幾位小數', () => {
    expect(numberText(12345.6789, 3, 0, 4)).toBe('12,345.6789')
    expect(numberText(0.000123456, 3, 0, 4)).toBe('0.000123')
  })

  it('0、不是有限的數', () => {
    expect(numberText(0)).toBe('0')
    expect(numberText(-0)).toBe('0')
    expect([NaN, Infinity, -Infinity].map((v) => numberText(v))).toEqual(['—', '—', '—'])
  })
})

describe('spanDecimals：這麼寬的範圍要幾位小數才看得出差別', () => {
  it('範圍越窄留越多位；一千以上不用；沒有範圍時是 0', () => {
    expect([5000, 1000, 400, 40, 4, 0.5, 0.04, 0.0003].map(spanDecimals)).toEqual([0, 0, 0, 1, 2, 3, 4, 6])
    expect([0, -1, NaN, Infinity].map(spanDecimals)).toEqual([0, 0, 0, 0])
    expect(spanDecimals(1e-30), 'd3 最多 20 位小數').toBe(20)
  })
})

describe('ticksFormat：一組刻度', () => {
  const texts = (ticks: number[], compact = false) => ticks.map(ticksFormat(ticks, null, compact))

  it('小數位剛好分得出每一個', () => {
    expect(texts([0, 5, 10])).toEqual(['0', '5', '10'])
    expect(texts([0, 2.5, 5])).toEqual(['0', '2.5', '5'])
    expect(texts([10000.1, 10000.15, 10000.2])).toEqual(['10,000.1', '10,000.15', '10,000.2'])
    expect(texts([0, 0.0005, 0.001])).toEqual(['0', '0.0005', '0.001'])
    expect(texts([-0.5, 0, 0.5])).toEqual(['−0.5', '0', '0.5'])
  })

  it('各種大小、各種範圍：都不重複，讀回來差不到一格的百分之一', () => {
    for (const low of [0, 1, 99.9, 10000, -5000, 1e6, 0.001])
      for (const span of [1e-6, 0.0003, 0.07, 0.5, 3, 42, 900, 12345, 7.7e6, 3e9])
        for (const compact of [false, true]) {
          const ticks = d3.ticks(low, low + span, 6)
          const list = texts(ticks, compact)
          expect(new Set(list).size, `${low} + ${span}：${list.join(' | ')}`).toBe(ticks.length)
          const read = list.map((s) => Number(s.replace(/,/g, '').replace('−', '-').replace(/[kMB]$/, '')) * ({ k: 1e3, M: 1e6, B: 1e9 }[s.slice(-1)] ?? 1))
          const gap = ticks[1] - ticks[0]
          read.forEach((v, i) => expect(Math.abs(v - ticks[i]), list.join(' | ')).toBeLessThan(gap / 100))
          expect(list.join()).not.toMatch(/[eµn]|\dm/)
        }
  })

  it('大數縮寫；縮寫後分不出來就寫完整；小於 1 的不寫成 500m', () => {
    expect(texts([0, 500, 1000, 1500], true)).toEqual(['0', '500', '1k', '1.5k'])
    expect(texts([-2e6, 0, 2e6], true)).toEqual(['−2M', '0', '2M'])
    expect(texts([0, 2e9, 4e9], true)).toEqual(['0', '2B', '4B'])
    expect(texts([10000.1, 10000.2], true)).toEqual(['10,000.1', '10,000.2'])
    expect(texts([1200000, 1200500], true)).toEqual(['1,200,000', '1,200,500'])
    expect(texts([0, 0.5, 1], true)).toEqual(['0', '0.5', '1'])
  })

  it('有給格式就用它；只有一個刻度、沒有刻度都不出錯', () => {
    const custom = (v: number) => `${v} mm`
    expect(ticksFormat([1, 2], custom)).toBe(custom)
    expect(texts([0.125])).toEqual(['0.125'])
    expect(texts([0])).toEqual(['0'])
    expect(ticksFormat([])(3)).toBe('3')
  })
})

describe('tidyNumber：同一套規則，給的是數字', () => {
  it('整數部分不動，小數去掉雜訊', () => {
    expect(tidyNumber(9123456)).toBe(9123456)
    expect(tidyNumber(9579628.8)).toBe(9579629)
    expect(tidyNumber(0.1 + 0.2)).toBe(0.3)
    expect(tidyNumber(0.3 - 0.1 - 0.2)).toBe(0)
    expect(tidyNumber(12.3456789, 3)).toBe(12.3)
    expect(tidyNumber(10000.23456, 6, 0.5)).toBe(10000.235)
    expect(tidyNumber(NaN)).toBeNaN()
  })
})

describe('decimalsIn：資料寫到小數第幾位', () => {
  it('取最多的一筆；不超過上限，數值都很小時放寬', () => {
    expect(decimalsIn([1, 2, 300])).toBe(0)
    expect(decimalsIn([1, 2.5, 3.25])).toBe(2)
    expect(decimalsIn([1 / 3, 10])).toBe(4)
    expect(decimalsIn([1 / 3, 10], 6)).toBe(6)
    expect(decimalsIn([0.1 + 0.2])).toBe(1)
    expect(decimalsIn([0.0000012, 0.0000034])).toBe(7)
    expect(decimalsIn([1e-7, 2.5e-7])).toBe(8)
    expect(decimalsIn([])).toBe(0)
    expect(decimalsIn([NaN, Infinity, 0.5])).toBe(1)
  })
})

describe('wholeTicks：件數的刻度', () => {
  it('只留整數', () => {
    expect(wholeTicks(d3.ticks(0, 1, 4))).toEqual([0, 1])
    expect(wholeTicks(d3.ticks(0, 2, 5))).toEqual([0, 1, 2])
    expect(wholeTicks(d3.ticks(0, 400, 4))).toEqual(d3.ticks(0, 400, 4))
  })
})

describe('countTicks：資料都是整數時才只標整數', () => {
  const half = [0, 0.5, 1, 1.5, 2]
  it('是整數就只留整數，不是就照原本的', () => {
    expect(countTicks(half, () => true)).toEqual([0, 1, 2])
    expect(countTicks(half, () => false)).toEqual(half)
  })

  it('刻度本來就都是整數時不用看資料', () => {
    const whole = vi.fn(() => true)
    expect(countTicks([0, 10, 20], whole)).toEqual([0, 10, 20])
    expect(whole).not.toHaveBeenCalled()
  })

  it('放大到兩個整數之間時照樣標小數', () => {
    expect(countTicks([3.2, 3.4, 3.6, 3.8], () => true)).toEqual([3.2, 3.4, 3.6, 3.8])
    expect(countTicks([2.8, 3, 3.2], () => true)).toEqual([2.8, 3, 3.2])
  })
})
