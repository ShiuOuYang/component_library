import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptAuthorize from '@/components/library/ui/ChptAuthorize.vue'
import ChptCommandPalette from '@/components/library/ui/ChptCommandPalette.vue'
import ChptConfirmHost from '@/components/library/ui/ChptConfirmHost.vue'
import ChptContextMenu from '@/components/library/ui/ChptContextMenu.vue'
import ChptDrawer from '@/components/library/ui/ChptDrawer.vue'
import ChptModal from '@/components/library/ui/ChptModal.vue'
import ChptNotificationHost from '@/components/library/ui/ChptNotificationHost.vue'
import ChptPopover from '@/components/library/ui/ChptPopover.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptToast from '@/components/library/ui/ChptToast.vue'
import ChptTooltip from '@/components/library/ui/ChptTooltip.vue'
import { raise } from '@/components/library/shared/topLayer'
import { useConfirm } from '@/components/library/shared/useConfirm'
import { useNotification } from '@/components/library/shared/useNotification'
import { useToast } from '@/components/library/shared/useToast'
import { fakeFullscreen } from '../shared/fakeFullscreen'
import { fakeLayout, fakeTopLayer } from '../shared/fakeLayout'

/**
 * 表格、對話框裡的清單會被切掉時，由瀏覽器畫在最上層（v-stay-in-view）；
 * 從那裡打開的對話框、訊息、提示要蓋在它上面（v-top-layer）。模板有沒有寫由 floatingRules.spec 檢查
 */
let w: VueWrapper | undefined
let top: ReturnType<typeof fakeTopLayer>
beforeEach(() => {
  top = fakeTopLayer()
})
afterEach(() => {
  useToast().toasts.splice(0)
  useNotification().closeAll()
  w?.unmount()
  w = undefined
  top.restore()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})
const wait = async () => {
  for (let i = 0; i < 3; i++) await nextTick()
}
/** 已經打開、在最上層的清單 */
function openList(): HTMLElement {
  const list = document.createElement('ul')
  document.body.append(list)
  raise(list)
  return list
}
/** 最上面的那一個 */
const front = () => top.open.filter((el) => el.isConnected).at(-1)
const show = (render: () => ReturnType<typeof h>) => (w = mount({ render } as never, { attachTo: document.body }))
const inside = { default: () => h('p', { 'data-inside': '' }, '內容') }

/** 名稱、怎麼打開、裡面的一塊 */
const OVERLAYS: [string, () => unknown, string][] = [
  ['對話框', () => show(() => h(ChptModal, { modelValue: true, title: '編輯' }, inside)), '[data-inside]'],
  ['視窗', () => show(() => h(ChptModal, { modelValue: true, mode: 'window', title: '編輯' }, inside)), '[data-inside]'],
  ['抽屜', () => show(() => h(ChptDrawer, { modelValue: true, title: '編輯' }, inside)), '[data-inside]'],
  ['指令面板', () => show(() => h(ChptCommandPalette, { modelValue: true, commands: [{ id: 'a', label: '開單' }] })), 'input'],
  ['主管授權', () => show(() => h(ChptAuthorize, { modelValue: true, verify: () => null })), 'input'],
  ['確認', async () => (show(() => h(ChptConfirmHost)), await nextTick(), void useConfirm().confirm({ title: '刪除？' })), '[role="alertdialog"], [role="dialog"]'],
  ['訊息', async () => (show(() => h(ChptToast)), await nextTick(), useToast().success('已儲存', 0)), '[role="status"], [role="alert"]'],
  ['通知', async () => (show(() => h(ChptNotificationHost)), await nextTick(), void useNotification().info({ title: '匯出完成', duration: 0 })), '[role="status"], [role="alert"]'],
  ['提示', async () => (show(() => h(ChptTooltip, { content: '料號共 12 碼' }, { default: () => h('button', { type: 'button' }, '?') })), await nextTick(), document.querySelector('button')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))), '[role="tooltip"]'],
  ['右鍵選單', async () => (show(() => h(ChptContextMenu, { items: [{ key: 'a', label: '複製' }] }, { default: () => h('p', { id: 'area' }, '列') })), await nextTick(), document.getElementById('area')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }))), '[role="menuitem"]'],
]

describe('打開清單之後才出現的，蓋在清單上面', () => {
  it.each(OVERLAYS)('%s', async (_, open, part) => {
    const list = openList()
    await open()
    await wait()
    expect(front()).not.toBe(list)
    expect(front()!.querySelector(part) ?? (front()!.matches(part) ? front() : null)).not.toBeNull()
  })

  it('最上層沒有東西時照原來的 z-index，不進去', async () => {
    show(() => h(ChptModal, { modelValue: true, title: '編輯' }, inside))
    await wait()
    expect(top.open).toEqual([])
  })
})

describe('看板全螢幕時，瀏覽器只畫看板裡面的東西', () => {
  let full: ReturnType<typeof fakeFullscreen>
  let board: HTMLElement
  beforeEach(() => {
    full = fakeFullscreen()
    board = document.createElement('section')
    document.body.append(board)
  })
  afterEach(() => full.restore())
  const placeOf = (part: string) => {
    const el = document.querySelector(part)
    return !el ? '沒有' : board.contains(el) ? '看板裡' : '看板外'
  }

  it.each(OVERLAYS)('%s：放在看板裡；離開全螢幕後搬回來', async (_, open, part) => {
    full.enter(board)
    await open()
    await wait()
    expect(placeOf(part)).toBe('看板裡')
    full.leave()
    await wait()
    expect(placeOf(part)).toBe('看板外')
    expect(board.children).toHaveLength(0)
  })

  it.each(OVERLAYS)('%s：打開之後才全螢幕，也搬進去', async (_, open, part) => {
    await open()
    await wait()
    const el = document.querySelector(part)
    full.enter(board)
    await wait()
    expect(placeOf(part)).toBe('看板裡')
    expect(document.querySelector(part)).toBe(el)
  })
})

describe('一直留在頁面上的訊息區', () => {
  it.each<[string, () => ReturnType<typeof h>, () => void, () => void]>([
    ['ChptToast', () => h(ChptToast), () => useToast().info('已儲存', 0), () => useToast().toasts.splice(0)],
    ['ChptNotificationHost', () => h(ChptNotificationHost), () => useNotification().info({ title: '匯出完成', duration: 0 }), () => useNotification().closeAll()],
  ])('%s：每來一則就到最上面；都收掉之後離開，不擋住下面', async (_, host, add, clear) => {
    show(host)
    const list = openList()
    await wait()
    expect(front()).toBe(list)
    add()
    await wait()
    const area = front()!
    expect(area).not.toBe(list)
    // 又開了一張清單，再來一則
    raise(list)
    add()
    await wait()
    expect(front()).toBe(area)
    clear()
    await wait()
    expect(front()).toBe(list)
    expect(area.hasAttribute('popover')).toBe(false)
  })
})

describe('一層一層打開', () => {
  it('會裁切的卡片 → 泡泡 → 下拉清單 → 對話框：後開的在前面；關掉清單，泡泡還在原來的地方', async () => {
    const layout = fakeLayout()
    let modal = false
    show(() => h('div', { id: 'card', style: 'overflow-y: hidden' }, [
      h(ChptPopover, { title: '進階', class: 'pop' }, { default: () => h('button', { type: 'button', id: 'more' }, '進階'), content: () => h(ChptSelect, { modelValue: '', options: [{ value: 'a', label: 'A' }], filterable: true }) }),
      modal ? h(ChptModal, { modelValue: true, title: '編輯' }, inside) : null,
    ]))
    layout.place(document.getElementById('card')!, { left: 0, top: 0, width: 400, height: 80 })
    layout.place(document.querySelector('.pop')!, { left: 20, top: 20, width: 80, height: 32 })
    document.getElementById('more')!.click()
    await wait()
    const panel = document.querySelector<HTMLElement>('[role="dialog"]')!
    expect(front()).toBe(panel)
    const field = panel.querySelector('input')!
    layout.place(field.closest('[data-select-custom]')!, { left: 30, top: 100, width: 160, height: 32 })
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await wait()
    const options = panel.querySelector('[role="listbox"]')
    // 泡泡自己不會切掉清單：清單留在泡泡裡，跟著它一起在最上層
    expect(options!.classList.contains('hidden')).toBe(false)
    expect(front()).toBe(panel)
    modal = true
    w!.vm.$forceUpdate()
    await wait()
    expect(front()!.querySelector('[data-inside]')).not.toBeNull()
    expect(top.open).toContain(panel)
  })
})
