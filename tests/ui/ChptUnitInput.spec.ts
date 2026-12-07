import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptUnitInput from '@/components/library/ui/ChptUnitInput.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import ChptFormItem from '@/components/library/ui/ChptFormItem.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})
function mountInput(props: Record<string, unknown> = {}) {
  const w = mount(ChptUnitInput, { props, attachTo: document.body })
  mounted.push(w)
  return w
}
function lastValue(w: VueWrapper, name = 'update:modelValue'): unknown {
  const all = w.emitted(name) ?? []
  return all.length ? all[all.length - 1][0] : undefined
}

describe('ChptUnitInput', () => {
  it('顯示單位換算 v-model（基準 g）；輸入時送出基準值；切換單位不改值', async () => {
    const w = mountInput({ modelValue: 1500, defaultUnit: 'kg', label: '淨重', showBase: true })
    const input = w.find('input')
    expect((input.element as HTMLInputElement).value).toBe('1.5')
    expect(w.find('[data-unit-conversion]').text()).toBe('= 1500 g')
    expect(w.find('select').attributes('aria-label')).toBe('淨重 單位')
    expect(input.attributes('aria-label')).toBe('淨重')
    await input.setValue('2.25')
    await input.trigger('blur')
    expect(lastValue(w)).toBe(2250)
    await w.setProps({ modelValue: 2250 })
    await w.find('select').setValue('g')
    expect(lastValue(w, 'update:unit')).toBe('g')
    await nextTick()
    expect((w.find('input').element as HTMLInputElement).value).toBe('2250')
    expect(w.find('[data-unit-conversion]').exists()).toBe(false)
    expect(w.emitted('update:modelValue')).toHaveLength(1)
  })

  it('溫度：v-model:unit 受控、°F 顯示；min / max 以基準單位換算後限制', async () => {
    const w = mountInput({ modelValue: 25, units: 'temperature', unit: '°F', max: 100 })
    const input = w.find('input')
    expect((input.element as HTMLInputElement).value).toBe('77')
    await input.setValue('500')
    await input.trigger('blur')
    expect(lastValue(w)).toBe(100)
    await w.setProps({ unit: 'K', modelValue: 100 })
    expect((w.find('input').element as HTMLInputElement).value).toBe('373.15')
  })

  it('沒有 precision 時顯示最多 4 位小數；沒改數字時離開欄位不會改到存的值', async () => {
    const w = mountInput({ modelValue: 2268, defaultUnit: 'lb' })
    const input = w.find('input')
    expect((input.element as HTMLInputElement).value).toBe('5.0001')
    await input.trigger('focus')
    await input.trigger('blur')
    expect(w.emitted('update:modelValue')).toBeUndefined()
  })

  it('自訂單位與 precision；清空是 null；單一單位時選單停用', async () => {
    const w = mountInput({
      modelValue: 1000,
      units: [
        { value: 'pcs', factor: 1 },
        { value: 'box', label: '箱(50)', factor: 50, precision: 1 },
      ],
      defaultUnit: 'box',
    })
    expect((w.find('input').element as HTMLInputElement).value).toBe('20.0')
    expect(w.findAll('option').map((o) => o.text())).toEqual(['pcs', '箱(50)'])
    await w.find('input').setValue('')
    await w.find('input').trigger('blur')
    expect(lastValue(w)).toBeNull()

    const single = mountInput({ units: [{ value: 'pcs', factor: 1 }] })
    expect(single.find('select').attributes('disabled')).toBeDefined()
  })

  it('在 ChptFormItem 裡用它的標籤；英文語系', () => {
    const w = mount(
      {
        render: () =>
          h(ChptConfigProvider, { locale: enUS }, () => h(ChptFormItem, { label: 'Length' }, () => h(ChptUnitInput, { modelValue: 10, units: 'length' }))),
      },
      { attachTo: document.body },
    )
    mounted.push(w)
    const input = w.find('input')
    expect(w.find('label').attributes('for')).toBe(input.attributes('id'))
    expect(w.find('select').attributes('aria-label')).toBe('Unit')
    expect((input.element as HTMLInputElement).value).toBe('10')
  })
})
