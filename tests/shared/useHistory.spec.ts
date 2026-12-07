import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useHistory, type UseHistoryOptions } from '@/components/library/shared/useHistory'
import { useHotkeyList } from '@/components/library/shared/useHotkey'

const scopes: ReturnType<typeof effectScope>[] = []
function run<T>(initial: T, options?: UseHistoryOptions<T>) {
  const scope = effectScope()
  scopes.push(scope)
  const source = ref(initial) as { value: T }
  const h = scope.run(() => useHistory(source as never, options))! as ReturnType<typeof useHistory<T>>
  return { source, ...h }
}
afterEach(() => {
  scopes.splice(0).forEach((s) => s.stop())
  vi.useRealTimers()
  document.body.innerHTML = ''
})
const press = (key: string, opts: KeyboardEventInit = {}, target: EventTarget = window) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true, ...opts }))

describe('useHistory', () => {
  it('每次變更記一步；復原、重做；到頭就回傳 false', async () => {
    const h = run(1)
    h.source.value = 2
    await nextTick()
    h.source.value = 3
    await nextTick()
    expect(h.history.value.map((e) => e.snapshot)).toEqual([1, 2, 3])
    expect(h.canUndo.value).toBe(true)
    expect(h.canRedo.value).toBe(false)
    expect(h.undo()).toBe(true)
    expect(h.source.value).toBe(2)
    expect(h.undo()).toBe(true)
    expect(h.source.value).toBe(1)
    expect(h.undo()).toBe(false)
    expect(h.redo()).toBe(true)
    expect(h.source.value).toBe(2)
    await nextTick()
    // 復原 / 重做套用的值不會被記成新的一步
    expect(h.history.value).toHaveLength(3)
    expect(h.canRedo.value).toBe(true)
  })

  it('物件內部變更也記；快照是複本，之後改不到歷史；內容沒變不記', async () => {
    const h = run({ items: ['A'] })
    h.source.value.items.push('B')
    await nextTick()
    expect(h.history.value).toHaveLength(2)
    h.source.value.items.pop()
    h.source.value.items.push('B') // 改了又改回來
    await nextTick()
    expect(h.history.value).toHaveLength(2)
    h.undo()
    expect(h.source.value.items).toEqual(['A'])
    h.source.value.items.push('X')
    expect(h.history.value[0].snapshot.items).toEqual(['A'])
  })

  it('復原後再改：丟掉重做紀錄', async () => {
    const h = run('a')
    h.source.value = 'b'
    await nextTick()
    h.source.value = 'c'
    await nextTick()
    h.undo()
    h.source.value = 'd'
    await nextTick()
    expect(h.history.value.map((e) => e.snapshot)).toEqual(['a', 'b', 'd'])
    expect(h.canRedo.value).toBe(false)
  })

  it('改了馬上按復原（還沒記錄）也正確：先記下這次變更再復原它', () => {
    const h = run(1)
    h.source.value = 2
    h.undo()
    expect(h.source.value).toBe(1)
    expect(h.redo()).toBe(true)
    expect(h.source.value).toBe(2)
  })

  it('batch：多個變更算一步並帶名稱；undoLabel / redoLabel', async () => {
    const h = run({ items: [1, 2, 3, 4] })
    h.batch(() => {
      h.source.value.items.splice(0, 2)
      h.source.value.items.push(9)
    }, '刪除 2 筆')
    await nextTick()
    expect(h.history.value).toHaveLength(2)
    expect(h.undoLabel.value).toBe('刪除 2 筆')
    h.undo()
    expect(h.source.value.items).toEqual([1, 2, 3, 4])
    expect(h.undoLabel.value).toBeUndefined()
    expect(h.redoLabel.value).toBe('刪除 2 筆')
  })

  it('debounce：連續變更停下來才記成一步', async () => {
    vi.useFakeTimers()
    const h = run('', { debounce: 400 })
    for (const s of ['S', 'SM', 'SMT']) {
      h.source.value = s
      await nextTick()
      vi.advanceTimersByTime(100)
    }
    expect(h.history.value).toHaveLength(1)
    vi.advanceTimersByTime(400)
    expect(h.history.value.map((e) => e.snapshot)).toEqual(['', 'SMT'])
  })

  it('capacity：超過就丟掉最舊的', async () => {
    const h = run(0, { capacity: 3 })
    for (let i = 1; i <= 5; i++) {
      h.source.value = i
      await nextTick()
    }
    expect(h.history.value.map((e) => e.snapshot)).toEqual([2, 3, 4, 5])
    h.undo()
    h.undo()
    h.undo()
    expect(h.undo()).toBe(false)
    expect(h.source.value).toBe(2)
  })

  it('manual：只在 commit() 時記；clear 以目前狀態為新起點', async () => {
    const h = run(1, { manual: true })
    h.source.value = 2
    await nextTick()
    expect(h.history.value).toHaveLength(1)
    expect(h.commit('改成 2')).toBe(true)
    expect(h.commit()).toBe(false)
    h.clear()
    expect(h.history.value).toHaveLength(1)
    expect(h.canUndo.value).toBe(false)
  })

  it('pause / resume：暫停期間的變更（重新載入）變成新起點，不能復原回去', async () => {
    const h = run('a')
    h.source.value = 'b'
    await nextTick()
    h.pause()
    h.source.value = 'server'
    await nextTick()
    h.resume()
    expect(h.canUndo.value).toBe(false)
    expect(h.history.value[0].snapshot).toBe('server')
  })

  it('hotkeys：Ctrl+Z 復原、Ctrl+Shift+Z / Ctrl+Y 重做；輸入框裡交給瀏覽器；登記到快捷鍵說明', async () => {
    const h = run(1, { hotkeys: true })
    h.source.value = 2
    await nextTick()
    press('z')
    expect(h.source.value).toBe(1)
    press('Z', { shiftKey: true })
    expect(h.source.value).toBe(2)
    press('z')
    press('y')
    expect(h.source.value).toBe(2)
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    press('z', {}, input)
    expect(h.source.value).toBe(2)
    const list = useHotkeyList()
    expect(list.value.map((e) => e.description)).toEqual(expect.arrayContaining(['復原', '重做']))
    expect(list.value.find((e) => e.description === '復原')?.group).toBe('編輯')
    h.stop()
    press('z')
    expect(h.source.value).toBe(2)
  })
})
