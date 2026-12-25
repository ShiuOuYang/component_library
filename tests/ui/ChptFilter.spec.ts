import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import ChptFilter from '@/components/library/ui/ChptFilter.vue'

/**
 * ChptFilter 有三種 type（select / dropdown / tag），先前沒有直接測過。
 *
 * 這組測試盯的是兩件事：
 *   1. dropdown 的觸發鈕要真的吃 size prop（原本寫死 px-3 py-1.5）
 *   2. 小型操作鈕的點擊目標不得小於 24×24（WCAG 2.5.8）
 */

const OPTIONS = [
  { label: '甲', value: 'a' },
  { label: '乙', value: 'b' },
  { label: '丙', value: 'c' },
]

describe('ChptFilter', () => {
  describe('dropdown 的 size prop', () => {
    it.each([
      ['xs', 'h-control-xs'],
      ['sm', 'h-control-sm'],
      ['md', 'h-control-md'],
      ['lg', 'h-control-lg'],
    ])('size=%s 的觸發鈕高度為 %s', (size, expected) => {
      const wrapper = mount(ChptFilter, {
        props: { type: 'dropdown', options: OPTIONS, modelValue: [], size },
      })
      expect(wrapper.find('button').classes()).toContain(expected)
    })

    /**
     * ⚠️ 原本觸發鈕寫死 px-3 py-1.5 且完全沒套用 sizeClass，
     *    也就是 <ChptFilter type="dropdown" size="md" /> 的 size 一直是無效的，
     *    不管給什麼都固定 28px。這個測試就是為了擋它長回來。
     */
    it('不同 size 會產生不同的 class（size 不再是無效 prop）', () => {
      const classesFor = (size: string) =>
        mount(ChptFilter, {
          props: { type: 'dropdown', options: OPTIONS, modelValue: [], size },
        })
          .find('button')
          .classes()
          .join(' ')

      expect(classesFor('xs')).not.toBe(classesFor('lg'))
    })

    it('高度不再用 py-* 撐', () => {
      const wrapper = mount(ChptFilter, {
        props: { type: 'dropdown', options: OPTIONS, modelValue: [], size: 'md' },
      })
      const classes = wrapper.find('button').classes()
      expect(classes.some((c) => /^py-/.test(c))).toBe(false)
    })
  })

  it('selectClass、labelClass 加在下拉框與標籤上；tag 的標題也是標籤', () => {
    const select = mount(ChptFilter, { props: { type: 'select', label: '部門', options: OPTIONS, selectClass: 'w-40', labelClass: 'font-bold' } })
    expect(select.find('select').classes()).toContain('w-40')
    expect(select.find('label').classes()).toContain('font-bold')
    const tag = mount(ChptFilter, { props: { type: 'tag', label: '標籤', options: OPTIONS, labelClass: 'font-bold' } })
    expect(tag.find('h3').classes()).toContain('font-bold')
  })

  it('tag 型態：選項是可切換的按鈕（鍵盤可以按），aria-pressed 表示是否選取', async () => {
    const w = mount(ChptFilter, { props: { type: 'tag', options: OPTIONS, modelValue: ['a'] } })
    const opts = w.findAll('button[aria-pressed]')
    expect(opts.map((b) => [b.text(), b.attributes('aria-pressed')])).toEqual([
      ['甲', 'true'],
      ['乙', 'false'],
      ['丙', 'false'],
    ])
    await opts[1].trigger('click')
    expect(w.emitted('update:modelValue')![0]).toEqual([['a', 'b']])
  })

  describe('可點擊目標尺寸（WCAG 2.5.8：最小 24×24）', () => {
    /** tag 型態才有清空鈕與全選 / 清空 */
    function mountTag(props: Record<string, unknown> = {}) {
      return mount(ChptFilter, {
        props: { type: 'tag', options: OPTIONS, modelValue: ['a'], showClearAll: true, ...props },
      })
    }

    /**
     * ⚠️ 清空鈕原本是 w-4 h-4（16×16），低於 24×24 的最小點擊目標，
     *    而且字級只有 text-[9px]，實際上很難看見也很難點中。
     */
    it('清空鈕是 24×24 的正方形', () => {
      const clear = mountTag().find('button[aria-label="清空篩選"]')
      expect(clear.exists()).toBe(true)

      const classes = clear.classes()
      expect(classes).toContain('h-control-xs')
      expect(classes).toContain('min-w-control-xs')
      expect(classes).not.toContain('w-4')
      expect(classes).not.toContain('h-4')
    })

    it('清空鈕的字級不再是 9px', () => {
      const classes = mountTag().find('button[aria-label="清空篩選"]').classes()
      expect(classes).toContain('text-xs')
      expect(classes.some((c) => c.startsWith('text-['))).toBe(false)
    })

    it('沒有選取任何項目時不顯示清空鈕', () => {
      expect(mountTag({ modelValue: [] }).find('button[aria-label="清空篩選"]').exists()).toBe(false)
    })

    it('全選 / 清空鈕高度不低於 control-xs', () => {
      const wrapper = mountTag()
      const mini = wrapper
        .findAll('button')
        .filter((b) => ['全選', '清空'].includes(b.text()))

      expect(mini).toHaveLength(2)
      for (const button of mini) {
        expect(button.classes()).toContain('h-control-xs')
      }
    })
  })

  describe('所有 button 都標註 type', () => {
    /**
     * <button> 不寫 type 時 HTML 預設是 submit，放進使用端的 <form>
     * 會誤觸表單送出。
     *
     * select 型態只渲染一個 <select>、沒有任何按鈕，所以只檢查
     * 真的有按鈕的 dropdown 與 tag。
     */
    it.each([
      ['dropdown', [] as unknown],
      ['tag', ['a'] as unknown],
    ])('type=%s 的按鈕都是 type="button"', async (type, modelValue) => {
      const wrapper = mount(ChptFilter, {
        props: { type, options: OPTIONS, modelValue, showClearAll: true },
      })
      // dropdown 要展開才會渲染選項區
      const first = wrapper.find('button')
      if (first.exists()) await first.trigger('click')

      const buttons = wrapper.findAll('button')
      expect(buttons.length).toBeGreaterThan(0)
      for (const button of buttons) {
        expect(button.attributes('type')).toBe('button')
      }
    })

    it('select 型態不渲染任何 button（只有 <select>）', () => {
      const wrapper = mount(ChptFilter, {
        props: { type: 'select', options: OPTIONS, modelValue: 'a' },
      })
      expect(wrapper.findAll('button')).toHaveLength(0)
      expect(wrapper.find('select').exists()).toBe(true)
    })
  })

  describe('選取行為', () => {
    const last = (w: ReturnType<typeof mount>) => w.emitted('update:modelValue')!.at(-1)![0]

    it('select：change 送出選到的值；有「全部」選項；未知 size 退回 sm', async () => {
      const w = mount(ChptFilter, { props: { type: 'select', options: OPTIONS, modelValue: '', label: '線別', showAllOption: true, size: 'huge' } })
      expect(w.find('label').text()).toBe('線別')
      expect(w.findAll('option')).toHaveLength(4)
      expect(w.find('select').classes()).toContain('h-control-sm')
      await w.find('select').setValue('b')
      expect(last(w)).toBe('b')
    })

    it('select：數字選項送出來的還是數字；「全部」是 allValue；選項裡沒有的照字串', async () => {
      const options = [{ label: '早班', value: 1 }, { label: '夜班', value: 2 }]
      const w = mount(ChptFilter, { props: { type: 'select', options, modelValue: 1, allValue: 0 } })
      expect((w.find('select').element as HTMLSelectElement).value).toBe('1')
      await w.find('select').setValue('2')
      expect(last(w)).toBe(2)
      await w.find('select').setValue('0')
      expect(last(w)).toBe(0)
      await w.setProps({ options: [] })
      const select = w.find('select')
      ;(select.element as HTMLSelectElement).add(new Option('以前的班別', '9'))
      await select.setValue('9')
      expect(last(w)).toBe('9')
    })

    it('select：底色跟主題走；停用時是灰的；selectClass 自己寫了底色就用它的', async () => {
      const w = mount(ChptFilter, { props: { type: 'select', options: OPTIONS, selectClass: 'w-40' } })
      const look = () => w.find('select').classes().filter((c) => c.startsWith('bg-'))
      expect(look()).toEqual(['bg-surface-primary'])
      await w.setProps({ selectClass: 'w-40 bg-warning-subtle' })
      expect(look()).toEqual(['bg-warning-subtle'])
      await w.setProps({ selectClass: '', disabled: true })
      expect(look()).toEqual(['bg-surface-tertiary'])
    })

    it('dropdown：開關、單選、全選 / 全不選、半選狀態、點外面關閉', async () => {
      const w = mount(ChptFilter, { props: { type: 'dropdown', options: OPTIONS, modelValue: ['a'] }, attachTo: document.body })
      const panel = () => w.find('[role="dialog"]')
      expect(panel().isVisible()).toBe(false)
      // 看到的是選項的名稱，不是值
      expect(w.find('button').text()).toContain('甲')
      await w.find('button').trigger('click')
      expect(panel().isVisible()).toBe(true)

      const boxes = () => w.findAll('input[type="checkbox"]')
      expect((boxes()[0].element as HTMLInputElement).indeterminate).toBe(true)
      await boxes()[2].trigger('change') // 乙
      expect(last(w)).toEqual(['a', 'b'])
      await boxes()[1].trigger('change') // 取消甲
      expect(last(w)).toEqual([])

      await boxes()[0].trigger('change') // 全選
      expect(last(w)).toEqual(['a', 'b', 'c'])
      await w.setProps({ modelValue: ['a', 'b', 'c'] })
      expect(w.find('button').text()).not.toContain('a') // 多選顯示「已選 N 項」
      await boxes()[0].trigger('change') // 已全選 → 全不選
      expect(last(w)).toEqual([])

      // 面板內點擊不關；外面點擊才關
      panel().element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      // 同一下按下去的 click 只算一次
      await new Promise((done) => setTimeout(done))
      expect(panel().isVisible()).toBe(true)
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await nextTick()
      expect(panel().isVisible()).toBe(false)
      w.unmount()
    })

    it('tag：搜尋後的全選 / 清除只作用在搜尋結果；沒有結果時顯示提示；valueKey / labelKey', async () => {
      const rows = [
        { id: 1, name: 'SMT-1' },
        { id: 2, name: 'SMT-2' },
        { id: 3, name: 'DIP-1' },
      ]
      const w = mount(ChptFilter, { props: { type: 'tag', options: rows as never, valueKey: 'id', labelKey: 'name', modelValue: [3] } })
      expect(w.text()).toContain('SMT-1')
      await w.find('input[type="text"]').setValue('smt')
      expect(w.text()).not.toContain('DIP-1')
      const btn = (text: string) => w.findAll('button').find((b) => b.text() === text)!
      await btn('全選').trigger('click')
      expect(last(w)).toEqual([3, 1, 2])
      await w.setProps({ modelValue: [3, 1, 2] })
      await btn('清空').trigger('click')
      expect(last(w)).toEqual([3])

      await w.find('input[type="text"]').setValue('zzz')
      expect(w.findAll('button').some((b) => b.text() === '全選')).toBe(false)
      expect(w.text()).toMatch(/無|沒有/)
    })

    it('純字串 / 數字選項', async () => {
      const w = mount(ChptFilter, { props: { type: 'dropdown', options: ['x', 'y'] as never, modelValue: [] } })
      expect(w.text()).toContain('x')
      await w.findAll('input[type="checkbox"]')[1].trigger('change')
      expect(last(w)).toEqual(['x'])
    })
  })

  describe('dropdown 的標籤、停用、鍵盤', () => {
    let w: ReturnType<typeof mount>
    const outerEsc = vi.fn()
    /** 外面是對話框，後面還有一個按鈕 */
    function open(props: Record<string, unknown> = {}) {
      w = mount({
        render: () => h('div', { onKeydown: (e: KeyboardEvent) => e.key === 'Escape' && outerEsc() }, [h(ChptFilter, { type: 'dropdown', label: '機台', options: OPTIONS, modelValue: [], ...props }), h('button', { type: 'button', id: 'next' }, '查詢')]),
      } as never, { attachTo: document.body })
    }
    afterEach(() => {
      w.unmount()
      outerEsc.mockClear()
    })
    const trigger = () => w.find<HTMLButtonElement>('button[aria-haspopup]')
    const isOpen = () => w.find<HTMLElement>('[role="dialog"]').element.style.display !== 'none'
    /** 焦點在哪一項 */
    const at = () => document.activeElement?.closest('label')?.textContent?.trim()
    const press = async (key: string, extra: Record<string, unknown> = {}) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }))
      await nextTick()
      await nextTick()
    }

    it('有標籤，名稱是「標籤＋現在選了什麼」；選項還沒載入時先顯示值', () => {
      open({ modelValue: ['b'] })
      const label = w.find('label')
      expect(label.text()).toBe('機台')
      expect(label.attributes('for')).toBe(trigger().attributes('id'))
      const names = trigger().attributes('aria-labelledby')!.split(' ').map((id) => document.getElementById(id)!.textContent)
      expect(names).toEqual(['機台', '乙'])
      expect(w.find('[role="dialog"]').attributes('aria-label')).toBe('機台')
      w.unmount()
      open({ modelValue: ['zz'], options: [], label: '' })
      expect(trigger().text()).toContain('zz')
      expect(trigger().attributes('aria-labelledby')).toBeUndefined()
    })

    it('↓ 打開並移到第一項，↑ ↓ 頭尾循環；Esc 收起、焦點回到按鈕，外面的對話框不關', async () => {
      open()
      trigger().element.focus()
      await press('Enter')
      await press('ArrowRight')
      expect(isOpen()).toBe(false)
      await press('ArrowDown')
      expect(isOpen()).toBe(true)
      expect(at()).toBe('全部')
      await press('ArrowDown')
      expect(at()).toBe('甲')
      await press('ArrowUp')
      await press('ArrowUp')
      expect(at()).toBe('丙')
      await press('ArrowDown')
      expect(at()).toBe('全部')
      await press('Home')
      expect(at()).toBe('全部')
      await press('Escape')
      expect(isOpen()).toBe(false)
      expect(document.activeElement).toBe(trigger().element)
      expect(outerEsc).not.toHaveBeenCalled()
      // 沒打開時 Esc 是外面的
      await press('Escape')
      expect(outerEsc).toHaveBeenCalledTimes(1)
    })

    it('Alt + ↓ 也打開；Ctrl + ↓ 是瀏覽器的', async () => {
      open()
      trigger().element.focus()
      await press('ArrowDown', { ctrlKey: true })
      expect(isOpen()).toBe(false)
      await press('ArrowDown', { altKey: true })
      expect(isOpen()).toBe(true)
      await press('ArrowDown', { ctrlKey: true })
      expect(at()).toBe('全部')
    })

    it('焦點移到別的欄位就收起來；在清單裡移動、切到別的視窗不會', async () => {
      open()
      trigger().element.focus()
      await press('ArrowDown')
      await press('ArrowDown')
      expect(isOpen()).toBe(true)
      document.activeElement!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
      await nextTick()
      expect(isOpen()).toBe(true)
      document.getElementById('next')!.focus()
      await nextTick()
      expect(isOpen()).toBe(false)
    })

    it('停用：打不開；打開著的時候停用會收起來', async () => {
      const disabled = ref(false)
      w = mount({ render: () => h(ChptFilter, { type: 'dropdown', options: OPTIONS, modelValue: [], disabled: disabled.value }) } as never, { attachTo: document.body })
      await trigger().trigger('click')
      expect(isOpen()).toBe(true)
      disabled.value = true
      await nextTick()
      await nextTick()
      expect(isOpen()).toBe(false)
      expect(trigger().element.disabled || trigger().attributes('aria-disabled') === 'true').toBe(true)
      trigger().element.click()
      await nextTick()
      expect(isOpen()).toBe(false)
    })

    it('沒有選項：說沒有，不留一個勾了也沒用的「全部」', async () => {
      open({ options: [] })
      await trigger().trigger('click')
      expect(w.findAll('input')).toHaveLength(0)
      expect(w.find('[role="dialog"]').text()).toMatch(/無|沒有/)
      trigger().element.focus()
      await press('ArrowDown')
      expect(document.activeElement).toBe(trigger().element)
    })
  })

  describe('tag 的搜尋、停用', () => {
    it('搜尋框寫「搜尋」，可以改；整塊用標籤命名', async () => {
      const w = mount(ChptFilter, { props: { type: 'tag', label: '製程', options: OPTIONS, modelValue: [] } })
      const search = w.find('input')
      expect(search.attributes()).toMatchObject({ placeholder: '搜尋', 'aria-label': '搜尋' })
      const group = w.find('[role="group"]')
      expect(w.find(`#${group.attributes('aria-labelledby')}`).text()).toBe('製程')
      await w.setProps({ placeholder: '找製程' })
      expect(search.attributes('placeholder')).toBe('找製程')
    })

    it('停用：搜尋、選項都不能用，沒有清空與全選', async () => {
      const w = mount(ChptFilter, { props: { type: 'tag', options: OPTIONS, modelValue: ['a'], disabled: true } })
      expect(w.find('input').element.disabled).toBe(true)
      const buttons = w.findAll('button')
      expect(buttons.map((b) => b.text())).toEqual(['甲', '乙', '丙'])
      expect(buttons.every((b) => b.element.disabled)).toBe(true)
      buttons[1].element.click()
      expect(w.emitted('update:modelValue')).toBeUndefined()
    })
  })
})
