import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import ChptColumnSettings from '@/components/library/ui/ChptColumnSettings.vue'
import ChptTable from '@/components/library/ui/ChptTable.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { applyColumnSettings, type ColumnSettingsState } from '@/components/library/shared/columnSettings'

const mounted: VueWrapper[] = []
beforeEach(() => localStorage.clear())
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  localStorage.clear()
})

const columns = [
  { key: 'wo', label: '工單', locked: true },
  { key: 'line', label: '產線' },
  { key: 'qty', label: '數量' },
  { key: 'note', label: '備註', hidden: true },
]

function mountInline(props: Record<string, unknown> = {}) {
  const w = mount(ChptColumnSettings, { props: { columns, inline: true, ...props }, attachTo: document.body })
  mounted.push(w)
  return w
}
const lastState = (w: VueWrapper) => w.emitted('update:modelValue')!.at(-1)![0] as ColumnSettingsState
const box = (w: VueWrapper, key: string) => w.find(`[data-column-visible="${key}"]`)
const rowKeys = (w: VueWrapper) => w.findAll('[data-column-row]').map((r) => r.attributes('data-column-row'))

describe('ChptColumnSettings', () => {
  it('沒給 v-model 時先送出預設值；勾選切換顯示；鎖定欄不能取消', async () => {
    const w = mountInline()
    expect(lastState(w)).toEqual({ order: ['wo', 'line', 'qty', 'note'], hidden: ['note'], fixed: {} })
    expect(w.find('[data-column-settings-summary]').text()).toBe('顯示 3 / 4 欄')
    expect((box(w, 'wo').element as HTMLInputElement).disabled).toBe(true)
    expect((box(w, 'note').element as HTMLInputElement).checked).toBe(false)
    await box(w, 'note').trigger('change')
    await box(w, 'line').trigger('change')
    expect(lastState(w).hidden).toEqual(['line'])
    expect(w.emitted('change')).toHaveLength(2)
    expect(w.find('[data-column-settings-summary]').text()).toBe('顯示 3 / 4 欄')
  })

  it('至少留 minVisible 欄：最後一欄的勾選框停用', async () => {
    const w = mountInline({ minVisible: 2, modelValue: { order: ['wo', 'line', 'qty', 'note'], hidden: ['qty', 'note'], fixed: {} } })
    expect((box(w, 'line').element as HTMLInputElement).disabled).toBe(true)
    await box(w, 'line').trigger('change')
    expect(w.emitted('change')).toBeUndefined()
    expect((box(w, 'line').element as HTMLInputElement).checked).toBe(true)
  })

  it('鍵盤排序：聚焦把手、空白鍵拿起、方向鍵移動、空白鍵放下', async () => {
    const w = mountInline()
    const grip = w.find('[data-grip="qty"]')
    await grip.trigger('keydown', { key: ' ' })
    await grip.trigger('keydown', { key: 'ArrowUp' })
    await w.find('[data-grip="qty"]').trigger('keydown', { key: ' ' })
    await nextTick()
    expect(lastState(w).order).toEqual(['wo', 'qty', 'line', 'note'])
    expect(rowKeys(w)).toEqual(['wo', 'qty', 'line', 'note'])
    // 鎖定的欄不能拖
    expect(w.find('[data-grip="wo"]').attributes('aria-disabled')).toBe('true')
  })

  it('pinnable：固定在左 / 右，面板順序跟著變；再按一次取消', async () => {
    const w = mountInline({ pinnable: true })
    const pin = (key: string, side: string) => w.find(`[data-column-row="${key}"] [data-column-pin="${side}"]`)
    expect(pin('qty', 'start').attributes('aria-label')).toBe('固定在左側：數量')
    await pin('qty', 'start').trigger('click')
    await pin('line', 'end').trigger('click')
    expect(lastState(w).fixed).toEqual({ qty: 'start', line: 'end' })
    expect(rowKeys(w)).toEqual(['qty', 'wo', 'note', 'line'])
    expect(pin('qty', 'start').attributes('aria-pressed')).toBe('true')
    await pin('qty', 'start').trigger('click')
    expect(lastState(w).fixed.qty).toBeNull()
    expect(pin('qty', 'start').attributes('aria-pressed')).toBe('false')
  })

  it('固定後那一列搬到別的位置，焦點仍留在同一顆按鈕上', async () => {
    const w = mountInline({ pinnable: true })
    const btn = () => w.find('[data-column-row="line"] [data-column-pin="end"]').element as HTMLElement
    btn().focus()
    await w.find('[data-column-row="line"] [data-column-pin="end"]').trigger('click')
    await nextTick()
    await nextTick()
    expect(rowKeys(w).at(-1)).toBe('line')
    expect(document.activeElement).toBe(btn())
  })

  it('重設：回到預設、送出 reset 並報讀；已是預設時重設鈕停用', async () => {
    const w = mountInline({ pinnable: true })
    const reset = () => w.find('[data-column-settings-reset]')
    expect(reset().attributes('disabled')).toBeDefined()
    await box(w, 'line').trigger('change')
    await w.find('[data-column-row="qty"] [data-column-pin="end"]').trigger('click')
    expect(reset().attributes('disabled')).toBeUndefined()
    await reset().trigger('click')
    await nextTick()
    expect(lastState(w)).toEqual({ order: ['wo', 'line', 'qty', 'note'], hidden: ['note'], fixed: {} })
    expect(w.emitted('reset')).toHaveLength(1)
    expect(w.find('[data-column-settings-live]').text()).toBe('已還原預設欄位')
  })

  it('persistKey：存進 localStorage，重新掛載後還原；壞資料當預設', async () => {
    let w = mountInline({ persistKey: 'wo' })
    await box(w, 'qty').trigger('change')
    expect(JSON.parse(localStorage.getItem('chpt-columns:wo')!).hidden).toEqual(['note', 'qty'])
    w.unmount()
    mounted.length = 0
    w = mountInline({ persistKey: 'wo' })
    expect(lastState(w).hidden).toEqual(['note', 'qty'])
    // 外部給的值優先
    const w2 = mountInline({ persistKey: 'wo', modelValue: { order: ['wo', 'line', 'qty', 'note'], hidden: [], fixed: {} } })
    expect(w2.emitted('update:modelValue')).toBeUndefined()
    expect((box(w2, 'qty').element as HTMLInputElement).checked).toBe(true)
    localStorage.setItem('chpt-columns:bad', '{oops')
    const w3 = mountInline({ persistKey: 'bad' })
    expect(lastState(w3).hidden).toEqual(['note'])
  })

  it('按鈕模式：顯示「欄位 3/4」，點開是設定面板；搭配 applyColumnSettings 改變表格欄位', async () => {
    const Host = defineComponent({
      setup() {
        const settings = ref<ColumnSettingsState | null>(null)
        const tableColumns = [
          { key: 'wo', title: '工單' },
          { key: 'line', title: '產線' },
          { key: 'qty', title: '數量' },
          { key: 'note', title: '備註' },
        ]
        return () =>
          h('div', [
            h(ChptColumnSettings, { columns, modelValue: settings.value, 'onUpdate:modelValue': (v: ColumnSettingsState) => (settings.value = v) }),
            h(ChptTable, { columns: applyColumnSettings(tableColumns, settings.value), data: [{ id: 1, wo: 'WO-1', line: 'SMT', qty: 5, note: '' }] }),
          ])
      },
    })
    const w = mount(Host, { attachTo: document.body })
    mounted.push(w)
    await nextTick()
    const th = () => w.findAll('thead th[data-leaf]').map((x) => x.text())
    expect(th()).toEqual(['工單', '產線', '數量'])
    const trigger = w.find('[data-column-settings-trigger]')
    expect(trigger.text()).toContain('欄位')
    expect(trigger.find('[data-column-settings-count]').text()).toBe('3/4')
    await trigger.trigger('click')
    await nextTick()
    const qty = document.querySelector<HTMLInputElement>('[data-column-visible="qty"]')!
    qty.dispatchEvent(new Event('change'))
    await nextTick()
    await nextTick()
    expect(th()).toEqual(['工單', '產線'])
  })

  it('新增欄位時補進設定並送出', async () => {
    const w = mountInline({ modelValue: { order: ['line', 'wo', 'qty', 'note'], hidden: [], fixed: {} } })
    await w.setProps({ columns: [...columns.slice(0, 2), { key: 'spec', label: '規格' }, ...columns.slice(2)] })
    expect(lastState(w).order).toEqual(['line', 'spec', 'wo', 'qty', 'note'])
  })

  it('英文語系', () => {
    const w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptColumnSettings, { columns, inline: true, pinnable: true }) } })
    mounted.push(w)
    expect(w.find('[data-column-settings-summary]').text()).toBe('3 of 4 shown')
    expect(w.find('[data-column-settings-reset]').text()).toBe('Reset')
    expect(w.find('[data-column-row="line"] [data-column-pin="end"]').attributes('aria-label')).toBe('Pin 產線 to the right')
  })
})
