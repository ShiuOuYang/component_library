import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import type { SelectModelValue } from '@/components/library/ui/ChptSelect.vue'

/** virtual：上千筆選項只渲染看得到的列，鍵盤與 aria-activedescendant 照常 */

const MANY = Array.from({ length: 5000 }, (_, i) => ({ value: `P${i}`, label: `料號 ${String(i).padStart(5, '0')}` }))

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
function mountIt(props: Record<string, unknown> = {}) {
  const model = ref<SelectModelValue>(props.multiple ? [] : '')
  w = mount(
    {
      render: () =>
        h(ChptSelect, {
          options: MANY,
          label: '料號',
          filterable: true,
          virtual: true,
          modelValue: model.value,
          'onUpdate:modelValue': (v: SelectModelValue) => (model.value = v),
          ...props,
        }),
    },
    { attachTo: document.body },
  )
  return model
}
const input = () => w!.find('input[role="combobox"]')
const list = () => w!.find('[role="listbox"]')
const options = () => w!.findAll('[role="option"]')
const active = () => {
  const id = input().attributes('aria-activedescendant')
  return id ? document.getElementById(id) : null
}
const key = (k: string) => input().trigger('keydown', { key: k })

describe('ChptSelect virtual', () => {
  it('只渲染可視範圍附近的列，上下用空白撐出總高度', async () => {
    mountIt()
    await key('ArrowDown')
    await nextTick()
    expect(options().length).toBeLessThan(40)
    expect(options()[0].text()).toBe('料號 00000')
    const spacers = w!.findAll('[data-virtual-spacer]')
    // 只有下方空白：5000 列 × 32px，扣掉已渲染的
    expect(spacers).toHaveLength(1)
    expect(parseInt(spacers[0].attributes('style')!.match(/height: (\d+)px/)![1])).toBe((5000 - options().length) * 32)
  })

  it('選項帶 aria-setsize / aria-posinset，螢幕閱讀器知道總數與位置', async () => {
    mountIt()
    await key('ArrowDown')
    await nextTick()
    expect(options()[0].attributes('aria-setsize')).toBe('5000')
    expect(options()[3].attributes('aria-posinset')).toBe('4')
  })

  it('End 跳到最後一個：該列被渲染出來，aria-activedescendant 指得到', async () => {
    mountIt()
    await key('ArrowDown')
    await key('End')
    await nextTick()
    expect(active()?.textContent?.trim()).toBe('料號 04999')
    expect(options()[0].text()).not.toBe('料號 00000')
    // 清單也捲到底
    expect((list().element as HTMLElement).scrollTop).toBe(5000 * 32 - 256)
  })

  it('捲動清單時換成對應的列', async () => {
    mountIt()
    await key('ArrowDown')
    await nextTick()
    const el = list().element as HTMLElement
    el.scrollTop = 3200 // 第 100 列
    await list().trigger('scroll')
    const labels = options().map((o) => o.text())
    expect(labels).toContain('料號 00100')
    expect(labels).not.toContain('料號 00000')
  })

  it('打開時停在已選的值，那一列在畫面上', async () => {
    mountIt({ modelValue: 'P3000' })
    await key('ArrowDown')
    await nextTick()
    expect(active()?.getAttribute('data-option')).toBe('P3000')
    expect(active()?.getAttribute('aria-selected')).toBe('true')
  })

  it('搜尋後回到最上面、只剩相符的列；Enter 選取', async () => {
    const model = mountIt()
    await key('ArrowDown')
    await key('End')
    await input().setValue('0499')
    await nextTick()
    // 「料號 00499」與「料號 04990–04999」
    expect(options().map((o) => o.text())).toEqual(['料號 00499', ...Array.from({ length: 10 }, (_, i) => `料號 0499${i}`)])
    expect(w!.findAll('[data-virtual-spacer]')).toHaveLength(0)
    await key('Enter')
    expect(model.value).toBe('P499')
  })

  it('分組名稱也佔一列並一起虛擬化', async () => {
    const grouped = MANY.slice(0, 600).map((o, i) => ({ ...o, group: `倉 ${Math.floor(i / 200) + 1}` }))
    mountIt({ options: grouped })
    await key('ArrowDown')
    await nextTick()
    expect(w!.find('[data-group="倉 1"]').exists()).toBe(true)
    expect(w!.find('[data-group="倉 3"]').exists()).toBe(false)
    await key('End')
    await nextTick()
    expect(w!.find('[data-group="倉 3"]').exists()).toBe(false) // 組名在 400 列前，離最後一列很遠
    expect(active()?.textContent?.trim()).toBe('料號 00599')
    // 第 3 組第一列：組名一起露出來
    for (let i = 0; i < 199; i++) await key('ArrowUp')
    await nextTick()
    expect(active()?.textContent?.trim()).toBe('料號 00400')
    expect(w!.find('[data-group="倉 3"]').exists()).toBe(true)
  })

  it('有 description 時列高自動變 48，itemHeight 可以指定', async () => {
    mountIt({ options: MANY.slice(0, 500).map((o) => ({ ...o, description: '說明' })) })
    await key('ArrowDown')
    await nextTick()
    expect(options()[0].attributes('style')).toContain('height: 48px')
    w!.unmount()
    mountIt({ itemHeight: 40 })
    await key('ArrowDown')
    await nextTick()
    expect(options()[0].attributes('style')).toContain('height: 40px')
  })

  it('沒開 virtual 時照舊全部渲染、沒有 aria-setsize', async () => {
    mountIt({ virtual: false, options: MANY.slice(0, 300) })
    await key('ArrowDown')
    await nextTick()
    expect(options()).toHaveLength(300)
    expect(options()[0].attributes('aria-setsize')).toBeUndefined()
  })

  it('多選時也能用', async () => {
    const model = mountIt({ multiple: true })
    await key('ArrowDown')
    await key('End')
    await key('Enter')
    expect(model.value).toEqual(['P4999'])
    expect(active()?.getAttribute('aria-selected')).toBe('true')
  })
})
