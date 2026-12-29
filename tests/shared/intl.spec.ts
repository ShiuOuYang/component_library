import { afterEach, describe, expect, it, vi } from 'vitest'
import { compareIgnoreCase, compareLoose, compareNatural, FULL_TIME, localeDate, localeNumber } from '@/components/library/shared/intl'

/** 寫出來的要跟每次都重新準備的一樣，只是比較快 */
afterEach(() => vi.restoreAllMocks())

const AT = new Date(2026, 2, 9, 8, 5, 3)

describe('排序', () => {
  const NAMES = ['L10', 'l2', 'L2', 'A-3', 'a-12', '站 10', '站 9', '', 'é', 'e', '10', '9']

  it.each([
    ['compareNatural', compareNatural, { numeric: true }],
    ['compareLoose', compareLoose, { numeric: true, sensitivity: 'base' }],
    ['compareIgnoreCase', compareIgnoreCase, { sensitivity: 'base' }],
  ] as const)('%s 跟 localeCompare 一樣', (_, compare, options) => {
    for (const a of NAMES) for (const b of NAMES) expect(Math.sign(compare(a, b)), `${a}、${b}`).toBe(Math.sign(a.localeCompare(b, undefined, options)))
  })

  it('數字照大小排；要不要分大小寫看用哪一個', () => {
    expect(['L10', 'L2', 'L1'].sort(compareNatural)).toEqual(['L1', 'L2', 'L10'])
    expect(compareNatural('l1', 'L1')).not.toBe(0)
    expect(compareLoose('l1', 'L1')).toBe(0)
    expect(compareIgnoreCase('a10', 'A9')).toBeLessThan(0)
  })
})

describe('數字', () => {
  it.each([
    ['zh-TW', {}],
    ['en-US', { maximumFractionDigits: 1 }],
    [undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }],
    ['de-DE', { style: 'percent' }],
  ] as [string | undefined, Intl.NumberFormatOptions][])('%s %o 跟 toLocaleString 一樣', (locale, options) => {
    for (const n of [0, -0, 1234567.891, -0.005, 1e21, NaN, Infinity]) expect(localeNumber(n, locale, options)).toBe(n.toLocaleString(locale, options))
  })

  it('不用給 options', () => {
    expect(localeNumber(12345.6789, 'en-US')).toBe('12,345.679')
  })

  it('同一種寫法只準備一次', () => {
    const made = vi.spyOn(Intl, 'NumberFormat')
    for (let i = 0; i < 500; i++) localeNumber(i, 'fr-FR', { maximumFractionDigits: 3 })
    expect(made).toHaveBeenCalledTimes(1)
    localeNumber(1, 'fr-FR', { maximumFractionDigits: 4 })
    localeNumber(1, 'ja-JP', { maximumFractionDigits: 3 })
    expect(made).toHaveBeenCalledTimes(3)
  })
})

describe('時間', () => {
  it.each([
    ['zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }],
    ['en-US', { weekday: 'short', month: 'short', day: 'numeric' }],
    [undefined, { hour: '2-digit', minute: '2-digit' }],
  ] as [string | undefined, Intl.DateTimeFormatOptions][])('%s %o 跟 toLocaleString 一樣', (locale, options) => {
    expect(localeDate(AT, locale, options)).toBe(AT.toLocaleString(locale, options))
    expect(localeDate(AT.getTime(), locale, options)).toBe(AT.toLocaleString(locale, options))
  })

  it('FULL_TIME 就是 toLocaleString 只寫 hour12: false 的樣子', () => {
    for (const locale of ['zh-TW', 'en-US', 'ja-JP', 'de-DE', undefined]) expect(localeDate(AT, locale, FULL_TIME)).toBe(AT.toLocaleString(locale, { hour12: false }))
  })

  it('看不懂的時間不丟錯', () => {
    expect(localeDate(new Date('沒有這一天'), 'zh-TW', FULL_TIME)).toBe('Invalid Date')
    expect(localeDate(NaN, 'zh-TW', FULL_TIME)).toBe('Invalid Date')
  })
})
