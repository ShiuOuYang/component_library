import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, Transition, withDirectives, type Ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { canRaise, isRaised, lower, raise, renew, vTopLayer } from '@/components/library/shared/topLayer'
import { fakeFullscreen } from './fakeFullscreen'
import { fakeTopLayer } from './fakeLayout'

let w: VueWrapper | undefined
let top: ReturnType<typeof fakeTopLayer>
beforeEach(() => {
  top = fakeTopLayer()
})
afterEach(() => {
  w?.unmount()
  w = undefined
  top.restore()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
const $ = (id: string) => document.getElementById(id)!
const order = () => top.open.filter((el) => el.isConnected).map((el) => el.id).join(' ')
/** 已經在最上層的面板 */
function panel(id = 'panel', parent: HTMLElement = document.body): HTMLElement {
  const el = document.createElement('div')
  el.id = id
  parent.append(el)
  raise(el)
  return el
}

describe('raise、lower', () => {
  it('放到最上層；再放一次移到最上面；回到原來的地方時不留痕跡', () => {
    const [a, b] = [panel('a'), panel('b')]
    expect(order()).toBe('a b')
    expect(raise(a)).toBe(true)
    expect(order()).toBe('b a')
    lower(a)
    expect(order()).toBe('b')
    expect(a.outerHTML).toBe('<div id="a"></div>')
    // 沒進去過的不用做什麼
    lower(a)
    expect(isRaised(b)).toBe(true)
    expect(isRaised(a)).toBe(false)
  })

  it('不在頁面上的放不進去；被瀏覽器收走的（換了位置）還原時不會出錯', () => {
    expect(raise(document.createElement('div'))).toBe(false)
    const el = panel()
    top.drop(el)
    expect(isRaised(el)).toBe(false)
    expect(() => lower(el)).not.toThrow()
    expect(el.hasAttribute('popover')).toBe(false)
  })

  it('舊瀏覽器沒有這個功能：什麼都不做', () => {
    top.restore()
    expect(canRaise()).toBe(false)
    const el = panel()
    expect(raise(el)).toBe(false)
    expect(el.attributes).toHaveLength(1)
  })
})

describe('v-top-layer：蓋得過已經在最上層的面板', () => {
  const show = (value?: Ref<unknown>, open = ref(true)) => {
    w = mount(() => (open.value ? withDirectives(h('div', { id: 'dialog' }, [h('div', { id: 'inside' })]), [value ? [vTopLayer, value.value] : [vTopLayer]]) : null), { attachTo: document.body })
    return open
  }

  it('最上層沒有東西：照原來的 z-index，不進去', () => {
    show()
    expect($('dialog').hasAttribute('popover')).toBe(false)
  })

  it('最上層已經有面板：跟著進去，蓋在上面', () => {
    panel()
    show()
    expect(order()).toBe('panel dialog')
  })

  it('全螢幕的元素、<dialog> 也算', () => {
    const board = document.createElement('div')
    document.body.append(board)
    top.open.push(board)
    show()
    expect(isRaised($('dialog'))).toBe(true)
  })

  it('包著自己的不算：它本來就在裡面', async () => {
    const open = ref(false)
    w = mount(() => h('div', { id: 'outer' }, open.value ? [withDirectives(h('div', { id: 'dialog' }), [[vTopLayer]])] : []), { attachTo: document.body })
    raise($('outer'))
    open.value = true
    await nextTick()
    expect(order()).toBe('outer')
  })

  it('一直留在頁面上的：值變了再看一次；false 是沒有東西要顯示', async () => {
    const newest = ref<number | false>(false)
    show(newest)
    const list = panel()
    expect(order()).toBe('panel')
    newest.value = 1
    await nextTick()
    expect(order()).toBe('panel dialog')
    // 訊息還在時又開了一張清單：下一則訊息再蓋過去
    raise(list)
    expect(order()).toBe('dialog panel')
    newest.value = 2
    await nextTick()
    expect(order()).toBe('panel dialog')
    // 已經在最上面的不用動
    const again = vi.spyOn($('dialog'), 'showPopover' as never)
    newest.value = 3
    await nextTick()
    expect(again).not.toHaveBeenCalled()
    newest.value = false
    await nextTick()
    expect(order()).toBe('panel')
    expect($('dialog').hasAttribute('data-top-layer')).toBe(false)
  })

  it('自己裡面開的面板不算', async () => {
    panel()
    const value = ref(1)
    show(value)
    panel('nested', $('inside'))
    const again = vi.spyOn($('dialog'), 'showPopover' as never)
    value.value = 2
    await nextTick()
    expect(again).not.toHaveBeenCalled()
  })

  it('畫面更新、值沒變：不重新放，動畫與捲動位置才不會被打斷', async () => {
    const text = ref('一')
    w = mount(() => withDirectives(h('div', { id: 'dialog' }, text.value), [[vTopLayer]]), { attachTo: document.body })
    panel()
    text.value = '二'
    await nextTick()
    expect(order()).toBe('panel')
  })

  it('正在淡出的面板不算：馬上就不見了，不用為了它進來', async () => {
    const [menu, open] = [ref(true), ref(false)]
    let finish = () => {}
    w = mount(
      () => [
        h(Transition, { css: false, onLeave: (_: Element, done: () => void) => void (finish = done) }, () => (menu.value ? withDirectives(h('div', { id: 'menu' }), [[vTopLayer]]) : null)),
        open.value ? withDirectives(h('div', { id: 'dialog' }), [[vTopLayer]]) : null,
      ],
      { attachTo: document.body, global: { stubs: { transition: false } } }
    )
    raise($('menu'))
    menu.value = false
    open.value = true
    await nextTick()
    expect($('menu').getAttribute('data-top-layer')).toBe('leaving')
    expect(order()).toBe('menu')
    finish()
    expect(order()).toBe('')
  })
})

describe('renew：進出全螢幕之後重新排', () => {
  let full: ReturnType<typeof fakeFullscreen>
  beforeEach(() => {
    full = fakeFullscreen()
  })
  afterEach(() => full.restore())

  it('在全螢幕元素裡先打開的重新放到最上面，順序不變；外面的不動', () => {
    const board = document.createElement('div')
    board.id = 'board'
    document.body.append(board)
    panel('a', board)
    panel('outside')
    panel('b', board)
    // 全螢幕的元素比較晚進最上層，蓋住前面幾個
    top.open.push(board)
    full.enter(board)
    renew()
    expect(order()).toBe('outside board a b')
  })

  it('搬過家的浮層被瀏覽器收走：前面還有東西擋著就再進來，沒有就照原來的 z-index', () => {
    const list = panel('list')
    w = mount(() => withDirectives(h('div', { id: 'dialog' }), [[vTopLayer]]), { attachTo: document.body })
    expect(order()).toBe('list dialog')
    top.drop($('dialog'))
    renew()
    expect(order()).toBe('list dialog')
    lower(list)
    top.drop($('dialog'))
    renew()
    expect(order()).toBe('')
    expect($('dialog').hasAttribute('popover')).toBe(false)
  })

  it('跟著按鈕的面板被收走：自己會回來，這裡不管', () => {
    const list = panel('list')
    top.drop(list)
    renew()
    expect(order()).toBe('')
    expect(list.hasAttribute('popover')).toBe(true)
  })
})
