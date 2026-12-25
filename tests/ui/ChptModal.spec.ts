import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import ChptModal from '@/components/library/ui/ChptModal.vue'
import { useModalManager } from '@/components/library/shared/useModalManager'
import { finger } from '../shared/finger'
import { fakeKeyboard, layout } from '../shared/keyboard'

/**
 * ChptModal 的 dialog 與 window 兩種模式。
 * window 模式（拖曳、縮放、最大化、最小化到口袋、z-index）原本幾乎沒有測試 ——
 * 函式覆蓋率只有 24%，是浮層家族的核心卻最沒保護。
 *
 * jsdom 的視窗是 1024 × 768。
 */

const wrappers: VueWrapper[] = []
afterEach(() => {
  wrappers.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

async function mountModal(props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
  const w = mount(ChptModal, {
    props: { modelValue: true, title: '視窗', ...props },
    slots: { default: '<p class="body">內容</p>', ...slots },
    attachTo: document.body,
  })
  wrappers.push(w)
  await nextTick()
  await nextTick()
  return w
}

const panel = () => document.querySelector('[role="dialog"]') as HTMLElement
const header = () => panel().querySelector('.cursor-move') as HTMLElement
const resizeHandle = () => panel().querySelector('.cursor-se-resize') as HTMLElement
const buttonTitled = (title: string) => panel().querySelector(`button[title="${title}"]`) as HTMLButtonElement
const px = (v: string) => Number.parseFloat(v)
/** 四邊貼齊視窗 */
const expectMaximized = () => {
  const { left, right, top, bottom, width, height } = panel().style
  expect([left, right, top, bottom, width, height]).toEqual(['0px', '0px', '0px', '0px', 'auto', 'auto'])
}

/** 送出指標事件（預設是滑鼠）並等畫面更新 */
async function pointer(target: EventTarget, type: string, x: number, y: number, init: PointerEventInit = {}) {
  target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', bubbles: true, cancelable: true, ...init }))
  await nextTick()
}

describe('ChptModal：dialog 模式', () => {
  it.each([
    ['sm', '400px'],
    ['md', '600px'],
    ['lg', '800px'],
    ['xl', '1000px'],
  ])('size=%s → 寬 %s', async (size, width) => {
    await mountModal({ size })
    expect(panel().style.width).toBe(width)
  })

  it('width 數字換成 px、fullWidth 撐滿；bodyHeight 限制內容高度', async () => {
    await mountModal({ width: 520, bodyHeight: 300 })
    expect(panel().style.width).toBe('520px')
    expect((panel().querySelector('.overflow-y-auto') as HTMLElement).style.maxHeight).toBe('300px')
    wrappers.splice(0).forEach((w) => w.unmount())

    await mountModal({ fullWidth: true })
    expect(panel().style.width).toBe('100%')
  })

  /** 遮罩：覆蓋全畫面、aria-hidden 的那一層（不是圖示） */
  const mask = () => document.querySelector('div.inset-0[aria-hidden="true"]') as HTMLElement

  it('點遮罩關閉（送出 update:modelValue false 與 close）', async () => {
    const w = await mountModal()
    mask().click()
    expect(w.emitted('update:modelValue')).toEqual([[false]])
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('maskClosable=false 時點遮罩不關', async () => {
    const w = await mountModal({ maskClosable: false })
    mask().click()
    expect(w.emitted('update:modelValue')).toBeUndefined()
  })

  it('footer 插槽有給才出現', async () => {
    await mountModal({}, { footer: '<button type="button" class="ok">確定</button>' })
    expect(panel().querySelector('.ok')).not.toBeNull()
  })

  it('打開時送出 open', async () => {
    const w = await mountModal({ modelValue: false })
    await w.setProps({ modelValue: true })
    expect(w.emitted('open')).toHaveLength(1)
  })
})

describe('ChptModal：window 模式', () => {
  it('沒給 x / y 時置中；給了就照給的位置', async () => {
    await mountModal({ mode: 'window', width: 600, height: 400 })
    expect(px(panel().style.left)).toBe((1024 - 600) / 2)
    expect(px(panel().style.top)).toBe((768 - 400) / 2)
    wrappers.splice(0).forEach((w) => w.unmount())

    await mountModal({ mode: 'window', width: 600, height: 400, x: 30, y: 40 })
    expect(panel().style.left).toBe('30px')
    expect(panel().style.top).toBe('40px')
  })

  it('拖曳標題列移動視窗；放開後不再跟著滑鼠', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 100, y: 100 })
    await pointer(header(), 'pointerdown', 200, 120)
    await pointer(document, 'pointermove', 250, 150)
    expect(panel().style.left).toBe('150px')
    expect(panel().style.top).toBe('130px')

    await pointer(document, 'pointerup', 250, 150)
    await pointer(document, 'pointermove', 400, 400)
    expect(panel().style.left).toBe('150px')
    expect(document.body.style.cursor).toBe('')
  })

  it('拖到視窗外會被限制在視窗內', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 100, y: 100 })
    await pointer(header(), 'pointerdown', 200, 120)
    await pointer(document, 'pointermove', 5000, -5000)
    expect(panel().style.left).toBe(`${1024 - 400}px`)
    expect(panel().style.top).toBe('0px')
    await pointer(document, 'pointerup', 0, 0)
  })

  it('draggable=false 時拖曳無效', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 100, y: 100, draggable: false })
    await pointer(header(), 'pointerdown', 200, 120)
    await pointer(document, 'pointermove', 300, 300)
    expect(panel().style.left).toBe('100px')
  })

  it('拖曳右下角縮放；不會小於 minWidth / minHeight，也不會超過 maxWidth', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 0, y: 0, minWidth: 350, minHeight: 250, maxWidth: 500 })
    await pointer(resizeHandle(), 'pointerdown', 400, 300)
    await pointer(document, 'pointermove', 450, 340)
    expect(panel().style.width).toBe('450px')
    expect(panel().style.height).toBe('340px')

    await pointer(document, 'pointermove', 100, 100)
    expect(panel().style.width).toBe('350px')
    expect(panel().style.height).toBe('250px')

    await pointer(document, 'pointermove', 900, 340)
    expect(panel().style.width).toBe('500px')
    await pointer(document, 'pointerup', 0, 0)
  })

  /** 焦點在畫好的時候就移進視窗：那時還是 0 高的話，內容會先捲掉一截 */
  it('一打開就是該有的大小；一載入就開著的先藏著、不裁切', async () => {
    const w = mount(ChptModal, { props: { modelValue: true, mode: 'window', width: 400, height: 300 }, attachTo: document.body })
    wrappers.push(w)
    expect([panel().style.height, panel().style.opacity]).toEqual(['', '0'])
    await nextTick()
    await nextTick()
    expect([panel().style.height, panel().style.opacity]).toEqual(['300px', ''])

    await w.setProps({ modelValue: false })
    w.setProps({ modelValue: true, height: 340 })
    await nextTick()
    expect([panel().style.width, panel().style.height]).toEqual(['400px', '340px'])
  })

  it('最大化撐滿視窗，再按一次回到原本的位置與大小', async () => {
    const w = await mountModal({ mode: 'window', width: 400, height: 300, x: 50, y: 60 })
    buttonTitled('最大化').click()
    await nextTick()
    expectMaximized()
    expect(w.emitted('maximize')).toHaveLength(1)
    // 最大化時不能拖曳、沒有縮放把手
    expect(resizeHandle()).toBeNull()

    buttonTitled('還原').click()
    await nextTick()
    expect(panel().style.left).toBe('50px')
    expect(panel().style.width).toBe('400px')
    expect(w.emitted('restore')).toHaveLength(1)
  })

  it('defaultMaximized 一打開就是最大化', async () => {
    await mountModal({ mode: 'window', defaultMaximized: true })
    expectMaximized()
  })

  it('最小化到口袋：視窗隱藏、登記到 useModalManager，從口袋還原', async () => {
    const { minimizedList, restoreModal } = useModalManager()
    const w = await mountModal({ mode: 'window', title: '報表', id: 'win-report' })
    buttonTitled('縮小到口袋').click()
    await nextTick()
    expect(w.emitted('minimize')).toEqual([[true]])
    expect(minimizedList.value.map((m) => m.title)).toContain('報表')
    expect((panel().closest('.fixed') as HTMLElement).style.display).toBe('none')

    restoreModal('win-report')
    await nextTick()
    expect(w.emitted('minimize')!.at(-1)).toEqual([false])
    expect(minimizedList.value.map((m) => m.id)).not.toContain('win-report')
  })

  it('最小化時關閉會從口袋移除', async () => {
    const { minimizedList } = useModalManager()
    const w = await mountModal({ mode: 'window', id: 'win-close' })
    ;(w.vm as unknown as { minimize: () => void }).minimize()
    await nextTick()
    expect(minimizedList.value.map((m) => m.id)).toContain('win-close')

    ;(w.vm as unknown as { close: () => void }).close()
    expect(minimizedList.value.map((m) => m.id)).not.toContain('win-close')
    expect(w.emitted('update:modelValue')).toEqual([[false]])
  })

  it('ref 方法：maximize / restore / open', async () => {
    const w = await mountModal({ mode: 'window', width: 400, height: 300, x: 10, y: 10 })
    const api = w.vm as unknown as { maximize: () => void; restore: () => void; open: () => void }
    api.maximize()
    await nextTick()
    expectMaximized()
    api.restore()
    await nextTick()
    expect(panel().style.width).toBe('400px')
    api.open()
    expect(w.emitted('update:modelValue')!.at(-1)).toEqual([true])
  })

  it('多個視窗：按到哪個，哪個就移到最上層', async () => {
    await mountModal({ mode: 'window', id: 'win-a', title: 'A' })
    await mountModal({ mode: 'window', id: 'win-b', title: 'B' })
    const [a, b] = Array.from(document.querySelectorAll('[role="dialog"]')) as HTMLElement[]
    const z = (el: HTMLElement) => Number((el.closest('.fixed') as HTMLElement).style.zIndex)
    expect(z(b)).toBeGreaterThan(z(a))

    await pointer(a, 'pointerdown', 10, 10)
    await nextTick()
    expect(z(a)).toBeGreaterThan(z(b))
  })

  it('瀏覽器視窗縮小時，把視窗拉回可見範圍', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 600, y: 400 })
    const original = window.innerWidth
    Object.defineProperty(window, 'innerWidth', { value: 700, configurable: true })
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    expect(panel().style.left).toBe('300px')
    Object.defineProperty(window, 'innerWidth', { value: original, configurable: true })
  })

  /**
   * 回歸：拖曳（或縮放）到一半視窗被關掉（例如程式把 v-model 設成 false、路由切換），
   * 原本只移除 document 的監聽，body 的 cursor: move 與 user-select: none 留著 ——
   * 整頁游標卡在「移動」、文字也選不起來。
   */
  it.each([
    ['拖曳', () => header()],
    ['縮放', () => resizeHandle()],
  ])('%s中卸載：還原 body 的游標與文字選取，不再跟著滑鼠', async (_, handle) => {
    const w = await mountModal({ mode: 'window', width: 400, height: 300, x: 100, y: 100 })
    await pointer(handle(), 'pointerdown', 200, 120)
    expect(document.body.style.userSelect).toBe('none')

    w.unmount()
    wrappers.splice(wrappers.indexOf(w), 1)
    expect(document.body.style.cursor).toBe('')
    expect(document.body.style.userSelect).toBe('')
  })
})

describe('ChptModal：螢幕鍵盤打開時', () => {
  let keyboard: ReturnType<typeof fakeKeyboard>
  beforeEach(() => {
    keyboard = fakeKeyboard(768)
  })
  afterEach(() => keyboard.restore())
  const at = () => [panel().style.top, panel().style.height]
  const input = () => document.querySelector<HTMLInputElement>('.field')!
  const FIELD = { default: '<input class="field">', footer: '<button type="button" class="ok">確定</button>' }

  it('dialog：外層讓開鍵盤，遮罩還是蓋滿整個畫面', async () => {
    await mountModal({}, FIELD)
    const wrap = panel().closest<HTMLElement>('.inset-0')!
    // jsdom 沒有 Tailwind 的樣式
    wrap.style.position = 'fixed'
    layout(wrap, () => ({ top: 0, bottom: 768 - px(wrap.style.marginBottom || '0') }))
    keyboard.open(300)
    expect(wrap.style.marginBottom).toBe('300px')
    // 面板不超過外層；遮罩是 fixed，不跟著變矮
    expect(panel().className).toContain('max-h-[min(85vh,100%)]')
    expect(document.querySelector('.inset-0[aria-hidden="true"]')!.classList).toContain('fixed')
    keyboard.close()
    expect(wrap.style.marginBottom).toBe('')
  })

  it('window：正在裡面打字時移到鍵盤上面、縮短；收起來回到原位', async () => {
    await mountModal({ mode: 'window', width: 400, height: 400, x: 50, y: 300 }, FIELD)
    input().focus()
    keyboard.open(300)
    await nextTick()
    // 看得到 0–468：放得下 400，往上移
    expect(at()).toEqual(['68px', '400px'])
    keyboard.open(500)
    await nextTick()
    expect(at()).toEqual(['0px', '268px'])
    // 看得到的那一塊往下移，跟著走
    keyboard.pan(100)
    await nextTick()
    expect(at()).toEqual(['100px', '268px'])
    keyboard.close()
    await nextTick()
    expect(at()).toEqual(['300px', '400px'])
  })

  it('window：在頁面上打字時，沒有遮罩的視窗不跳過去擋住；點進視窗才讓開。有遮罩的一定讓開', async () => {
    const w = await mountModal({ mode: 'window', width: 400, height: 400, x: 50, y: 300, backdropOpacity: 0 }, FIELD)
    const page = document.body.appendChild(document.createElement('input'))
    page.focus()
    keyboard.open(300)
    await nextTick()
    expect(at()).toEqual(['300px', '400px'])
    input().focus()
    await nextTick()
    expect(at()).toEqual(['68px', '400px'])
    keyboard.close()
    page.focus()
    await w.setProps({ backdropOpacity: 0.3 })
    keyboard.open(300)
    await nextTick()
    expect(at()).toEqual(['68px', '400px'])
  })

  it('window：鍵盤打開著拖標題列，從看到的位置開始；收起來高度不變', async () => {
    await mountModal({ mode: 'window', width: 400, height: 400, x: 50, y: 300 }, FIELD)
    input().focus()
    keyboard.open(400)
    await nextTick()
    expect(at()).toEqual(['0px', '368px'])
    await pointer(header(), 'pointerdown', 100, 20)
    await pointer(document, 'pointermove', 130, 60)
    await pointer(document, 'pointerup', 130, 60)
    keyboard.close()
    await nextTick()
    expect(at()).toEqual(['40px', '400px'])
    expect(panel().style.left).toBe('80px')
  })

  it('window 最大化：縮到鍵盤上面，收起來又撐滿', async () => {
    await mountModal({ mode: 'window', defaultMaximized: true }, FIELD)
    input().focus()
    keyboard.open(300)
    await nextTick()
    expect(at()).toEqual(['0px', '468px'])
    keyboard.close()
    await nextTick()
    expectMaximized()
  })

  it('window：頁尾一直看得到；只剩一小條時跟內容一起捲', async () => {
    await mountModal({ mode: 'window', width: 400, height: 400, x: 50, y: 300 }, FIELD)
    const body = input().parentElement!
    // 內容自己捲，頁尾不縮
    expect([...body.classList]).toEqual(expect.arrayContaining(['min-h-0', 'overflow-auto']))
    expect(document.querySelector('.ok')!.parentElement!.classList).toContain('flex-none')
    input().focus()
    keyboard.open(600)
    await nextTick()
    expect(body.classList).toContain('flex-none')
    expect(body.classList).not.toContain('min-h-0')
  })
})

describe('ChptModal：window 模式用手指', () => {
  const place = () => [panel().style.left, panel().style.top, panel().style.width, panel().style.height].map(px)

  it('拖標題列移動、拉右下角縮放；第二根手指不影響', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 100, y: 100 })
    expect(header().classList).toContain('touch-none')
    const f = finger(header())
    f.down(200, 120)
    f.move(250, 150)
    const other = finger(resizeHandle(), 2)
    other.down(500, 400)
    other.move(600, 500)
    other.up(600, 500)
    f.up(250, 150)
    await nextTick()
    expect(place()).toEqual([150, 130, 400, 300])
    const g = finger(resizeHandle())
    g.down(550, 430)
    g.move(600, 460)
    g.up(600, 460)
    await nextTick()
    expect(place()).toEqual([150, 130, 450, 330])
    expect(document.body.style.userSelect).toBe('')
  })

  it('被系統中斷（來電、切換程式）：回到拖之前的樣子', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 100, y: 100 })
    const f = finger(resizeHandle())
    f.down(500, 400)
    f.move(700, 600)
    await nextTick()
    expect(place()).toEqual([100, 100, 600, 500])
    f.cancel(700, 600)
    await nextTick()
    expect(place()).toEqual([100, 100, 400, 300])
    expect(document.body.style.cursor).toBe('')
  })

  it('標題列上的按鈕、放在標題裡的輸入框照常操作，不會拖到視窗；右鍵也不會', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 100, y: 100 }, { title: '<input class="name">' })
    const input = panel().querySelector<HTMLElement>('.name')
    for (const el of [input, header().querySelector('button:not([data-window-handle])')]) {
      const f = finger(el!)
      expect(f.down(200, 120).defaultPrevented).toBe(false)
      f.move(300, 200)
      f.up(300, 200)
    }
    await pointer(header(), 'pointerdown', 200, 120, { button: 2 })
    await pointer(document, 'pointermove', 300, 200)
    expect(place()).toEqual([100, 100, 400, 300])
  })

  it('比畫面大的視窗縮到放得下，並放在正中間；拉過上限時位置不跟著跑', async () => {
    await mountModal({ mode: 'window', width: 3000, height: 2000 })
    expect(place()).toEqual([20, 20, 984, 728])
    wrappers.splice(0).forEach((w) => w.unmount())
    await mountModal({ mode: 'window', width: 400, height: 300, x: 600, y: 100, maxWidth: 420 })
    const f = finger(resizeHandle())
    f.down(1000, 400)
    f.move(1300, 400)
    f.up(1300, 400)
    await nextTick()
    expect(place()).toEqual([600, 100, 420, 300])
  })
})

describe('ChptModal：window 模式只用鍵盤', () => {
  const place = () => [panel().style.left, panel().style.top, panel().style.width, panel().style.height].map(px)
  const handles = () => [...panel().querySelectorAll<HTMLElement>('[data-window-handle]')]
  async function press(el: Element, key: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    el.dispatchEvent(event)
    await nextTick()
    return event.defaultPrevented
  }

  it('標題列的把手：方向鍵移動，Shift 一次移多一點，不超出畫面', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 100, y: 100 })
    const [move] = handles()
    expect([move.tagName, move.title]).toEqual(['BUTTON', '移動視窗：拖曳或用方向鍵'])
    expect(await press(move, 'ArrowRight')).toBe(true)
    await press(move, 'ArrowDown')
    expect(place()).toEqual([120, 120, 400, 300])
    await press(move, 'ArrowLeft', { shiftKey: true })
    await press(move, 'ArrowUp', { shiftKey: true })
    expect(place()).toEqual([20, 20, 400, 300])
    await press(move, 'ArrowLeft', { shiftKey: true })
    expect(place()).toEqual([0, 20, 400, 300])
    // 瀏覽器的快捷鍵、其他鍵不攔
    expect(await press(move, 'ArrowLeft', { altKey: true })).toBe(false)
    expect(await press(move, 'a')).toBe(false)
  })

  it('右下角的把手：方向鍵改大小，在上下限之內', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 100, y: 100, minWidth: 300, maxHeight: 350 })
    const [, resize] = handles()
    expect(resize.title).toBe('調整大小：拖曳或用方向鍵')
    await press(resize, 'ArrowRight')
    await press(resize, 'ArrowUp')
    expect(place()).toEqual([100, 100, 420, 280])
    await press(resize, 'ArrowLeft', { shiftKey: true })
    await press(resize, 'ArrowLeft', { shiftKey: true })
    await press(resize, 'ArrowDown', { shiftKey: true })
    expect(place()).toEqual([100, 100, 300, 350])
  })

  it('最大化時不能移動；draggable=false 沒有把手；打開時焦點不會停在把手上', async () => {
    await mountModal({ mode: 'window', width: 400, height: 300, x: 100, y: 100 })
    expect(document.activeElement).toBe(buttonTitled('縮小到口袋'))
    buttonTitled('最大化').click()
    await nextTick()
    const [move] = handles()
    expect((move as HTMLButtonElement).disabled).toBe(true)
    expect(await press(move, 'ArrowRight')).toBe(false)
    expectMaximized()
    wrappers.splice(0).forEach((w) => w.unmount())

    await mountModal({ mode: 'window', draggable: false, resizable: false })
    expect(handles().map((el) => el.style.display)).toEqual(['none'])
  })
})
