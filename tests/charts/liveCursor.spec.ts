import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, type EffectScope } from 'vue'
import { useHoverKey, usePresent } from '@/components/library/charts/composables/usePresent'
import { useItemCursor } from '@/components/library/charts/composables/useItemCursor'
import { useLiveTooltip } from '@/components/library/charts/composables/useLiveTooltip'

let scope: EffectScope
const run = <T>(fn: () => T): T => (scope = effectScope()).run(fn)!
afterEach(() => scope.stop())

describe('usePresent：選取的名稱只算資料裡真的有的', () => {
  it('不在時當作沒有選，回來時還是選取的', () => {
    const keys = ref(['A', 'B'])
    const held = ref<string | null>('B')
    const sel = run(() => usePresent(held, () => keys.value))
    expect(sel.value).toBe('B')
    keys.value = []
    expect(sel.value).toBeNull()
    expect(held.value).toBe('B')
    keys.value = ['B', 'C']
    expect(sel.value).toBe('B')
    sel.value = null
    expect(held.value).toBeNull()
  })

  it('複選：照選取的先後，只留還在的', () => {
    const keys = ref(['A', 'B', 'C'])
    const sel = run(() => usePresent(ref(['C', 'A']), () => keys.value))
    keys.value = ['A', 'B']
    expect(sel.value).toEqual(['A'])
    keys.value = ['A', 'B', 'C']
    expect(sel.value).toEqual(['C', 'A'])
  })
})

describe('useHoverKey：滑過的不在了就放掉', () => {
  it('通知一次；資料回來時不會自己亮起來', async () => {
    const keys = ref(['A', 'B'])
    const gone = vi.fn()
    const key = run(() => useHoverKey(() => keys.value, gone))
    key.value = 'A'
    await nextTick()
    keys.value = ['B']
    await nextTick()
    expect(gone).toHaveBeenCalledTimes(1)
    keys.value = ['A', 'B']
    await nextTick()
    expect(key.value).toBeNull()
    key.value = null
    await nextTick()
    expect(gone).toHaveBeenCalledTimes(1)
  })

  it('資料裡沒有的名稱：設了也不算', async () => {
    const gone = vi.fn()
    const key = run(() => useHoverKey(() => ['A'], gone))
    key.value = 'Z'
    expect(key.value).toBeNull()
    await nextTick()
    expect(gone).toHaveBeenCalledTimes(1)
  })
})

describe('useItemCursor：照第幾個讀寫，記的是名稱', () => {
  it('順序換了跟著同一個，並通知換了位置；自己移到別的不算', async () => {
    const keys = ref(['A', 'B', 'C'])
    const [gone, moved] = [vi.fn(), vi.fn()]
    const at = run(() => useItemCursor(() => keys.value, gone, moved))
    at.value = 1
    await nextTick()
    at.value = 0
    await nextTick()
    expect(moved).not.toHaveBeenCalled()
    keys.value = ['C', 'B', 'A']
    await nextTick()
    expect(at.value).toBe(2)
    expect(moved).toHaveBeenCalledTimes(1)
    keys.value = ['C', 'B']
    await nextTick()
    expect(at.value).toBeNull()
    expect(gone).toHaveBeenCalledTimes(1)
    expect(moved).toHaveBeenCalledTimes(1)
  })

  it('超出範圍的位置：沒有指到', () => {
    const at = run(() => useItemCursor(() => ['A']))
    at.value = 5
    expect(at.value).toBeNull()
  })
})

describe('useLiveTooltip：開著的提示框換成新的內容', () => {
  function setup(value: number | null = 1) {
    const now = ref(value)
    const data = ref<{ text: string; x: number } | null>(null)
    const visible = ref(false)
    const close = vi.fn(() => (visible.value = false))
    run(() => useLiveTooltip(data, visible, () => (now.value === null ? null : { text: `v${now.value}` }), close))
    const open = async () => {
      data.value = { text: 'v1', x: 9 }
      visible.value = true
      await nextTick()
    }
    return { now, data, visible, close, open }
  }

  it('沒寫到的欄位（位置）維持原樣；那一筆不在了就收起來', async () => {
    const { now, data, visible, close, open } = setup()
    await open()
    now.value = 2
    await nextTick()
    expect(data.value).toEqual({ text: 'v2', x: 9 })
    now.value = null
    await nextTick()
    expect(close).toHaveBeenCalledTimes(1)
    expect(visible.value).toBe(false)
  })

  it('沒有開著：資料換了也不管', async () => {
    const { now, data, close, open } = setup()
    await open()
    close()
    await nextTick()
    now.value = null
    await nextTick()
    expect(close).toHaveBeenCalledTimes(1)
    expect(data.value).toEqual({ text: 'v1', x: 9 })
  })
})
