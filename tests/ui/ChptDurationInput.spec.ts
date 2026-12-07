import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptDurationInput from '@/components/library/ui/ChptDurationInput.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import ChptFormItem from '@/components/library/ui/ChptFormItem.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

function mountInput(props: Record<string, unknown> = {}) {
  const w = mount(ChptDurationInput, { props, attachTo: document.body })
  mounted.push(w)
  return w
}
function lastValue(w: VueWrapper, name = 'update:modelValue'): unknown {
  const all = w.emitted(name) ?? []
  return all.length ? all[all.length - 1][0] : undefined
}

describe('ChptDurationInput', () => {
  it('顯示 v-model（秒）；輸入 1h30m 時預覽，離開時更新並改成統一格式', async () => {
    const w = mountInput({ modelValue: 600 })
    const input = w.find('input')
    expect((input.element as HTMLInputElement).value).toBe('10 分鐘')
    await input.trigger('focus')
    await input.setValue('1h30m')
    const preview = w.find('[data-duration-preview]')
    expect(preview.text()).toBe('= 1 小時 30 分鐘')
    expect(input.attributes('aria-describedby')).toContain(preview.attributes('id'))
    await input.trigger('blur')
    expect(lastValue(w)).toBe(5400)
    expect(w.emitted('change')![0]).toEqual([5400, 600])
    expect((input.element as HTMLInputElement).value).toBe('1 小時 30 分鐘')
    expect(w.find('[data-duration-preview]').exists()).toBe(false)
  })

  it('看不懂時顯示說明且不改值；Esc 還原；清空是 null', async () => {
    const w = mountInput({ modelValue: 600 })
    const input = w.find('input')
    await input.trigger('focus')
    await input.setValue('abc')
    await input.trigger('keydown', { key: 'Enter' })
    expect(w.find('[role="alert"]').text()).toContain('看不懂這個時長')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(w.emitted('update:modelValue')).toBeUndefined()
    await input.trigger('keydown', { key: 'Escape' })
    expect((input.element as HTMLInputElement).value).toBe('10 分鐘')
    expect(w.find('[role="alert"]').exists()).toBe(false)
    await input.setValue('')
    await input.trigger('blur')
    expect(lastValue(w)).toBeNull()
  })

  it('方向鍵加減 step，PageUp 加一個大一級的單位；min / max 夾住且預覽先說明', async () => {
    const w = mountInput({ modelValue: 30, unit: 'min', max: 120, step: 15 })
    const input = w.find('input')
    await input.trigger('focus')
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(lastValue(w)).toBe(45)
    await input.trigger('keydown', { key: 'PageUp' })
    expect(lastValue(w)).toBe(105)
    await input.trigger('keydown', { key: 'PageUp' })
    expect(lastValue(w)).toBe(120)
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(lastValue(w)).toBe(105)
    await input.setValue('5h')
    expect(w.find('[data-duration-preview]').text()).toBe('= 2 小時（最長 2 小時）')
    await input.trigger('blur')
    expect(lastValue(w)).toBe(120)
  })

  it('clock 顯示、分:秒與純數字秒、ms 單位；快選按鈕', async () => {
    const w = mountInput({ modelValue: 90000, unit: 'ms', display: 'clock', largestUnit: 'min', smallestUnit: 's', presets: [30000, 60000] })
    const input = w.find('input')
    expect((input.element as HTMLInputElement).value).toBe('1:30')
    await input.trigger('focus')
    await input.setValue('2:05')
    await input.trigger('blur')
    expect(lastValue(w)).toBe(125000)
    await input.setValue('45')
    await input.trigger('blur')
    expect(lastValue(w)).toBe(45000)
    const presets = w.findAll('[data-duration-presets] button')
    expect(presets.map((b) => b.text())).toEqual(['0:30', '1:00'])
    await presets[1].trigger('click')
    expect(lastValue(w)).toBe(60000)
    expect(presets[1].attributes('aria-pressed')).toBe('true')
  })

  it('外部改 v-model 時更新顯示；在 ChptFormItem 裡用它的標籤；英文語系', async () => {
    const w = mount(
      {
        props: ['v'],
        render(this: { v: number }) {
          return h(ChptConfigProvider, { locale: enUS }, () =>
            h(ChptFormItem, { label: 'Downtime' }, () => h(ChptDurationInput, { modelValue: this.v })),
          )
        },
      },
      { props: { v: 5400 }, attachTo: document.body },
    )
    mounted.push(w)
    const input = w.find('input')
    expect((input.element as HTMLInputElement).value).toBe('1h 30m')
    const label = w.find('label')
    expect(label.attributes('for')).toBe(input.attributes('id'))
    await w.setProps({ v: 120 })
    await nextTick()
    expect((input.element as HTMLInputElement).value).toBe('2m')
    await input.trigger('focus')
    await input.setValue('nope')
    await input.trigger('blur')
    expect(w.text()).toContain("Can't read this duration")
    expect(w.text()).toContain('(minutes)')
  })
})
