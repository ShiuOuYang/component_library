import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, h, nextTick, ref, Suspense, Teleport, withDirectives, type SetupContext } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { overlayHost, useOverlayTarget } from '@/components/library/shared/overlayTarget'
import { vTopLayer } from '@/components/library/shared/topLayer'
import { fakeFullscreen } from './fakeFullscreen'

let full: ReturnType<typeof fakeFullscreen>
let wrappers: VueWrapper[] = []
beforeEach(() => {
  full = fakeFullscreen()
})
afterEach(async () => {
  full.restore()
  await nextTick()
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const hosts = () => document.querySelectorAll('[data-overlay-host]').length
/** 放在哪一個元素裡；直接在 <body> 是 'body' */
const placeOf = (id: string) => {
  const box = $(id).parentElement!
  return box === document.body ? 'body' : box.hasAttribute('data-overlay-host') ? box.parentElement!.id : `?${box.id}`
}

/** 最小的浮層，跟庫裡的對話框一樣寫；bare 是忘了加 v-top-layer 的 */
const Layer = {
  props: ['id', 'bare'],
  setup(props: { id: string; bare?: boolean }, { slots }: SetupContext) {
    const target = useOverlayTarget()
    return () => h(Teleport, { to: target.value }, [withDirectives(h('div', { id: props.id }, slots.default?.()), props.bare ? [] : [[vTopLayer]])])
  },
}
function show(render: () => unknown): void {
  const at = document.createElement('div')
  document.body.append(at)
  wrappers.push(mount({ render } as never, { attachTo: at }))
}
/** 看板，與放在看板外面的對話框 */
const board = (inside: () => unknown = () => null) => h('section', { id: 'board' }, [h('button', { id: 'more', type: 'button' }), inside() as never])
const dialog = (id = 'dialog', inside: () => unknown = () => null, bare = false) => h(Layer as never, { id, bare }, { default: inside })
const enter = async (id: string) => {
  full.enter($(id))
  await nextTick()
}
const leave = async () => {
  full.leave()
  await nextTick()
}

describe('放在哪裡', () => {
  it('平常是 <body>；整頁全螢幕時 <body> 就在裡面，也是', async () => {
    show(() => [board(), dialog()])
    expect(placeOf('dialog')).toBe('body')
    full.enter(document.documentElement)
    await nextTick()
    expect(placeOf('dialog')).toBe('body')
    expect(hosts()).toBe(0)
  })

  it('看板全螢幕：放進看板；離開後回到 <body>，看板裡不留東西', async () => {
    show(() => [board(), dialog()])
    const el = $('dialog')
    await enter('board')
    expect(placeOf('dialog')).toBe('board')
    // 另外包一層：看板的間距、格線不會排到浮層，也不佔位置
    expect($('board').lastElementChild).toBe(overlayHost())
    expect(overlayHost()!.style.display).toBe('contents')
    await leave()
    expect(placeOf('dialog')).toBe('body')
    expect($('dialog')).toBe(el)
    expect(overlayHost()).toBeNull()
    expect($('board').children).toHaveLength(1)
  })

  it('全螢幕之後才打開的', async () => {
    const open = ref(false)
    show(() => [board(), open.value ? dialog() : null])
    await enter('board')
    open.value = true
    await nextTick()
    expect(placeOf('dialog')).toBe('board')
    open.value = false
    await nextTick()
    expect($('dialog')).toBeNull()
  })

  it('換另一塊看板全螢幕：跟著換', async () => {
    show(() => [board(), h('section', { id: 'other' }), dialog()])
    await enter('board')
    await enter('other')
    expect(placeOf('dialog')).toBe('other')
    expect(hosts()).toBe(1)
  })

  it('全螢幕的看板被拿掉：回到 <body>', async () => {
    const has = ref(true)
    show(() => [has.value ? board() : null, dialog()])
    await enter('board')
    has.value = false
    await nextTick()
    await leave()
    expect(placeOf('dialog')).toBe('body')
  })

  it('看板的內容被別的程式整個換掉：下一個浮層打開時重新放進去；離開後也回得來', async () => {
    const open = ref(false)
    show(() => [dialog(), open.value ? dialog('confirm') : null])
    document.body.append(Object.assign(document.createElement('section'), { id: 'plain' }))
    await enter('plain')
    $('plain').replaceChildren()
    expect($('dialog')).toBeNull()
    open.value = true
    await nextTick()
    await nextTick()
    expect([placeOf('dialog'), placeOf('confirm'), hosts()]).toEqual(['plain', 'plain', 1])
    $('plain').replaceChildren()
    await leave()
    expect([placeOf('dialog'), placeOf('confirm')]).toEqual(['body', 'body'])
    expect(overlayHost()).toBeNull()
  })

  it('Safari 舊的名稱', async () => {
    show(() => [board(), dialog()])
    delete (document as unknown as Record<string, unknown>).fullscreenElement
    Object.defineProperty(document, 'webkitFullscreenElement', { configurable: true, get: () => $('board') })
    document.dispatchEvent(new Event('webkitfullscreenchange'))
    await nextTick()
    expect(placeOf('dialog')).toBe('board')
    delete (document as unknown as Record<string, unknown>).webkitFullscreenElement
    full = fakeFullscreen()
  })

  it.each(['video', 'img', 'canvas', 'iframe'])('<%s> 裡面放不了別的東西：照樣放在 <body>', async (tag) => {
    show(() => [h(tag, { id: 'media' }), dialog()])
    await enter('media')
    expect(placeOf('dialog')).toBe('body')
  })

  it('SVG、自己有 shadow root 的也放不了', async () => {
    show(() => [h('svg', { id: 'media' }), h('div', { id: 'widget' }), dialog()])
    await enter('media')
    expect(placeOf('dialog')).toBe('body')
    $('widget').attachShadow({ mode: 'open' })
    await enter('widget')
    expect(placeOf('dialog')).toBe('body')
  })

  it('看板放大的字、置中不會傳給浮層', async () => {
    document.body.style.fontSize = '15px'
    show(() => [h('section', { id: 'board', style: 'font-size: 40px; text-align: center; white-space: nowrap' }), dialog()])
    await enter('board')
    const { fontSize, textAlign, whiteSpace } = getComputedStyle($('dialog'))
    expect({ fontSize, textAlign, whiteSpace }).toEqual({ fontSize: '15px', textAlign: getComputedStyle(document.body).textAlign, whiteSpace: getComputedStyle(document.body).whiteSpace })
    expect(fontSize).not.toBe('40px')
    document.body.removeAttribute('style')
  })

  it('不在元件裡用也可以；伺服器端是 body', async () => {
    show(() => board())
    const scope = effectScope()
    const target = scope.run(() => useOverlayTarget())!
    await enter('board')
    expect(target.value).toBe(overlayHost())
    scope.stop()
    await leave()
    // 停掉之後不再跟著換
    expect(target.value).not.toBe('body')
    expect(useOverlayTarget().value).toBe('body')
    vi.stubGlobal('document', undefined)
    const server = [useOverlayTarget().value, overlayHost()]
    vi.unstubAllGlobals()
    expect(server).toEqual(['body', null])
  })
})

describe('打開之後才進出全螢幕：看到哪裡、打到哪裡都留著', () => {
  const form = () => [h('input', { id: 'typed' }), h('ul', { id: 'list' })]
  /** 瀏覽器搬動元素時，捲過的清單會回到頂端 */
  const moved = async () => {
    Object.assign($('list'), { scrollTop: 0, scrollLeft: 0 })
    await nextTick()
  }

  it('焦點、打到一半的字、捲動位置', async () => {
    show(() => [board(), dialog('dialog', form)])
    const typed = $<HTMLInputElement>('typed')
    typed.focus()
    typed.value = 'WO-10'
    Object.assign($('list'), { scrollTop: 120, scrollLeft: 8 })
    full.enter($('board'))
    await moved()
    expect(placeOf('dialog')).toBe('board')
    expect(document.activeElement).toBe(typed)
    expect([typed.value, $('list').scrollTop, $('list').scrollLeft]).toEqual(['WO-10', 120, 8])
    full.leave()
    await moved()
    expect(placeOf('dialog')).toBe('body')
    expect(document.activeElement).toBe(typed)
    expect($('list').scrollTop).toBe(120)
  })

  it('焦點在別的地方：不搶', async () => {
    show(() => [board(), dialog('dialog', form)])
    $('more').focus()
    await enter('board')
    expect(document.activeElement).toBe($('more'))
    // 剛從對話框離開，去了看板的按鈕
    $('typed').focus()
    full.leave()
    $('more').focus()
    await nextTick()
    expect(document.activeElement).toBe($('more'))
  })

  it('很久以前掉的焦點不算', async () => {
    show(() => [board(), dialog('dialog', form)])
    $('typed').focus()
    $('typed').blur()
    vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 5000)
    await enter('board')
    expect(document.activeElement).toBe(document.body)
  })
})

describe('全螢幕的東西在浮層裡', () => {
  const chart = () => h('figure', { id: 'chart' })

  it('那個對話框留在原地，其他的放進圖表', async () => {
    show(() => [board(), dialog('dialog', chart), dialog('confirm')])
    await enter('chart')
    expect([placeOf('dialog'), placeOf('confirm')]).toEqual(['body', 'chart'])
    await leave()
    expect([placeOf('dialog'), placeOf('confirm')]).toEqual(['body', 'body'])
  })

  it('看板全螢幕 → 對話框裡的圖表再全螢幕 → 退回看板 → 全部離開', async () => {
    show(() => [board(), dialog('dialog', chart), dialog('confirm')])
    await enter('board')
    await enter('chart')
    expect([placeOf('dialog'), placeOf('confirm'), hosts()]).toEqual(['board', 'chart', 2])
    await enter('board')
    expect([placeOf('dialog'), placeOf('confirm'), hosts()]).toEqual(['board', 'board', 1])
    await enter('chart')
    await leave()
    expect([placeOf('dialog'), placeOf('confirm'), hosts()]).toEqual(['body', 'body', 0])
  })

  it('浮層沒有加 v-top-layer 也認得，不會搬進自己裡面', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    show(() => [dialog('dialog', chart, true), dialog('confirm', () => null, true)])
    await enter('chart')
    expect([placeOf('dialog'), placeOf('confirm')]).toEqual(['body', 'chart'])
    expect(error).not.toHaveBeenCalled()
  })

  it('圖表在別套 UI 的對話框、頁面上不是 Vue 的地方：都放進去', async () => {
    show(() => [h(Teleport, { to: 'body' }, [h('div', { id: 'foreign' }, [chart()])]), dialog()])
    document.body.append(Object.assign(document.createElement('div'), { id: 'plain' }))
    await enter('chart')
    expect(placeOf('dialog')).toBe('chart')
    await enter('plain')
    expect(placeOf('dialog')).toBe('plain')
  })

  it('浮層裡又有浮層（右鍵選單包著一張表，表裡的對話框）：只有包著圖表的那一個不動', async () => {
    /** 內容留在原地，旁邊有自己的選單 */
    const Menu = {
      setup(_: object, { slots }: SetupContext) {
        const target = useOverlayTarget()
        return () => h('div', [slots.default?.(), h(Teleport, { to: target.value }, [h('div', { id: 'menu' })])])
      },
    }
    show(() => h(Menu, null, { default: () => dialog('dialog', chart) }))
    await enter('chart')
    expect([placeOf('dialog'), placeOf('menu')]).toEqual(['body', 'chart'])
  })

  it('<Teleport> 寫在別的元件裡、外面還有 <Suspense>、一次放好幾塊', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const Shell = { props: ['to'], setup: (props: { to: never }, { slots }: SetupContext) => () => h(Teleport, { to: props.to }, [[slots.default?.()]]) }
    const Page = {
      setup() {
        const target = useOverlayTarget()
        return () => h(Suspense, null, { default: () => h('div', [h(Shell, { to: target.value }, { default: () => [h('p', { id: 'first' }), h('div', { id: 'second' }, [chart()])] })]) })
      },
    }
    show(() => [h(Page), board(), dialog()])
    await enter('chart')
    expect([placeOf('first'), placeOf('second'), placeOf('dialog')]).toEqual(['body', 'body', 'chart'])
    await enter('board')
    expect([placeOf('first'), placeOf('second'), placeOf('dialog')]).toEqual(['board', 'board', 'board'])
    expect(error).not.toHaveBeenCalled()
  })
})
