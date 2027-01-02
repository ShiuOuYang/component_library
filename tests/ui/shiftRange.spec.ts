import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, type Component } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptCheckbox from '@/components/library/ui/ChptCheckbox.vue'
import ChptCheckCard from '@/components/library/ui/ChptCheckCard.vue'
import ChptColumnSettings from '@/components/library/ui/ChptColumnSettings.vue'
import ChptFilter from '@/components/library/ui/ChptFilter.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptTable from '@/components/library/ui/ChptTable.vue'
import ChptTransfer from '@/components/library/ui/ChptTransfer.vue'
import ChptTree from '@/components/library/ui/ChptTree.vue'
import ChptTreeSelect from '@/components/library/ui/ChptTreeSelect.vue'
import ChptExcelExporter from '@/components/library/excel/ChptExcelExporter.vue'

/** 每一份勾選清單：按住 Shift 勾，從上一次勾的到這一個一起改。規則在 shared/useRangeCheck.ts，這裡看各元件接得對不對 */

const KEYS = ['a', 'b', 'c', 'd', 'e', 'f']
/** 第四個停用 */
const options = KEYS.map((key) => ({ value: key, key, label: `選項 ${key}`, title: `選項 ${key}`, disabled: key === 'd' }))
const open4 = options.map((option) => ({ ...option, disabled: false }))
const rows = KEYS.map((key, i) => ({ id: key, line: `SMT-${i + 1}`, qty: i }))
const columns = KEYS.map((key) => ({ key, title: `欄 ${key}` }))
const wide = [Object.fromEntries(KEYS.map((key) => [key, key]))]

let w: VueWrapper
afterEach(() => {
  w.unmount()
  document.body.innerHTML = ''
})
function show(component: Component, props: Record<string, unknown>): VueWrapper {
  w = mount(component, { props, attachTo: document.body } as never) as VueWrapper
  return w
}
const wait = async () => {
  for (let i = 0; i < 4; i++) await nextTick()
}
const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)]
const inputs = (selector: string) => all<HTMLInputElement>(selector)
/** 勾著的是第幾個 → 代號 */
const ticked = (boxes: HTMLElement[]) =>
  boxes.flatMap((el, i) => ((el as HTMLInputElement).checked || ['aria-pressed', 'aria-checked', 'aria-selected'].some((name) => el.getAttribute(name) === 'true') ? [KEYS[i]] : [])).join('')
const press = async (el: HTMLElement, shiftKey = false) => {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, shiftKey }))
  await wait()
}

interface List {
  name: string
  show: () => void
  /** 要先打開的 */
  open?: () => HTMLElement
  /** 可以按的，照順序 */
  boxes: () => HTMLElement[]
  /** 改了一次送一次的事件；只是在畫面上勾著的沒有 */
  sent?: string
  /** 一開始全部勾著 */
  full?: boolean
  /** 第四個：沒有停用這回事、鎖定在勾著的；其他的是停用、沒有勾 */
  fourth?: 'free' | 'locked'
}
const LISTS: List[] = [
  { name: 'ChptCheckbox', show: () => show(ChptCheckbox, { items: options }), boxes: () => inputs('label input'), sent: 'update:modelValue' },
  { name: 'ChptCheckCard 多選', show: () => show(ChptCheckCard, { options, multiple: true }), boxes: () => inputs('label input'), sent: 'update:modelValue' },
  {
    name: 'ChptSelect 多選',
    show: () => show(ChptSelect, { options, multiple: true, label: '機台' }),
    open: () => all('input[role="combobox"]')[0],
    boxes: () => all('[role="option"]'),
    sent: 'update:modelValue',
  },
  {
    name: 'ChptFilter 下拉',
    show: () => show(ChptFilter, { type: 'dropdown', options: open4, label: '機台' }),
    open: () => all('button')[0],
    boxes: () => inputs('[role="dialog"] .overflow-auto input'),
    sent: 'update:modelValue',
    fourth: 'free',
  },
  { name: 'ChptFilter 標籤', show: () => show(ChptFilter, { type: 'tag', options: open4, label: '機台' }), boxes: () => all('button[aria-pressed]'), sent: 'update:modelValue', fourth: 'free' },
  { name: 'ChptTree 可勾選', show: () => show(ChptTree, { data: options, checkable: true }), boxes: () => all('[role="treeitem"]'), sent: 'update:checked' },
  {
    name: 'ChptTreeSelect 多選',
    show: () => show(ChptTreeSelect, { data: options, multiple: true, label: '機台' }),
    open: () => all('button[aria-haspopup="dialog"]')[0],
    boxes: () => all('[role="treeitem"]'),
    sent: 'update:modelValue',
  },
  { name: 'ChptTransfer', show: () => show(ChptTransfer, { data: options }), boxes: () => inputs('ul:first-of-type li input') },
  {
    name: 'ChptColumnSettings',
    show: () => show(ChptColumnSettings, { inline: true, minVisible: 0, columns: options.map((o) => ({ key: o.key, label: o.label, locked: o.disabled, hidden: !o.disabled })) }),
    boxes: () => inputs('[data-column-visible]'),
    sent: 'update:modelValue',
    fourth: 'locked',
  },
  {
    name: 'ChptExcelExporter',
    show: () => show(ChptExcelExporter, { data: wide, columns, showOptions: true }),
    open: () => all('button')[0],
    boxes: () => inputs('[role="dialog"] input[type="checkbox"]'),
    full: true,
    fourth: 'free',
  },
  {
    name: 'ChptTable 的列',
    show: () => show(ChptTable, { data: rows, columns: [{ key: 'line', title: '產線' }], selectable: true, defaultPageSize: 10, isRowSelectable: (row: { id: string }) => row.id !== 'd' }),
    boxes: () => inputs('tbody input.table-check'),
    sent: 'update:selectedKeys',
  },
  {
    name: 'ChptTable 的欄位清單',
    show: () => show(ChptTable, { data: wide, columns, columnSettings: true }),
    open: () => all('button[aria-haspopup="dialog"]')[0],
    boxes: () => inputs('ul[role="list"] input'),
    sent: 'update:hiddenColumns',
    full: true,
    fourth: 'free',
  },
  {
    name: 'ChptTable 的篩選清單',
    show: () => show(ChptTable, { data: rows, columns: [{ key: 'line', title: '產線' }], filterable: true }),
    open: () => all('[data-filter-toggle]')[0],
    boxes: () => inputs('[data-filter-panel] ul input'),
    sent: 'update:filters',
    fourth: 'free',
  },
]

describe('按住 Shift 勾一整段', () => {
  it.each(LISTS)('$name', async ({ show: start, open, boxes, sent, full, fourth }) => {
    start()
    if (open) {
      open().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
      await press(open())
    }
    expect(boxes()).toHaveLength(6)
    const times = () => (sent ? (w.emitted(sent)?.length ?? 0) : 0)
    /** 第四個停用、鎖定時，一直是原本的樣子 */
    const expectOn = (keys: string) => expect(ticked(boxes())).toBe(KEYS.filter((key) => (key === 'd' && fourth !== 'free' ? fourth === 'locked' : keys.includes(key))).join(''))

    if (full) {
      // 一開始全部勾著：先取消 b，再到 e 一起取消
      await press(boxes()[1])
      expectOn('acdef')
      const before = times()
      await press(boxes()[4], true)
      expectOn('af')
      if (sent) expect(times()).toBe(before + 1)
      // 整段本來就都取消了：當成只按了這一個，它變成新的起點
      await press(boxes()[4], true)
      expectOn('aef')
      await press(boxes()[1], true)
      expectOn('abcdef')
      return
    }
    expectOn('')
    await press(boxes()[1])
    expectOn('b')
    const before = times()
    await press(boxes()[4], true)
    expectOn('bcde')
    if (sent) expect(times()).toBe(before + 1)
    // 整段本來就都勾著：當成只按了這一個，它變成新的起點
    await press(boxes()[4], true)
    expectOn('bcd')
    await press(boxes()[2], true)
    expectOn('b')
    await press(boxes()[0])
    await press(boxes()[5], true)
    expectOn('abcdef')
  })

  it('沒有按著 Shift 的，一次還是只改一個', async () => {
    show(ChptCheckbox, { items: options })
    const boxes = () => inputs('label input')
    await press(boxes()[0])
    await press(boxes()[2])
    expect(ticked(boxes())).toBe('ac')
  })
})

describe('一次勾一整段時，各自原本的限制還在', () => {
  const last = (name: string) => w.emitted(name)?.at(-1)?.[0]

  it('ChptCheckbox：不超過 max、不少於 min；事件照原本的順序，一次一個', async () => {
    const order: string[] = []
    const log = (name: string) => (value: unknown) => order.push(`${name}:${Array.isArray(value) ? value.join('') : (value as { value: string }).value}`)
    show(ChptCheckbox, { items: open4, max: 3, min: 1, 'onUpdate:modelValue': log('model'), onClick: log('click'), onChange: log('change') })
    const boxes = () => inputs('label input')
    await press(boxes()[0])
    await press(boxes()[5], true)
    expect(order).toEqual(['model:a', 'click:a', 'change:a', 'model:abc', 'click:f', 'change:abc'])
    await press(boxes()[2])
    await press(boxes()[0], true)
    // 要取消 c、b、a，至少留一個
    expect(last('update:modelValue')).toEqual(['b'])
  })

  it('ChptCheckCard：不超過 max，值照選項的順序', async () => {
    show(ChptCheckCard, { options: open4, multiple: true, max: 3 })
    const boxes = () => inputs('label input')
    await press(boxes()[4])
    await press(boxes()[1], true)
    expect(last('update:modelValue')).toEqual(['b', 'c', 'e'])
  })

  it('ChptSelect：打開之後才被停用的，點了不算', async () => {
    show(ChptSelect, { options, multiple: true, label: '機台' })
    all('input[role="combobox"]')[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    await wait()
    await w.setProps({ disabled: true })
    await press(all('[role="option"]')[0])
    expect(w.emitted('update:modelValue')).toBeUndefined()
  })

  it('ChptSelect：不超過 maxCount，報讀選了幾個；鍵盤按著 Shift 也可以', async () => {
    show(ChptSelect, { options, multiple: true, maxCount: 4, label: '機台' })
    const input = all('input[role="combobox"]')[0]
    const key = async (name: string, shiftKey = false) => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: name, shiftKey, bubbles: true, cancelable: true }))
      await wait()
    }
    const live = () => w.find('[aria-live]').text()
    await key('ArrowDown')
    await key('Enter')
    await key('ArrowDown')
    await key('ArrowDown')
    await key('Enter', true)
    expect(last('update:modelValue')).toEqual(['a', 'b', 'c'])
    expect(live()).toBe('已選取 2 個選項')
    await key('End')
    await key(' ', true)
    expect(last('update:modelValue')).toEqual(['a', 'b', 'c', 'e'])
    expect(live()).toBe('最多只能選 4 個')
    await key('Home')
    await key('Enter')
    expect(live()).toBe('已取消 選項 a')
    await key('End')
    await key('Enter', true)
    expect(last('update:modelValue')).toEqual([])
    expect(live()).toBe('已取消 3 個選項')
  })

  it('ChptColumnSettings：鎖定的欄位不動，至少留 minVisible 欄', async () => {
    show(ChptColumnSettings, { inline: true, minVisible: 2, columns: KEYS.map((key) => ({ key, label: key, locked: key === 'c' })) })
    const boxes = () => inputs('[data-column-visible]')
    await press(boxes()[0])
    await press(boxes()[5], true)
    // 鎖定的 c 一定在，再留一欄
    expect(last('update:modelValue')).toMatchObject({ hidden: ['a', 'b', 'd', 'e'] })
    // 只剩這麼多了：再取消也不動，不送事件
    const times = w.emitted('update:modelValue')!.length
    boxes()[5].dispatchEvent(new Event('change', { bubbles: true }))
    expect(w.emitted('update:modelValue')).toHaveLength(times)
  })

  it('ChptTable 的欄位清單：全部取消時留下最後按的那一欄', async () => {
    show(ChptTable, { data: wide, columns, columnSettings: true })
    await press(all('button[aria-haspopup="dialog"]')[0])
    const boxes = () => inputs('ul[role="list"] input')
    await press(boxes()[0])
    await press(boxes()[5], true)
    expect(ticked(boxes())).toBe('f')
    expect(last('update:hiddenColumns')).toEqual(['a', 'b', 'c', 'd', 'e'])
    boxes()[5].dispatchEvent(new Event('change', { bubbles: true }))
    await wait()
    expect(ticked(boxes())).toBe('f')
    expect(w.emitted('update:hiddenColumns')).toHaveLength(2)
  })

  it('ChptTable：換了頁，上一頁勾的不當起點；單選照常只有一個', async () => {
    show(ChptTable, { data: rows, columns: [{ key: 'line', title: '產線' }], selectable: true, defaultPageSize: 3 })
    const boxes = () => inputs('tbody input.table-check')
    await press(boxes()[0])
    await press(all('button[aria-label="下一頁"]')[0])
    await press(boxes()[2], true)
    expect(last('update:selectedKeys')).toEqual(['a', 'f'])
    await w.setProps({ selectable: 'single', selectedKeys: [] })
    const radios = () => inputs('tbody input[type="radio"]')
    await press(radios()[0])
    await press(radios()[2], true)
    expect(last('update:selectedKeys')).toEqual(['f'])
  })

  /** 九個裡面，第三、六、九個是備品，搜尋「機台」時不在清單上 */
  const mixed = Array.from({ length: 9 }, (_, i) => ({ value: `k${i}`, key: `k${i}`, label: `${i} ${i % 3 === 2 ? '備品' : '機台'}` }))
  const mixedRows = mixed.map(({ key, label }) => ({ id: key, label }))
  it.each([
    { name: 'ChptTransfer', start: () => show(ChptTransfer, { data: mixed, filterable: true }), search: 'input[type="text"], input[type="search"]', boxes: () => inputs('ul:first-of-type li input') },
    { name: 'ChptFilter 標籤', start: () => show(ChptFilter, { type: 'tag', options: mixed }), search: 'input[type="text"]', boxes: () => all('button[aria-pressed]') },
    { name: 'ChptSelect', start: () => show(ChptSelect, { options: mixed, multiple: true, filterable: true }), search: 'input[role="combobox"]', boxes: () => all('[role="option"]') },
    {
      name: 'ChptTable 的篩選清單',
      start: async () => {
        show(ChptTable, { data: mixedRows, columns: [{ key: 'label', title: '名稱' }], filterable: true })
        await press(all('[data-filter-toggle]')[0])
      },
      search: '[data-filter-search]',
      boxes: () => inputs('[data-filter-panel] ul input'),
    },
  ])('搜尋時只改找到的，中間沒列出來的不動：$name', async ({ start, search, boxes }) => {
    await start()
    const find = async (text: string) => {
      const input = w.find<HTMLInputElement>(search)
      if (input.element.value !== text) await input.setValue(text)
      await wait()
    }
    await find('機台')
    expect(boxes()).toHaveLength(6)
    await press(boxes()[1])
    // 下拉選了一個就清掉搜尋字
    await find('機台')
    await press(boxes()[4], true)
    await find('')
    expect(boxes()).toHaveLength(9)
    expect(boxes().flatMap((el, i) => (ticked([el]) ? [i] : []))).toEqual([1, 3, 4, 6])
  })
})

describe('ChptTree：範圍裡有父節點', () => {
  const data = [
    { key: '1', label: '產線 1', children: ['1a', '1b', '1c'].map((key) => ({ key, label: key })) },
    { key: '2', label: '產線 2', children: ['2a', '2b', '2c'].map((key) => ({ key, label: key, disabled: key === '2b' })) },
    { key: '3', label: '產線 3' },
  ]
  const item = (key: string) => all('[role="treeitem"]').find((el) => el.querySelector('.truncate')?.textContent?.trim() === key)!
  const checked = () => (w.emitted('update:checked')?.at(-1)?.[0] as string[] | undefined)?.join(' ')
  const tree = (props: Record<string, unknown> = {}) => show(ChptTree, { data, checkable: true, defaultExpandAll: true, ...props })

  it('範圍只到它的第二個子節點：照底下勾了哪些算，沒在範圍裡的不會一起勾', async () => {
    tree()
    await press(item('1b'))
    await press(item('2a'), true)
    expect(checked()).toBe('1b 1c 2a')
    expect(['產線 1', '產線 2'].map((key) => item(key).getAttribute('aria-checked'))).toEqual(['mixed', 'mixed'])
    // 再加長：2c 也勾了，沒停用的都勾了，產線 2 就算勾了
    await press(item('2c'), true)
    expect(checked()?.split(' ').sort().join(' ')).toBe('1b 1c 2 2a 2c')
    expect(w.emitted('check')).toHaveLength(3)
  })

  it('整個都在範圍裡的父節點，就算勾了', async () => {
    tree()
    await press(item('1a'))
    await press(item('2a'), true)
    expect(checked()?.split(' ').sort().join(' ')).toBe('1 1a 1b 1c 2a')
  })

  it('最後按的是父節點，或收合著的：整個一起勾', async () => {
    tree()
    await press(item('1c'))
    await press(item('產線 2'), true)
    expect(checked()?.split(' ').sort().join(' ')).toBe('1c 2 2a 2c')
    w.unmount()
    // 從它的子節點往上到它：也是整個
    tree()
    await press(item('2a'))
    await press(item('產線 2'), true)
    expect(checked()?.split(' ').sort().join(' ')).toBe('2 2a 2c')
    w.unmount()
    tree({ defaultExpandAll: false })
    await press(item('產線 1'))
    await press(item('產線 3'), true)
    expect(checked()?.split(' ').sort().join(' ')).toBe('1 1a 1b 1c 2 2a 2c 3')
  })

  it('鍵盤：Shift + 空白鍵', async () => {
    tree()
    const key = async (name: string, shiftKey = false) => {
      all('[role="tree"]')[0].dispatchEvent(new KeyboardEvent('keydown', { key: name, shiftKey, bubbles: true, cancelable: true }))
      await wait()
    }
    await key('ArrowDown')
    await key(' ')
    await key('ArrowDown')
    await key('ArrowDown')
    await key('ArrowDown')
    await key('ArrowDown')
    await key(' ', true)
    expect(checked()?.split(' ').sort().join(' ')).toBe('1 1a 1b 1c 2a')
  })
})
