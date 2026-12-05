import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTimeRangePicker, { type TimeRange } from '@/components/library/ui/ChptTimeRangePicker.vue'
import ChptTimePicker from '@/components/library/ui/ChptTimePicker.vue'
import ChptFormItem from '@/components/library/ui/ChptFormItem.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locales/enUS'

/** 時間區間：兩個輸入框、互相限制、跨午夜（夜班）、時長、群組名稱 */

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})

function mountIt(initial: TimeRange | null = ['08:00', '17:00'], props: Record<string, unknown> = {}) {
  const model = ref<TimeRange | null>(initial)
  const changes: TimeRange[] = []
  w = mount(
    {
      render: () =>
        h(ChptTimeRangePicker, {
          label: '班別',
          modelValue: model.value,
          'onUpdate:modelValue': (v: TimeRange) => (model.value = v),
          onChange: (v: TimeRange) => changes.push(v),
          ...props,
        }),
    },
    { attachTo: document.body },
  )
  return { model, changes }
}
const side = (s: 'start' | 'end') => w!.find(`[data-side="${s}"] input`)
const typeAndBlur = async (s: 'start' | 'end', text: string) => {
  await side(s).setValue(text)
  await side(s).trigger('blur')
  await nextTick()
}
const summary = () => w!.find('[role="group"] [id$="-summary"]')

describe('ChptTimeRangePicker', () => {
  it('兩個輸入框各有名稱，外層是以標籤命名的群組', () => {
    mountIt()
    expect(side('start').attributes('aria-label')).toBe('班別 開始時間')
    expect(side('end').attributes('aria-label')).toBe('班別 結束時間')
    expect((side('start').element as HTMLInputElement).value).toBe('08:00')
    expect((side('end').element as HTMLInputElement).value).toBe('17:00')
    const group = w!.find('[role="group"]')
    expect(document.getElementById(group.attributes('aria-labelledby')!)?.textContent?.trim()).toBe('班別')
    // 時鐘鈕也用輸入框的名稱
    expect(w!.find('[data-side="start"] button[aria-haspopup="dialog"]').attributes('aria-label')).toBe('選擇班別 開始時間')
  })

  it('打字更新其中一邊並觸發 change', async () => {
    const { model, changes } = mountIt()
    await typeAndBlur('end', '1730')
    expect(model.value).toEqual(['08:00', '17:30'])
    expect(changes).toEqual([['08:00', '17:30']])
    await typeAndBlur('start', '7:45')
    expect(model.value).toEqual(['07:45', '17:30'])
  })

  it('不跨日時結束不能早於開始（打錯會還原）', async () => {
    const { model } = mountIt()
    await typeAndBlur('end', '07:00')
    expect(model.value).toEqual(['08:00', '17:00'])
    expect((side('end').element as HTMLInputElement).value).toBe('17:00')
    await typeAndBlur('start', '18:00')
    expect(model.value).toEqual(['08:00', '17:00'])
  })

  it('不跨日時面板裡開始之前的小時是停用的', async () => {
    mountIt(['10:00', '12:00'])
    await w!.find('[data-side="end"] button[aria-haspopup="dialog"]').trigger('click')
    await nextTick()
    const hours = w!.find('[data-side="end"] [role="listbox"]')
    expect(hours.find('[data-value="9"]').attributes('aria-disabled')).toBe('true')
    expect(hours.find('[data-value="10"]').attributes('aria-disabled')).toBeUndefined()
  })

  it('allowOvernight：夜班 22:00 – 06:00 標「隔日」，時長跨日計算', async () => {
    const { model } = mountIt(['22:00', '06:00'], { allowOvernight: true })
    expect(w!.find('[data-next-day]').text()).toBe('隔日')
    expect(summary().text()).toContain('8 小時')
    await typeAndBlur('end', '06:30')
    expect(model.value).toEqual(['22:00', '06:30'])
    expect(summary().text()).toContain('8 小時 30 分')
  })

  it('不跨日時顯示時長、沒有隔日標記；時長由群組的 aria-describedby 念出', () => {
    mountIt(['08:00', '17:30'])
    expect(w!.find('[data-next-day]').exists()).toBe(false)
    expect(summary().text()).toBe('9 小時 30 分')
    expect(w!.find('[role="group"]').attributes('aria-describedby')).toBe(summary().attributes('id'))
  })

  it('只有一邊有值時不顯示時長；showDuration=false 也不顯示', async () => {
    mountIt(['08:00', null])
    expect(summary().exists()).toBe(false)
    w!.unmount()
    mountIt(['08:00', '17:00'], { showDuration: false })
    expect(summary().exists()).toBe(false)
  })

  it('清除一邊得到 [值, null]', async () => {
    const { model } = mountIt()
    await w!.find('[data-side="end"] button[aria-label="清除"]').trigger('click')
    expect(model.value).toEqual(['08:00', null])
  })

  it('modelValue 為 null 時兩邊都空', () => {
    mountIt(null)
    expect((side('start').element as HTMLInputElement).value).toBe('')
    expect((side('end').element as HTMLInputElement).value).toBe('')
  })

  it('errorText 顯示並由群組 aria-describedby 指向', () => {
    mountIt(['08:00', '17:00'], { errorText: '請選擇班別時間' })
    const err = w!.find('[role="alert"]')
    expect(err.text()).toBe('請選擇班別時間')
    expect(w!.find('[role="group"]').attributes('aria-describedby')).toContain(err.attributes('id'))
  })

  it('點標籤聚焦開始時間', async () => {
    mountIt()
    await w!.find('span[id$="-label"]').trigger('click')
    expect(document.activeElement).toBe(side('start').element)
  })

  it('在 ChptFormItem 裡：FormItem 的 label 指向開始時間，群組以它命名', async () => {
    const Host = defineComponent({
      setup: () => () =>
        h(ChptFormItem, { label: '班別時間', prop: 'shift' }, () => h(ChptTimeRangePicker, { modelValue: ['08:00', '17:00'] })),
    })
    w = mount(Host, { attachTo: document.body })
    await nextTick()
    const label = w.find('label')
    expect(label.attributes('for')).toBe(side('start').attributes('id'))
    const group = w.find('[role="group"]')
    expect(group.attributes('aria-labelledby')).toBe(label.attributes('id'))
    expect(side('start').attributes('aria-label')).toBe('開始時間')
  })

  it('英文語系', () => {
    w = mount(
      { render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptTimeRangePicker, { label: 'Shift', modelValue: ['22:00', '06:15'], allowOvernight: true })) },
      { attachTo: document.body },
    )
    expect(side('start').attributes('aria-label')).toBe('Shift Start time')
    expect(w.find('[data-next-day]').text()).toBe('next day')
    expect(summary().text()).toContain('8 h 15 min')
  })

  it('ChptTimePicker 的 ariaLabel：沒有可見標籤時命名輸入框', () => {
    w = mount(ChptTimePicker, { props: { ariaLabel: '下班時間' }, attachTo: document.body })
    expect(w.find('input').attributes('aria-label')).toBe('下班時間')
    w.unmount()
    w = mount(ChptTimePicker, { props: { ariaLabel: '下班時間', label: '下班' }, attachTo: document.body })
    expect(w.find('input').attributes('aria-label')).toBeUndefined()
  })
})
