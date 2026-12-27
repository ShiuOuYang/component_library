import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref, type WritableComputedRef } from 'vue'
import { useGiveBack, useOwnValue } from '@/components/library/shared/useOwnValue'

let model: WritableComputedRef<string>
let size: WritableComputedRef<number>
const Box = defineComponent({
  props: { modelValue: { type: String, default: '' }, pageSize: { type: Number, default: 10 } },
  emits: ['update:modelValue', 'update:pageSize'],
  setup(props, { emit }) {
    model = useOwnValue<string>(() => props.modelValue, (v) => emit('update:modelValue', v))
    size = useOwnValue<number>(() => props.pageSize, (v) => emit('update:pageSize', v), 'pageSize')
    return () => h('p', `${model.value}|${size.value}`)
  },
})

let w: VueWrapper
afterEach(() => w?.unmount())

describe('useOwnValue', () => {
  it('沒綁：自己記著，照樣通知', async () => {
    w = mount(Box)
    model.value = 'A'
    await nextTick()
    expect(w.text()).toBe('A|10')
    expect(w.emitted('update:modelValue')).toEqual([['A']])
    model.value = ''
    await nextTick()
    expect(w.text()).toBe('|10')
  })

  it('有綁：聽外面的；外面不收就不變', async () => {
    const got: string[] = []
    const value = ref('1')
    w = mount({ render: () => h(Box, { modelValue: value.value, 'onUpdate:modelValue': (v: string) => (got.push(v), (value.value = v.replace(/\D/g, ''))) }) })
    model.value = '1a'
    await nextTick()
    expect([got, w.text()]).toEqual([['1a'], '1|10'])
    model.value = '12'
    await nextTick()
    expect(w.text()).toBe('12|10')
    value.value = '9'
    await nextTick()
    expect(w.text()).toBe('9|10')
  })

  it('綁了 undefined 也算有綁：外面清掉就是空的', async () => {
    const value = ref<string | undefined>('1')
    w = mount({ render: () => h(Box, { modelValue: value.value, 'onUpdate:modelValue': (v: string) => (value.value = v) }) })
    model.value = '12'
    await nextTick()
    value.value = undefined
    await nextTick()
    expect(w.text()).toBe('|10')
  })

  it('名稱寫成 kebab-case 也認得；後來才綁上就改聽外面的', async () => {
    const props = ref<Record<string, unknown>>({ 'page-size': 20 })
    w = mount({ render: () => h(Box, props.value) })
    size.value = 50
    await nextTick()
    expect(w.text()).toBe('|20')
    props.value = {}
    model.value = '自己的'
    await nextTick()
    expect(w.text()).toBe('自己的|50')
    props.value = { modelValue: '外面的' }
    await nextTick()
    expect(w.text()).toBe('外面的|50')
  })
})

describe('useGiveBack', () => {
  const back = vi.fn()
  const Field = { props: ['modelValue'], emits: ['update:modelValue'], setup: () => ({ giveBack: useGiveBack(back) }), render: () => h('i') }

  it.each([
    ['有綁、有接更新', { modelValue: 1, 'onUpdate:modelValue': () => {} }, 1],
    ['只給一開始的值', { modelValue: 1 }, 0],
    ['只接更新', { 'onUpdate:modelValue': () => {} }, 0],
  ])('%s', async (_, props, times) => {
    back.mockClear()
    w = mount(Field, { props })
    ;(w.vm as unknown as { giveBack: () => void }).giveBack()
    // 等外面傳回來之後才改
    expect(back).not.toHaveBeenCalled()
    await nextTick()
    expect(back).toHaveBeenCalledTimes(times)
  })
})
