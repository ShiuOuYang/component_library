import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptReasonPicker from '@/components/library/ui/ChptReasonPicker.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ReasonCode } from '@/components/library/shared/reasonCodes'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''

const reasons: ReasonCode[] = [
  { code: 'DT-01', label: '換模換線', category: '計畫停機', icon: 'swap_horiz', tone: 'info', keywords: ['setup'] },
  { code: 'DT-11', label: '設備故障', category: '設備', tone: 'danger' },
  { code: 'DT-12', label: '治具損壞', category: '設備' },
  { code: 'DT-21', label: '待料', category: '物料', keywords: ['缺料'] },
  { code: 'DT-99', label: '其他', category: '物料', disabled: true },
]

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountPicker(props: Record<string, unknown> = {}) {
  const value = ref<unknown>(props.modelValue ?? null)
  const selects: string[] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptReasonPicker, {
          reasons,
          ...props,
          modelValue: value.value as string | string[] | null,
          'onUpdate:modelValue': (v: unknown) => (value.value = v),
          onSelect: (r: ReasonCode) => selects.push(r.code),
        }),
    },
    { attachTo: document.body },
  )
  return { w: wrapper, value, selects }
}

const tiles = (w: VueWrapper) => w.findAll('[data-reason-tile]')
const codes = (w: VueWrapper) => tiles(w).map((t) => t.attributes('data-reason-code'))

describe('ChptReasonPicker', () => {
  it('shows category tabs with counts and tiles with code, category and tone', async () => {
    const { w } = mountPicker()
    expect(w.findAll('[data-reason-category]').map((b) => b.text())).toEqual(['全部5', '計畫停機1', '設備2', '物料2'])
    expect(codes(w)).toEqual(['DT-01', 'DT-11', 'DT-12', 'DT-21', 'DT-99'])
    const first = tiles(w)[0]
    expect(first.text()).toContain('換模換線')
    expect(first.text()).toContain('DT-01 · 計畫停機')
    expect(first.find('.bg-info-solid').exists()).toBe(true)
    expect(tiles(w)[4].attributes('disabled')).toBeDefined()
    expect(w.find('[data-reason-search]').exists()).toBe(false) // 5 個，auto 不顯示

    await w.findAll('[data-reason-category]')[2].trigger('click')
    expect(codes(w)).toEqual(['DT-11', 'DT-12'])
    expect(w.findAll('[data-reason-category]')[2].attributes('aria-pressed')).toBe('true')
    expect(tiles(w)[0].text()).toBe('設備故障DT-11') // 分類頁籤裡不重複顯示分類
  })

  it('selects a single reason, announces it and remembers it as recent', async () => {
    const { w, value, selects } = mountPicker()
    await tiles(w)[3].trigger('click')
    expect(value.value).toBe('DT-21')
    expect(selects).toEqual(['DT-21'])
    expect(tiles(w)[3].attributes('aria-pressed')).toBe('true')
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toBe('已選 待料')
    await tiles(w)[3].trigger('click') // 單選再點一次：預設不取消
    expect(value.value).toBe('DT-21')
    await tiles(w)[1].trigger('click')
    expect(w.findAll('[data-reason-recent-item]').map((b) => b.text())).toEqual(['DT-11設備故障', 'DT-21待料'])
    expect(JSON.parse(localStorage.getItem('chpt-reason-recent')!)).toEqual(['DT-11', 'DT-21'])
    await w.findAll('[data-reason-recent-item]')[1].trigger('click')
    expect(value.value).toBe('DT-21')
  })

  it('supports multiple selection and deselect', async () => {
    const { w, value } = mountPicker({ multiple: true, storageKey: false })
    await tiles(w)[0].trigger('click')
    await tiles(w)[2].trigger('click')
    expect(value.value).toEqual(['DT-01', 'DT-12'])
    await tiles(w)[0].trigger('click')
    expect(value.value).toEqual(['DT-12'])
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toContain('取消 換模換線')
    expect(localStorage.getItem('chpt-reason-recent')).toBeNull()
    expect(w.findAll('[data-reason-recent-item]').map((b) => b.text())).toEqual(['DT-12治具損壞', 'DT-01換模換線'])

    wrapper!.unmount()
    const single = mountPicker({ deselectable: true, modelValue: 'DT-11' })
    await tiles(single.w)[1].trigger('click')
    expect(single.value.value).toBeNull()
  })

  it('searches code, label and keywords and shows a no-match message', async () => {
    const { w } = mountPicker({ search: true })
    const input = w.find('[data-reason-search]')
    await input.setValue('setup')
    expect(codes(w)).toEqual(['DT-01'])
    await input.setValue('缺料')
    expect(codes(w)).toEqual(['DT-21'])
    await input.setValue('dt-1')
    expect(codes(w)).toEqual(['DT-11', 'DT-12'])
    await input.setValue('xyz')
    expect(w.find('[data-reason-empty]').text()).toBe('找不到「xyz」')
  })

  it('picks with number keys when hotkeys is on, but not while typing', async () => {
    const { w, value } = mountPicker({ hotkeys: true, search: true })
    expect(tiles(w)[0].find('kbd').text()).toBe('1')
    expect(tiles(w)[1].attributes('aria-keyshortcuts')).toBe('2')
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }))
    await nextTick()
    expect(value.value).toBe('DT-11')
    const input = w.find('[data-reason-search]').element as HTMLInputElement
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }))
    await nextTick()
    expect(value.value).toBe('DT-11')
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '5', bubbles: true })) // 停用的不能選
    await nextTick()
    expect(value.value).toBe('DT-11')
  })

  it('follows the locale and disables everything', async () => {
    wrapper = mount(
      { render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptReasonPicker, { reasons, search: true })) },
      { attachTo: document.body },
    )
    expect(wrapper.find('[data-chpt-reason-picker]').attributes('aria-label')).toBe('Reasons')
    expect(wrapper.find('[data-reason-category]').text()).toBe('All5')
    expect(wrapper.find('[data-reason-search]').attributes('placeholder')).toBe('Code, name or keyword')
    wrapper.unmount()
    const { w, value } = mountPicker({ disabled: true })
    await tiles(w)[0].trigger('click')
    expect(value.value).toBeNull()
    expect(tiles(w).every((t) => t.attributes('disabled') !== undefined)).toBe(true)
  })
})
