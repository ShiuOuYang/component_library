import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cloneVNode, h, nextTick, ref, withDirectives, type Ref, type VNode } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { vUncoverFocus } from '@/components/library/shared/uncoverFocus'

/**
 * 假的排版（jsdom 不排版）：捲動區 300×200，左上角在畫面的 (0, 100)。
 * 裡面的表格有固定的表頭（40 高）、首欄（60 寬）、合計列（30 高）；每格 100×40。
 */
const BOX = { left: 0, top: 100, width: 300, height: 200 }
const HEAD = 40
const FIRST = 60
const FOOT = 30

type Rect = [left: number, top: number, width: number, height: number]
let shown: [Element, () => Rect][] = []
let wrapper: VueWrapper | null = null
const scrolls: [string, ScrollToOptions][] = []

/** 位置、誰蓋在上面：後面登記的在上面 */
function place(el: Element, at: () => Rect): void {
  el.getBoundingClientRect = () => new DOMRect(...at())
  shown.push([el, at])
}
/** 可以捲的框：內容比框大多少就能捲多少 */
function scroller(el: Element, name: string, more: { x: number; y: number }, size = { width: 300, height: 200 }): void {
  let [x, y] = [0, 0]
  const within = (v: number, max: number) => Math.max(0, Math.min(max, v))
  Object.defineProperties(el, {
    scrollTop: { get: () => y, set: (v: number) => (y = within(v, more.y)), configurable: true },
    scrollLeft: { get: () => x, set: (v: number) => (x = within(v, more.x)), configurable: true },
    clientWidth: { value: size.width, configurable: true },
    clientHeight: { value: size.height, configurable: true },
    scrollWidth: { value: size.width + more.x, configurable: true },
    scrollHeight: { value: size.height + more.y, configurable: true },
    scrollTo: {
      value: (to: ScrollToOptions) => {
        scrolls.push([name, to])
        if (to.top !== undefined) el.scrollTop = to.top
        if (to.left !== undefined) el.scrollLeft = to.left
      },
      configurable: true,
    },
  })
}

beforeEach(() => {
  shown = []
  scrolls.length = 0
  document.elementFromPoint = (x, y) => {
    const at = shown.filter(([, rect]) => {
      const [left, top, width, height] = rect()
      return x >= left && x < left + width && y >= top && y < top + height
    })
    return at.at(-1)?.[0] ?? null
  }
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  delete (document as unknown as Record<string, unknown>).elementFromPoint
  vi.restoreAllMocks()
})

/** 等瀏覽器自己捲完、我們再看過兩次 */
const settle = async () => {
  for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done))
}
const press = (el: Element) => el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
const find = (id: string) => document.getElementById(id)!
async function focus(id: string): Promise<void> {
  find(id).focus()
  await settle()
}

/** 有固定表頭、首欄、合計列的表格；directive 是 ref 時當作 v-uncover-focus="…" 的值 */
async function table(directive: boolean | Ref<boolean> = true): Promise<{ box: Element; at: () => number[]; go: (x: number, y: number) => void }> {
  const button = (id: string, tag = 'button') => h(tag, { id, tabindex: 0 })
  const cells: VNode[] = []
  for (let r = 0; r < 20; r++) for (let c = 0; c < 6; c++) cells.push(button(`c${r}-${c}`))
  const box = h('div', { id: 'box', style: 'overflow-x: auto; overflow-y: auto' }, [
    ...cells,
    ...Array.from({ length: 20 }, (_, r) => h('div', { id: `r${r}`, style: 'position: sticky; left: 0px' }, [button(`check${r}`, 'input')])),
    h('div', { id: 'foot', style: 'position: sticky; bottom: 0px' }, [button('total')]),
    h('div', { id: 'head', style: 'position: sticky; top: 0px' }, [button('sort')]),
  ])
  const value = () => (typeof directive === 'object' ? directive.value : undefined)
  wrapper = mount({ render: () => (directive ? withDirectives(cloneVNode(box), [[vUncoverFocus, value()]]) : box) }, { attachTo: document.body })
  await nextTick()
  const el = find('box')
  scroller(el, 'box', { x: FIRST + 600 - BOX.width, y: HEAD + 800 + FOOT - BOX.height })
  const y = (r: number) => BOX.top + HEAD + r * 40 - el.scrollTop
  for (let r = 0; r < 20; r++) for (let c = 0; c < 6; c++) place(find(`c${r}-${c}`), () => [FIRST + c * 100 - el.scrollLeft, y(r), 100, 40])
  for (let r = 0; r < 20; r++) {
    place(find(`r${r}`), () => [0, y(r), FIRST, 40])
    place(find(`check${r}`), () => [20, y(r) + 10, 20, 20])
  }
  place(find('foot'), () => [0, BOX.top + BOX.height - FOOT, BOX.width, FOOT])
  place(find('total'), () => [200, BOX.top + BOX.height - FOOT + 5, 60, 20])
  place(find('head'), () => [0, BOX.top, BOX.width, HEAD])
  place(find('sort'), () => [80, BOX.top + 5, 60, 30])
  return {
    box: el,
    at: () => [el.scrollLeft, el.scrollTop],
    go: (left, top) => {
      el.scrollLeft = left
      el.scrollTop = top
    },
  }
}

describe('v-uncover-focus：固定的表頭、首欄、底列不蓋住有焦點的東西', () => {
  it('被表頭蓋住：往回捲到看得到，留 4px 給外框；立刻到位，不慢慢捲', async () => {
    const { at, go } = await table()
    // 第 5 列的上緣剛好貼著捲動區的上緣：整列在表頭底下
    go(0, 240)
    await focus('c5-0')
    expect(at()).toEqual([0, 240 - HEAD - 4])
    expect(scrolls).toEqual([['box', { top: 196, behavior: 'instant' }]])
  })

  it('只被蓋住一點點也一樣；看得到的不動', async () => {
    const { at, go } = await table()
    go(0, 210)
    await focus('c5-0')
    // 上緣在表頭下緣上面 10px
    expect(at()).toEqual([0, 210 - 10 - 4])
    await focus('c6-0')
    expect(at()).toEqual([0, 196])
  })

  it('合計列、首欄；右下、左上角兩個方向都要捲', async () => {
    const { at, go } = await table()
    // 第 3 列的下緣貼著捲動區的下緣
    go(0, 0)
    await focus('c3-0')
    expect(at()).toEqual([0, FOOT + 4])
    // 第 2 欄的左緣貼著捲動區的左緣
    go(260, 100)
    await focus('c4-2')
    expect(at()).toEqual([260 - FIRST - 4, 100])
    go(260, 240)
    await focus('c5-2')
    expect(at()).toEqual([260 - FIRST - 4, 240 - HEAD - 4])
  })

  it('焦點就在固定的表頭、合計列裡面：不捲', async () => {
    const { at, go } = await table()
    go(150, 240)
    await focus('sort')
    await focus('total')
    expect(at()).toEqual([150, 240])
  })

  it('首欄裡的勾選框：會跟著上下捲，只處理上下', async () => {
    const { at, go } = await table()
    go(150, 240)
    await focus('check5')
    // 勾選框的上緣在 110，表頭的下緣在 140
    expect(at()).toEqual([150, 240 - 30 - 4])
  })

  it('用滑鼠點的不捲：點的東西會從游標底下跑掉', async () => {
    const { at, go } = await table()
    go(0, 210)
    // 輸入框用滑鼠點也算 :focus-visible，不能只看這個
    find('c5-0').matches = () => true
    press(find('c5-0'))
    await focus('c5-0')
    expect(at()).toEqual([0, 210])
  })

  it('比剩下的空間還大的不動', async () => {
    const { at, go } = await table()
    go(0, 210)
    const big = find('c5-0')
    big.getBoundingClientRect = () => new DOMRect(FIRST, 130, 100, 165)
    await focus('c5-0')
    expect(at()).toEqual([0, 210])
  })

  it('看不見的勾選框（自訂外觀）：看外面的 label', async () => {
    const { at, go } = await table()
    go(0, 240)
    const label = document.createElement('label')
    const input = Object.assign(document.createElement('input'), { type: 'checkbox', id: 'hidden' })
    label.append(input)
    find('box').prepend(label)
    label.getBoundingClientRect = () => new DOMRect(80, 110 + 240 - find('box').scrollTop, 100, 24)
    input.getBoundingClientRect = () => new DOMRect(80, 110, 0, 0)
    await focus('hidden')
    // label 的上緣在 110，表頭的下緣在 140
    expect(at()).toEqual([0, 240 - 30 - 4])
  })

  it('瀏覽器慢慢捲（頁面設了平滑捲動）：停下來再看一次；使用者自己捲了就不管', async () => {
    const { box, at, go } = await table()
    await focus('c5-0')
    expect(scrolls).toEqual([])
    go(0, 240)
    box.dispatchEvent(new Event('scrollend'))
    await settle()
    expect(at()).toEqual([0, 196])

    await focus('c6-0')
    document.dispatchEvent(new Event('wheel'))
    go(0, 280)
    box.dispatchEvent(new Event('scrollend'))
    await settle()
    expect(at()).toEqual([0, 280])
  })

  it('等不到捲動結束：一秒後不再等；焦點已經移走的也不管', async () => {
    const { box, at, go } = await table()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    find('c5-0').focus()
    vi.advanceTimersByTime(1000)
    vi.useRealTimers()
    go(0, 240)
    box.dispatchEvent(new Event('scrollend'))
    find('c5-0').blur()
    await settle()
    expect(at()).toEqual([0, 240])
  })

  it('沒有加的不處理；拿掉之後不再監聽', async () => {
    const plain = await table(false)
    plain.go(0, 240)
    await focus('c5-0')
    expect(plain.at()).toEqual([0, 240])
    wrapper!.unmount()

    await table()
    const off = vi.spyOn(document, 'removeEventListener')
    wrapper!.unmount()
    wrapper = null
    expect(off.mock.calls.map(([type]) => type)).toEqual(expect.arrayContaining(['focusin', 'mousedown']))
  })

  it('v-uncover-focus="false" 不管；改成 true 就開始管，改回 false 又不管', async () => {
    const on = ref(false)
    const { at, go } = await table(on)
    const covered = async () => {
      ;(document.activeElement as HTMLElement).blur()
      go(0, 240)
      await focus('c5-0')
      return at()[1] !== 240
    }
    expect(await covered()).toBe(false)
    on.value = true
    await nextTick()
    expect(await covered()).toBe(true)
    on.value = false
    await nextTick()
    expect(await covered()).toBe(false)
  })
})

describe('v-uncover-focus：加在整頁固定的橫條上', () => {
  /** 整頁 768 高，下緣（或上緣）固定 60 高的一條；欄位在 700 的地方 */
  async function page(position: string, bar: Rect, inner?: { x: number; y: number }): Promise<Element> {
    const field = h('input', { id: 'field' })
    wrapper = mount(
      {
        render: () => [
          inner ? h('div', { id: 'inner', style: 'overflow-y: auto' }, [field]) : field,
          withDirectives(h('div', { id: 'bar', style: position }, [h('button', { id: 'save' })]), [[vUncoverFocus]]),
        ],
      },
      { attachTo: document.body },
    )
    await nextTick()
    const root = document.documentElement
    Object.defineProperty(document, 'scrollingElement', { value: root, configurable: true })
    scroller(root, 'page', { x: 0, y: 500 }, { width: 1024, height: 768 })
    if (inner) scroller(find('inner'), 'inner', inner)
    place(find('field'), () => [0, 700 - root.scrollTop - (inner ? find('inner').scrollTop : 0), 300, 32])
    place(find('bar'), () => bar)
    place(find('save'), () => [bar[0] + 10, bar[1] + 10, 60, 30])
    return root
  }
  afterEach(() => {
    for (const key of ['scrollTop', 'scrollLeft', 'clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight', 'scrollTo']) delete (document.documentElement as unknown as Record<string, unknown>)[key]
    delete (document as unknown as Record<string, unknown>).scrollingElement
  })

  it('fixed 的底列：捲整頁；焦點在它自己裡面不動', async () => {
    const root = await page('position: fixed; bottom: 0px', [0, 708, 1024, 60])
    await focus('save')
    expect(root.scrollTop).toBe(0)
    await focus('field')
    // 欄位下緣 732，橫條上緣 708
    expect(root.scrollTop).toBe(24 + 4)
  })

  it('fixed 的頁首、sticky 的底列', async () => {
    const root = await page('position: fixed; top: 0px', [0, 0, 1024, 60])
    root.scrollTop = 660
    root.scrollTop = 500
    find('field').getBoundingClientRect = () => new DOMRect(0, 540 - root.scrollTop, 300, 32)
    await focus('field')
    // 欄位上緣 40，頁首下緣 60
    expect(root.scrollTop).toBe(500 - 20 - 4)
    wrapper!.unmount()

    shown = []
    const again = await page('position: sticky; bottom: 0px', [0, 708, 1024, 60])
    again.scrollTop = 0
    await focus('field')
    expect(again.scrollTop).toBe(24 + 4)
  })

  it('裡面的捲動區捲到底了，剩下的由整頁捲', async () => {
    const root = await page('position: fixed; bottom: 0px', [0, 708, 1024, 60], { x: 0, y: 10 })
    await focus('field')
    expect(find('inner').scrollTop).toBe(10)
    expect(root.scrollTop).toBe(24 + 4 - 10)
    expect(scrolls.map(([name]) => name)).toEqual(['inner', 'page'])
  })
})
