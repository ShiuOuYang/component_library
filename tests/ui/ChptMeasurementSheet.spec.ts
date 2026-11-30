import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptMeasurementSheet from '@/components/library/ui/ChptMeasurementSheet.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { MeasureChar, MeasureValues } from '@/components/library/shared/measurement'

const CHARS: MeasureChar[] = [
  { id: 'len', balloon: 1, label: '總長', nominal: 10, tolUpper: 0.05, tolLower: -0.05, unit: 'mm', method: '卡尺', charClass: 'SC' },
  { id: 'flat', balloon: 2, label: '平面度', upper: 0.05, charClass: 'CC' },
  { id: 'thk', label: '壁厚', lower: 1.8 },
  { id: 'od', label: '外徑', lower: 4, upper: 5 },
  { id: 'free', label: '參考', decimals: 1 },
  { id: 'burr', label: '毛邊', type: 'attribute' },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, initial: MeasureValues = {}, locale?: typeof enUS) {
  const model = ref<MeasureValues>(structuredClone(initial))
  const comp = () =>
    h(ChptMeasurementSheet, {
      characteristics: CHARS,
      modelValue: model.value,
      'onUpdate:modelValue': (v: MeasureValues) => (model.value = v),
      samples: 2,
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { model, inner: () => wrapper!.findComponent(ChptMeasurementSheet) }
}
const cell = (ci: number, si: number) => wrapper!.find(`[data-cell="${ci}-${si}"]`)

describe('ChptMeasurementSheet', () => {
  it('規格文字、球號、特殊特性', () => {
    mountIt({ title: 'FAI' })
    const spec = (id: string) => wrapper!.find(`[data-char="${id}"] [data-spec]`).text()
    expect(spec('len')).toBe('10.00 +0.05 / −0.05 mm')
    expect(spec('flat')).toBe('≤ 0.05')
    expect(spec('thk')).toBe('≥ 1.8')
    expect(spec('od')).toBe('4 ~ 5')
    expect(spec('free')).toBe('無規格')
    expect(spec('burr')).toBe('OK / NG')
    expect(wrapper!.find('[data-char="len"] [data-class]').attributes('title')).toBe('重要特性')
    expect(wrapper!.find('[data-char="flat"] [data-class]').text()).toBe('CC')
    expect(wrapper!.find('[data-char="len"]').text()).toContain('卡尺')
    expect(wrapper!.find('[data-verdict]').text()).toBe('未完成')
    expect(wrapper!.find('[data-progress]').text()).toBe('已量 0 / 12')
    expect(cell(0, 0).attributes('aria-label')).toBe('總長，樣品 1')
  })

  it('輸入與判定、超差標示、統計', async () => {
    const { model, inner } = mountIt()
    await cell(0, 0).setValue('10.02')
    await cell(0, 1).setValue('10.07')
    expect(model.value.len).toEqual([10.02, 10.07])
    expect(inner().emitted('change')!.at(-1)![0]).toEqual({ charId: 'len', sample: 1, value: 10.07, judgement: 'ng' })
    expect(cell(0, 1).attributes('aria-invalid')).toBe('true')
    expect(cell(0, 0).attributes('aria-invalid')).toBeUndefined()
    expect(wrapper!.find('[data-result="len"]').text()).toBe('不合格')
    expect(wrapper!.find('[data-range="len"]').text()).toContain('10.02 / 10.07')
    expect(wrapper!.find('[data-range="len"] [data-usage]').exists()).toBe(true)
    expect(wrapper!.find('[data-verdict]').text()).toBe('不合格')
    expect(wrapper!.find('[data-ng-count]').text()).toBe('1 處不合格')
    expect(wrapper!.find('[data-ng-samples]').text()).toBe('不合格樣品：#2')
    expect(wrapper!.text()).toContain('總長 樣品 2：10.07，不合格')
    await cell(1, 0).setValue('abc')
    expect(wrapper!.find('[data-result="flat"]').text()).toBe('無法判讀')
    expect(wrapper!.find('[data-invalid-count]').text()).toBe('1 處無法判讀')
    await cell(5, 0).setValue('NG')
    expect(model.value.burr).toEqual(['NG', null])
    await cell(0, 1).setValue('')
    expect(model.value.len).toEqual([10.02, null])
    expect(wrapper!.find('[data-result="len"]').text()).toBe('1 / 2')
  })

  it('Enter 依 entryOrder 跳格，量具只送 Enter 也會寫入', async () => {
    const { model } = mountIt()
    const input = cell(0, 0)
    ;(input.element as HTMLInputElement).value = '10.01'
    await input.trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(model.value.len[0]).toBe(10.01)
    expect(document.activeElement?.getAttribute('data-cell')).toBe('1-0') // 同一樣品往下
    // 最後一個項目 → 下一個樣品的第一個
    await cell(5, 0).trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-cell')).toBe('0-1')
    // 最後一格：不再移動
    ;(cell(5, 1).element as HTMLElement).focus()
    await cell(5, 1).trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-cell')).toBe('5-1')
    wrapper!.unmount()
    mountIt({ entryOrder: 'char' })
    await cell(0, 0).trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-cell')).toBe('0-1') // 同一項目往右
    await cell(0, 1).trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-cell')).toBe('1-0')
    // 不是輸入格的 Enter 不處理
    await wrapper!.find('thead th').trigger('keydown', { key: 'Enter' })
  })

  it('全部填完時送出 complete；合格', async () => {
    const full: MeasureValues = { len: [10, 10], flat: [0.01, 0.02], thk: [2, 2], od: [4.5, 4.5], free: [1, 2], burr: ['OK', null] }
    const { inner } = mountIt({}, full)
    expect(wrapper!.find('[data-verdict]').text()).toBe('未完成')
    await cell(5, 1).setValue('OK')
    expect(inner().emitted('complete')).toHaveLength(1)
    expect((inner().emitted('complete')![0][0] as { verdict: string }).verdict).toBe('pass')
    expect(wrapper!.find('[data-verdict]').text()).toBe('合格')
    expect(wrapper!.find('[data-result="burr"]').text()).toBe('合格')
  })

  it('唯讀、樣品名稱、expose、沒有項目、英文', async () => {
    const { model, inner } = mountIt({ readonly: true, sampleLabels: ['首件'] }, { len: [10.01] })
    expect(cell(0, 0).attributes('readonly')).toBeDefined()
    expect(cell(5, 0).attributes('disabled')).toBeDefined()
    expect(wrapper!.find('thead').text()).toContain('首件')
    expect(wrapper!.find('thead').text()).toContain('#2')
    expect(wrapper!.text()).not.toContain('按 Enter')
    await cell(0, 0).setValue('11')
    expect(model.value.len).toEqual([10.01])
    const api = inner().vm as unknown as { summary: () => { filled: number }; focusCell: (id: string, s: number) => void; clear: () => void }
    expect(api.summary().filled).toBe(1)
    api.focusCell('flat', 1)
    await nextTick()
    await nextTick()
    expect(document.activeElement?.getAttribute('data-cell')).toBe('1-1')
    api.focusCell('nope', 0)
    api.clear()
    await nextTick()
    expect(model.value).toEqual({})
    wrapper!.unmount()
    mountIt({ characteristics: [] })
    expect(wrapper!.text()).toContain('沒有量測項目')
    wrapper!.unmount()
    mountIt({}, { len: [10.1] }, enUS)
    expect(wrapper!.find('[data-verdict]').text()).toBe('Fail')
    expect(wrapper!.find('[data-progress]').text()).toBe('1 of 12 measured')
    expect(wrapper!.find('[data-char="od"] [data-spec]').text()).toBe('4 – 5')
  })
})
