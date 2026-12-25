import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, Transition, vShow, withDirectives } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { vStayInView } from '@/components/library/shared/stayInView'
import { fakeLayout, fakeTopLayer, type Spot } from './fakeLayout'
import { fakeKeyboard } from './keyboard'

let w: VueWrapper | undefined
let layout: ReturnType<typeof fakeLayout>
let top: ReturnType<typeof fakeTopLayer> | undefined
/** 觸發元素、會裁切的卡片在畫面上的哪裡 */
let anchor: Spot
let card: Spot
const observers = new Map<() => void, Set<Element>>()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
  observers.clear()
  vi.stubGlobal('ResizeObserver', class {
    constructor(private run: () => void) {
      observers.set(run, new Set())
    }
    observe(el: Element) { observers.get(this.run)!.add(el) }
    unobserve(el: Element) { observers.get(this.run)!.delete(el) }
    disconnect() { observers.delete(this.run) }
  })
  layout = fakeLayout()
  anchor = { left: 100, top: 100, width: 100, height: 32 }
  card = { left: 0, top: 0, width: 800, height: 600 }
})
afterEach(() => {
  w?.unmount()
  w = undefined
  top?.restore()
  top = undefined
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

const open = ref(true)
const text = ref('')
const panel = () => document.getElementById('panel')!
const box = () => {
  const { left, top: y, width, height } = panel().getBoundingClientRect()
  return [left, y, width, height]
}
const style = (name: string) => panel().style.getPropertyValue(name)
const frames = (count = 1) => { for (let i = 0; i < count; i++) vi.advanceTimersToNextFrame() }
const resized = () => [...observers.keys()].forEach((run) => run())

interface Options {
  full?: boolean
  /** 面板用 v-show 收起來 */
  keep?: boolean
  clip?: string
  style?: string
}
/** 卡片 > 觸發元素（relative）> 面板 */
async function show(classes = 'absolute left-0 top-full mt-1', { full, keep, clip = '', style: own }: Options = {}): Promise<void> {
  open.value = false
  text.value = ''
  w = mount(
    () => {
      const node = () => h('div', { id: 'panel', class: classes, style: own }, text.value)
      const inside = keep ? withDirectives(node(), [[vShow, open.value], [vStayInView]]) : open.value ? withDirectives(node(), [[vStayInView, undefined, '', { full: !!full }]]) : null
      return h('div', { id: 'card', style: clip }, [h('div', { id: 'anchor', class: 'relative' }, [inside])])
    },
    { attachTo: document.body }
  )
  layout.place(document.getElementById('anchor')!, () => anchor)
  layout.place(document.getElementById('card')!, () => card)
  open.value = true
  await nextTick()
}
const close = async () => {
  open.value = false
  await nextTick()
}

describe('v-stay-in-view：打開後整塊看得到', () => {
  it('放得下的不動', async () => {
    await show()
    expect(box()).toEqual([100, 136, 200, 160])
    expect(style('translate')).toBe('')
    expect(style('position')).toBe('')
  })

  it('左右超出畫面就往回移；靠右、置中的也一樣', async () => {
    anchor.left = 700
    await show()
    expect(style('translate')).toBe('-108px 0px')
    expect(box()[0]).toBe(592)
    w!.unmount()
    anchor.left = 20
    await show('absolute right-0 top-full mt-1')
    expect(box()[0]).toBe(8)
    w!.unmount()
    await show('absolute left-1/2 top-full mt-1 -translate-x-1/2')
    expect(box()[0]).toBe(8)
  })

  it('下面放不下換到上面，隔一樣遠；開關動畫從靠近觸發元素的那一邊長出來', async () => {
    anchor.top = 500
    await show()
    expect(box()).toEqual([100, 336, 200, 160])
    expect(style('transform-origin')).toBe('bottom')
  })

  it('兩邊都放不下：縮矮、自己捲；自己本來就會捲的不用改', async () => {
    anchor.top = 300
    layout.panel.height = 700
    await show()
    expect(box()).toEqual([100, 336, 200, 256])
    expect(style('overflow-y')).toBe('auto')
    await close()
    w!.unmount()
    await show('absolute left-0 top-full mt-1', { style: 'overflow-y: scroll' })
    expect(style('max-height')).toBe('256px')
    expect(style('overflow-y')).toBe('scroll')
  })

  it('自己寫的 max-height 照樣有效', async () => {
    await show('absolute left-0 top-full mt-1', { style: 'max-height: 120px' })
    expect(box()[3]).toBe(120)
    // 關起來時還原成自己寫的
    const el = panel()
    el.style.display = 'none'
    window.dispatchEvent(new Event('resize'))
    expect(el.style.maxHeight).toBe('120px')
    expect(el.style.translate).toBe('')
  })

  it('內容變寬、變高、轉螢幕方向、畫面更新時重新量；不會愈移愈多，放得下之後回到原位', async () => {
    anchor.left = 500
    await show()
    expect(style('translate')).toBe('')
    layout.panel.width = 320
    resized()
    expect(style('translate')).toBe('-28px 0px')
    resized()
    expect(style('translate')).toBe('-28px 0px')
    layout.view.width = 1200
    window.dispatchEvent(new Event('resize'))
    expect(style('translate')).toBe('')
    layout.view.width = 700
    text.value = '更新'
    await nextTick()
    expect(style('translate')).toBe('-128px 0px')
  })

  it('打開後還在載入：變高之後下面放不下，還有兩三列就留在下面，不會跳到上面', async () => {
    anchor.top = 400
    layout.panel.height = 60
    await show()
    layout.panel.height = 300
    resized()
    expect(box()).toEqual([100, 436, 200, 156])
    expect(style('overflow-y')).toBe('auto')
    // 又變矮：不用再縮
    layout.panel.height = 60
    resized()
    expect(box()[3]).toBe(60)
    expect(style('overflow-y')).toBe('')
  })

  it('打開後才變高、下面剩不到三列：換到上面；換邊讓高度又變了的那一輪先不聽，瀏覽器才不會當成錯誤', async () => {
    anchor.top = 460
    layout.panel.height = 60
    await show()
    expect(box()[1]).toBe(496)
    const [seen] = [...observers.values()]
    layout.panel.height = 300
    resized()
    expect(box()).toEqual([100, 156, 200, 300])
    expect(seen.has(panel())).toBe(false)
    frames()
    expect(seen.has(panel())).toBe(true)
    // 在上面、縮矮著的時候又變矮：下緣還是貼著觸發元素
    layout.panel.height = 900
    resized()
    expect(box()).toEqual([100, 8, 200, 448])
    layout.panel.height = 100
    resized()
    expect(box()).toEqual([100, 356, 200, 100])
  })

  it('外面整個縮放過：照畫面上的大小算', async () => {
    anchor = { left: 700, top: 100, width: 50, height: 16, scale: 0.5 }
    await show()
    // 200 寬的面板在畫面上是 100，超出 0；離右緣 8
    expect(box()).toEqual([700, 118, 100, 80])
    anchor.left = 740
    window.dispatchEvent(new Event('resize'))
    // 移 48 畫面像素＝排版的 96
    expect(style('translate')).toBe('-96px 0px')
    expect(box()[0]).toBe(692)
  })

  it('子選單：右邊放不下換左邊', async () => {
    anchor.left = 560
    await show('absolute left-full top-0 ml-1')
    expect(box()).toEqual([356, 100, 200, 160])
    expect(style('transform-origin')).toBe('right')
  })

  it('v-show、hidden 的：收起來時不算、不再監聽，打開再量', async () => {
    anchor.left = 700
    await show('absolute left-0 top-full mt-1', { keep: true })
    expect(box()[0]).toBe(592)
    expect(observers.size).toBe(1)
    await close()
    expect(style('translate')).toBe('')
    expect(observers.size).toBe(0)
    anchor.left = 100
    open.value = true
    await nextTick()
    expect(box()[0]).toBe(100)
    // 用 hidden 收起來的（ChptSelect）
    panel().classList.add('hidden')
    window.dispatchEvent(new Event('resize'))
    expect(observers.size).toBe(0)
    w!.unmount()
    w = undefined
    expect(() => window.dispatchEvent(new Event('resize'))).not.toThrow()
  })

  it('標上 data-floating：表格的置中、不換行不會套到面板裡', async () => {
    await show()
    expect(panel().hasAttribute('data-floating')).toBe(true)
  })

  it('舊瀏覽器沒有 ResizeObserver 也不出錯', async () => {
    vi.stubGlobal('ResizeObserver', undefined)
    anchor.left = 700
    await show()
    expect(box()[0]).toBe(592)
  })
})

describe('v-stay-in-view：外面的框會切掉時，畫到最上層', () => {
  const CLIP = 'overflow-x: hidden; overflow-y: auto'
  beforeEach(() => {
    top = fakeTopLayer()
    card = { left: 80, top: 80, width: 300, height: 100 }
  })
  const isUp = () => top!.open.includes(panel())

  it('框裡放得下的留在原地；放不下的畫到最上層，位置一樣', async () => {
    layout.panel.height = 30
    await show(undefined, { clip: CLIP })
    expect(isUp()).toBe(false)
    await close()
    layout.panel.height = 160
    open.value = true
    await nextTick()
    expect(isUp()).toBe(true)
    expect(style('position')).toBe('fixed')
    expect(box()).toEqual([100, 136, 200, 160])
  })

  it('關起來時從最上層拿下來，自己寫的樣式還在', async () => {
    await show(undefined, { clip: CLIP, keep: true, style: 'width: 180px; opacity: 0.9' })
    expect(isUp()).toBe(true)
    expect(style('left')).toBe('100px')
    await close()
    expect(top!.open).toEqual([])
    expect([...panel().style].sort()).toEqual(['display', 'opacity', 'width'])
    expect([style('width'), style('opacity')]).toEqual(['180px', '0.9'])
    expect(panel().hasAttribute('popover')).toBe(false)
  })

  it('跟欄位一樣寬的（.full）：在最上層也一樣寬；有最小寬度的不會變窄', async () => {
    await show('absolute left-0 top-full mt-1 w-full', { clip: CLIP, full: true })
    expect(style('width')).toBe('100px')
    expect(box()).toEqual([100, 136, 100, 160])
    anchor.width = 140
    resized()
    expect(box()[2]).toBe(140)
  })

  it('靠右、置中、在上面的：放到最上層後還是同一個位置', async () => {
    for (const [classes, left, y] of [
      ['absolute right-0 top-full mt-1', 0, 136],
      ['absolute left-1/2 top-full mt-1 -translate-x-1/2', 50, 136],
      ['absolute left-1/2 bottom-full mb-2 -translate-x-1/2', 50, 332],
    ] as const) {
      anchor.top = y === 136 ? 100 : 500
      card.top = anchor.top - 20
      anchor.left = classes.includes('right-0') ? 200 : 100
      await show(classes, { clip: CLIP })
      expect(isUp(), classes).toBe(true)
      expect(box().slice(0, 2), classes).toEqual([classes.includes('right-0') ? 100 : left, y])
      w!.unmount()
    }
  })

  it('自己寫了別的位置（left-2）、接在旁邊的子選單：在最上層也是同一個位置', async () => {
    await show('absolute left-2 top-full mt-1', { clip: CLIP })
    expect(isUp()).toBe(true)
    expect(box().slice(0, 2)).toEqual([108, 136])
    w!.unmount()
    card.width = 140
    await show('absolute left-full top-0 ml-1', { clip: CLIP })
    expect(isUp()).toBe(true)
    expect(box().slice(0, 2)).toEqual([204, 100])
  })

  it('頁面捲動、上面多了一列：跟著走；左右還是留在畫面裡', async () => {
    await show(undefined, { clip: CLIP })
    anchor = { ...anchor, top: 90 }
    frames()
    expect(box().slice(0, 2)).toEqual([100, 126])
    anchor = { ...anchor, left: 700 }
    card.left = 680
    frames()
    expect(box().slice(0, 2)).toEqual([592, 126])
    anchor = { ...anchor, left: 300 }
    card.left = 80
    frames()
    expect(box().slice(0, 2)).toEqual([300, 126])
  })

  it('停下來之後再看要不要換邊、要不要縮矮', async () => {
    await show(undefined, { clip: CLIP })
    anchor = { ...anchor, top: 520 }
    card.top = 500
    frames()
    // 還在動：先跟著走
    expect(box()[1]).toBe(556)
    frames(7)
    expect(box()[1]).toBe(356)
  })

  it('觸發元素整個捲到框外面：面板也看不見，但不關掉（焦點還在裡面）；捲回來又出現', async () => {
    await show(undefined, { clip: CLIP })
    const at = { ...anchor }
    anchor = { ...at, top: 40 }
    frames()
    expect(style('opacity')).toBe('0')
    expect(style('pointer-events')).toBe('none')
    expect(isUp()).toBe(true)
    anchor = at
    frames()
    expect(style('opacity')).toBe('')
    expect(style('pointer-events')).toBe('')
  })

  it('抽屜正在滑進來時就打開的（一進去就聚焦的搜尋框）：停好之後在欄位正下方', async () => {
    anchor.left = 900
    card = { left: 880, top: 80, width: 320, height: 500 }
    await show(undefined, { clip: CLIP })
    // 欄位還在畫面外：先不顯示
    expect(style('opacity')).toBe('0')
    for (const left of [700, 400, 200, 120]) {
      anchor = { ...anchor, left }
      card = { ...card, left: left - 20 }
      frames()
    }
    expect(style('opacity')).toBe('')
    expect(box()[0]).toBe(120)
    frames(8)
    expect(box().slice(0, 2)).toEqual([120, 136])
  })

  it('沒進最上層的也一樣：對話框的開啟動畫停下來後重新量', async () => {
    card = { left: 0, top: 0, width: 800, height: 600 }
    anchor = { left: 660, top: 100, width: 95, height: 30.4, scale: 0.95 }
    await show(undefined, { clip: CLIP })
    expect(style('translate')).toBe('-61px 0px')
    anchor = { left: 640, top: 100, width: 100, height: 32 }
    frames(8)
    expect(style('translate')).toBe('-48px 0px')
    expect(isUp()).toBe(false)
    // 之後就不用一直看
    frames(24)
    const reads = vi.spyOn(document.getElementById('anchor')!, 'getBoundingClientRect')
    frames(3)
    expect(reads).not.toHaveBeenCalled()
  })

  it('表格重新排序：瀏覽器會把換了位置的收走，重新放回去', async () => {
    await show(undefined, { clip: CLIP })
    top!.drop(panel())
    frames()
    expect(isUp()).toBe(true)
    expect(box()).toEqual([100, 136, 200, 160])
    // 換位置的同時畫面更新了：一樣放回去
    top!.drop(panel())
    text.value = '更新'
    await nextTick()
    expect(isUp()).toBe(true)
    expect(style('position')).toBe('fixed')
  })

  it('沒有被切掉、但被別的格子蓋住（固定欄每一格的 z-index 一樣）：也畫到最上層', async () => {
    card = { left: 0, top: 0, width: 800, height: 600 }
    const cell = document.createElement('div')
    document.body.append(cell)
    const doc = document as unknown as { elementFromPoint?: (x: number, y: number) => Element | null }
    doc.elementFromPoint = () => cell
    await show()
    expect(isUp()).toBe(true)
    w!.unmount()
    // 自己、點不到的地方、本來就該在上面的提示（fixed）都不算
    const tip = document.createElement('div')
    tip.style.position = 'fixed'
    document.body.append(tip)
    for (const hit of [() => panel(), () => null, () => tip]) {
      doc.elementFromPoint = hit
      await show()
      expect(isUp()).toBe(false)
      w!.unmount()
    }
    delete doc.elementFromPoint
  })

  it('淡出的動畫還在播時留在原地，不再跟著動', async () => {
    let finish = () => {}
    open.value = true
    w = mount(
      () => h('div', { id: 'card', style: CLIP }, [h('div', { id: 'anchor', class: 'relative' }, [
        h(Transition, { css: false, onLeave: (_: Element, done: () => void) => void (finish = done) }, () => (open.value ? withDirectives(h('div', { id: 'panel', class: 'absolute left-0 top-full mt-1' }), [[vStayInView]]) : null)),
      ])]),
      { attachTo: document.body, global: { stubs: { transition: false } } }
    )
    layout.place(document.getElementById('anchor')!, () => anchor)
    layout.place(document.getElementById('card')!, () => card)
    window.dispatchEvent(new Event('resize'))
    text.value = '再量一次'
    await close()
    open.value = true
    await nextTick()
    expect(isUp()).toBe(true)
    await close()
    expect(panel().getAttribute('data-top-layer')).toBe('leaving')
    anchor = { ...anchor, top: 90 }
    frames(2)
    expect(box()[1]).toBe(136)
    finish()
    expect(document.getElementById('panel')).toBeNull()
  })
})

describe('v-stay-in-view：舊瀏覽器沒有最上層', () => {
  const CLIP = 'overflow-x: hidden; overflow-y: auto'
  beforeEach(() => {
    card = { left: 80, top: 80, width: 300, height: 100 }
  })

  it('改用 position: fixed，一樣逃得出外面的框、跟著觸發元素走；關起來還原', async () => {
    await show(undefined, { clip: CLIP, keep: true })
    expect(style('position')).toBe('fixed')
    expect(box()).toEqual([100, 136, 200, 160])
    expect(panel().hasAttribute('popover')).toBe(false)
    anchor = { ...anchor, top: 90 }
    frames()
    expect(box()[1]).toBe(126)
    await close()
    expect(style('position')).toBe('')
  })

  it('外面有 transform 關住它：照樣放在原地，捲一下外框看得到', async () => {
    await show(undefined, { clip: `${CLIP}; transform: scale(1)` })
    expect(style('position')).toBe('')
    expect(box()).toEqual([100, 136, 200, 160])
  })
})

describe('v-stay-in-view：手機打字時', () => {
  let keyboard: ReturnType<typeof fakeKeyboard>
  let page: number[]
  beforeEach(() => {
    keyboard = fakeKeyboard(800)
    layout.view.height = 800
    page = []
    // 捲了多少，觸發元素就往上移多少
    window.scrollBy = ((options: ScrollToOptions) => {
      page.push(options.top!)
      anchor = { ...anchor, top: anchor.top - options.top! }
    }) as never
  })
  afterEach(() => keyboard.restore())

  it('打開著的時候跳出鍵盤：捲上來，輸入框也留著；只是移動畫面、收起來不捲', async () => {
    anchor.top = 400
    layout.panel.height = 256
    await show()
    keyboard.open(300)
    frames()
    // 清單下緣 692，鍵盤上緣 500，離 8
    expect(page).toEqual([200])
    expect(box()).toEqual([100, 236, 200, 256])
    keyboard.pan(50)
    keyboard.close()
    frames()
    expect(page).toHaveLength(1)
    await close()
    keyboard.open(300)
    frames()
    expect(page).toHaveLength(1)
  })

  it('鍵盤已經開著時才打開：一樣捲上來；捲到頂還是放不下就縮矮', async () => {
    keyboard.open(300)
    anchor.top = 400
    layout.panel.height = 600
    await show()
    expect(page).toEqual([392])
    expect(box()).toEqual([100, 44, 200, 448])
  })
})
