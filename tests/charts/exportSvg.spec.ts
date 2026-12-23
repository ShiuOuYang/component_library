import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { imageElement, matrixAttr, matrixOf, multiply, pictureUrl, svgCopier } from '@/components/library/charts/utils/exportSvg'
import { fontMeasurer } from '@/components/library/charts/utils/exportText'
import { stubCanvas, stubPresentationAttributes } from './exportLayout'

const attrs = (node: Element) => Object.fromEntries([...node.attributes].map((a) => [a.name, a.value]))

/** 複製一張圖；defs 是放進匯出檔 <defs> 的東西，html 是交出去的 foreignObject 內容 */
function copy(markup: string, attr = 'width="100" height="50"', box = { x: 0, y: 0, width: 100, height: 50 }) {
  document.body.innerHTML = `<svg ${attr}>${markup}</svg>`
  const svg = document.querySelector('svg')!
  stubCanvas()
  const defs: SVGElement[] = []
  const html: Element[] = []
  const copier = svgCopier(fontMeasurer(), (node) => `d${defs.push(node)}`, (node) => html.push(node))
  return { group: copier.copy(svg, box), defs, html, svg, copier }
}
/** 裡面第一個元素的屬性 */
const first = (markup: string) => attrs(copy(markup).group!.firstElementChild!)

beforeEach(() => stubPresentationAttributes())
afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('樣式換成屬性', () => {
  it('style 裡的顏色、線寬寫成屬性；class、事件、data-*、aria-*、tabindex 拿掉', () => {
    expect(first('<rect class="bar" data-key="A\u0001B" aria-label="x" tabindex="0" onclick="x()" role="button" x="1" y="2" width="10" height="20" style="fill: rgb(37, 99, 235); stroke: rgb(0, 0, 0); stroke-width: 2px"></rect>')).toEqual({
      x: '1', y: '2', width: '10', height: '20', fill: '#2563eb', stroke: '#000000', 'stroke-width': '2',
    })
  })

  it('半透明拆成色碼與不透明度，跟 fill-opacity 相乘', () => {
    expect(first('<rect width="10" height="20" style="fill: rgba(255, 0, 0, 0.5); fill-opacity: 0.5"></rect>')).toMatchObject({ fill: '#ff0000', 'fill-opacity': '0.25' })
  })

  it('只寫跟上一層不一樣的', () => {
    const { group } = copy('<g fill="rgb(1, 2, 3)" stroke="none"><rect width="1" height="1" fill="rgb(1, 2, 3)"></rect><rect width="1" height="1" fill="rgb(9, 9, 9)"></rect></g>')
    const g = group!.firstElementChild!
    expect(g.getAttribute('fill')).toBe('#010203')
    expect([...g.children].map((r) => r.getAttribute('fill'))).toEqual([null, '#090909'])
  })

  it('計算後變小寫的關鍵字換回原本的寫法；CSS 函式寫在 style', () => {
    expect(first('<line x2="9" stroke="#000" shape-rendering="crispedges"></line>')['shape-rendering']).toBe('crispEdges')
    expect(first('<rect width="1" height="1" style="mix-blend-mode: multiply; clip-path: inset(0px 5px 0px 0px)"></rect>').style).toBe('mix-blend-mode:multiply;clip-path:inset(0px 5px 0px 0px)')
    expect(first('<rect width="1" height="1" opacity="0.4"></rect>').opacity).toBe('0.4')
  })

  it('漸層的顏色與陰影的顏色也拆開', () => {
    const { group } = copy('<defs><linearGradient id="g"><stop offset="0" style="stop-color: rgba(0, 0, 255, 0.5)"></stop><stop offset="1" stop-color="rgb(0, 0, 255)" stop-opacity="0.2"></stop></linearGradient></defs><rect width="9" height="9" fill="url(#g)"></rect>')
    expect([...group!.querySelectorAll('stop')].map(attrs)).toEqual([{ offset: '0', 'stop-color': '#0000ff', 'stop-opacity': '0.5' }, { offset: '1', 'stop-color': '#0000ff', 'stop-opacity': '0.2' }])
    expect(group!.querySelector('rect')!.getAttribute('fill')).toBe('url(#g)')
  })
})

describe('看不見的不寫進檔案', () => {
  it.each([
    ['感應區（fill: transparent）', '<rect width="9" height="9" fill="transparent"></rect>'],
    ['沒有填色也沒有線', '<path d="M0 0h9" fill="none"></path>'],
    ['線寬 0', '<line x2="9" stroke="#000" stroke-width="0"></line>'],
    ['display: none', '<rect width="9" height="9" style="display: none"></rect>'],
    ['visibility: hidden', '<rect width="9" height="9" style="visibility: hidden"></rect>'],
    ['opacity: 0', '<g style="opacity: 0"><rect width="9" height="9"></rect></g>'],
    ['data-export-ignore', '<g data-export-ignore><rect width="9" height="9"></rect></g>'],
    ['沒有大小', '<rect width="0" height="9"></rect><circle r="0"></circle>'],
    ['空的群組', '<g><g></g></g>'],
    ['只剩說明的群組', '<g><title>x</title></g>'],
    ['空的文字', '<text>  </text>'],
    ['腳本與動畫', '<style>a{}</style><animate></animate>'],
  ])('%s', (_name, markup) => {
    expect(copy(markup).group).toBeNull()
  })

  it('裁切範圍、標記、漸層裡的不能拿掉：它們本來就看不見', () => {
    const { group } = copy('<defs><clipPath id="c"><rect width="9" height="9" fill="none"></rect></clipPath></defs><g clip-path="url(#c)"><rect width="9" height="9"></rect></g>')
    expect(group!.querySelector('clipPath rect')).not.toBeNull()
    expect(group!.querySelector('g')!.getAttribute('clip-path')).toBe('url(#c)')
  })

  it('圖形的說明（<title>）留著', () => {
    expect(copy('<rect width="9" height="9"><title>A：3 件</title></rect>').group!.querySelector('title')!.textContent).toBe('A：3 件')
  })
})

describe('文字', () => {
  const text = (markup: string) => copy(markup).group!.querySelector('text')!

  it('dominant-baseline 換成 y（別的軟體認不得）；em 換成 px', () => {
    // 16px：上緣 16、下緣 3.2 → 中線在基線上方 6.4
    expect(attrs(text('<text x="5" y="20" dominant-baseline="central" font-size="16">A</text>'))).toMatchObject({ x: '5', y: '26.4' })
    const moved = text('<text x="5" y="20" dy="0.32em" style="font-size: 10px">A</text>')
    expect(attrs(moved)).toMatchObject({ y: '23.2' })
    expect(moved.hasAttribute('dy')).toBe(false)
  })

  it('<tspan> 換行：dy 換成 px；同一條對齊線不重複加', () => {
    const t = text('<text x="5" y="20" dominant-baseline="central" style="font-size: 10px"><tspan x="5">A</tspan><tspan x="5" dy="1.2em">B</tspan></text>')
    expect(t.getAttribute('y')).toBe('24')
    expect([...t.children].map((s) => s.getAttribute('dy'))).toEqual([null, '12'])
  })

  it('大小不同的 <tspan> 對齊線不同：移過去、後面的字再移回來', () => {
    const t = text('<text y="20" dominant-baseline="central" style="font-size: 10px">A<tspan dominant-baseline="central" style="font-size: 20px">B</tspan>C</text>')
    // 20px 的中線在基線上方 8，10px 是 4
    expect([...t.childNodes].map((n) => [n.textContent, (n as Element).getAttribute?.('dy') ?? null])).toEqual([['A', null], ['B', '4'], ['C', '-4']])
  })

  it('描邊在下面的（paint-order: stroke）拆成兩個：先描邊、再填色', () => {
    const { group } = copy('<text y="9" paint-order="stroke" fill="#333" stroke="#fff" stroke-width="3">A<title>說明</title></text>')
    expect([...group!.children].map((t) => [t.getAttribute('fill'), t.getAttribute('stroke'), t.getAttribute('stroke-width'), t.querySelector('title')?.textContent])).toEqual([
      ['none', '#ffffff', '3', undefined],
      ['#333333', 'none', null, '說明'],
    ])
  })

  it('前後的空白拿掉，中間的收成一格；底線寫成屬性', () => {
    const t = text('<text y="9" style="text-decoration-line: underline">\n  良率\n   98%  </text>')
    expect(t.textContent).toBe('良率 98%')
    expect(t.getAttribute('text-decoration')).toBe('underline')
  })
})

describe('位置', () => {
  it('放到指定的位置；viewBox 換成縮放', () => {
    expect(copy('<rect width="9" height="9"></rect>', '', { x: 10, y: 20, width: 100, height: 50 }).group!.getAttribute('transform')).toBe('translate(10 20)')
    // 100×50 的框放 0 0 20 20：等比例放大 2.5 倍、左右置中
    expect(copy('<rect width="9" height="9"></rect>', 'viewBox="0 0 20 20"').group!.getAttribute('transform')).toBe('translate(25 0) scale(2.5)')
    expect(copy('<rect width="9" height="9"></rect>', 'viewBox="0 0 20 20" preserveAspectRatio="xMinYMin"').group!.getAttribute('transform')).toBe('translate(0 0) scale(2.5)')
    expect(copy('<rect width="9" height="9"></rect>', 'viewBox="-10 0 20 20" preserveAspectRatio="none"').group!.getAttribute('transform')).toBe('translate(50 0) scale(5 2.5)')
    expect(copy('<rect width="9" height="9"></rect>', 'viewBox="0 0 20 20" preserveAspectRatio="xMidYMax slice"').group!.getAttribute('transform')).toBe('translate(0 -50) scale(5)')
  })

  it('用 CSS 設的 transform 換成屬性；屬性寫的照抄', () => {
    vi.restoreAllMocks()
    stubPresentationAttributes({ css: { transform: 'matrix(0, 1, -1, 0, 0, 0)', transformOrigin: '10px 20px', transformBox: 'view-box' } })
    const { group } = copy('<rect id="css" width="9" height="9"></rect><rect transform="rotate(45)" width="9" height="9"></rect>')
    // 繞 (10, 20) 轉 90 度
    expect([...group!.children].map((n) => n.getAttribute('transform'))).toEqual(['matrix(0 1 -1 0 30 10)', 'rotate(45)'])
  })

  it('內容真的超出圖框才裁切', () => {
    const box = { x: 0, y: 0, width: 100, height: 50 }
    // jsdom 沒有 getBBox
    let size = new DOMRect(0, 0, 100, 50)
    Object.assign(SVGElement.prototype, { getBBox: () => size })
    expect(copy('<rect width="9" height="9"></rect>', 'style="overflow: hidden; overflow-x: hidden"', box).defs).toEqual([])
    size = new DOMRect(0, 0, 180, 50)
    const wide = copy('<rect width="180" height="9"></rect>', 'style="overflow: hidden; overflow-x: hidden"', box)
    expect(attrs(wide.defs[0].firstElementChild!)).toEqual({ x: '0', y: '0', width: '100', height: '50' })
    expect(wide.group!.getAttribute('clip-path')).toBe('url(#d1)')
    expect(copy('<rect width="180" height="9"></rect>', 'style="overflow: visible"', box).defs).toEqual([])
    delete (SVGElement.prototype as unknown as Record<string, unknown>).getBBox
  })

  it('矩陣：計算後的 transform、3D、看不懂的', () => {
    expect(matrixOf('matrix(1, 2, 3, 4, 5, 6)')).toEqual([1, 2, 3, 4, 5, 6])
    expect(matrixOf('matrix3d(1, 2, 0, 0, 3, 4, 0, 0, 0, 0, 1, 0, 5, 6, 0, 1)')).toEqual([1, 2, 3, 4, 5, 6])
    expect([matrixOf('none'), matrixOf(undefined)]).toEqual([null, null])
    expect(multiply([1, 0, 0, 1, 5, 6], [2, 0, 0, 2, 0, 0])).toEqual([2, 0, 0, 2, 5, 6])
    expect(matrixAttr([1, 0, 0, 1, 3, 4], 100, 100)).toBe('translate(3 4)')
    expect(matrixAttr([2, 0, 0, 2, 0, 0], 10, 10)).toBe('matrix(2 0 0 2 -10 -10)')
  })
})

describe('圖片與內嵌的 HTML', () => {
  it('foreignObject 的內容交出去，不寫進檔案', () => {
    const { group, html } = copy('<rect width="9" height="9"></rect><foreignObject width="50" height="20"><div id="label">A</div></foreignObject>')
    expect(group!.querySelector('foreignObject')).toBeNull()
    expect(html.map((n) => n.id)).toEqual(['label'])
  })

  it('圖片嵌進檔案，用 xlink:href（新舊軟體都認得）；讀不出來的略過', () => {
    const image = imageElement('data:image/png;base64,AAAA', { x: 1, y: 2, width: 3, height: 4 })
    expect(attrs(image)).toEqual({ x: '1', y: '2', width: '3', height: '4', preserveAspectRatio: 'none', 'xlink:href': 'data:image/png;base64,AAAA' })
    stubCanvas()
    const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,BBBB')
    expect(pictureUrl(document.createElement('img'), 10, 10)).toBe('data:image/png;base64,BBBB')
    expect(copy('<image href="a.png" width="10" height="10"></image>').group!.querySelector('image')!.getAttribute('xlink:href')).toBe('data:image/png;base64,BBBB')
    toDataURL.mockImplementation(() => {
      throw new DOMException('Tainted canvases may not be exported.', 'SecurityError')
    })
    expect(pictureUrl(document.createElement('canvas'), 10, 10)).toBeNull()
    expect(copy('<image href="https://example.com/a.png" width="10" height="10"></image>').group).toBeNull()
  })

  it('piece：單獨搬一個元素（別張圖的漸層）', () => {
    const { copier, svg } = copy('<linearGradient id="g"><stop offset="0" stop-color="rgb(1, 2, 3)"></stop></linearGradient><rect width="9" height="9"></rect>')
    const [gradient] = copier.piece(svg.querySelector('#g')!)
    expect(gradient.outerHTML).toContain('stop-color="#010203"')
  })
})
