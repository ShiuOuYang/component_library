import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import ChptCheckCard, { type CheckCardValue } from '@/components/library/ui/ChptCheckCard.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import ChptFormItem from '@/components/library/ui/ChptFormItem.vue'
import { enUS } from '@/components/library/shared/locale'

const options = [
  { value: 'std', title: '標準', description: '一般產線，每日結算', icon: 'factory' },
  { value: 'pro', title: '進階', description: '即時看板與警報', tag: '推薦' },
  { value: 'ent', title: '企業', description: '多廠區整合' },
  { value: 'old', title: '舊版', disabled: true },
]

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
})

function mountIt(props: Record<string, unknown> = {}, initial: CheckCardValue = null) {
  const value = ref<CheckCardValue>(initial)
  const changes: CheckCardValue[] = []
  const Host = defineComponent({
    setup: () => () =>
      h(ChptCheckCard, {
        options,
        label: '方案',
        ...props,
        modelValue: value.value,
        'onUpdate:modelValue': (v: CheckCardValue) => (value.value = v),
        onChange: (v: CheckCardValue) => changes.push(v),
      }),
  })
  const w = mount(Host, { attachTo: document.body })
  mounted.push(w)
  const inputs = () => w.findAll<HTMLInputElement>('input')
  const cards = () => w.findAll('[data-check-card-option]')
  return { w, value, changes, inputs, cards }
}

describe('ChptCheckCard', () => {
  it('單選：fieldset + legend，每張卡片是同名的原生 radio', () => {
    const { w, inputs } = mountIt()
    expect(w.find('fieldset').exists()).toBe(true)
    expect(w.find('legend').text()).toBe('方案')
    expect(inputs()).toHaveLength(4)
    expect(inputs().every((i) => i.attributes('type') === 'radio')).toBe(true)
    expect(new Set(inputs().map((i) => i.attributes('name'))).size).toBe(1)
  })

  it('名稱是標題，標籤與說明以 aria-describedby 補充', () => {
    const { w, inputs } = mountIt()
    const pro = inputs()[1]
    expect(w.find(`#${pro.attributes('aria-labelledby')}`).text()).toBe('進階')
    const desc = pro.attributes('aria-describedby')!.split(' ').map((id) => w.find(`#${id}`).text())
    expect(desc).toEqual(['推薦', '即時看板與警報'])
    expect(inputs()[3].attributes('aria-describedby')).toBeUndefined()
  })

  it('點卡片選取（label 包著 input）；送 update 與 change；勾選樣式與 data-checked', async () => {
    const { value, changes, inputs, cards } = mountIt()
    await inputs()[1].setValue(true)
    expect(value.value).toBe('pro')
    expect(changes).toEqual(['pro'])
    expect(inputs()[1].element.checked).toBe(true)
    expect(cards()[1].attributes('data-checked')).toBeDefined()
    expect(cards()[1].classes()).toContain('border-accent')
    expect(cards()[0].attributes('data-checked')).toBeUndefined()
  })

  it('停用的選項不能選、外觀變淡', async () => {
    const { value, inputs, cards } = mountIt()
    expect(inputs()[3].attributes('disabled')).toBeDefined()
    expect(cards()[3].classes()).toContain('cursor-not-allowed')
    await inputs()[3].trigger('change')
    expect(value.value).toBeNull()
  })

  it('多選：checkbox，取消勾選；結果照選項順序排', async () => {
    const { value, inputs } = mountIt({ multiple: true }, [])
    expect(inputs()[0].attributes('type')).toBe('checkbox')
    await inputs()[2].setValue(true)
    await inputs()[0].setValue(true)
    expect(value.value).toEqual(['std', 'ent'])
    await inputs()[2].setValue(false)
    expect(value.value).toEqual(['std'])
  })

  it('多選 max：選滿後其他暫時停用、顯示提示並連到群組；取消一個又能選', async () => {
    const { w, value, inputs } = mountIt({ multiple: true, max: 2 }, ['std'])
    const hint = w.find('[data-check-card-limit]')
    expect(hint.text()).toBe('最多選 2 項，已選 1 項')
    expect(w.find('fieldset').attributes('aria-describedby')).toContain(hint.attributes('id'))
    await inputs()[1].setValue(true)
    expect(value.value).toEqual(['std', 'pro'])
    expect(w.find('[data-check-card-limit]').text()).toBe('最多選 2 項，已選 2 項')
    expect(inputs()[2].attributes('disabled')).toBeDefined()
    expect(inputs()[0].attributes('disabled')).toBeUndefined() // 已勾的還能取消
    await inputs()[0].setValue(false)
    expect(inputs()[2].attributes('disabled')).toBeUndefined()
  })

  it('errorText：每個 input aria-invalid 並以 aria-describedby 連到錯誤', () => {
    const { w, inputs } = mountIt({ errorText: '請選擇方案' })
    const err = w.find('[data-check-card-error]')
    expect(err.text()).toBe('請選擇方案')
    expect(inputs()[0].attributes('aria-invalid')).toBe('true')
    expect(inputs()[0].attributes('aria-describedby')).toContain(err.attributes('id'))
  })

  it('disabled 整組停用（fieldset disabled）', () => {
    const { w, inputs } = mountIt({ disabled: true })
    expect(w.find('fieldset').attributes('disabled')).toBeDefined()
    expect(inputs().every((i) => i.attributes('disabled') !== undefined)).toBe(true)
  })

  it('沒有 label 時以 ChptFormItem 的標籤命名群組', () => {
    const w = mount({
      render: () => h(ChptFormItem, { label: '出貨方式' }, () => h(ChptCheckCard, { options: options.slice(0, 2), modelValue: null })),
    })
    mounted.push(w)
    const labelledBy = w.find('fieldset').attributes('aria-labelledby')
    expect(labelledBy).toBeTruthy()
    expect(w.find(`#${labelledBy}`).text()).toContain('出貨方式')
    expect(w.find('legend').exists()).toBe(false)
  })

  it('預設插槽拿到 option 與 checked；minWidth 套到格線；英文語系', () => {
    const w = mount(ChptCheckCard, {
      props: { options: options.slice(0, 2), modelValue: 'pro', minWidth: '10rem' },
      slots: { default: ({ option, checked }: { option: { title: string }; checked: boolean }) => h('em', `${option.title}:${checked}`) },
    })
    mounted.push(w)
    expect(w.findAll('em').map((e) => e.text())).toEqual(['標準:false', '進階:true'])
    expect(w.find('.grid').attributes('style')).toContain('minmax(min(10rem, 100%), 1fr)')
    const en = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptCheckCard, { options, multiple: true, max: 3, modelValue: ['std'] })) })
    mounted.push(en)
    expect(en.find('[data-check-card-limit]').text()).toBe('Choose up to 3 (1 selected)')
  })
})
