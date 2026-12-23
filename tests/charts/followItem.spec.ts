import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, watch, type PropType } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { useFollowItem, useFollowKeys, useItemMoves } from '@/components/library/charts/composables/useFollowItem'
import { rowMark } from '@/components/library/charts/utils/trackItems'

interface Item {
  key?: string
  label: string
  v?: number
}
const items = (...labels: string[]): Item[] => labels.map((label) => ({ label }))

/** 用「第幾筆」與 key 記住選取、縮放、滑過的一張小圖 */
const Host = defineComponent({
  props: {
    data: { type: Array as PropType<Item[]>, required: true },
    selected: { type: Number as PropType<number | null>, default: null },
    many: { type: Array as PropType<number[]>, default: () => [] },
    keys: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['update:selected', 'update:many', 'update:keys', 'hover', 'moves'],
  setup(props, { emit, expose }) {
    const same = { items: () => props.data, id: (d: Item) => d.label, mark: rowMark }
    const selected = ref(props.selected)
    watch(() => props.selected, (v) => (selected.value = v))
    const many = ref([...props.many])
    watch(() => props.many, (v) => (many.value = [...v]))
    const keys = ref<ReadonlySet<string>>(new Set(props.keys))
    const hover = ref<number | null>(null)
    useFollowItem({ ...same, state: selected, model: { name: 'selected', given: () => props.selected }, moved: (i) => emit('update:selected', i) })
    useFollowItem({ ...same, state: many, model: { name: 'many', given: () => props.many }, moved: (list) => emit('update:many', [...list]) })
    useFollowItem({ ...same, state: hover, brief: true, moved: (i) => emit('hover', i) })
    useFollowKeys({ items: () => props.data, selected: keys, model: { name: 'keys', given: () => props.keys }, moved: (list) => emit('update:keys', list) })
    useItemMoves({ ...same, current: () => many.value, moved: (move, before, after) => emit('moves', before.length, after.length, move([0])) })
    expose({ selected, many, keys, hover })
    return () => h('i')
  },
})

let w: VueWrapper | null = null
afterEach(() => w?.unmount())
/** listen：外面有接 update:xxx（v-model） */
function mountIt(props: Record<string, unknown>, listen = true) {
  const model = listen ? { 'onUpdate:selected': () => {}, 'onUpdate:many': () => {}, 'onUpdate:keys': () => {} } : {}
  w = mount(Host, { props: { data: items('A', 'B', 'C', 'D'), ...props, ...model } })
  const vm = w.vm as unknown as { selected: number | null; many: number[]; keys: Set<string>; hover: number | null }
  return { vm, sent: (name: string) => w!.emitted(name), set: (p: Record<string, unknown>) => w!.setProps(p) }
}

describe('useFollowItem：選取記的是第幾筆，資料更新後跟著同一筆', () => {
  it('往前推、換順序：換成新的位置並通知；位置沒變不通知', async () => {
    const { vm, sent, set } = mountIt({ selected: 2 })
    await set({ data: items('A', 'B', 'C', 'D') })
    expect(sent('update:selected')).toBeUndefined()
    await set({ data: items('B', 'C', 'D', 'E') })
    expect(vm.selected).toBe(1)
    expect(sent('update:selected')).toEqual([[1]])
  })

  it('不在了：取消並通知一次', async () => {
    const { vm, sent, set } = mountIt({ selected: 0 })
    await set({ data: items('B', 'C') })
    expect(vm.selected).toBeNull()
    await set({ data: items('C') })
    expect(sent('update:selected')).toEqual([[null]])
  })

  it('先清空再填回來：和清空前的比，清空的那一下不通知', async () => {
    const { vm, sent, set } = mountIt({ selected: 2 })
    await set({ data: [] })
    expect(vm.selected).toBe(2)
    expect(sent('update:selected')).toBeUndefined()
    await set({ data: items('C', 'A') })
    expect(vm.selected).toBe(0)
    expect(sent('update:selected')).toEqual([[0]])
  })

  it('外面同時給了新的值：以外面的為準', async () => {
    const { vm, sent, set } = mountIt({ selected: 2 })
    await set({ data: items('C', 'A', 'B'), selected: 1 })
    expect(vm.selected).toBe(1)
    expect(sent('update:selected')).toBeUndefined()
  })

  it('只給 :selected、沒有要收新的值：照它給的位置；使用者自己點的還是跟著走', async () => {
    const { vm, sent, set } = mountIt({ selected: 3 }, false)
    await set({ data: items('B', 'C', 'D', 'E') })
    expect(vm.selected).toBe(3)
    expect(sent('update:selected')).toBeUndefined()
    vm.selected = 0
    await nextTick()
    await set({ data: items('A', 'B', 'C') })
    expect(vm.selected).toBe(1)
  })

  it('外層元件自己會跟著走（監聽的函式標了 owner）：也照它給的位置', async () => {
    w = mount(Host, { props: { data: items('A', 'B'), selected: 0, 'onUpdate:selected': Object.assign(() => {}, { owner: true }) } })
    await w.setProps({ data: items('B', 'A') })
    expect((w.vm as unknown as { selected: number }).selected).toBe(0)
  })

  it('複選：不在的從清單拿掉，其餘換成新的位置', async () => {
    const { vm, sent, set } = mountIt({ many: [0, 3, 1] })
    await set({ data: items('D', 'B', 'C') })
    expect(vm.many).toEqual([0, 1])
    expect(sent('update:many')).toEqual([[[0, 1]]])
  })

  it('brief：滑過的一清空就放掉，填回來也不會自己亮起來', async () => {
    const { vm, sent, set } = mountIt({})
    vm.hover = 1
    await nextTick()
    await set({ data: [] })
    expect(vm.hover).toBeNull()
    await set({ data: items('A', 'B') })
    expect(vm.hover).toBeNull()
    expect(sent('hover')).toEqual([[null]])
  })

  it('沒有記住東西時不用比對；之後選了也從當時的資料開始比', async () => {
    const { vm, sent, set } = mountIt({})
    await set({ data: items('X', 'Y') })
    expect(sent('moves')).toBeUndefined()
    vm.selected = 0
    await nextTick()
    await set({ data: items('Y', 'X') })
    expect(vm.selected).toBe(1)
  })

  it('useItemMoves：給更新前後的資料', async () => {
    const { sent, set } = mountIt({ many: [1] })
    await set({ data: items('X', 'A', 'B', 'C', 'D') })
    expect(sent('moves')).toEqual([[4, 5, [1]]])
  })
})

describe('useFollowKeys：選取記的是 key，沒給 key 的用位置代替', () => {
  it('沒給 key 的跟著同名的那一項；自己有 key 的不動', async () => {
    const { vm, sent, set } = mountIt({ data: [{ label: 'A' }, { label: 'B' }, { key: 'k', label: 'C' }], keys: ['0', 'k'] })
    await set({ data: [{ label: 'B' }, { key: 'k', label: 'C' }, { label: 'A', v: 2 }] })
    expect([...vm.keys]).toEqual(['2', 'k'])
    expect(sent('update:keys')).toEqual([[['2', 'k']]])
    await set({ data: [{ label: 'B' }, { key: 'k', label: 'C' }] })
    expect([...vm.keys]).toEqual(['k'])
  })
})
