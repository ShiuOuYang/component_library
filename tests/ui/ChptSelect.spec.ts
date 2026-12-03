import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { SelectModelValue } from '@/components/library/ui/ChptSelect.vue'

const OPTS = [
  { value: 'tpe', label: '台北廠', group: '北區' },
  { value: 'hsc', label: '新竹廠', group: '北區' },
  { value: 'tcg', label: '台中廠', group: '中區', disabled: true },
  { value: 'tnn', label: '台南廠', group: '南區', description: '新廠' },
  { value: 'khh', label: '高雄廠', group: '南區' },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
  vi.useRealTimers()
})
function mountIt(props: Record<string, unknown> = {}, initial: SelectModelValue = '') {
  const model = ref<SelectModelValue>(initial)
  w = mount(
    {
      render: () =>
        h(ChptSelect, {
          options: OPTS,
          label: '廠區',
          modelValue: model.value,
          'onUpdate:modelValue': (v: SelectModelValue) => (model.value = v),
          ...props,
        }),
    },
    { attachTo: document.body },
  )
  return { model, sel: () => w!.findComponent(ChptSelect) }
}
const input = () => w!.find('input[role="combobox"]')
const list = () => w!.find('[role="listbox"]')
const opt = (v: string) => w!.find(`[data-option="${v}"]`)
const key = (k: string, extra: Record<string, unknown> = {}) => input().trigger('keydown', { key: k, ...extra })

describe('ChptSelect', () => {
  it('原生模式：沒有用到新功能時照舊是 <select>', async () => {
    const { model } = mountIt({ numberValue: true, options: [1, 2, 3], placeholder: '選' })
    expect(w!.find('select').exists()).toBe(true)
    expect(w!.find('[data-select-custom]').exists()).toBe(false)
    await w!.find('select').setValue('2')
    expect(model.value).toBe(2)
  })

  it('自訂 key、錯誤訊息', async () => {
    const { model } = mountIt(
      { filterable: true, errorText: '必填', valueKey: 'id', labelKey: 'name', disabledKey: 'off', options: [{ id: 7, name: '七號', off: false }, { id: 8, name: '八號', off: true }] },
      7,
    )
    expect(input().element.value).toBe('七號')
    expect(input().attributes('aria-invalid')).toBe('true')
    expect(w!.find('[role="alert"]').text()).toBe('必填')
    await key('ArrowDown')
    expect(w!.find('[data-option="8"]').attributes('aria-disabled')).toBe('true')
    await key('Enter')
    expect(model.value).toBe(7)
  })

  it('單選 + 搜尋：過濾、分組標題、停用選項、鍵盤', async () => {
    const { model, sel } = mountIt({ filterable: true, placeholder: '請選擇' }, 'hsc')
    expect(input().element.value).toBe('新竹廠')
    expect(list().classes()).toContain('hidden')
    await key('ArrowDown')
    expect(input().attributes('aria-expanded')).toBe('true')
    // 打開時停在目前的值
    expect(input().attributes('aria-activedescendant')).toBe(opt('hsc').attributes('id'))
    expect(w!.findAll('[data-group]').map((g) => g.text())).toEqual(['北區', '中區', '南區'])
    expect(opt('tcg').attributes('aria-disabled')).toBe('true')
    expect(opt('tnn').text()).toContain('新廠')
    // 往下跳過停用的台中廠
    await key('ArrowDown')
    expect(input().attributes('aria-activedescendant')).toBe(opt('tnn').attributes('id'))
    await key('End')
    expect(input().attributes('aria-activedescendant')).toBe(opt('khh').attributes('id'))
    await key('ArrowDown') // 循環
    expect(input().attributes('aria-activedescendant')).toBe(opt('tpe').attributes('id'))
    await key('ArrowUp')
    await key('Home')
    expect(input().attributes('aria-activedescendant')).toBe(opt('tpe').attributes('id'))
    // 搜尋：用值或文字都可以
    await input().setValue('台')
    expect(w!.findAll('[role="option"]').map((o) => o.attributes('data-option'))).toEqual(['tpe', 'tcg', 'tnn'])
    expect(w!.findAll('[data-group]').map((g) => g.text())).toEqual(['北區', '中區', '南區'])
    expect(w!.text()).toContain('3 個選項')
    await input().setValue('TNN') // 也比對值，不分大小寫
    expect(w!.findAll('[role="option"]').map((o) => o.attributes('data-option'))).toEqual(['tnn'])
    await key('Enter')
    expect(model.value).toBe('tnn')
    expect(sel().emitted('change')![0]).toEqual(['tnn'])
    expect(list().classes()).toContain('hidden')
    expect(input().element.value).toBe('台南廠')
    // 搜尋沒有結果
    await input().setValue('xyz')
    expect(w!.find('[data-empty]').text()).toBe('沒有符合的選項')
    await key('Escape')
    expect(list().classes()).toContain('hidden')
    expect(sel().emitted('visible-change')!.map((e) => e[0])).toContain(false)
  })

  it('多選：標籤、收合 +N、Backspace、上限、清除、點選項不關閉', async () => {
    const { model, sel } = mountIt({ multiple: true, clearable: true, maxTagCount: 2, maxCount: 4 }, ['tpe', 'hsc', 'khh'])
    expect(w!.findAll('[data-tag] .truncate').map((t) => t.text())).toEqual(['台北廠', '新竹廠'])
    expect(w!.find('[data-more-tags]').text()).toBe('+1')
    expect(w!.find('[data-more-tags]').attributes('title')).toBe('高雄廠')
    expect(list().attributes('aria-multiselectable')).toBe('true')
    // 點外框打開，點選項切換，不關閉
    await w!.find('[data-select-custom] > div').trigger('mousedown')
    expect(input().attributes('aria-expanded')).toBe('true')
    await opt('tnn').trigger('click')
    expect(model.value).toEqual(['tpe', 'hsc', 'khh', 'tnn'])
    expect(input().attributes('aria-expanded')).toBe('true')
    expect(opt('tnn').attributes('aria-selected')).toBe('true')
    // 到上限：不能再選
    await opt('tcg').trigger('click') // 停用的也不能選
    await key('Home')
    expect(model.value).toHaveLength(4)
    // 取消一個
    await opt('tpe').trigger('click')
    expect(model.value).toEqual(['hsc', 'khh', 'tnn'])
    // 移除標籤
    await w!.find('[data-tag="hsc"] [data-remove-tag]').trigger('click')
    expect(model.value).toEqual(['khh', 'tnn'])
    // Backspace 刪最後一個
    await key('Backspace')
    expect(model.value).toEqual(['khh'])
    // 清除
    await w!.find('[data-clear]').trigger('click')
    expect(model.value).toEqual([])
    expect(sel().emitted('clear')).toHaveLength(1)
    expect(w!.text()).toContain('已清除選取')
  })

  it('多選到上限時報讀', async () => {
    const { model } = mountIt({ multiple: true, maxCount: 1 }, ['tpe'])
    await key('Enter')
    await key('ArrowDown')
    await key('Enter')
    expect(model.value).toEqual(['tpe'])
    expect(w!.text()).toContain('最多只能選 1 個')
  })

  it('不可搜尋（只有 clearable）：空白鍵選取，輸入框唯讀', async () => {
    const { model } = mountIt({ clearable: true })
    expect(input().attributes('readonly')).toBeDefined()
    await key(' ')
    expect(input().attributes('aria-expanded')).toBe('true')
    await key(' ')
    expect(model.value).toBe('tpe')
    await key('Tab')
    expect(list().classes()).toContain('hidden')
    await w!.find('[data-clear]').trigger('click')
    expect(model.value).toBe('')
  })

  it('遠端搜尋：防抖、loading、選項換掉後仍顯示已選文字', async () => {
    vi.useFakeTimers()
    const remote = ref([{ value: 1, label: 'A-001 電阻' }])
    const model = ref<SelectModelValue>([1])
    const onSearch = vi.fn()
    w = mount({
      render: () =>
        h(ChptSelect, {
          remote: true,
          multiple: true,
          options: remote.value,
          loading: false,
          modelValue: model.value,
          'onUpdate:modelValue': (v: SelectModelValue) => (model.value = v),
          onSearch,
        }),
    })
    expect(w.find('[data-tag="1"] .truncate').text()).toBe('A-001 電阻')
    await input().setValue('B')
    await input().setValue('B-0')
    expect(onSearch).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(onSearch).toHaveBeenCalledTimes(1)
    expect(onSearch).toHaveBeenCalledWith('B-0')
    // 遠端結果回來：不在本地過濾
    remote.value = [{ value: 2, label: 'B-002 電容' }, { value: 3, label: 'C-003 電感' }]
    await nextTick()
    expect(w.findAll('[role="option"]')).toHaveLength(2)
    expect(w.find('[data-tag="1"] .truncate').text()).toBe('A-001 電阻')
    await opt('3').trigger('click')
    expect(model.value).toEqual([1, 3])
    // 搜尋字清掉了，方便找下一個
    expect(input().element.value).toBe('')
  })

  it('loading、沒有選項、停用、expose、遠端沒選項時 loading 文字', async () => {
    mountIt({ filterable: true, options: [], loading: true })
    await key('ArrowDown')
    expect(w!.find('[data-loading]').exists()).toBe(true)
    w!.unmount()
    mountIt({ filterable: true, options: [], emptyText: '尚無資料' })
    await key('ArrowDown')
    expect(w!.find('[data-empty]').text()).toBe('尚無資料')
    w!.unmount()
    const { sel } = mountIt({ multiple: true, disabled: true }, ['tpe'])
    expect(w!.find('[data-remove-tag]').exists()).toBe(false)
    await w!.find('[data-select-custom] > div').trigger('mousedown')
    expect(input().attributes('aria-expanded')).toBe('false')
    w!.unmount()
    const r = mountIt({ filterable: true })
    const api = r.sel().vm as unknown as { open: () => void; close: () => void; focus: () => void }
    api.open()
    await nextTick()
    expect(input().attributes('aria-expanded')).toBe('true')
    api.close()
    await nextTick()
    expect(input().attributes('aria-expanded')).toBe('false')
    api.focus()
    expect(document.activeElement).toBe(input().element)
    await input().trigger('blur')
    void sel
  })

  it('單選搜尋時把目前的值當提示、Alt+↓ 只打開', async () => {
    mountIt({ filterable: true }, 'khh')
    await key('ArrowDown', { altKey: true })
    expect(input().attributes('aria-expanded')).toBe('true')
    expect(input().element.value).toBe('')
    expect(input().attributes('placeholder')).toBe('高雄廠')
    await key('ArrowUp')
    expect(input().attributes('aria-activedescendant')).toBe(opt('tnn').attributes('id'))
  })

  it('英文', async () => {
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(ChptSelect, { options: [], filterable: true }) }) })
    await key('ArrowDown')
    expect(w.find('[data-empty]').text()).toBe('No options')
    expect(list().attributes('aria-label')).toBe('Options')
  })
})
