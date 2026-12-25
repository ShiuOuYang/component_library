import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, reactive } from 'vue'
import ChptNumberRange from '@/components/library/ui/ChptNumberRange.vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import ChptForm from '@/components/library/ui/ChptForm.vue'
import ChptFormItem from '@/components/library/ui/ChptFormItem.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { numberInRange } from '@/components/library/shared/numberRange'

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))

function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptNumberRange, { props, attachTo: document.body })
  mounted.push(w)
  return w
}
const inputs = (w: VueWrapper) => w.findAll('input')
async function type(w: VueWrapper, index: number, text: string) {
  const input = inputs(w)[index]
  await input.setValue(text)
  await input.trigger('blur')
}

describe('ChptNumberRange：窄欄位', () => {
  it('每一格有最小寬度，排不下就換行，不會縮到看不到數字；有 −、＋ 按鈕時再寬一點', async () => {
    const w = mountIt({ label: '重量' })
    const halves = () => [...w.find('.flex-wrap').element.querySelectorAll(':scope > .flex-1')].map((half) => [...half.classList].find((c) => c.startsWith('min-w-')))
    expect(halves()).toEqual(['min-w-16', 'min-w-16'])
    await w.setProps({ controls: true } as never)
    expect(halves()).toEqual(['min-w-[7.5rem]', 'min-w-[7.5rem]'])
    await w.setProps({ size: 'lg' } as never)
    expect(halves()).toEqual(['min-w-[9rem]', 'min-w-[9rem]'])
  })
})

describe('numberInRange', () => {
  it('null 端不設限；沒有條件一律 true', () => {
    expect(numberInRange(5, null)).toBe(true)
    expect(numberInRange(5, [null, null])).toBe(true)
    expect(numberInRange(null, [null, null])).toBe(true)
    expect(numberInRange(10, [10, null])).toBe(true)
    expect(numberInRange(9, [10, null])).toBe(false)
    expect(numberInRange(50, [null, 50])).toBe(true)
    expect(numberInRange(51, [10, 50])).toBe(false)
    expect(numberInRange(null, [10, 50])).toBe(false)
    expect(numberInRange(NaN, [10, 50])).toBe(false)
  })
})

describe('ChptInputNumber 新增的 ariaLabel / invalid', () => {
  it('ariaLabel 放在輸入框上；invalid 強制錯誤狀態', () => {
    const w = mount(ChptInputNumber, { props: { ariaLabel: '最小值', invalid: true } })
    mounted.push(w)
    expect(w.find('input').attributes('aria-label')).toBe('最小值')
    expect(w.find('input').attributes('aria-invalid')).toBe('true')
  })
})

describe('ChptNumberRange', () => {
  it('兩格各有名稱與預留文字，整組 role=group', () => {
    const w = mountIt({ label: '數量' })
    const group = w.find('[role="group"]')
    expect(group.attributes('aria-labelledby')).toBe(w.find('span[id]').attributes('id'))
    expect(w.find('span[id]').text()).toBe('數量')
    expect(inputs(w).map((i) => i.attributes('aria-label'))).toEqual(['最小值', '最大值'])
    expect(inputs(w).map((i) => i.attributes('placeholder'))).toEqual(['最小', '最大'])
    expect(w.text()).toContain('–')
  })

  it('輸入後送出 [最小, 最大]，任一邊可以是 null', async () => {
    const w = mountIt()
    await type(w, 0, '10')
    expect(w.emitted('update:modelValue')!.slice(-1)[0][0]).toEqual([10, null])
    await type(w, 1, '50')
    expect(w.emitted('update:modelValue')!.slice(-1)[0][0]).toEqual([10, 50])
    expect(w.emitted('change')!.slice(-1)[0]).toEqual([[10, 50], [10, null]])
    await type(w, 0, '')
    expect(w.emitted('update:modelValue')!.slice(-1)[0][0]).toEqual([null, 50])
  })

  it('最小 > 最大時自動對調；autoSwap=false 時保留', async () => {
    const w = mountIt({ modelValue: [10, 20] })
    await type(w, 0, '30')
    expect(w.emitted('update:modelValue')!.slice(-1)[0][0]).toEqual([20, 30])
    await nextTick()
    expect(inputs(w).map((i) => (i.element as HTMLInputElement).value)).toEqual(['20', '30'])

    const w2 = mountIt({ modelValue: [10, 20], autoSwap: false })
    await type(w2, 0, '30')
    expect(w2.emitted('update:modelValue')!.slice(-1)[0][0]).toEqual([30, 20])
  })

  it('min / max / precision / unit 傳給兩格', async () => {
    const w = mountIt({ min: 0, max: 100, precision: 1, unit: 'kg', modelValue: [1, 2] })
    expect(inputs(w).map((i) => (i.element as HTMLInputElement).value)).toEqual(['1.0', '2.0'])
    expect(w.text()).toContain('kg')
    await type(w, 1, '500')
    expect(w.emitted('update:modelValue')!.slice(-1)[0][0]).toEqual([1, 100])
  })

  it('受控 v-model 更新時同步顯示', async () => {
    const w = mountIt({ modelValue: [1, 2] })
    await w.setProps({ modelValue: [5, null] })
    expect(inputs(w).map((i) => (i.element as HTMLInputElement).value)).toEqual(['5', ''])
  })

  it('errorText：兩格都紅框、整組 describedby 指向錯誤訊息', () => {
    const w = mountIt({ errorText: '請輸入範圍' })
    const err = w.find('[role="alert"]')
    expect(err.text()).toBe('請輸入範圍')
    expect(w.find('[role="group"]').attributes('aria-describedby')).toBe(err.attributes('id'))
    expect(inputs(w).map((i) => i.attributes('aria-invalid'))).toEqual(['true', 'true'])
  })

  it('放在 ChptFormItem 裡：點標籤聚焦最小值、整組以標籤命名、驗證失敗兩格紅框', async () => {
    const model = reactive({ qty: [null, null] as [number | null, number | null] })
    const w = mount(
      {
        setup: () => () =>
          h(ChptForm, { model, rules: { qty: [{ validator: (v: unknown) => ((v as [number | null, number | null])[0] === null ? '請輸入最小值' : true) }] } }, () =>
            h(ChptFormItem, { prop: 'qty', label: '數量' }, () => h(ChptNumberRange, { modelValue: model.qty, 'onUpdate:modelValue': (v: [number | null, number | null]) => (model.qty = v) })),
          ),
      },
      { attachTo: document.body },
    )
    mounted.push(w)
    const label = w.find('label')
    const [start, end] = w.findAll('input')
    expect(label.attributes('for')).toBe(start.attributes('id'))
    expect(end.attributes('id')).not.toBe(start.attributes('id'))
    const group = w.find('[role="group"][data-number-range]')
    const labelledBy = group.attributes('aria-labelledby')
    expect(labelledBy).toBeTruthy()
    expect(document.getElementById(labelledBy!)?.textContent).toContain('數量')

    const form = w.findComponent(ChptForm).vm as unknown as { validate: () => Promise<boolean> }
    await form.validate().catch(() => false)
    await nextTick()
    expect(w.findAll('input').map((i) => i.attributes('aria-invalid'))).toEqual(['true', 'true'])
  })

  it('焦點在兩格之間移動不算 blur，離開整組才送', async () => {
    const w = mountIt()
    const [a, b] = inputs(w)
    await a.trigger('blur', { relatedTarget: b.element })
    expect(w.emitted('blur')).toBeUndefined()
    await b.trigger('blur', { relatedTarget: document.body })
    expect(w.emitted('blur')).toHaveLength(1)
  })

  it('英文語系', () => {
    const w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptNumberRange) } })
    mounted.push(w)
    expect(w.findAll('input').map((i) => i.attributes('aria-label'))).toEqual(['Minimum', 'Maximum'])
    expect(w.findAll('input').map((i) => i.attributes('placeholder'))).toEqual(['Min', 'Max'])
  })
})
