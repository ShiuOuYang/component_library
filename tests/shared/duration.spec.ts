import { describe, expect, it } from 'vitest'
import { formatDuration, parseDuration, roundDuration } from '@/components/library/shared/duration'
import { zhTW } from '@/components/library/shared/locale'

describe('parseDuration', () => {
  it('單位組合、小數、尾端省略單位、全形', () => {
    expect(parseDuration('1h30m')).toBe(5400)
    expect(parseDuration(' 1 H 30 Min ')).toBe(5400)
    expect(parseDuration('1.5h')).toBe(5400)
    expect(parseDuration('2d 4h')).toBe(2 * 86400 + 4 * 3600)
    expect(parseDuration('1h30')).toBe(5400)
    expect(parseDuration('1h30m10')).toBe(5410)
    expect(parseDuration('1h, 15s')).toBe(3615)
    expect(parseDuration('\uFF11h\uFF13\uFF10m')).toBe(5400)
  })

  it('時鐘格式：預設 時:分，clockPair ms 時是 分:秒；分秒超過 59 無效', () => {
    expect(parseDuration('1:30')).toBe(5400)
    expect(parseDuration('1:30', { clockPair: 'ms' })).toBe(90)
    expect(parseDuration('1:30:15')).toBe(5415)
    expect(parseDuration('1:75')).toBeNaN()
  })

  it('純數字依 numberUnit；ISO 8601；空白 null；看不懂 NaN', () => {
    expect(parseDuration('90')).toBe(5400)
    expect(parseDuration('90', { numberUnit: 's' })).toBe(90)
    expect(parseDuration('PT1H30M')).toBe(5400)
    expect(parseDuration('P1DT2H')).toBe(93600)
    expect(parseDuration('  ')).toBeNull()
    expect(parseDuration(null)).toBeNull()
    for (const bad of ['abc', '1x', '30 1h', 'PT', '-5', '1s30', 'h']) expect(parseDuration(bad), bad).toBeNaN()
  })

  it('語系別名：中文「1 小時 30 分」，格式化後的文字可以再解析回來', () => {
    const a = zhTW.durationInput.aliases
    const aliases = { d: a.d.split(' '), h: a.h.split(' '), min: a.min.split(' '), s: a.s.split(' ') }
    expect(parseDuration('1小時30分', { aliases })).toBe(5400)
    expect(parseDuration('2 天 3 時', { aliases })).toBe(2 * 86400 + 3 * 3600)
    const text = formatDuration(5415, { smallestUnit: 's', part: zhTW.durationInput.part })
    expect(text).toBe('1 小時 30 分鐘 15 秒')
    expect(parseDuration(text, { aliases })).toBe(5415)
  })
})

describe('formatDuration', () => {
  it('units：省略 0 的部分、依最小單位四捨五入、largestUnit', () => {
    expect(formatDuration(5400)).toBe('1h 30m')
    expect(formatDuration(3600)).toBe('1h')
    expect(formatDuration(0)).toBe('0m')
    expect(formatDuration(89)).toBe('1m')
    expect(formatDuration(26 * 3600)).toBe('26h')
    expect(formatDuration(26 * 3600, { largestUnit: 'd' })).toBe('1d 2h')
    expect(formatDuration(null)).toBe('')
    expect(formatDuration(Number.NaN)).toBe('')
    expect(roundDuration(89, 'min')).toBe(60)
  })

  it('clock：h:mm、h:mm:ss、m:ss', () => {
    expect(formatDuration(5400, { style: 'clock' })).toBe('1:30')
    expect(formatDuration(5415, { style: 'clock', smallestUnit: 's' })).toBe('1:30:15')
    expect(formatDuration(90, { style: 'clock', largestUnit: 'min', smallestUnit: 's' })).toBe('1:30')
    expect(formatDuration(30 * 3600, { style: 'clock', largestUnit: 'd' })).toBe('30:00')
  })
})
