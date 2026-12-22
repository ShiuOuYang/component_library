import { describe, expect, it } from 'vitest'
import { centeredLabel, placeLabels, slideInside, textBox, type TextSpot } from '@/components/library/charts/utils/labelPlacement'

/** 10px 的中文字一個寬 10 */
const at = (x: number, y = 100, anchor: TextSpot['anchor'] = 'middle'): TextSpot => ({ x, y, anchor })

describe('圖上的文字彼此讓開', () => {
  it('文字占的範圍：依對齊方式往右、往左或兩邊', () => {
    expect(textBox('中文', at(50, 100, 'start'), 10)).toEqual({ left: 50, right: 70, top: 92, bottom: 101.5 })
    expect(textBox('中文', at(50, 100, 'end'), 10)).toMatchObject({ left: 30, right: 50 })
    expect(textBox('中文', at(50), 10)).toMatchObject({ left: 40, right: 60 })
  })

  it('置中的文字靠邊時往內移；比整個範圍還寬就不動', () => {
    expect(slideInside(5, 40, 0, 200)).toBe(20)
    expect(slideInside(195, 40, 0, 200)).toBe(180)
    expect(slideInside(100, 40, 0, 200)).toBe(100)
    expect(slideInside(5, 300, 0, 200)).toBe(5)
  })

  it('前面的位置優先；壓到先放的就換下一個；都不行就不寫', () => {
    const spots = [at(50), at(50, 80)]
    const placed = placeLabels([{ text: '一二', spots }, { text: '三四', spots }, { text: '五六', spots }], { fontSize: 10 })
    expect(placed).toEqual([spots[0], spots[1], null])
  })

  it('左右相鄰的文字至少隔 gap', () => {
    const pair = (x: number, gap?: number) => placeLabels([{ text: '一二', spots: [at(50)] }, { text: '三四', spots: [at(x)] }], { fontSize: 10, gap })[1]
    expect(pair(72)).toBeNull()
    expect(pair(73)).not.toBeNull()
    expect(pair(73, 8)).toBeNull()
  })

  it('不能超出範圍：置中的往內移，剛好貼齊也算放得下；靠左靠右的不移', () => {
    const within = { left: 0, right: 100 }
    expect(placeLabels([{ text: '一二三', spots: [at(3)] }], { fontSize: 10, within })).toEqual([at(15)])
    expect(placeLabels([{ text: '一二三', spots: [at(80, 100, 'start'), at(80, 100, 'end')] }], { fontSize: 10, within })).toEqual([at(80, 100, 'end')])
    expect(placeLabels([{ text: '一二', spots: [at(50, 5)] }], { fontSize: 10, within: { ...within, top: 0 } }), '上面被切掉').toEqual([null])
  })

  it('圓點與長條能讓就讓，讓不開還是寫；已經有字的地方不能壓', () => {
    const mark = { left: 40, right: 60, top: 90, bottom: 105 }
    const spots = [at(50), at(50, 80)]
    expect(placeLabels([{ text: '一二', spots }], { fontSize: 10, marks: [mark] })).toEqual([spots[1]])
    expect(placeLabels([{ text: '一二', spots: [spots[0]] }], { fontSize: 10, marks: [mark] })).toEqual([spots[0]])
    expect(placeLabels([{ text: '一二', spots: [spots[0]] }], { fontSize: 10, taken: [mark] })).toEqual([null])
  })

  it('上面還有別的行時，連那幾行一起讓', () => {
    const upper = { left: 40, right: 60, top: 70, bottom: 85 }
    expect(placeLabels([{ text: '一二', spots: [at(50)] }], { fontSize: 10, taken: [upper] })[0]).not.toBeNull()
    expect(placeLabels([{ text: '一二', spots: [at(50)], lead: 12 }], { fontSize: 10, taken: [upper] })[0]).toBeNull()
  })

  it('置中的軸標題：靠邊往內移；比圖寬就截短，完整的文字另外給', () => {
    expect(centeredLabel('溫度', 5, 200, 10)).toEqual({ text: '溫度', full: null, x: 12 })
    const long = '很長很長很長的標題'
    const cut = centeredLabel(long, 25, 50, 10)
    expect(cut.full).toBe(long)
    expect(cut.text).toMatch(/^很長.*…$/)
  })
})
