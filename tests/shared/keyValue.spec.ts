import { describe, expect, it } from 'vitest'
import { duplicateKeyIndexes, fromKeyValueObject, parseKeyValueText, toKeyValueObject } from '@/components/library/shared/keyValue'

describe('keyValue helpers', () => {
  it('parseKeyValueText：= / : / Tab，略過空白行與 # 註解，沒有分隔符號只有 key', () => {
    expect(parseKeyValueText('TEMP=180\n\n# comment\nSpeed: 1.2 m/s\nOperator\tWang\nNOTE\nURL=http://a/b?c=1\r\n')).toEqual([
      { key: 'TEMP', value: '180' },
      { key: 'Speed', value: '1.2 m/s' },
      { key: 'Operator', value: 'Wang' },
      { key: 'NOTE', value: '' },
      { key: 'URL', value: 'http://a/b?c=1' },
    ])
  })

  it('物件互轉；空 key 略過、重複以後面為準；非字串值轉字串', () => {
    expect(toKeyValueObject([{ key: ' a ', value: '1' }, { key: '', value: 'x' }, { key: 'a', value: '2' }])).toEqual({ a: '2' })
    expect(fromKeyValueObject({ a: 1, b: null, c: true })).toEqual([
      { key: 'a', value: '1' },
      { key: 'b', value: '' },
      { key: 'c', value: 'true' },
    ])
    expect(toKeyValueObject(null)).toEqual({})
  })

  it('duplicateKeyIndexes：忽略空白 key，可不分大小寫', () => {
    const items = [{ key: 'A', value: '' }, { key: 'a', value: '' }, { key: ' A', value: '' }, { key: '', value: '' }, { key: '', value: '' }]
    expect([...duplicateKeyIndexes(items)].sort()).toEqual([0, 2])
    expect([...duplicateKeyIndexes(items, true)].sort()).toEqual([0, 1, 2])
  })
})
