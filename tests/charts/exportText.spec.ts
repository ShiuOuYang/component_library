import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baselineShift, fontAttrs, fontMeasurer, textElement, textRuns, verticalText, type Cut } from '@/components/library/charts/utils/exportText'
import { placeAt, stubCanvas, stubTextLayout } from './exportLayout'

const css = (style: Record<string, string>) => ({ fontSize: '10px', fontFamily: 'Noto Sans TC', fontWeight: '400', fontStyle: 'normal', whiteSpace: 'normal', color: 'rgb(20, 20, 20)', ...style }) as unknown as CSSStyleDeclaration
const attrs = (node: Element) => Object.fromEntries([...node.attributes].map((a) => [a.name, a.value]))

/** 一段文字，放在 (0, 0) 起、指定寬度的區塊裡 */
function textNode(text: string, width: number, style = ''): Text {
  document.body.innerHTML = `<p style="${style}"></p>`
  const p = document.body.firstElementChild!
  p.textContent = text
  placeAt(p, 0, 0, width, 100)
  return p.firstChild as Text
}

let restore = () => {}
beforeEach(() => (restore = stubTextLayout()))
afterEach(() => {
  restore()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('fontMeasurer', () => {
  it('同一種字只量一次；放大的圖照放大後的大小量再除回來', () => {
    const { fonts } = stubCanvas()
    const measure = fontMeasurer()
    expect(measure(css({}))).toEqual({ ascent: 10, descent: 2, xHeight: 5 })
    measure(css({}))
    expect(fonts).toEqual(['normal 400 10px Noto Sans TC'])
    measure(css({ fontWeight: '700' }), 2)
    expect(fonts[1]).toBe('normal 700 20px Noto Sans TC')
    expect(measure.width('ABCD', css({}))).toBe(20)
  })

  it('沒有 canvas 的環境用一般黑體的比例', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const measure = fontMeasurer()
    expect(measure(css({}))).toEqual({ ascent: 9.5, descent: 2.5, xHeight: 5.4 })
    expect(measure.width('ABCD', css({}))).toBe(24)
  })
})

describe('baselineShift：dominant-baseline 換成基線的距離', () => {
  it.each([
    ['auto', 0],
    ['alphabetic', 0],
    ['central', 4],
    ['middle', 2.5],
    ['mathematical', 5],
    ['hanging', 8],
    ['text-before-edge', 10],
    ['text-after-edge', -2],
    ['ideographic', -2],
    ['use-script', 0],
  ])('%s', (name, shift) => {
    stubCanvas()
    expect(baselineShift(css({ dominantBaseline: name }), fontMeasurer())).toBe(shift)
  })

  it('沒有 dominant-baseline 時看 alignment-baseline', () => {
    stubCanvas()
    expect(baselineShift(css({ dominantBaseline: 'auto', alignmentBaseline: 'middle' }), fontMeasurer())).toBe(2.5)
  })
})

describe('textRuns：畫面上的每一行', () => {
  const runs = (node: Text, style: Record<string, string> = {}, cut?: Cut) => {
    stubCanvas()
    return textRuns(node, css(style), fontMeasurer(), cut)
  }

  it('換行的文字一行一段；行首行尾的空白不算', () => {
    const list = runs(textNode('ABCD EFGH IJ', 50))
    expect(list.map((r) => [r.text, r.left, r.right, r.top])).toEqual([['ABCD', 0, 40, 0], ['EFGH', 0, 40, 20], ['IJ', 0, 20, 40]])
    // 字的上緣佔行高的 10/12
    expect(list[0].baseline).toBeCloseTo((20 * 10) / 12)
  })

  it('空白收成一格；空的不算；pre 保留空白', () => {
    expect(runs(textNode('\n   良率   98%\n  ', 500)).map((r) => r.text)).toEqual(['良率 98%'])
    expect(runs(textNode('   \n ', 500))).toEqual([])
    expect(runs(textNode('a  b', 500), { whiteSpace: 'pre' }).map((r) => r.text)).toEqual(['a  b'])
  })

  it('大小寫轉換寫成看到的樣子', () => {
    const text = (textTransform: string) => runs(textNode('cpk Limit', 500), { textTransform })[0].text
    expect([text('uppercase'), text('lowercase'), text('capitalize')]).toEqual(['CPK LIMIT', 'cpk limit', 'Cpk Limit'])
  })

  it('截短（truncate）：留得下省略號的字數，後面的節點不畫', () => {
    // 省略號 5px 寬，右邊界 50：最多 4 個字
    const cut: Cut = { right: 50, done: false }
    expect(runs(textNode('ABCDEFGH', 50, 'white-space: nowrap'), {}, cut)).toMatchObject([{ text: 'ABCD…', left: 0, right: 45 }])
    expect(cut.done).toBe(true)
    expect(runs(textNode('後面', 50), {}, cut)).toEqual([])
  })

  it('截短：表情符號不切成一半；再窄也留一個字', () => {
    expect(runs(textNode('A😀😀B', 500, 'white-space: nowrap'), {}, { right: 27, done: false })[0].text).toBe('A😀…')
    expect(runs(textNode('ABC', 500, 'white-space: nowrap'), {}, { right: 3, done: false })[0].text).toBe('A…')
  })

  it('放得下時不加省略號', () => {
    const cut: Cut = { right: 50, done: false }
    expect(runs(textNode('ABC', 50), {}, cut)[0].text).toBe('ABC')
    expect(cut.done).toBe(false)
  })

  it('多行截短（line-clamp）：只有最後一行加省略號，更下面的不畫', () => {
    const cut: Cut = { right: 50, bottom: 40, lastLine: 20, done: false }
    expect(runs(textNode('ABCDEFGHIJKLMNO', 50), {}, cut).map((r) => r.text)).toEqual(['ABCDE', 'FGHI…'])
  })

  it('沒有版面資訊的環境不畫、不丟錯', () => {
    const node = textNode('ABC', 50)
    restore()
    expect(runs(node)).toEqual([])
    expect(verticalText(node, css({}), fontMeasurer(), { x: 0, y: 0 })).toEqual([])
  })
})

describe('textElement / fontAttrs', () => {
  const run = { text: '良率', left: 10, right: 50, top: 0, bottom: 20, baseline: 16 }

  it('字型、顏色、位置寫成屬性；預設值不寫', () => {
    const plain = textElement(run, css({}), { x: 5, y: 1 })!
    expect(attrs(plain)).toEqual({ x: '15', y: '17', fill: '#141414', 'font-family': 'Noto Sans TC', 'font-size': '10' })
    expect(plain.textContent).toBe('良率')
    const rich = textElement(run, css({ fontWeight: '600', fontStyle: 'italic', letterSpacing: '0.5px', fontVariantNumeric: 'tabular-nums', color: 'rgba(0, 0, 0, 0.5)' }), { x: 0, y: 0 }, 'underline')!
    expect(attrs(rich)).toMatchObject({ 'font-weight': '600', 'font-style': 'italic', 'letter-spacing': '0.5', style: 'font-variant-numeric:tabular-nums', 'fill-opacity': '0.5', 'text-decoration': 'underline' })
  })

  it('靠右、置中的用同一側對齊；看不見的不畫', () => {
    expect(attrs(textElement(run, css({ textAlign: 'right' }), { x: 0, y: 0 })!)).toMatchObject({ x: '50', 'text-anchor': 'end' })
    expect(attrs(textElement(run, css({ textAlign: 'center' }), { x: 0, y: 0 })!)).toMatchObject({ x: '30', 'text-anchor': 'middle' })
    expect(textElement(run, css({ color: 'rgba(0, 0, 0, 0)' }), { x: 0, y: 0 })).toBeNull()
  })

  it('保留的連續空白要加 xml:space', () => {
    expect(textElement({ ...run, text: 'a  b' }, css({ whiteSpace: 'pre' }), { x: 0, y: 0 })!.getAttribute('xml:space')).toBe('preserve')
    expect(textElement({ ...run, text: 'a b' }, css({ whiteSpace: 'pre' }), { x: 0, y: 0 })!.hasAttribute('xml:space')).toBe(false)
  })

  it('讀不到的樣式不寫', () => {
    expect(Object.values(fontAttrs({} as CSSStyleDeclaration)).filter((v) => v !== undefined)).toEqual([])
  })
})

describe('verticalText：直書', () => {
  /** 直排：每個字 10 寬、cell 高，由上往下 */
  function vertical(text: string, cell: number, style: Record<string, string> = {}) {
    const node = textNode(text, 10)
    ;(Range.prototype as unknown as Record<string, unknown>).getBoundingClientRect = function (this: Range) {
      return new DOMRect(100, this.startOffset * cell, 10, (this.endOffset - this.startOffset) * cell)
    }
    stubCanvas()
    return verticalText(node, css({ writingMode: 'vertical-rl', ...style }), fontMeasurer(), { x: 0, y: 0 }).map((t) => [t.textContent, Number(t.getAttribute('x')), Number(t.getAttribute('y')), t.getAttribute('transform')])
  }

  it('中文直立，一個字一個；英數字連在一起轉 90 度', () => {
    // 字高 12、格子 12：基線在格子中心下面 (10 − 2) / 2 = 4
    expect(vertical('良率 98%', 12)).toEqual([['良', 105, 10, null], ['率', 105, 22, null], ['98%', 105, 58, 'rotate(90 105 54)']])
    // 後面的空白也不算：98% 還是在 0～36 的正中間
    expect(vertical('98% 良', 12)).toEqual([['98%', 105, 22, 'rotate(90 105 18)'], ['良', 105, 58, null]])
  })

  it('有直書資料的字型一格正好一個字高：基線在 0.88 處', () => {
    expect(vertical('良', 10)).toEqual([['良', 105, 8.8, null]])
  })

  it('括號要轉；看不見的不畫', () => {
    expect(vertical('（良）', 12).map((p) => p[3])).toEqual(['rotate(90 105 6)', null, 'rotate(90 105 30)'])
    expect(vertical('良', 12, { color: 'transparent' })).toEqual([])
  })
})
