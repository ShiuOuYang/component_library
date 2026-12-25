import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, reactive } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTable, { type CellChangeEvent, type Column, type DataRow } from '@/components/library/ui/ChptTable.vue'

/** 行內編輯：開始 / 送出 / 取消、檢查、數字與下拉、條件可編輯、焦點回到格子 */

const columns: Column[] = [
  { key: 'wo', title: '工單' },
  { key: 'qty', title: '數量', editable: true, editor: 'number', validate: (v) => (typeof v === 'number' && v < 0 ? '數量不能小於 0' : true) },
  { key: 'note', title: '備註', editable: (row) => row.status !== 'closed' },
  {
    key: 'status',
    title: '狀態',
    editable: true,
    editor: 'select',
    editOptions: [
      { label: '進行中', value: 'open' },
      { label: '已結案', value: 'closed' },
    ],
  },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})

function mountTable(props: Record<string, unknown> = {}) {
  const data = reactive<DataRow[]>([
    { id: 1, wo: 'WO-001', qty: 10, note: '', status: 'open' },
    { id: 2, wo: 'WO-002', qty: 5, note: '缺料', status: 'closed' },
  ])
  const changes: CellChangeEvent[] = []
  w = mount(ChptTable, {
    props: {
      columns,
      data,
      ...props,
      'onCell-change': (e: CellChangeEvent) => {
        changes.push(e)
        e.item[e.key] = e.value
      },
    },
    attachTo: document.body,
  })
  return { data, changes }
}
const trigger = (row: number, key: string) => w!.findAll('tbody tr.data-row')[row].findAll('td')[columns.findIndex((c) => c.key === key)].find('button.cell-edit-trigger')
const editor = () => w!.find('[data-cell-editor]')
const press = async (el: ReturnType<VueWrapper['find']>, key: string) => {
  await el.trigger('keydown', { key })
  await nextTick()
  await nextTick()
}

describe('ChptTable 行內編輯', () => {
  it('只有 editable 的欄位是按鈕；名稱包含欄名與目前值', () => {
    mountTable()
    expect(w!.findAll('tbody tr.data-row')[0].findAll('td')[0].find('button').exists()).toBe(false)
    expect(trigger(0, 'qty').attributes('aria-label')).toBe('編輯數量：10')
    // 下拉欄顯示選項的 label
    expect(trigger(0, 'status').text()).toBe('進行中')
  })

  it('編輯時原本的內容留著撐住格子（看不見、報讀不到），欄寬、列高才不會跳', async () => {
    mountTable()
    await press(trigger(1, 'status'), 'Enter')
    const kept = w!.find('.cell-editor .cell-edit-trigger')
    expect(kept.text()).toBe('已結案')
    expect(kept.classes()).toContain('invisible')
    expect(kept.attributes('aria-hidden')).toBe('true')
    // 只是一段文字，不是另一顆可以按的按鈕
    expect(kept.element.tagName).toBe('SPAN')
    await press(editor(), 'Escape')
    expect(trigger(1, 'status').classes()).not.toContain('invisible')
  })

  it('Enter 開始編輯、輸入框取得焦點；Enter 送出 cell-change，焦點回到格子', async () => {
    const { changes } = mountTable()
    await press(trigger(0, 'qty'), 'Enter')
    expect(document.activeElement).toBe(editor().element)
    expect((editor().element as HTMLInputElement).value).toBe('10')
    await editor().setValue('12')
    await press(editor(), 'Enter')
    expect(changes).toHaveLength(1)
    expect(changes[0]).toMatchObject({ key: 'qty', value: 12, oldValue: 10, index: 0 })
    expect(editor().exists()).toBe(false)
    expect(trigger(0, 'qty').text()).toBe('12')
    expect(document.activeElement).toBe(trigger(0, 'qty').element)
  })

  it('F2 與雙擊也能開始編輯；單擊（預設 dblclick 模式）不會', async () => {
    mountTable()
    await trigger(0, 'qty').trigger('click')
    expect(editor().exists()).toBe(false)
    await trigger(0, 'qty').trigger('dblclick')
    await nextTick()
    expect(editor().exists()).toBe(true)
    await press(editor(), 'Escape')
    await press(trigger(1, 'qty'), 'F2')
    expect(editor().exists()).toBe(true)
  })

  it('editTrigger="click" 時單擊就編輯', async () => {
    mountTable({ editTrigger: 'click' })
    await trigger(0, 'qty').trigger('click')
    await nextTick()
    expect(editor().exists()).toBe(true)
  })

  it('Esc 取消：不送出、恢復原值、焦點回到格子', async () => {
    const { changes } = mountTable()
    await press(trigger(0, 'qty'), 'Enter')
    await editor().setValue('99')
    await press(editor(), 'Escape')
    expect(changes).toHaveLength(0)
    expect(trigger(0, 'qty').text()).toBe('10')
    expect(document.activeElement).toBe(trigger(0, 'qty').element)
  })

  it('validate 不通過：留在編輯狀態、顯示訊息並以 aria-describedby 連到輸入框', async () => {
    const { changes } = mountTable()
    await press(trigger(0, 'qty'), 'Enter')
    await editor().setValue('-3')
    await press(editor(), 'Enter')
    expect(changes).toHaveLength(0)
    expect(editor().attributes('aria-invalid')).toBe('true')
    const err = w!.find('[role="alert"].cell-edit-error')
    expect(err.text()).toBe('數量不能小於 0')
    expect(editor().attributes('aria-describedby')).toBe(err.attributes('id'))
    await editor().setValue('3')
    await press(editor(), 'Enter')
    expect(changes[0].value).toBe(3)
  })

  it('數字欄：不是數字時提示；清空得到 null', async () => {
    const { changes } = mountTable()
    await press(trigger(0, 'qty'), 'Enter')
    const input = editor().element as HTMLInputElement
    // jsdom 的 number input 會擋掉非數字，直接改 type 模擬瀏覽器回傳的字串
    input.type = 'text'
    await editor().setValue('abc')
    await press(editor(), 'Enter')
    expect(w!.find('.cell-edit-error').text()).toBe('請輸入數字')
    await editor().setValue('')
    await press(editor(), 'Enter')
    expect(changes[0]).toMatchObject({ key: 'qty', value: null })
  })

  it('值沒變時不送出', async () => {
    const { changes } = mountTable()
    await press(trigger(0, 'qty'), 'Enter')
    await press(editor(), 'Enter')
    expect(changes).toHaveLength(0)
  })

  it('離開輸入框（blur）時送出，但不搶焦點', async () => {
    const { changes } = mountTable()
    await press(trigger(0, 'qty'), 'Enter')
    await editor().setValue('7')
    await editor().trigger('blur')
    await nextTick()
    expect(changes[0].value).toBe(7)
  })

  it('下拉欄：送出選項原本的值（不是字串）', async () => {
    const { changes } = mountTable()
    await press(trigger(0, 'status'), 'Enter')
    expect(editor().element.tagName).toBe('SELECT')
    await editor().setValue('closed')
    await press(editor(), 'Enter')
    expect(changes[0]).toMatchObject({ key: 'status', value: 'closed', oldValue: 'open' })
    expect(trigger(0, 'status').text()).toBe('已結案')
  })

  it('editable 函式：已結案的列不能改備註', () => {
    mountTable()
    expect(trigger(0, 'note').exists()).toBe(true)
    expect(trigger(1, 'note').exists()).toBe(false)
  })

  it('編輯中的按鍵不會觸發 row-click', async () => {
    const clicks: unknown[] = []
    mountTable({ 'onRow-click': (row: unknown) => clicks.push(row) })
    await press(trigger(0, 'qty'), 'Enter')
    await press(editor(), 'Enter')
    await editor().exists()
    expect(clicks).toHaveLength(0)
  })

  it('cell slot 仍用來顯示格子內容', () => {
    w = mount(ChptTable, {
      props: { columns, data: [{ id: 1, wo: 'A', qty: 4, note: '', status: 'open' }] },
      slots: { cell: `<template #cell="{ column, value }"><b v-if="column.key === 'qty'">{{ value }} pcs</b><template v-else>{{ value }}</template></template>` },
      attachTo: document.body,
    })
    expect(trigger(0, 'qty').find('b').text()).toBe('4 pcs')
  })
})
