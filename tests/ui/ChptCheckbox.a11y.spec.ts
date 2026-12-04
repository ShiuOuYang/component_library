import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptCheckbox from '@/components/library/ui/ChptCheckbox.vue'
import ChptRadio from '@/components/library/ui/ChptRadio.vue'

/** 單一根節點（使用端屬性掛得上）、錯誤與上限提示的關聯、change 事件 */

const ITEMS = [
  { label: 'SMT', value: 'smt' },
  { label: 'DIP', value: 'dip' },
  { label: '測試', value: 'test' },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
  vi.restoreAllMocks()
})

describe('ChptCheckbox', () => {
  it('使用端的 class / data-* 掛在根節點上，不再印出「Extraneous non-props attributes」警告', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    w = mount(ChptCheckbox, { props: { items: ITEMS, errors: ['必填'] }, attrs: { class: 'mt-2', 'data-test': 'cb' } })
    expect(w.classes()).toContain('mt-2')
    expect(w.attributes('data-test')).toBe('cb')
    expect(w.find('[role="group"]').exists()).toBe(true)
    expect(warn.mock.calls.some((c) => String(c[0]).includes('Extraneous'))).toBe(false)
  })

  it('有錯誤時每個核取方塊 aria-invalid；上限提示與錯誤都關聯到群組', async () => {
    const model = ref<string[]>(['smt'])
    w = mount({ render: () => h(ChptCheckbox, { items: ITEMS, max: 2, errors: ['最多兩項'], modelValue: model.value, 'onUpdate:modelValue': (v: string[]) => (model.value = v) }) })
    const inputs = () => w!.findAll('input[type="checkbox"]')
    expect(inputs().every((i) => i.attributes('aria-invalid') === 'true')).toBe(true)
    const group = w.find('[role="group"]')
    const hint = w.find('[data-limit-hint]')
    expect(hint.attributes('aria-live')).toBe('polite')
    // 還沒到上限：只關聯錯誤
    expect(group.attributes('aria-describedby')!.split(' ')).toEqual([w.find('.text-danger').element.parentElement!.id])

    await inputs()[1].setValue(true)
    await nextTick()
    expect(hint.text()).toContain('2')
    expect(w.find('[role="group"]').attributes('aria-describedby')!.split(' ')).toContain(hint.attributes('id'))
  })

  it('沒有錯誤時不設 aria-invalid、aria-describedby', () => {
    w = mount(ChptCheckbox, { props: { items: ITEMS } })
    expect(w.find('input').attributes('aria-invalid')).toBeUndefined()
    expect(w.find('[role="group"]').attributes('aria-describedby')).toBeUndefined()
  })

  it('change(value, item)：勾選 / 取消送出之後的值；全選送出 item = null', async () => {
    const model = ref<string[]>(['smt'])
    const onChange = vi.fn()
    w = mount({ render: () => h(ChptCheckbox, { items: ITEMS, checkAll: true, modelValue: model.value, onChange, 'onUpdate:modelValue': (v: string[]) => (model.value = v) }) })
    const items = () => w!.findAll('label:not([data-check-all]) input')
    await items()[2].setValue(true)
    expect(onChange).toHaveBeenLastCalledWith(['smt', 'test'], ITEMS[2])
    await items()[0].setValue(false)
    expect(onChange).toHaveBeenLastCalledWith(['test'], ITEMS[0])
    await w.find('[data-check-all] input').setValue(true)
    expect(onChange).toHaveBeenLastCalledWith(['smt', 'dip', 'test'], null)
  })
})

describe('ChptRadio', () => {
  it('使用端的 class 掛在根節點上；錯誤訊息仍在群組之後', () => {
    w = mount(ChptRadio, { props: { items: ITEMS, errors: ['必選'] }, attrs: { class: 'mt-2' } })
    expect(w.classes()).toContain('mt-2')
    const group = w.find('[role="radiogroup"]')
    expect(w.find(`#${group.attributes('aria-describedby')}`).text()).toContain('必選')
  })
})
