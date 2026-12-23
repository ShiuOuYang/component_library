import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { contentBox, controlParts, iconPart, isIcon, isNativeFace, markerPart } from '@/components/library/charts/utils/exportControls'
import { fontMeasurer } from '@/components/library/charts/utils/exportText'
import { placeAt, stubCanvas, stubTextLayout } from './exportLayout'

const BOX = { x: 0, y: 0, width: 100, height: 20 }
const BASE = 'font: 10px sans-serif; line-height: 12px; color: rgb(20, 20, 20); padding: 0; border: 0 none; appearance: auto;'
const attrs = (node: Element) => Object.fromEntries([...node.attributes].map((a) => [a.name, a.value]))

function make<T extends HTMLElement>(html: string): T {
  document.body.innerHTML = html
  return document.body.firstElementChild as T
}
/** 畫一個表單元件 */
function parts(html: string, setup: (node: HTMLInputElement) => void = () => {}, box = BOX) {
  const node = make<HTMLInputElement>(html)
  setup(node)
  return controlParts(node, getComputedStyle(node), box, fontMeasurer())?.filter((p) => p !== null) ?? null
}
const texts = (list: SVGElement[] | null) => list?.filter((n) => n.tagName === 'text').map((n) => n.textContent)

beforeEach(() => void stubCanvas())
afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('輸入框、下拉選單：看得到現在的值', () => {
  it('輸入框的值，垂直置中、扣掉內距與框線', () => {
    const [text] = parts(`<input style="${BASE} padding: 0 6px; border: 1px solid #000" value="1.33">`)!
    // 高 18 的內框放行高 12 的一行：上緣 1 + 3，基線再往下 10
    expect(attrs(text)).toMatchObject({ x: '7', y: '14', fill: '#141414' })
    expect(text.textContent).toBe('1.33')
  })

  it('靠右、置中照樣；太長的截掉；密碼用圓點', () => {
    expect(attrs(parts(`<input style="${BASE} text-align: right" value="5">`)![0])).toMatchObject({ x: '100', 'text-anchor': 'end' })
    expect(attrs(parts(`<input style="${BASE} text-align: center" value="5">`)![0])).toMatchObject({ x: '50', 'text-anchor': 'middle' })
    // 一個字 5px，放得下 20 個
    expect(texts(parts(`<input style="${BASE}" value="${'A'.repeat(30)}">`))![0]).toHaveLength(20)
    expect(texts(parts(`<input type="password" style="${BASE}" value="abc">`))).toEqual(['•••'])
  })

  it('沒有打字時畫提示文字，用它自己的顏色；都沒有就不畫', () => {
    const real = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((node, pseudo) => (pseudo === '::placeholder' ? ({ color: 'rgb(9, 9, 9)', opacity: '0.5' } as CSSStyleDeclaration) : real(node)))
    const [text] = parts(`<input style="${BASE}" placeholder="搜尋">`)!
    expect([text.textContent, text.getAttribute('fill'), text.getAttribute('fill-opacity')]).toEqual(['搜尋', '#090909', '0.5'])
    expect(parts(`<input style="${BASE}">`)).toEqual([])
  })

  it('下拉選單：選到的項目與箭頭；自訂外觀的沒有箭頭', () => {
    const select = (style: string, attr = '') => parts(`<select ${attr} style="${BASE} ${style}"><option>甲</option><option selected> 乙 </option></select>`)!
    const list = select('')
    expect(texts(list)).toEqual(['乙'])
    expect(list.map((n) => n.tagName)).toEqual(['text', 'path'])
    expect(list[0].getAttribute('x')).toBe('4')
    expect(select('appearance: none').map((n) => n.tagName)).toEqual(['text'])
  })

  it('多行輸入框：一行一行畫，放不下的不畫', () => {
    const area = (text: string, height: number) => texts(parts(`<textarea style="${BASE}">${text}</textarea>`, undefined, { ...BOX, height }))
    expect(area('第一行\n第二行\n第三行', 24)).toEqual(['第一行', '第二行'])
    expect(area('第一行\n第二行', 60)).toEqual(['第一行', '第二行'])
  })

  it('檔案、隱藏欄位不畫；顏色畫成色塊；其他元素不是表單元件', () => {
    expect(parts(`<input type="hidden" value="x">`)).toEqual([])
    expect(parts(`<input type="file">`)).toEqual([])
    expect(attrs(parts(`<input type="color" style="${BASE}" value="#ff0000">`)![0])).toMatchObject({ fill: '#ff0000', width: '100', height: '20' })
    expect(parts('<div>x</div>')).toBeNull()
  })
})

describe('勾選框、單選鈕、滑桿：瀏覽器自己畫的外觀', () => {
  const square = { x: 10, y: 10, width: 13, height: 13 }

  it('勾選框：沒勾是空的方框，勾了有底色與勾', () => {
    const off = parts(`<input type="checkbox" style="${BASE}">`, undefined, square)!
    expect(off.map(attrs)).toEqual([expect.objectContaining({ x: '10.5', width: '12', fill: '#ffffff', stroke: '#767676' })])
    const on = parts(`<input type="checkbox" checked style="${BASE}">`, undefined, square)!
    expect(on.map((n) => [n.tagName, n.getAttribute('stroke')])).toEqual([['rect', '#0075ff'], ['path', '#ffffff']])
  })

  it('accent-color 與深色模式', () => {
    const on = (style: string) => parts(`<input type="checkbox" checked style="${BASE} ${style}">`, undefined, square)!
    expect(on('accent-color: rgb(1, 2, 3)')[0].getAttribute('fill')).toBe('#010203')
    expect(on('color-scheme: dark')[0].getAttribute('fill')).toBe('#99c8ff')
  })

  it('單選鈕：圓的；選到的有中間的點', () => {
    expect(parts(`<input type="radio" style="${BASE}">`, undefined, square)!.map((n) => n.getAttribute('rx'))).toEqual(['6'])
    expect(parts(`<input type="radio" checked style="${BASE}">`, undefined, square)!.map((n) => n.tagName)).toEqual(['rect', 'circle'])
  })

  it('自訂外觀（appearance: none）的底色與框線由 CSS 畫，這裡只畫勾', () => {
    const node = make<HTMLInputElement>(`<input type="checkbox" checked style="${BASE} appearance: none">`)
    expect(isNativeFace(node, getComputedStyle(node))).toBe(false)
    expect(parts(`<input type="checkbox" checked style="${BASE} appearance: none">`)!.map((n) => n.tagName)).toEqual(['path'])
    expect(parts(`<input type="radio" checked style="${BASE} appearance: none">`)!.map(attrs)).toEqual([expect.objectContaining({ fill: '#141414' })])
    const native = make<HTMLInputElement>(`<input type="range" style="${BASE}">`)
    expect(isNativeFace(native, getComputedStyle(native))).toBe(true)
    expect(isNativeFace(make('<input type="text">'), getComputedStyle(document.body.firstElementChild!))).toBe(false)
  })

  it('滑桿：把手在數值的位置；最小值時沒有前段', () => {
    const at = (value: string, min = '0', max = '100') => parts(`<input type="range" min="${min}" max="${max}" style="${BASE}">`, (n) => (n.value = value))!
    // 半徑 8：可以走 84px
    expect(at('50').map((n) => n.tagName)).toEqual(['rect', 'rect', 'circle'])
    expect(at('50')[2].getAttribute('cx')).toBe('50')
    expect(at('0').map((n) => n.tagName)).toEqual(['rect', 'circle'])
    expect(at('0')[1].getAttribute('cx')).toBe('8')
    expect(at('5', '5', '5')[1].getAttribute('cx')).toBe('8')
  })
})

describe('markerPart：清單前面的符號', () => {
  const marker = (html: string, pick = 'li:last-child') => {
    make(html)
    const node = document.querySelector(pick)!
    return markerPart(node, getComputedStyle(node), BOX, fontMeasurer())
  }

  it.each([
    ['disc', 'circle', 'fill'],
    ['circle', 'circle', 'stroke'],
    ['square', 'rect', 'fill'],
    ['disclosure-open', 'path', 'fill'],
    ['disclosure-closed', 'path', 'fill'],
  ])('%s', (type, tag, kind) => {
    const node = marker(`<ul><li style="${BASE} list-style-type: ${type}">甲</li></ul>`)!
    expect([node.tagName, node.getAttribute(kind)]).toEqual([tag, '#141414'])
  })

  it('編號照順序，start 有作用；沒有符號的不畫', () => {
    const list = (start: string) => marker(`<ol ${start}><li>甲</li><li style="${BASE} list-style-type: decimal">乙</li></ol>`)!
    expect(list('').textContent).toBe('2.')
    expect(list('start="5"').textContent).toBe('6.')
    expect(marker(`<ul><li style="list-style-type: none">甲</li></ul>`)).toBeNull()
    expect(marker(`<ul><li style="list-style-type: lower-roman">甲</li></ul>`)).toBeNull()
  })
})

describe('iconPart：圖示字型', () => {
  let restore = () => {}
  beforeEach(() => (restore = stubTextLayout()))
  afterEach(() => restore())
  const icon = (style = '') => {
    const node = make<HTMLElement>(`<span class="material-symbols-outlined" style="font: 400 20px Symbols; color: rgb(1, 2, 3); ${style}">close</span>`)
    placeAt(node, 0, 0, 500, 24)
    return iconPart(node, getComputedStyle(node), { x: 0, y: 0 }, fontMeasurer())
  }

  it('畫好嵌成圖片，位置照畫面；粗細用 font-variation-settings 的', () => {
    const { ctx } = stubCanvas()
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,ICON')
    // 連字的圖示在畫面上只有一格寬
    ;(Range.prototype as unknown as Record<string, unknown>).getBoundingClientRect = () => new DOMRect(30, 40, 20, 24)
    expect(attrs(icon()!)).toMatchObject({ x: '30', y: '40', width: '20', height: '24', 'xlink:href': 'data:image/png;base64,ICON' })
    expect(ctx.font).toContain('400 20px')
    icon(`font-variation-settings: 'FILL' 0, 'wght' 200`)
    expect(ctx.font).toContain('200 20px')
    expect(ctx.fillText).toHaveBeenCalledWith('close', 0, 20)
  })

  it('字型沒載到（畫面上是一長串英文）、沒有 canvas 時不畫', () => {
    expect(icon()).toBeNull() // 5 個字 50px，比 20px 的圖示寬
    ;(Range.prototype as unknown as Record<string, unknown>).getBoundingClientRect = () => new DOMRect(30, 40, 20, 24)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(icon()).toBeNull()
  })

  it('只認圖示字型的 class', () => {
    expect(isIcon(make('<i class="x material-icons"></i>'))).toBe(true)
    expect(isIcon(make('<i class="my-material-symbols-x"></i>'))).toBe(false)
    expect(isIcon(make('<i></i>'))).toBe(false)
  })
})

it('contentBox：扣掉框線與內距；沒有框線樣式的不算寬度', () => {
  const node = make('<div style="padding: 1px 2px 3px 4px; border: 5px solid #000"></div>')
  expect(contentBox(getComputedStyle(node), { x: 0, y: 0, width: 100, height: 50 })).toEqual({ x: 9, y: 6, width: 84, height: 36 })
  const plain = make('<div style="padding: 0; border: 5px none #000"></div>')
  expect(contentBox(getComputedStyle(plain), BOX)).toEqual(BOX)
})
