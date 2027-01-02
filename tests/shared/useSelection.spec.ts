import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { useSelection } from '@/components/library/shared/useSelection'

interface Row {
  id: string
  locked?: boolean
}
const rows = (n: number, locked: number[] = []): Row[] => Array.from({ length: n }, (_, i) => ({ id: `R${i}`, locked: locked.includes(i) }))

describe('useSelection', () => {
  it('toggle 模式：點選切換；Shift 範圍套用錨點的狀態並跳過停用項目；全選 / 半選', () => {
    const items = ref(rows(6, [3]))
    const onChange = vi.fn()
    const s = useSelection(items, { key: 'id', isSelectable: (r) => !r.locked, onChange })
    s.toggle(items.value[1])
    expect(s.selectedKeys.value).toEqual(['R1'])
    expect(s.someSelected.value).toBe(true)
    s.toggle(items.value[4], { shiftKey: true })
    expect(s.selectedKeys.value).toEqual(['R1', 'R2', 'R4'])
    // 錨點不變：再 Shift 點到 0，範圍改從 R1 到 R0
    s.toggle(items.value[0], { shiftKey: true })
    expect(s.selectedKeys.value).toEqual(['R0', 'R1', 'R2', 'R4'])
    // 錨點是取消的：範圍全部取消
    s.toggle(items.value[2])
    s.toggle(items.value[4], { shiftKey: true })
    expect(s.selectedKeys.value).toEqual(['R0', 'R1'])
    s.toggle(items.value[3])
    expect(s.isSelected('R3')).toBe(false)
    s.toggleAll()
    expect(s.allSelected.value).toBe(true)
    expect(s.count.value).toBe(5)
    s.toggleAll()
    expect(s.count.value).toBe(0)
    expect(onChange).toHaveBeenCalled()
  })

  it('toggle 模式：整段本來就都是那樣時，當成只點了這一項，按下去一定有反應', () => {
    const items = rows(5)
    const s = useSelection(items, { key: 'id' })
    s.toggle(items[0])
    s.toggle(items[3], { shiftKey: true })
    s.toggle(items[2], { shiftKey: true })
    expect(s.selectedKeys.value).toEqual(['R0', 'R1', 'R3'])
    // 它變成新的起點：接著取消到 R3
    s.toggle(items[3], { shiftKey: true })
    expect(s.selectedKeys.value).toEqual(['R0', 'R1'])
  })

  it('replace 模式（檔案總管）：點選只選一個，Ctrl / ⌘ 加選，Shift 取代範圍，Ctrl+Shift 加上範圍', () => {
    const items = rows(8)
    const s = useSelection(items, { key: (r) => r.id, clickBehavior: 'replace' })
    s.toggle(items[2])
    s.toggle(items[4])
    expect(s.selectedKeys.value).toEqual(['R4'])
    s.toggle(items[6], { metaKey: true })
    expect(s.selectedKeys.value).toEqual(['R4', 'R6'])
    s.toggle(items[7], { shiftKey: true })
    expect(s.selectedKeys.value).toEqual(['R6', 'R7'])
    s.toggle(items[0], { ctrlKey: true })
    s.toggle(items[1], { ctrlKey: true, shiftKey: true })
    expect(s.selectedKeys.value).toEqual(['R0', 'R1', 'R6', 'R7'])
    s.toggle(items[6], { ctrlKey: true })
    expect(s.selectedKeys.value).toEqual(['R0', 'R1', 'R7'])
  })

  it('單選、max、字串清單（預設 key 是項目本身）', () => {
    const single = useSelection(['A', 'B', 'C'], { multiple: false })
    single.toggle('A')
    single.toggle('B')
    expect(single.selectedKeys.value).toEqual(['B'])
    single.toggle('B')
    expect(single.count.value).toBe(0)
    single.selectAll()
    expect(single.count.value).toBe(0)

    const limited = useSelection(['A', 'B', 'C', 'D'], { max: 2 })
    limited.toggle('A')
    limited.toggle('B')
    limited.toggle('C')
    expect(limited.selectedKeys.value).toEqual(['A', 'B'])
    limited.selectAll()
    expect(limited.count.value).toBe(2)
  })

  it('handleKey：Space 切換、Shift+Space 範圍、Ctrl+A 全選、Esc 清除（有處理才 preventDefault）', () => {
    const items = rows(4)
    const s = useSelection(items, { key: 'id' })
    const key = (k: string, extra: KeyboardEventInit = {}) => new KeyboardEvent('keydown', { key: k, cancelable: true, ...extra })
    const space = key(' ')
    expect(s.handleKey(space, items[0])).toBe(true)
    expect(space.defaultPrevented).toBe(true)
    s.handleKey(key(' ', { shiftKey: true }), items[2])
    expect(s.selectedKeys.value).toEqual(['R0', 'R1', 'R2'])
    s.handleKey(key('a', { ctrlKey: true }))
    expect(s.allSelected.value).toBe(true)
    s.handleKey(key('Escape'))
    expect(s.count.value).toBe(0)
    const esc = key('Escape')
    expect(s.handleKey(esc)).toBe(false)
    expect(esc.defaultPrevented).toBe(false)
    expect(s.handleKey(key('x'), items[0])).toBe(false)
  })

  it('handleKey：列裡的輸入框打得出空白、Ctrl+A 選自己的字；列裡的按鈕按得下去', () => {
    const s = useSelection(rows(3), { key: 'id', initial: ['R0'] })
    const li = document.createElement('li')
    li.innerHTML = '<input><button type="button"></button>'
    document.body.append(li)
    const handled: boolean[] = []
    li.addEventListener('keydown', (e) => handled.push(s.handleKey(e, { id: 'R1' } as ReturnType<typeof rows>[number])))
    const press = (el: Element, k: string, extra: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra })
      el.dispatchEvent(event)
      return event.defaultPrevented
    }
    const [input, button] = li.children
    expect([press(input, ' '), press(input, 'a', { ctrlKey: true }), press(input, 'Escape'), press(button, ' ')]).toEqual([false, false, false, false])
    expect(s.selectedKeys.value).toEqual(['R0'])
    // 按鈕用不到的鍵、焦點在列上時照舊
    expect(press(button, 'a', { ctrlKey: true })).toBe(true)
    expect(s.count.value).toBe(3)
    expect(press(li, ' ')).toBe(true)
    expect(s.selectedKeys.value).toEqual(['R0', 'R2'])
    li.remove()
  })

  it('資料變了移除不存在的選取（陣列原地修改也算）；keepMissing 時保留並排在最後', async () => {
    const items = ref(rows(4))
    const s = useSelection(items, { key: 'id', initial: ['R1', 'R3'] })
    items.value.splice(1, 1)
    await nextTick()
    expect(s.selectedKeys.value).toEqual(['R3'])
    items.value = rows(2)
    await nextTick()
    expect(s.count.value).toBe(0)

    const page = ref(rows(3))
    const kept = useSelection(page, { key: 'id', keepMissing: true })
    kept.select(page.value[2])
    page.value = [{ id: 'R9' }, { id: 'R2' }]
    await nextTick()
    kept.select(page.value[0])
    page.value = [{ id: 'R9' }]
    await nextTick()
    expect(kept.selectedKeys.value).toEqual(['R9', 'R2'])
    expect(kept.selectedItems.value).toEqual([{ id: 'R9' }])
    kept.deselect({ id: 'R9' })
    kept.setSelected(['X'])
    expect(kept.selectedKeys.value).toEqual(['X'])
  })
})
