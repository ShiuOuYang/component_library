/**
 * 上千筆的樹、選單、清單只畫看得到的附近（shared/useRowWindow）：
 * 捲動、鍵盤、勾選、報讀器聽到的總數，都要跟每一列都畫出來時一樣。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref, type Component } from 'vue'
import ChptCommandPalette from '@/components/library/ui/ChptCommandPalette.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import ChptFilter from '@/components/library/ui/ChptFilter.vue'
import ChptNotificationBell from '@/components/library/ui/ChptNotificationBell.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptTransfer from '@/components/library/ui/ChptTransfer.vue'
import ChptTree from '@/components/library/ui/ChptTree.vue'
import ChptTreeSelect from '@/components/library/ui/ChptTreeSelect.vue'
import { fakeList } from '../shared/fakeList'

const range = <T,>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i))
const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
/** 看得到的文字；圖示的名稱（`chevron_right`）不算 */
const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim().replace(/^[a-z_]+|[a-z_]+$/g, '')
const settled = async () => {
  for (let i = 0; i < 6; i++) await nextTick()
}
async function press(key: string, times = 1) {
  for (let i = 0; i < times; i++) {
    ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await settled()
  }
}
const click = async (el: HTMLElement) => {
  el.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  el.focus({ preventScroll: true })
  el.click()
  await settled()
}

interface Case {
  name: string
  component: Component
  props: (n: number) => Record<string, unknown>
  /** 清單、一列 */
  box: string
  row: string
  open?: () => HTMLElement
  /** 每一列都告訴報讀器總共幾項 */
  counts?: boolean
}
const options = (n: number) => range(n, (i) => ({ label: `P-${i}`, value: i }))
const tree = (n: number) => [{ key: 'root', label: '廠區', children: range(n - 1, (i) => ({ key: `n${i}`, label: `站${i}` })) }]
const CASES: Case[] = [
  { name: 'ChptTree', component: ChptTree, props: (n) => ({ data: tree(n), defaultExpandAll: true, checkable: true, checked: [] }), box: '[role=tree]', row: '[role=treeitem]' },
  { name: 'ChptTreeSelect', component: ChptTreeSelect, props: (n) => ({ data: tree(n), defaultExpandAll: true, modelValue: null }), box: '[role=tree]', row: '[role=treeitem]', open: () => find('[aria-haspopup]') },
  { name: 'ChptSelect', component: ChptSelect, props: (n) => ({ options: options(n), modelValue: 3, filterable: true }), box: '[role=listbox]', row: '[role=option]', open: () => find('[role=combobox]'), counts: true },
  { name: 'ChptCommandPalette', component: ChptCommandPalette, props: (n) => ({ modelValue: true, commands: range(n, (i) => ({ id: `c${i}`, label: `查詢 ${i}` })) }), box: '[role=listbox]', row: '[role=option]', counts: true },
  { name: 'ChptTransfer', component: ChptTransfer, props: (n) => ({ data: range(n, (i) => ({ key: i, label: `P-${i}` })), modelValue: [] }), box: 'ul[aria-labelledby$="source-title"]', row: 'li:not([data-window-gap])', counts: true },
  { name: 'ChptNotificationBell', component: ChptNotificationBell, props: (n) => ({ items: range(n, (i) => ({ id: i, title: `異常 ${i}`, read: i % 2 === 0 })) }), box: '[data-notification-list]', row: '[data-notification-item]', open: () => find('button'), counts: true },
  { name: 'ChptFilter（dropdown）', component: ChptFilter, props: (n) => ({ type: 'dropdown', options: options(n), modelValue: [] }), box: '[role=dialog] .overflow-auto', row: 'label', open: () => find('button') },
  { name: 'ChptFilter（tag）', component: ChptFilter, props: (n) => ({ type: 'tag', options: options(n), modelValue: [] }), box: '.overflow-y-auto', row: '[aria-pressed]' },
]
const byName = (name: string) => CASES.find((c) => c.name === name)!

let wrapper: VueWrapper
async function show(c: Case, n: number, props: Record<string, unknown> = {}, renderAll?: boolean) {
  const layout = fakeList()
  const all = ref<Record<string, unknown>>({ ...c.props(n), ...props })
  const inner = () =>
    h(c.component as never, {
      ...all.value,
      'onUpdate:modelValue': (modelValue: unknown) => (all.value = { ...all.value, modelValue }),
      'onUpdate:checked': (checked: unknown) => (all.value = { ...all.value, checked }),
    })
  wrapper = mount({ render: () => (renderAll === undefined ? inner() : h(ChptConfigProvider, { renderAll }, inner)) }, { attachTo: document.body })
  await settled()
  if (c.open) await click(c.open())
  await layout.resized()
  await settled()
  const box = () => find(c.box)
  expect(box().closest('.hidden, [style*="display: none"]'), '清單有打開').toBeNull()
  return { layout, all, box, rows: () => [...box().querySelectorAll<HTMLElement>(c.row)], to: async (y: number) => (layout.scroll(box(), y), await settled()) }
}
afterEach(() => {
  wrapper?.unmount()
  document.head.querySelectorAll('style').forEach((style) => style.remove())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe.each(CASES)('$name', (c) => {
  it('一千筆只畫幾十列；捲動軸一樣長，捲到哪裡都不會露出空白', async () => {
    const { layout, box, rows, to } = await show(c, 1000)
    expect(rows().length).toBeGreaterThan(5)
    expect(rows().length).toBeLessThan(80)
    expect(layout.total(box())).toBe(32_000)
    for (const y of [300, 5000, 31_700, 0]) {
      await to(y)
      expect(layout.blank(box()), `捲到 ${y}`).toBe(0)
      expect(rows().length, `捲到 ${y}`).toBeLessThan(80)
    }
  })

  it('100 筆以內照樣全部畫，不多加屬性', async () => {
    const { box, rows } = await show(c, 100)
    expect(rows()).toHaveLength(100)
    expect(box().querySelector('[data-window-row], [data-window-gap]')).toBeNull()
    if (c.counts) expect(box().querySelector('[aria-setsize]')).toBeNull()
  })

  it('外面寫了 render-all：每一列都畫', async () => {
    const { rows } = await show(c, 300, {}, true)
    expect(rows()).toHaveLength(300)
  })

  it.runIf(c.counts)('報讀器知道總共幾項、現在第幾項', async () => {
    const { box, rows, to } = await show(c, 1000)
    await to(16_000)
    for (const row of rows()) {
      expect(row.getAttribute('aria-setsize')).toBe('1000')
      expect(Number(row.getAttribute('aria-posinset'))).toBe(Number(row.dataset.windowRow) + 1)
    }
    expect([...box().querySelectorAll('[data-window-gap]')].every((gap) => gap.getAttribute('aria-hidden') === 'true')).toBe(true)
  })
})

describe('ChptTree', () => {
  const focus = () => text(document.activeElement)

  it('End、Home、方向鍵走得到沒畫出來的節點；捲走之後從原本的地方接著走', async () => {
    const { box, to } = await show(byName('ChptTree'), 1000)
    find('[role=treeitem][tabindex="0"]').focus()
    await press('End')
    expect(focus()).toBe('站998')
    await press('ArrowUp', 3)
    expect(focus()).toBe('站995')
    await press('Home')
    expect(focus()).toBe('廠區')
    await press('ArrowDown', 32)
    expect(focus()).toBe('站31')
    await to(20_000)
    expect(focus()).toBe('站31')
    await press('ArrowDown')
    expect(focus()).toBe('站32')
    expect(box().querySelectorAll('[tabindex="0"]')).toHaveLength(1)
  })

  it('打字跳到沒畫出來的節點', async () => {
    const data = tree(1000)
    data[0].children[777].label = '倉庫'
    await show(byName('ChptTree'), 0, { data })
    find('[role=treeitem][tabindex="0"]').focus()
    await press('倉')
    expect(focus()).toBe('倉庫')
  })

  it('勾父節點：沒畫出來的子節點也勾到', async () => {
    const { all } = await show(byName('ChptTree'), 1000)
    await click(find('[role=treeitem] [data-tree-check], [role=treeitem] input[type=checkbox], [role=treeitem] [role=checkbox]') ?? find('[role=treeitem]'))
    expect((all.value.checked as string[]).length).toBeGreaterThanOrEqual(999)
  })
})

describe('ChptSelect', () => {
  const active = () => text(document.getElementById(find('[role=combobox]').getAttribute('aria-activedescendant')!))

  it('End、Home、上下鍵停到的選項一定在畫面上', async () => {
    const { layout, box } = await show(byName('ChptSelect'), 1000)
    await press('End')
    expect(active()).toBe('P-999')
    expect(layout.blank(box())).toBe(0)
    await press('ArrowUp', 2)
    expect(active()).toBe('P-997')
    await press('Home')
    expect(active()).toBe('P-0')
    await press('ArrowDown', 32)
    expect(active()).toBe('P-32')
  })

  it('選得到沒畫出來的選項；再打開時停在選好的那一個', async () => {
    const { all } = await show(byName('ChptSelect'), 1000)
    await press('End')
    await press('Enter')
    expect(all.value.modelValue).toBe(999)
    await press('ArrowDown')
    expect(active()).toBe('P-999')
  })

  it('分組：組名也算一列，順序照舊，沒有組的排最前面', async () => {
    const opts = range(400, (i) => ({ label: `P-${i}`, value: i, group: i % 4 === 3 ? undefined : `第 ${i % 4} 區` }))
    const { layout, box, rows, to } = await show(byName('ChptSelect'), 0, { options: opts, modelValue: null })
    expect(text(rows()[0])).toBe('P-3')
    // 沒看過的組名先用估的高度
    expect(layout.total(box())).toBeGreaterThan(402 * 32)
    await to(100 * 32 - 64)
    const names = [...box().children].map(text)
    expect(names.slice(names.indexOf('第 0 區') - 1, names.indexOf('第 0 區') + 2)).toEqual(['P-399', '第 0 區', 'P-0'])
  })

  it('多選上千個標籤：文字對得上，同樣的值用第一個', async () => {
    await show(byName('ChptSelect'), 0, { options: [...options(500), { label: '重複的', value: 7 }], modelValue: [7, 499, 12_345], multiple: true })
    const tags = text(wrapper.element)
    expect(tags).toContain('P-7')
    expect(tags).toContain('P-499')
    expect(tags).toContain('12345')
    expect(tags?.split('重複的').length).toBeLessThanOrEqual(2)
  })
})

describe('ChptCommandPalette', () => {
  const active = () => text(document.getElementById(find('[role=combobox]').getAttribute('aria-activedescendant')!))

  it('從第一個往上到最後一個、往下回到第一個；分組的名稱也算一列', async () => {
    const commands = range(600, (i) => ({ id: `c${i}`, label: `查詢 ${i}`, group: `第 ${Math.floor(i / 50)} 組` }))
    const { layout, box } = await show(byName('ChptCommandPalette'), 0, { commands })
    expect(layout.total(box())).toBe(612 * 32)
    find('[role=combobox]').focus()
    expect(active()).toBe('查詢 0')
    await press('ArrowUp')
    expect(active()).toBe('查詢 599')
    expect(layout.blank(box())).toBe(0)
    await press('ArrowDown')
    expect(active()).toBe('查詢 0')
    await press('ArrowDown', 32)
    expect(active()).toBe('查詢 32')
  })
})

describe('ChptTransfer', () => {
  it('全選、移過去：沒畫出來的也一起', async () => {
    const { all } = await show(byName('ChptTransfer'), 1000)
    await click(find('section header input[type=checkbox], section input[type=checkbox]'))
    const move = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => !b.disabled && b.getAttribute('aria-disabled') !== 'true' && !b.closest('section'))!
    await click(move)
    expect(all.value.modelValue).toHaveLength(1000)
  })
})

describe('ChptNotificationBell', () => {
  it('捲到下面按「全部標示為已讀」，焦點回到第一則', async () => {
    const { rows, to } = await show(byName('ChptNotificationBell'), 300)
    await to(6000)
    const button = find('[data-notification-read-all]')
    button.focus()
    await click(button)
    expect(rows()[0].dataset.notificationItem).toBe('0')
    expect(rows()[0].contains(document.activeElement)).toBe(true)
  })
})

describe('ChptFilter', () => {
  const label = () => text(document.activeElement?.closest('label'))

  it('方向鍵從頭往上到最後一個，再往下回到頭', async () => {
    await show(byName('ChptFilter（dropdown）'), 1000)
    find('button').focus()
    await press('ArrowDown')
    const top = label()
    await press('ArrowUp')
    expect(label()).toBe('P-999')
    await press('ArrowDown')
    expect(label()).toBe(top)
    await press('ArrowDown', 32)
    expect(label()).toBe('P-31')
  })

  it('全選、清除：沒畫出來的也算', async () => {
    const { all } = await show(byName('ChptFilter（tag）'), 1000, { modelValue: [5, 5000] })
    const buttons = () => [...document.querySelectorAll<HTMLButtonElement>('button:not([aria-pressed])')]
    await click(buttons().at(-2)!)
    expect(all.value.modelValue).toHaveLength(1001)
    await click(buttons().at(-1)!)
    expect(all.value.modelValue).toEqual([5000])
  })
})
