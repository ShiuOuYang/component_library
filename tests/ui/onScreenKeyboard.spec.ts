import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import ChptContextMenu from '@/components/library/ui/ChptContextMenu.vue'
import ChptDataTooltip from '@/components/library/ui/ChptDataTooltip.vue'
import ChptMentionInput from '@/components/library/ui/ChptMentionInput.vue'
import ChptPopover from '@/components/library/ui/ChptPopover.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptTooltip from '@/components/library/ui/ChptTooltip.vue'
import ChptTour from '@/components/library/ui/ChptTour.vue'
import ChptTreeSelect from '@/components/library/ui/ChptTreeSelect.vue'
import { fakeLayout } from '../shared/fakeLayout'
import { fakeKeyboard, layout } from '../shared/keyboard'

/**
 * 手機、平板打字時，螢幕鍵盤蓋住畫面下半部：打開著的清單、卡片、提示要在它上面。
 * 假的畫面高 800，鍵盤打開時剩 500；對話框、抽屜見 ChptModal.spec、visibleArea.spec
 */
let w: VueWrapper | undefined
let keyboard: ReturnType<typeof fakeKeyboard>
let page: number[]
beforeEach(() => {
  keyboard = fakeKeyboard(800)
  page = []
  window.scrollBy = ((options: ScrollToOptions) => page.push(options.top!)) as never
})
afterEach(() => {
  w?.unmount()
  w = undefined
  keyboard.restore()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
const track = <T extends VueWrapper>(wrapper: T): T => {
  w = wrapper
  return wrapper
}
const q = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const frame = () => new Promise((done) => requestAnimationFrame(done))
/** 每個元素都這麼大（還沒打開、拿不到元素的） */
const sized = (width: number, height: number) => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(width)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(height)
}

describe('跟著輸入框的清單：捲到鍵盤上面', () => {
  let layout: ReturnType<typeof fakeLayout>
  beforeEach(() => {
    // 面板 200×160
    layout = fakeLayout({ width: 800, height: 800 })
  })

  it('ChptPopover：打開著的時候跳出鍵盤；鍵盤開著時才打開也一樣', async () => {
    const popover = track(mount(ChptPopover, { props: { title: '改名' }, slots: { default: '<button type="button">改名</button>', content: '<input>' }, attachTo: document.body }))
    layout.place(popover.element, { left: 100, top: 400, width: 80, height: 40 })
    const press = async () => {
      await popover.find('button').trigger('click')
      await nextTick()
    }
    await press()
    keyboard.open(300)
    await frame()
    // 卡片在 448～608，鍵盤上緣 500，離 8
    expect(page.splice(0)).toEqual([116])
    // 關掉之後不再管
    await press()
    keyboard.open(320)
    await frame()
    expect(page).toEqual([])
    await press()
    expect(page).toEqual([136])
  })

  it('ChptMentionInput：候選清單', async () => {
    const mention = track(mount(ChptMentionInput, { props: { modelValue: '', triggers: [{ char: '@', options: [{ id: 'u01', label: '王小明' }] }] }, attachTo: document.body }))
    layout.place(q('ul[role="listbox"]').parentElement!, { left: 40, top: 400, width: 0, height: 20 })
    const field = mention.find('textarea')
    field.element.value = '@'
    field.element.setSelectionRange(1, 1)
    await field.trigger('input')
    await nextTick()
    expect(q('ul[role="listbox"]').style.display).not.toBe('none')
    keyboard.open(300)
    await frame()
    // 清單在 424～584
    expect(page).toEqual([92])
  })

  it('ChptSelect：下面被鍵盤擋住、捲不上來時往上開', async () => {
    const select = track(mount(ChptSelect, { props: { options: [{ value: 'a', label: 'A' }], modelValue: 'a', filterable: true }, attachTo: document.body }))
    const field = select.find('input')
    layout.place(field.element.closest('[data-select-custom]')!, { left: 20, top: 440, width: 200, height: 32 })
    const list = select.find('[role="listbox"]').element
    const open = async () => {
      await field.trigger('keydown', { key: 'ArrowDown' })
      await nextTick()
      const { top } = list.getBoundingClientRect()
      await field.trigger('keydown', { key: 'Escape' })
      return top
    }
    expect(await open()).toBe(476)
    keyboard.open(300)
    expect(await open()).toBe(276)
  })
})

describe('固定在畫面上的：留在鍵盤上面', () => {
  it('ChptTooltip', async () => {
    const tip = track(mount(ChptTooltip, { props: { content: '料號共 12 碼', placement: 'bottom' }, slots: { default: '<input>' }, attachTo: document.body }))
    layout(tip.element.nodeType === 1 ? tip.element : q('span'), () => ({ top: 440, bottom: 472 }))
    await tip.find('input').trigger('focusin')
    await nextTick()
    const el = q('[role="tooltip"]')
    layout(el, () => ({ top: 0, bottom: 40 }))
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    const before = parseFloat(el.style.top)
    expect(before).toBeGreaterThanOrEqual(472)
    keyboard.open(300)
    await nextTick()
    // 鍵盤上緣在 468，下面放不下：改到上面，440 - 8 - 40
    expect(parseFloat(el.style.top)).toBe(392)
    keyboard.pan(60)
    await nextTick()
    expect(parseFloat(el.style.top)).toBe(before)
  })

  it('ChptDataTooltip：表頭的篩選面板', async () => {
    track(mount(ChptDataTooltip, { props: { visible: true, position: { x: 20, y: 600 }, offset: { x: 0, y: 0 }, autoAdjustPosition: true }, slots: { default: '<input>' }, attachTo: document.body }))
    await nextTick()
    const top = () => Math.max(...[...document.querySelectorAll<HTMLElement>('[style*="top"]')].map((el) => parseFloat(el.style.top)))
    const before = top()
    expect(before).toBeGreaterThan(200)
    keyboard.open(300)
    await nextTick()
    // 還沒量到大小時當成 400 高：500 - 400 - 30
    expect(top()).toBe(70)
    keyboard.close()
    await nextTick()
    expect(top()).toBe(before)
  })

  it('ChptTour：導覽卡片放不下時換到上面', async () => {
    Element.prototype.scrollIntoView = vi.fn()
    document.body.innerHTML = '<div id="target"></div>'
    layout(q('#target'), () => ({ top: 400, bottom: 430 }))
    sized(320, 160)
    const tour = track(mount(ChptTour, { props: { open: true, steps: [{ target: '#target', title: '料號', description: '輸入料號' }] }, attachTo: document.body }))
    await nextTick()
    await nextTick()
    const top = () => parseFloat(q('[role="dialog"]').style.top)
    expect(top()).toBeGreaterThan(430)
    keyboard.open(300)
    await nextTick()
    expect(top() + 160).toBeLessThan(400)
    await tour.setProps({ open: false })
  })

  it('ChptContextMenu：打開的位置、最高的高度都算到鍵盤為止', async () => {
    track(mount(ChptContextMenu, { props: { items: [{ key: 'copy', label: '複製' }] }, slots: { default: '<p id="cell">A-001</p>' }, attachTo: document.body }))
    sized(200, 120)
    const open = async () => {
      q('#cell').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 460 }))
      await flushPromises()
      const { top, maxHeight } = q('[role="menu"]').style
      return [top, maxHeight]
    }
    expect(await open()).toEqual(['460px', '784px'])
    keyboard.open(300)
    expect(await open()).toEqual(['372px', '484px'])
  })
})

describe('ChptTreeSelect：用手指打開先看清單，不把鍵盤叫出來', () => {
  const press = async (pointerType: string) => {
    const button = q('button[aria-haspopup="dialog"]')
    if (pointerType) button.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, pointerType, bubbles: true }))
    button.click()
    await nextTick()
    await nextTick()
  }
  it('手指 → 樹；滑鼠、鍵盤 → 搜尋框', async () => {
    track(mount(ChptTreeSelect, { props: { data: [{ key: 'a', label: 'A 廠' }], filterable: true, ariaLabel: '產線' }, attachTo: document.body }))
    await press('touch')
    expect(document.activeElement!.closest('[role="tree"]')).not.toBeNull()
    // 用手指關掉，再用鍵盤打開
    await press('touch')
    expect(q('[role="tree"]')).toBeNull()
    await press('')
    expect(document.activeElement!.getAttribute('type')).toBe('search')
    await press('')
    await press('mouse')
    expect(document.activeElement!.getAttribute('type')).toBe('search')
  })
})
