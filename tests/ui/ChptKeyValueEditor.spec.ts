import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptKeyValueEditor from '@/components/library/ui/ChptKeyValueEditor.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { KeyValueItem } from '@/components/library/shared/keyValue'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

function mountEditor(props: Record<string, unknown> = {}) {
  const w = mount(ChptKeyValueEditor, {
    props: { 'onUpdate:modelValue': (v: KeyValueItem[]) => w.setProps({ modelValue: v }), ...props },
    attachTo: document.body,
  })
  mounted.push(w)
  return w
}
function lastValue(w: VueWrapper): KeyValueItem[] {
  const all = w.emitted('update:modelValue') ?? []
  return all[all.length - 1][0] as KeyValueItem[]
}
function paste(el: Element, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true }) as Event & { clipboardData: unknown }
  event.clipboardData = { getData: () => text }
  el.dispatchEvent(event)
  return event
}

describe('ChptKeyValueEditor', () => {
  it('編輯、新增（聚焦新列）、刪除（焦點留在附近）；欄位有可念的名稱', async () => {
    const w = mountEditor({ modelValue: [{ key: 'TEMP', value: '180' }], label: '設備參數' })
    expect(w.find('[role="group"]').attributes('aria-labelledby')).toBe(w.find('[data-key-value-editor] span').attributes('id'))
    const key = w.find('[data-kv-key]')
    expect(key.attributes('aria-label')).toBe('名稱 第 1 列')
    await w.find('[data-kv-value]').setValue('185')
    expect(lastValue(w)).toEqual([{ key: 'TEMP', value: '185' }])

    await w.find('[data-kv-add]').trigger('click')
    await nextTick()
    expect(w.findAll('[data-kv-key]')).toHaveLength(2)
    expect(document.activeElement).toBe(w.findAll('[data-kv-key]')[1].element)

    expect(w.findAll('[data-kv-remove]')[0].attributes('aria-label')).toBe('刪除 TEMP')
    await w.findAll('[data-kv-remove]')[0].trigger('click')
    await nextTick()
    expect(lastValue(w)).toEqual([{ key: '', value: '' }])
    expect(document.activeElement).toBe(w.find('[data-kv-key]').element)
  })

  it('重複名稱標紅並說明（可不分大小寫）；validate()', async () => {
    const w = mountEditor({ modelValue: [{ key: 'Accept', value: 'a' }, { key: 'accept', value: 'b' }], ignoreCase: true })
    const keys = w.findAll('[data-kv-key]')
    expect(keys[1].attributes('aria-invalid')).toBe('true')
    expect(w.findAll('[data-kv-duplicate]')).toHaveLength(2)
    expect(document.getElementById(keys[0].attributes('aria-describedby')!)!.textContent).toBe('名稱重複')
    expect((w.vm as unknown as { validate: () => boolean }).validate()).toBe(false)
    await keys[1].setValue('Accept-Language')
    expect(w.find('[data-kv-duplicate]').exists()).toBe(false)
    expect((w.vm as unknown as { validate: () => boolean }).validate()).toBe(true)
  })

  it('在名稱欄貼上多行拆成多列（取代空白列、受 max 限制）；單行一般文字照常貼上', async () => {
    const w = mountEditor({ modelValue: [{ key: '', value: '' }], max: 3 })
    const plain = paste(w.find('[data-kv-key]').element, 'TEMP')
    expect(plain.defaultPrevented).toBe(false)
    const ev = paste(w.find('[data-kv-key]').element, 'TEMP=180\nSPEED=1.2\nPRESS=3\nEXTRA=9')
    await nextTick()
    expect(ev.defaultPrevented).toBe(true)
    expect(lastValue(w)).toEqual([
      { key: 'TEMP', value: '180' },
      { key: 'SPEED', value: '1.2' },
      { key: 'PRESS', value: '3' },
    ])
    expect(w.find('[data-kv-add]').attributes('disabled')).toBeDefined()
    expect(w.text()).toContain('最多 3 列')
  })

  it('值欄 Enter 到下一列 / 新增；空白列在名稱欄按 Backspace 刪除；min 限制', async () => {
    const w = mountEditor({ modelValue: [{ key: 'A', value: '1' }], min: 1 })
    await w.find('[data-kv-value]').trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(w.findAll('[data-kv-key]')).toHaveLength(2)
    await w.findAll('[data-kv-key]')[1].trigger('keydown', { key: 'Backspace' })
    await nextTick()
    expect(lastValue(w)).toEqual([{ key: 'A', value: '1' }])
    expect(document.activeElement).toBe(w.find('[data-kv-value]').element)
    expect(w.find('[data-kv-remove]').attributes('disabled')).toBeDefined()
  })

  it('外部改 v-model 時更新；readonly 不顯示新增 / 刪除；空狀態；英文語系', async () => {
    const w = mount(
      {
        props: ['items', 'readonly'],
        render(this: { items: KeyValueItem[]; readonly: boolean }) {
          return h(ChptConfigProvider, { locale: enUS }, () => h(ChptKeyValueEditor, { modelValue: this.items, readonly: this.readonly }))
        },
      },
      { props: { items: [], readonly: false }, attachTo: document.body },
    )
    mounted.push(w)
    expect(w.find('[data-kv-empty]').text()).toBe('Nothing set yet')
    await w.setProps({ items: [{ key: 'X', value: '1' }] })
    expect((w.find('[data-kv-key]').element as HTMLInputElement).value).toBe('X')
    expect(w.find('[data-kv-key]').attributes('aria-label')).toBe('Name row 1')
    await w.setProps({ readonly: true })
    expect(w.find('[data-kv-add]').exists()).toBe(false)
    expect(w.find('[data-kv-remove]').exists()).toBe(false)
  })
})
