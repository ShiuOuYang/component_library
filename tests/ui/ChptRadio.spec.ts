import { afterEach, describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptRadio, { type ChptRadioItem } from '@/components/library/ui/ChptRadio.vue'

const ITEMS: ChptRadioItem[] = [
  { label: '高', value: 'high' },
  { label: '中', value: 'mid' },
  { label: '低（停用）', value: 'low', disabled: true },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
function mountIt(props: Record<string, unknown> = {}, init?: string) {
  const model = ref<string | number | boolean | undefined | null>(init)
  w = mount(
    { render: () => h(ChptRadio, { items: ITEMS, modelValue: model.value ?? undefined, 'onUpdate:modelValue': (v: string) => (model.value = v), ...props }) },
    { attachTo: document.body },
  )
  return { model }
}
const radio = () => w!.findComponent(ChptRadio)

describe('ChptRadio', () => {
  it('radiogroup、群組名稱、同一個 name、外圈有焦點樣式', () => {
    mountIt({ ariaLabel: '優先順序' }, 'high')
    const group = w!.find('[role="radiogroup"]')
    expect(group.attributes('aria-label')).toBe('優先順序')
    expect(group.attributes('aria-describedby')).toBeUndefined()
    const names = w!.findAll('input').map((i) => i.attributes('name'))
    expect(new Set(names).size).toBe(1)
    expect(w!.find('input').element.parentElement!.className).toContain('has-[:focus-visible]:ring-2')
    expect(w!.findAll('input')[2].attributes('disabled')).toBeDefined()
  })

  it('選取：v-model 與 change（帶選項）', async () => {
    const { model } = mountIt({}, 'high')
    await w!.findAll('input')[1].setValue(true)
    expect(model.value).toBe('mid')
    expect(radio().emitted('change')![0]).toEqual(['mid', ITEMS[1]])
    // 程式改值不觸發 change
    model.value = 'high'
    await w!.vm.$nextTick()
    expect(radio().emitted('change')).toHaveLength(1)
    expect((w!.findAll('input')[0].element as HTMLInputElement).checked).toBe(true)
  })

  it('錯誤：主題色、以 aria-describedby 關聯、aria-invalid', () => {
    mountIt({ errors: ['請選擇優先順序'], direction: 'col' })
    const group = w!.find('[role="radiogroup"]')
    expect(group.classes()).toContain('flex-col')
    expect(group.attributes('aria-invalid')).toBe('true')
    const err = w!.find(`#${group.attributes('aria-describedby')}`)
    expect(err.text()).toContain('請選擇優先順序')
    expect(err.find('p').classes()).toContain('text-danger')
    expect(err.html()).not.toContain('danger-400')
  })
})
