import { afterEach, describe, expect, it, vi } from 'vitest'
import { gradientOf, paintBox, paintGridLines, radiiOf, snap, toPaint } from '@/components/library/charts/utils/exportPaint'

const BOX = { x: 0, y: 0, width: 100, height: 50 }
/** 只給用得到的樣式 */
const css = (style: Record<string, string>) => style as unknown as CSSStyleDeclaration
const border = (side: string, width: string, line: string, color: string) => ({ [`border${side}Width`]: width, [`border${side}Style`]: line, [`border${side}Color`]: color })
const borders = (width: string, line: string, color: string) => Object.assign({}, ...['Top', 'Right', 'Bottom', 'Left'].map((side) => border(side, width, line, color)))

/** 畫一個方塊，回傳畫出來的元素與放進 defs 的東西 */
function box(style: Record<string, string>, at = BOX, framed = true) {
  const into = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  const defs: SVGElement[] = []
  const addDef = (node: SVGElement) => `d${defs.push(node)}`
  const result = paintBox(css(style), at, into, addDef, framed)
  return { shapes: [...into.children], defs, result }
}
const attrs = (node: Element) => Object.fromEntries([...node.attributes].map((a) => [a.name, a.value]))

afterEach(() => vi.restoreAllMocks())

describe('toPaint：CSS 顏色 → 色碼與不透明度', () => {
  it.each([
    ['rgb(255, 0, 10)', '#ff000a', 1],
    ['rgba(1, 2, 3, 0.25)', '#010203', 0.25],
    ['rgb(10 20 30 / 50%)', '#0a141e', 0.5],
    ['color(srgb 1 0.5 0 / 0.2)', '#ff8000', 0.2],
    ['#abc', '#aabbcc', 1],
    ['#11223380', '#112233', 0.5],
  ])('%s', (color, code, opacity) => {
    expect(toPaint(color)).toEqual({ color: code, opacity })
  })

  it.each(['', 'none', 'transparent', 'rgba(1, 2, 3, 0)', undefined])('看不見的不用畫：%s', (color) => {
    expect(toPaint(color)).toBeNull()
  })

  it('其他色彩空間與色名畫一點再讀回來；沒有 canvas 時照原樣', () => {
    const ctx = { fillStyle: '', fillRect: vi.fn(), getImageData: () => ({ data: [12, 34, 56, 51] }) }
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    expect(toPaint('oklch(0.6 0.2 250 / 0.2)')).toEqual({ color: '#0c2238', opacity: 0.2 })
    expect(ctx.fillStyle).toBe('oklch(0.6 0.2 250 / 0.2)')
    spy.mockReturnValue(null)
    expect(toPaint('steelblue')).toEqual({ color: 'steelblue', opacity: 1 })
  })
})

describe('gradientOf：CSS 漸層 → <linearGradient>', () => {
  const line = (text: string, at = BOX) => {
    const g = gradientOf(text, at)!
    return ['x1', 'y1', 'x2', 'y2'].map((k) => Number(g.getAttribute(k)))
  }
  const stops = (text: string) => [...gradientOf(text, BOX)!.children].map((s) => [Number(s.getAttribute('offset')), s.getAttribute('stop-color'), s.getAttribute('stop-opacity')])

  it('方向：沒寫是由上到下；角度、邊、角落', () => {
    expect(line('linear-gradient(rgb(0, 0, 0), rgb(9, 9, 9))')).toEqual([50, 0, 50, 50])
    expect(line('linear-gradient(90deg, rgb(0, 0, 0), rgb(9, 9, 9))')).toEqual([0, 25, 100, 25])
    expect(line('linear-gradient(to left, rgb(0, 0, 0), rgb(9, 9, 9))')).toEqual([100, 25, 0, 25])
    // 正方形的角落就是對角線
    expect(line('linear-gradient(to top right, rgb(0, 0, 0), rgb(9, 9, 9))', { x: 0, y: 0, width: 80, height: 80 })).toEqual([0, 80, 80, 0])
    expect(line('linear-gradient(to bottom left, rgb(0, 0, 0), rgb(9, 9, 9))', { x: 0, y: 0, width: 80, height: 80 })).toEqual([80, 0, 0, 80])
  })

  it('沒寫位置的平均分；一個顏色兩個位置是一段純色；px 換成比例', () => {
    expect(stops('linear-gradient(90deg, rgb(255, 0, 0), rgb(0, 255, 0), rgb(0, 0, 255))')).toEqual([[0, '#ff0000', null], [0.5, '#00ff00', null], [1, '#0000ff', null]])
    expect(stops('linear-gradient(90deg, rgb(255, 0, 0) 0% 30%, rgb(0, 0, 255) 60px)')).toEqual([[0, '#ff0000', null], [0.3, '#ff0000', null], [0.6, '#0000ff', null]])
  })

  it('漸層到透明用隔壁的顏色，中間才不會發黑', () => {
    expect(stops('linear-gradient(90deg, rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0))')).toEqual([[0, '#000000', '0.2'], [1, '#000000', '0']])
    expect(stops('linear-gradient(90deg, rgb(200, 0, 0), transparent)')[1]).toEqual([1, '#c80000', '0'])
  })

  it('重複的漸層只寫一段', () => {
    const g = gradientOf('repeating-linear-gradient(90deg, rgb(255, 0, 0) 0px, rgb(255, 0, 0) 4px, rgb(0, 0, 255) 4px, rgb(0, 0, 255) 10px)', BOX)!
    expect(g.getAttribute('spreadMethod')).toBe('repeat')
    expect([g.getAttribute('x1'), g.getAttribute('x2')]).toEqual(['0', '10'])
    expect([...g.children].map((s) => s.getAttribute('offset'))).toEqual(['0', '0.4', '0.4', '1'])
  })

  it('其他種類的漸層與圖片不處理', () => {
    expect(gradientOf('radial-gradient(rgb(0, 0, 0), rgb(9, 9, 9))', BOX)).toBeNull()
    expect(gradientOf('url("x.png")', BOX)).toBeNull()
  })
})

describe('radiiOf / snap', () => {
  it('半徑加起來比邊長還長時一起縮小（rounded-full）；百分比照寬高', () => {
    const all = (v: string) => css({ borderTopLeftRadius: v, borderTopRightRadius: v, borderBottomRightRadius: v, borderBottomLeftRadius: v })
    expect(radiiOf(all('9999px'), BOX)[0]).toEqual([25, 25])
    expect(radiiOf(all('50%'), BOX)[0]).toEqual([50, 25])
    expect(radiiOf(all('8px 4px'), BOX)[2]).toEqual([8, 4])
  })

  it('邊緣對齊到整數；細到不滿一格的保留原本的寬度', () => {
    expect(snap({ x: 10.4, y: 5.6, width: 20.2, height: 10 })).toEqual({ x: 10, y: 6, width: 21, height: 10 })
    expect(snap({ x: 10.1, y: 0, width: 0.3, height: 10 }).width).toBe(0.3)
  })
})

describe('paintBox：底色、漸層、框線', () => {
  it('底色是方塊；半透明拆成色碼與 fill-opacity（rgba 在 LibreOffice 會變成黑色）', () => {
    const { shapes } = box({ backgroundColor: 'rgba(0, 0, 200, 0.5)' })
    expect(shapes.map(attrs)).toEqual([{ x: '0', y: '0', width: '100', height: '50', fill: '#0000c8', 'fill-opacity': '0.5' }])
  })

  it('四邊一樣的框線：一個空心方塊，線在框線正中間，圓角跟著縮', () => {
    const r = { borderTopLeftRadius: '6px', borderTopRightRadius: '6px', borderBottomRightRadius: '6px', borderBottomLeftRadius: '6px' }
    const { shapes } = box({ ...borders('2px', 'solid', 'rgb(200, 0, 0)'), ...r })
    expect(shapes.map(attrs)).toEqual([{ x: '1', y: '1', width: '98', height: '48', rx: '5', stroke: '#c80000', fill: 'none', 'stroke-width': '2' }])
  })

  it('只有一邊：一條線；虛線有 stroke-dasharray', () => {
    const [bottom] = box(border('Bottom', '1px', 'solid', 'rgb(9, 9, 9)')).shapes
    expect(attrs(bottom)).toMatchObject({ x1: '0', y1: '49.5', x2: '100', y2: '49.5', stroke: '#090909', 'stroke-width': '1' })
    const dashed = box({ ...border('Top', '2px', 'dashed', 'rgb(9, 9, 9)'), ...border('Left', '1px', 'dotted', 'rgb(9, 9, 9)') }).shapes
    expect(dashed.map((n) => n.getAttribute('stroke-dasharray'))).toEqual(['6 4', '1 1'])
  })

  it('左邊粗、其他細的提示框：四邊各自的顏色，轉角斜切', () => {
    const { shapes } = box({ ...borders('1px', 'solid', 'rgb(1, 1, 1)'), ...border('Left', '4px', 'solid', 'rgb(200, 0, 0)') })
    expect(shapes.map((n) => [n.tagName, n.getAttribute('fill')])).toEqual([['polygon', '#010101'], ['polygon', '#010101'], ['polygon', '#010101'], ['polygon', '#c80000']])
    // 左邊那塊：外側整個高度，內側往內 4px
    expect(shapes[3].getAttribute('points')).toBe('0,50 0,0 4,1 4,49')
  })

  it('圓角加上不同顏色：每一邊只留自己那一塊；顏色相同、寬度不同的是一圈', () => {
    const r = { borderTopLeftRadius: '8px', borderTopRightRadius: '8px', borderBottomRightRadius: '8px', borderBottomLeftRadius: '8px' }
    const mixed = box({ ...borders('1px', 'solid', 'rgb(1, 1, 1)'), ...border('Left', '4px', 'solid', 'rgb(200, 0, 0)'), ...r })
    expect(mixed.defs.map((d) => d.tagName)).toEqual(['clipPath', 'clipPath', 'clipPath', 'clipPath'])
    expect(mixed.shapes[3].getAttribute('clip-path')).toBe('url(#d4)')
    const wide = box({ ...borders('1px', 'solid', 'rgb(1, 1, 1)'), ...border('Left', '4px', 'solid', 'rgb(1, 1, 1)'), ...r })
    expect(wide.shapes).toHaveLength(1)
    expect(wide.shapes[0].getAttribute('fill-rule')).toBe('evenodd')
  })

  it('沒有模糊的陰影是選取框：外圈與內圈；有模糊的不畫', () => {
    const [outer] = box({ boxShadow: 'rgb(0, 0, 200) 0px 0px 0px 2px' }).shapes
    expect(outer.getAttribute('d')).toBe('M0 0H100V50H0V0ZM-2 -2H102V52H-2V-2Z')
    const [inner] = box({ boxShadow: 'rgb(0, 0, 200) 0px 0px 0px 2px inset' }).shapes
    expect(inner.getAttribute('d')).toBe('M2 2H98V48H2V2ZM0 0H100V50H0V0Z')
    expect(box({ boxShadow: 'rgba(0, 0, 0, 0.1) 0px 4px 6px -1px' }).shapes).toHaveLength(0)
    // 只有一邊的內圈（目前分頁底下那條線）
    expect(box({ boxShadow: 'rgb(0, 0, 200) 0px -2px 0px 0px inset' }).shapes[0].getAttribute('d')).toBe('M0 0H100V48H0V0ZM0 0H100V50H0V0Z')
  })

  it('漸層背景照 background-size、background-position 的位置；整塊的跟著圓角', () => {
    const edge = box({ backgroundImage: 'linear-gradient(to left, rgb(0, 0, 0), transparent)', backgroundSize: '12px 100%', backgroundPosition: '100% 0%' })
    expect(attrs(edge.shapes[0])).toEqual({ x: '88', y: '0', width: '12', height: '50', fill: 'url(#d1)' })
    const whole = box({ backgroundImage: 'linear-gradient(rgb(0, 0, 0), rgb(9, 9, 9))', borderTopLeftRadius: '4px', borderTopRightRadius: '4px', borderBottomRightRadius: '4px', borderBottomLeftRadius: '4px' })
    expect(attrs(whole.shapes[0])).toMatchObject({ width: '100', rx: '4' })
  })

  it('framed = false 不畫框線；沒有大小的不畫', () => {
    expect(box(borders('1px', 'solid', 'rgb(1, 1, 1)'), BOX, false).shapes).toHaveLength(0)
    expect(box({ backgroundColor: 'rgb(1, 1, 1)' }, { x: 0, y: 0, width: 0, height: 10 }).shapes).toHaveLength(0)
  })
})

describe('paintGridLines：合併框線的表格', () => {
  const lines = (width: string, across?: typeof BOX) => {
    const into = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    paintGridLines(css(border('Bottom', width, 'solid', 'rgb(9, 9, 9)')), BOX, into, () => '', across)
    return [...into.children].map(attrs)
  }

  it('線在格線正中間：1px 在上面那一格的最後一個像素，2px 上下各一半', () => {
    expect(lines('1px')[0]).toMatchObject({ y1: '49.5', y2: '49.5' })
    expect(lines('2px')[0]).toMatchObject({ y1: '50', y2: '50' })
  })

  it('固定的欄位只補自己寬度的那一段', () => {
    expect(lines('1px', { x: 0, y: 0, width: 30, height: 50 })).toEqual([{ x1: '0', y1: '49.5', x2: '30', y2: '49.5', stroke: '#090909', 'stroke-width': '1' }])
  })
})
