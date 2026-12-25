import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, type VNode } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptCard from '@/components/library/ui/ChptCard.vue'
import ChptDataTooltip from '@/components/library/ui/ChptDataTooltip.vue'
import ChptModal from '@/components/library/ui/ChptModal.vue'
import ChptModalDock from '@/components/library/ui/ChptModalDock.vue'
import ChptTabs from '@/components/library/ui/ChptTabs.vue'
import ChptTooltip from '@/components/library/ui/ChptTooltip.vue'
import { getFocusable } from '@/components/library/shared/focusable'
import { fakeKeyboard, layout } from '../shared/keyboard'
import { pressKey, settle } from '../shared/pressKey'

/** 只用鍵盤也做得完：滑鼠點得到的地方鍵盤也停得到，不停在沒有東西的地方，提示不蓋住焦點 */

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
})
function show(render: () => VNode | VNode[]): VueWrapper {
  const w = mount({ render }, { attachTo: document.body })
  mounted.push(w)
  return w
}
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!
const stops = () => getFocusable(document.body)

describe('ChptCard：可以點的卡片', () => {
  it('沒有人聽 click：不多一個停靠點，也不加 id', () => {
    show(() => h(ChptCard, { title: '工單' }, () => '內容'))
    expect(stops()).toEqual([])
    expect($('.rounded-xl').id).toBe('')
  })

  it('有人聽 click：停得到、名稱是標題，按 Enter 觸發一次；滑鼠點整張卡片照舊', async () => {
    const click = vi.fn()
    show(() => h(ChptCard, { title: '工單 A-1', onClick: click }, () => '內容'))
    const [button, ...rest] = stops()
    expect(rest).toEqual([])
    expect([button.tagName, button.getAttribute('aria-label'), button.className]).toEqual(['BUTTON', '工單 A-1', 'sr-only'])
    // 外框畫在整張卡片上
    expect(button.nextElementSibling!.className).toBe('focus-cover')
    await pressKey(button)
    expect(click).toHaveBeenCalledTimes(1)
    $('.rounded-xl').click()
    expect(click).toHaveBeenCalledTimes(2)
  })

  it('沒有標題：用卡片的內容當名稱；使用端自己寫了 id 就用它的', () => {
    show(() => [h(ChptCard, { onClick: () => {} }, () => '良率 98%'), h(ChptCard, { id: 'yield', onClick: () => {} }, () => '良率 99%')])
    const names = [...document.querySelectorAll('[data-card-button]')].map((el) => el.getAttribute('aria-labelledby')!)
    expect(names[1]).toBe('yield')
    expect(names.map((id) => document.getElementById(id)!.textContent)).toEqual(['良率 98%', '良率 99%'])
  })

  it('裡面的按鈕照常是自己的停靠點；使用端自己處理鍵盤的（寫了 tabindex）不再多一個', async () => {
    const open = vi.fn()
    show(() => [
      h(ChptCard, { title: 'A', onClick: open }, () => h('button', { id: 'inner', onClick: (e: Event) => e.stopPropagation() }, '刪除')),
      h(ChptCard, { title: 'B', tabindex: 0, role: 'button', onClick: open, onKeydown: (e: KeyboardEvent) => e.key === 'Enter' && open() }),
    ])
    expect(stops().map((el) => el.getAttribute('aria-label') ?? el.id ?? '')).toEqual(['A', 'inner', ''])
    await pressKey($('#inner'))
    expect(open).not.toHaveBeenCalled()
  })
})

describe('ChptTabs：面板', () => {
  const tabs = [{ title: '基本', content: '說明' }, { title: '歷程' }]
  const stopsOf = () => [...document.querySelectorAll('[role="tabpanel"]')].map((el) => el.getAttribute('tabindex'))
  it('面板有內容才停得到；內容寫在別的地方時不停在一個空的地方', async () => {
    const active = ref(0)
    show(() => h(ChptTabs, { tabs, modelValue: active.value, 'onUpdate:modelValue': (v: number) => (active.value = v) }))
    expect(stopsOf()).toEqual(['0'])
    active.value = 1
    await nextTick()
    expect(stopsOf()).toEqual([null])
  })
  it('內容用插槽給也算', () => {
    show(() => h(ChptTabs, { tabs, modelValue: 1 }, { 'panel-1': () => '歷程內容' }))
    expect(stopsOf()).toEqual(['0'])
  })
})

describe('ChptModalDock：縮小的視窗', () => {
  it('按鈕說得出是哪一個視窗；口袋鈕說得出幾個、有沒有展開', async () => {
    const open = ref([true, true])
    show(() => [
      ...['配方', '報表'].map((title, i) => h(ChptModal, { modelValue: open.value[i], 'onUpdate:modelValue': (v: boolean) => (open.value[i] = v), title, mode: 'window', backdropOpacity: 0 })),
      h(ChptModalDock),
    ])
    await settle()
    for (const button of document.querySelectorAll<HTMLElement>('[title="縮小到口袋"]')) button.click()
    await settle()
    const names = () => [...document.querySelectorAll('[data-chpt-dock] button, .fixed button')].map((el) => el.getAttribute('aria-label')).filter(Boolean)
    expect(names()).toEqual(expect.arrayContaining(['還原視窗 配方', '關閉視窗 配方', '還原視窗 報表', '關閉視窗 報表', '縮小的視窗，2 個']))
    const pocket = $('[aria-label="縮小的視窗，2 個"]')
    expect(pocket.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(pocket.getAttribute('aria-controls')!)).not.toBeNull()
    await pressKey(pocket)
    expect($('[aria-label="縮小的視窗，2 個"]').getAttribute('aria-expanded')).toBe('false')
  })
})

describe('ChptDataTooltip：固定顯示時', () => {
  const esc = (el: EventTarget = document.body) => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    el.dispatchEvent(event)
    return event.defaultPrevented
  }
  it('按 Esc 送出 close，外面的對話框這次不關；沒有固定、已經關掉的不攔', async () => {
    const close = vi.fn()
    const outer = vi.fn()
    const state = ref({ visible: true, persistent: true })
    show(() => h(ChptDataTooltip, { ...state.value, position: { x: 10, y: 10 }, onClose: close }, () => '內容'))
    await nextTick()
    document.addEventListener('keydown', outer)
    expect(esc()).toBe(true)
    expect(close).toHaveBeenCalledTimes(1)
    expect(outer.mock.lastCall![0].defaultPrevented).toBe(true)

    state.value = { visible: true, persistent: false }
    await nextTick()
    expect(esc()).toBe(false)
    state.value = { visible: false, persistent: true }
    await nextTick()
    expect(esc()).toBe(false)
    expect(close).toHaveBeenCalledTimes(1)
    document.removeEventListener('keydown', outer)
  })

  it('裡面的選單先用掉的不算；打字選字中的 Esc 也不算', async () => {
    const close = vi.fn()
    show(() =>
      h(ChptDataTooltip, { visible: true, persistent: true, position: { x: 10, y: 10 }, onClose: close }, () => [
        h('input', { id: 'menu', onKeydown: (e: KeyboardEvent) => e.preventDefault() }),
        h('input', { id: 'plain' }),
      ]),
    )
    await nextTick()
    esc($('#menu'))
    expect(close).not.toHaveBeenCalled()
    const typing = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, isComposing: true })
    $('#plain').dispatchEvent(typing)
    expect(close).not.toHaveBeenCalled()
    esc($('#plain'))
    expect(close).toHaveBeenCalledTimes(1)
  })
})

describe('ChptTooltip：不蓋住有焦點的東西', () => {
  /** 畫面 1024×768；提示 200×40 */
  let screen: ReturnType<typeof fakeKeyboard>
  beforeEach(() => (screen = fakeKeyboard(768)))
  afterEach(() => screen.restore())
  type Box = { top: number; bottom: number; left: number; right: number }

  async function open(placement: string, at: Box, size: (left: number) => [number, number] = () => [200, 40]) {
    const content = ref('重新整理')
    const w = show(() => h(ChptTooltip, { content: content.value, placement: placement as 'top' }, () => h('button', '重整')))
    layout($('button').parentElement!, () => at)
    const measured: number[] = []
    const rect = HTMLElement.prototype.getBoundingClientRect
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('role') !== 'tooltip') return rect.call(this)
      const left = parseFloat(this.style.left)
      measured.push(left)
      const [width, height] = size(left)
      return new DOMRect(left, 0, width, height)
    })
    await w.find('button').trigger('focusin')
    await settle()
    const tip = () => $('[role="tooltip"]')
    return { content, measured, tip, place: () => [parseFloat(tip().style.left), parseFloat(tip().style.top)] }
  }
  const box = (left: number, top: number): Box => ({ left, top, right: left + 100, bottom: top + 32 })

  it.each([
    ['top', box(400, 300), [350, 252]],
    ['bottom', box(400, 300), [350, 340]],
    ['left', box(400, 300), [192, 296]],
    ['right', box(400, 300), [508, 296]],
    // 放不下：換到對面
    ['top', box(400, 20), [350, 60]],
    ['bottom', box(400, 730), [350, 682]],
    ['left', box(50, 300), [158, 296]],
    ['right', box(900, 300), [692, 296]],
  ])('%s：放得下就照指定的，放不下換到對面', async (placement, at, expected) => {
    const { place } = await open(placement, at)
    expect(place()).toEqual(expected)
  })

  it('上下都放不下：換到旁邊；四邊都放不下就照指定的、收在畫面裡', async () => {
    const tall = await open('top', { left: 400, top: 10, right: 500, bottom: 760 })
    expect(tall.place()).toEqual([508, 365])
    mounted.splice(0).forEach((w) => w.unmount())
    const full = await open('top', { left: 10, top: 10, right: 1010, bottom: 760 })
    expect(full.place()).toEqual([410, 8])
  })

  it('箭頭指向觸發的東西：換邊時跟著換', async () => {
    const arrow = async (placement: string, at: Box) => {
      const { tip } = await open(placement, at)
      const words = tip().querySelector('.rotate-45, [class*="-bottom-1.5"], [class*="-top-1.5"]')!.className
      mounted.splice(0).forEach((w) => w.unmount())
      return words
    }
    expect(await arrow('top', box(400, 300))).toContain('-bottom-1.5')
    expect(await arrow('top', box(400, 20))).toContain('-top-1.5')
  })

  it('先移到最左邊再量：靠近右緣時字變多，寬度不會被剩下的空間壓扁', async () => {
    let width = 80
    const { content, measured, place } = await open('bottom', box(900, 300), (left) => [Math.min(width, 1024 - left), 40])
    expect(place()).toEqual([910, 340])
    width = 200
    content.value = '重新整理這一頁的資料'
    await settle()
    expect(measured.every((left) => left === 0)).toBe(true)
    expect(place()).toEqual([816, 340])
  })

  it('顯示著的時候換了內容（「複製」→「已複製」）：照新的大小重新放', async () => {
    let width = 200
    const { content, place } = await open('top', box(400, 300), () => [width, 40])
    expect(place()).toEqual([350, 252])
    width = 80
    content.value = '好了'
    await settle()
    expect(place()).toEqual([410, 252])
  })
})
