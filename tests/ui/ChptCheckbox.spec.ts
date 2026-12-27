import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptCheckbox from '@/components/library/ui/ChptCheckbox.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { ChptCheckboxItem } from '@/components/library/ui/ChptCheckbox.vue'
import { listenIn, really } from '../shared/realEvent'

const ITEMS: ChptCheckboxItem[] = [
  { label: 'SMT', value: 'smt' },
  { label: 'DIP', value: 'dip' },
  { label: '測試', value: 'test' },
  { label: '包裝（停用）', value: 'pack', disabled: true },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
function mountIt(props: Record<string, unknown> = {}, init: Array<string | number | boolean> = []) {
  const model = ref(init)
  w = mount(
    { render: () => h(ChptCheckbox, { items: ITEMS, modelValue: model.value, 'onUpdate:modelValue': (v: Array<string | number | boolean>) => (model.value = v), ...props }) },
    { attachTo: document.body },
  )
  return { model }
}
const inputs = () => w!.findAll('label:not([data-check-all]) input')
const all = () => w!.find('[data-check-all] input')
const box = (i: number) => w!.findAll('label:not([data-check-all]) > div')[i]

describe('ChptCheckbox', () => {
  it('勾選外觀用主題 token（原本的 bg-primary-500 不存在，勾選時是透明的）、尺寸用 style', async () => {
    const { model } = mountIt({ size: '6', ariaLabel: '站別' }, ['smt'])
    expect(box(0).classes()).toContain('bg-accent-solid')
    expect(box(1).classes()).toContain('bg-surface-primary')
    expect(box(0).find('svg').classes()).toContain('text-content-on-solid')
    expect(box(0).attributes('style')).toContain('width: 1.5rem')
    expect(w!.find('[role="group"]').attributes('aria-label')).toBe('站別')
    await inputs()[1].setValue(true)
    expect(model.value).toEqual(['smt', 'dip'])
    expect(w!.emitted()).toBeTruthy()
  })

  it('自訂顏色照舊可用；不合理的 size 退回 1rem', () => {
    mountIt({ bgColor: 'success-solid', size: 'x' }, ['smt'])
    expect(box(0).classes()).toEqual(expect.arrayContaining(['bg-success-solid', 'border-success-solid']))
    expect(box(0).attributes('style')).toContain('width: 1rem')
    w!.unmount()
    mountIt({ bgColor: 'success-solid', borderColor: 'success-border' }, ['smt'])
    expect(box(0).classes()).toContain('border-success-border')
  })

  it('全選：全部 / 半選 / 取消，只動沒有停用的選項', async () => {
    const { model } = mountIt({ checkAll: true }, ['pack'])
    expect(w!.find('[data-check-all]').text()).toBe('全選')
    expect(all().attributes('aria-checked')).toBe('false')
    await all().trigger('change')
    expect(model.value).toEqual(['pack', 'smt', 'dip', 'test'])
    expect(all().attributes('aria-checked')).toBe('true')
    await inputs()[0].setValue(false)
    expect(all().attributes('aria-checked')).toBe('mixed')
    expect((all().element as HTMLInputElement).indeterminate).toBe(true)
    await all().trigger('change') // 半選 → 全選
    expect(model.value).toHaveLength(4)
    await all().trigger('change') // 全選 → 全部取消（停用的保留）
    expect(model.value).toEqual(['pack'])
  })

  it('外面沒收下（例如按了取消）：勾選、半選的橫線都回到原本的樣子，再按一次還會問', async () => {
    const stop = listenIn()
    const asked = vi.fn()
    mountIt({ checkAll: true, 'onUpdate:modelValue': asked }, ['smt'])
    /** 瀏覽器先自己勾好、拿掉半選，才送 change */
    const press = async (el: HTMLInputElement) => {
      el.checked = !el.checked
      el.indeterminate = false
      await really(el, new Event('change', { bubbles: true }))
      return [el.checked, el.indeterminate]
    }
    for (let i = 1; i <= 2; i++) {
      expect(await press(all().element as HTMLInputElement)).toEqual([false, true])
      expect(asked).toHaveBeenCalledTimes(i)
    }
    expect(await press(inputs()[0].element as HTMLInputElement)).toEqual([true, false])
    expect(await press(inputs()[1].element as HTMLInputElement)).toEqual([false, false])
    expect(asked.mock.lastCall).toEqual([['smt', 'dip']])
    stop()
  })

  it('max：到上限其餘停用並提示；全選只補到上限', async () => {
    const { model } = mountIt({ max: 2, checkAll: true, checkAllLabel: '全部站別' })
    expect(w!.find('[data-check-all]').text()).toBe('全部站別')
    await all().trigger('change')
    expect(model.value).toEqual(['smt', 'dip'])
    expect(inputs()[2].attributes('disabled')).toBeDefined()
    expect(w!.find('[data-limit-hint]').text()).toBe('最多選 2 項')
    await inputs()[0].setValue(false)
    expect(inputs()[2].attributes('disabled')).toBeUndefined()
  })

  it('min：剩下限數量時已勾的不能取消；全部取消會保留 min 個', async () => {
    const { model } = mountIt({ min: 1, checkAll: true }, ['smt', 'dip', 'test'])
    await all().trigger('change')
    expect(model.value).toEqual(['smt'])
    expect(inputs()[0].attributes('disabled')).toBeDefined()
    expect(inputs()[1].attributes('disabled')).toBeUndefined()
  })

  it('沒有可切換的選項時全選停用、錯誤訊息關聯、column、不顯示 label、英文', async () => {
    mountIt({ checkAll: true, items: [{ label: 'x', value: 1, disabled: true }], errors: ['至少選一項'], direction: 'col', isLabelShow: false })
    expect(all().attributes('disabled')).toBeDefined()
    const group = w!.find('[role="group"]')
    expect(group.classes()).toContain('flex-col')
    expect(w!.find(`#${group.attributes('aria-describedby')}`).text()).toContain('至少選一項')
    expect(w!.find('[data-check-all]').text()).toBe('')
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(ChptCheckbox, { items: ITEMS, checkAll: true, max: 1, modelValue: ['smt'] }) }) })
    await nextTick()
    expect(w.find('[data-check-all]').text()).toBe('Select all')
    expect(w.find('[data-limit-hint]').text()).toBe('Up to 1 can be selected')
  })
})
