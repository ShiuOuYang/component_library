import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, withDirectives, type VNode } from 'vue'
import { mount } from '@vue/test-utils'
import { createTapWatch, guardTaps, vTapGuard } from '@/components/library/shared/tapGuard'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'

/**
 * 瀏覽器自己送的事件（isTrusted）在測試裡造不出來，所以把記錄的那一份單獨拿來用，餵給它跟瀏覽器一樣的內容。
 * 位置寫在 data-box="x,y,寬,高"，後面的蓋在前面的上面。
 */
const rectOf = (el: Element) => {
  const [x, y, width, height] = (el.getAttribute('data-box') ?? '0,0,0,0').split(',').map(Number)
  return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height } as DOMRect
}
const at = (x: number, y: number): Element => {
  const hits = [...document.querySelectorAll('[data-box]')].filter((el) => {
    const { left, right, top, bottom } = rectOf(el)
    return x >= left && x < right && y >= top && y < bottom
  })
  return hits[hits.length - 1] ?? document.body
}

let watch: ReturnType<typeof createTapWatch>
let now = 0

beforeEach(() => {
  watch = createTapWatch()
  now = 1000
  document.elementFromPoint = at
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this)
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  delete (document as Partial<Document>).elementFromPoint
  document.body.innerHTML = ''
})

interface How {
  /** 跟上一下隔多久（毫秒） */
  after?: number
  type?: 'touch' | 'mouse' | 'pen'
  detail?: number
  /** 手指沒有按準時，瀏覽器找的附近那一顆 */
  target?: Element
  trusted?: boolean
  primary?: boolean
}

/** 按一下；回傳這一下算不算 */
function tap(x: number, y: number, { after = 120, type = 'touch', detail = 1, target = at(x, y), trusted = true, primary = true }: How = {}) {
  now += after
  const event = (more: object) => ({ target, clientX: x, clientY: y, timeStamp: now, isTrusted: trusted, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn(), ...more })
  const down = event({ isPrimary: primary, pointerType: type, detail: 0 })
  const mousedown = event({ detail })
  const click = event({ detail })
  const dblclick = event({ detail })
  // 鍵盤只有 click，detail 是 0
  if (detail) {
    watch.down(down as never)
    watch.mousedown(mousedown as never)
  }
  watch.click(click as never)
  watch.dblclick(dblclick as never)
  const stopped = click.stopImmediatePropagation.mock.calls.length > 0
  // 不算的話從頭到尾都不算：不會按到、焦點不移過去、不會當成點兩下
  expect(click.preventDefault.mock.calls.length > 0).toBe(stopped)
  expect(mousedown.preventDefault.mock.calls.length > 0).toBe(stopped)
  expect(dblclick.stopImmediatePropagation.mock.calls.length > 0).toBe(stopped)
  expect(down.stopImmediatePropagation.mock.calls.length > 0).toBe(stopped && type !== 'mouse')
  return !stopped
}

/** 畫到頁面上；回傳換成別的內容用的 */
function show(first: () => VNode | VNode[]) {
  const view = ref(first)
  mount(() => h('div', view.value()), { attachTo: document.body })
  return async (next: () => VNode | VNode[]) => {
    view.value = next
    await nextTick()
  }
}
const button = (text: string, box = '100,100,80,40', key: string | number = text) => h('button', { type: 'button', key, 'data-box': box }, text)
const guard = (node: VNode, value?: boolean, modifiers: Record<string, true> = {}) => withDirectives(node, [[vTapGuard, value, '', modifiers]])

describe('v-tap-guard：剛按的那一個不在原處了', () => {
  it('換成別的按鈕：第二下不算，停下來再按才算', async () => {
    const change = show(() => guard(h('div', [button('上鎖')])))
    expect(tap(140, 120)).toBe(true)
    await change(() => guard(h('div', [button('解鎖')])))
    expect(tap(142, 121)).toBe(false)
    expect(tap(140, 120, { after: 299 })).toBe(false)
    expect(tap(140, 120, { after: 300 })).toBe(true)
  })

  it('清單往上補：不會連下一筆一起刪掉', async () => {
    const list = (names: string[]) => () => guard(h('ul', names.map((name, i) => h('li', { key: name }, [button(`刪除 ${name}`, `100,${100 + i * 48},24,24`)]))))
    const change = show(list(['A', 'B', 'C']))
    expect(tap(112, 112)).toBe(true)
    await change(list(['B', 'C']))
    expect(tap(112, 112)).toBe(false)
  })

  it('捲走了、藏起來了也一樣', async () => {
    const change = show(() => guard(h('div', [button('下一個錯誤'), button('送出', '100,300,80,40')])))
    expect(tap(140, 120)).toBe(true)
    await change(() => guard(h('div', [button('下一個錯誤', '100,-100,80,40'), button('送出')])))
    expect(tap(140, 120)).toBe(false)
  })

  it('被跳出來的視窗蓋住：不管是從誰的按鈕開的', async () => {
    const page = [button('刪除')]
    const dialog = () => h('div', { 'data-box': '0,0,400,400' }, [button('確定', '100,100,80,40')])
    let change = show(() => page)
    expect(tap(140, 120)).toBe(true)
    await change(() => [...page, guard(dialog())])
    expect(tap(140, 120)).toBe(false)

    document.body.innerHTML = ''
    watch = createTapWatch()
    change = show(() => page)
    expect(tap(140, 120)).toBe(true)
    await change(() => [...page, dialog()])
    expect(tap(140, 120)).toBe(true)
  })

  it('組件庫的按鈕不見了，底下是別人的：也不算', async () => {
    const change = show(() => guard(h('div', [button('關閉')])))
    tap(140, 120)
    await change(() => button('別人的按鈕'))
    expect(tap(140, 120)).toBe(false)
  })

  it('換成不是按鈕的（輸入框、一整列）也不算', async () => {
    const change = show(() => guard(h('div', [button('新增')])))
    tap(140, 120)
    await change(() => guard(h('div', [h('input', { 'data-box': '80,100,200,40' })])))
    expect(tap(140, 120)).toBe(false)
    watch = createTapWatch()
    await change(() => guard(h('div', [button('刪除')])))
    tap(140, 120)
    await change(() => guard(h('table', [h('tr', [h('td', { 'data-box': '80,100,200,40' })])])))
    expect(tap(140, 120)).toBe(false)
  })
})

describe('v-tap-guard：照常的', () => {
  it('一直按同一顆：每一下都算', async () => {
    const change = show(() => guard(button('完成 1 件', undefined, 'a'), undefined, { text: true }))
    for (let i = 2; i < 6; i++) {
      expect(tap(140, 120)).toBe(true)
      await change(() => guard(button(`完成 ${i} 件`, undefined, 'a'), undefined, { text: true }))
    }
  })

  it('很快地按旁邊的另一顆：剛才那一顆還在原處', () => {
    show(() => guard(h('div', [button('1', '100,100,40,40'), button('2', '140,100,40,40')])))
    expect(tap(135, 120)).toBe(true)
    expect(tap(145, 120)).toBe(true)
    expect(tap(135, 120)).toBe(true)
  })

  it('被多出來的一行訊息往下推，按到的還是它', async () => {
    const change = show(() => guard(h('div', [button('補充')])))
    expect(tap(140, 120)).toBe(true)
    await change(() => guard(h('div', [button('補充', '100,130,80,40')])))
    expect(tap(140, 135)).toBe(true)
    // 手指沒有按準，瀏覽器找到的是它
    expect(tap(140, 125, { target: document.querySelector('button')! })).toBe(true)
    expect(tap(140, 125, { target: document.querySelector('button')! })).toBe(true)
  })

  it('離得遠的不是連點', async () => {
    const change = show(() => guard(h('div', [h('button', { type: 'button', 'data-box': '100,100,300,40' }, '開始')])))
    tap(140, 120)
    await change(() => guard(h('div', [button('停止', '100,100,300,40')])))
    expect(tap(181, 120)).toBe(true)
    watch = createTapWatch()
    await change(() => guard(h('div', [button('小', '100,100,24,24')])))
    tap(112, 112)
    await change(() => guard(h('div', [button('大', '80,80,100,100')])))
    // 不到 40px，但是已經在原來那一顆的外面
    expect(tap(140, 112)).toBe(true)
    watch = createTapWatch()
    await change(() => guard(h('div', [button('小', '100,100,24,24')])))
    tap(112, 112)
    await change(() => guard(h('div', [button('大', '80,80,100,100')])))
    expect(tap(134, 112)).toBe(false)
  })

  it('圖表上的點、表格的一格重畫了：兩下都不是按鈕，不管', async () => {
    const mark = (key: string) => () => guard(h('div', [h('i', { key, 'data-box': '100,100,20,20' })]))
    const change = show(mark('a'))
    expect(tap(110, 110)).toBe(true)
    await change(mark('b'))
    expect(tap(110, 110)).toBe(true)
  })

  it('沒有加的地方不管', async () => {
    const change = show(() => button('開始'))
    tap(140, 120)
    await change(() => button('停止'))
    expect(tap(140, 120)).toBe(true)
  })

  it('滑鼠：真的連點兩下（detail 2）才擋，一下一下按的照常', async () => {
    const change = show(() => guard(h('div', [button('開始')])))
    tap(140, 120, { type: 'mouse' })
    await change(() => guard(h('div', [button('停止')])))
    expect(tap(140, 120, { type: 'mouse' })).toBe(true)
    await change(() => guard(h('div', [button('清除')])))
    expect(tap(140, 120, { type: 'mouse', detail: 2 })).toBe(false)
  })

  it('鍵盤、程式送的不擋，也不會被當成上一下', async () => {
    const change = show(() => guard(h('div', [button('開始')])))
    expect(tap(140, 120, { detail: 0 })).toBe(true)
    expect(tap(140, 120, { trusted: false })).toBe(true)
    await change(() => guard(h('div', [button('停止')])))
    expect(tap(140, 120)).toBe(true)
    await change(() => guard(h('div', [button('清除')])))
    expect(tap(140, 120, { detail: 0 })).toBe(true)
    expect(tap(140, 120, { trusted: false })).toBe(true)
  })

  it('點 label 時瀏覽器替勾選框補的那一下不算一次', () => {
    show(() => guard(h('label', { 'data-box': '100,100,120,40' }, [h('input', { type: 'checkbox', 'data-box': '100,110,20,20' }), '同意'])))
    expect(tap(180, 120)).toBe(true)
    const extra = { target: document.querySelector('input'), detail: 1, clientX: 180, clientY: 120, timeStamp: now, isTrusted: true, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() }
    watch.click(extra as never)
    expect(extra.stopImmediatePropagation).not.toHaveBeenCalled()
    expect(tap(180, 120)).toBe(true)
  })

  it('第二根手指不算', async () => {
    const change = show(() => guard(h('div', [button('開始')])))
    tap(140, 120)
    await change(() => guard(h('div', [button('停止')])))
    expect(tap(140, 120, { primary: false })).toBe(true)
  })
})

describe('v-tap-guard 的寫法', () => {
  it('.text：還是同一顆，字變了也算換掉；沒有寫的不管', async () => {
    const toggle = (text: string, modifiers = {}) => guard(button(text, undefined, 'a'), undefined, modifiers)
    let change = show(() => toggle('播放', { text: true }))
    tap(140, 120)
    await change(() => toggle('暫停', { text: true }))
    expect(tap(140, 120)).toBe(false)
    expect(tap(140, 120, { after: 400 })).toBe(true)

    document.body.innerHTML = ''
    watch = createTapWatch()
    change = show(() => toggle('展開'))
    tap(140, 120)
    await change(() => toggle('收合'))
    expect(tap(140, 120)).toBe(true)
  })

  it('.text：只有唸出來的名稱（aria-label）變了也算', async () => {
    const icon = (label: string) => guard(h('button', { type: 'button', 'aria-label': label, 'data-box': '100,100,40,40' }, '圖示'), undefined, { text: true })
    const change = show(() => icon('靜音'))
    tap(120, 120)
    await change(() => icon('開啟聲音'))
    expect(tap(120, 120)).toBe(false)
  })

  it('="false"：一個接一個關掉的標籤照常；關完了手指底下是別的，不算', async () => {
    const tags = (names: string[]) => () => guard(h('div', [...names.map((name, i) => guard(button(`移除 ${name}`, `${100 + i * 60},100,24,24`), false)), button('新增', `${100 + names.length * 60},100,24,24`)]))
    const change = show(tags(['A', 'B']))
    expect(tap(112, 112)).toBe(true)
    await change(tags(['B']))
    expect(tap(112, 112)).toBe(true)
    await change(tags([]))
    expect(tap(112, 112)).toBe(false)
  })

  it('值會變：關掉、再打開', async () => {
    const box = (value: boolean | undefined, text: string) => () => guard(h('div', [button(text)]), value)
    const change = show(box(false, '一'))
    tap(140, 120)
    await change(box(false, '二'))
    expect(tap(140, 120)).toBe(true)
    await change(box(undefined, '二'))
    expect(tap(140, 120)).toBe(true)
    await change(box(undefined, '三'))
    expect(tap(140, 120)).toBe(false)
  })

  it('useKeepFocus 的元件、guardTaps 的元素裡面全部算', async () => {
    const step = ref(0)
    const Panel = defineComponent({
      setup() {
        useKeepFocus()
        return () => h('section', [button(['核准', '駁回'][step.value])])
      },
    })
    mount(Panel, { attachTo: document.body })
    expect(tap(140, 120)).toBe(true)
    step.value = 1
    await nextTick()
    expect(tap(140, 120)).toBe(false)

    watch = createTapWatch()
    document.body.innerHTML = `<div id="own"><button type="button" data-box="100,100,80,40">一</button></div>`
    const own = document.querySelector('#own')!
    guardTaps(own)
    tap(140, 120)
    own.innerHTML = '<button type="button" data-box="100,100,80,40">二</button>'
    expect(tap(140, 120)).toBe(false)
  })

  it('假瀏覽器沒有 elementFromPoint：還在頁面上就當作還在原處', async () => {
    const target = () => document.querySelector('button')!
    const change = show(() => guard(h('div', [button('開始')])))
    delete (document as Partial<Document>).elementFromPoint
    expect(tap(140, 120, { target: target() })).toBe(true)
    await change(() => guard(h('div', [button('開始'), button('停止')])))
    expect(tap(140, 120, { target: document.querySelectorAll('button')[1] })).toBe(true)
    await change(() => guard(h('div', [button('清除')])))
    expect(tap(140, 120, { target: target() })).toBe(false)
  })

  it('掛在頁面上的那一份：程式送的事件（單元測試、自動化）照常', async () => {
    const onStop = vi.fn()
    const change = show(() => guard(h('div', [button('開始')])))
    const press = (el: Element) => {
      for (const type of ['pointerdown', 'mousedown', 'click', 'dblclick'])
        el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, detail: 2, clientX: 140, clientY: 120 }))
    }
    press(document.querySelector('button')!)
    await change(() => guard(h('div', [h('button', { type: 'button', key: 's', onClick: onStop, 'data-box': '100,100,80,40' }, '停止')])))
    press(document.querySelector('button')!)
    expect(onStop).toHaveBeenCalledTimes(1)
  })
})
