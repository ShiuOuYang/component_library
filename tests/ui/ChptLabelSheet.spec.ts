import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptLabelSheet from '@/components/library/ui/ChptLabelSheet.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const parts = Array.from({ length: 5 }, (_, i) => ({ pn: `P-${i + 1}` }))

function mountSheet(props: Record<string, unknown> = {}) {
  const startAt = ref((props.startAt as number) ?? 1)
  const printed: string[] = []
  wrapper = mount(
    {
      render: () =>
        h(
          ChptLabelSheet,
          {
            items: parts,
            ...props,
            startAt: startAt.value,
            'onUpdate:startAt': (v: number) => (startAt.value = v),
            onPrint: () => printed.push('print'),
          },
          { default: ({ item, copy }: { item: { pn: string }; copy: number }) => h('span', { class: 'lbl' }, `${item.pn}#${copy}`) },
        ),
    },
    { attachTo: document.body },
  )
  return { w: wrapper, startAt, printed }
}

describe('ChptLabelSheet', () => {
  it('lays out labels in mm on an A4 3 x 8 sheet and summarizes', () => {
    const { w } = mountSheet()
    expect(w.find('[data-label-summary]').text()).toBe('共 5 張標籤，1 頁（每頁 24 格）')
    const pages = w.findAll('[data-label-page]')
    expect(pages).toHaveLength(1)
    expect(pages[0].attributes('aria-label')).toBe('第 1 頁，共 1 頁')
    expect(w.findAll('[data-label-slot]')).toHaveLength(24)
    expect(w.findAll('.lbl').map((n) => n.text())).toEqual(['P-1#0', 'P-2#0', 'P-3#0', 'P-4#0', 'P-5#0'])
    const second = w.find('[data-label-slot="1"]').attributes('style')
    expect(second).toContain('left: 70mm')
    expect(second).toContain('top: 0.5mm')
    expect(second).toContain('width: 70mm')
    expect(second).toContain('height: 37mm')
    expect(second).toContain('padding: 2mm')
  })

  it('starts at a picked slot, marks used ones and announces', async () => {
    const { w, startAt } = mountSheet({ layout: 'a4-2x4' })
    await w.findAll('[data-label-pick]')[5].trigger('click')
    expect(startAt.value).toBe(6)
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toBe('從第 6 格開始印')
    expect(w.findAll('[data-label-skipped]')).toHaveLength(5)
    expect(w.find('[data-label-skipped]').text()).toBe('已用')
    expect(w.find('[data-label-summary]').text()).toBe('共 5 張標籤，2 頁（每頁 8 格），從第 6 格開始')
    expect(w.findAll('[data-label-page]')).toHaveLength(2)
    expect(w.findAll('[data-label-pick]')).toHaveLength(8) // 只有第一頁可以點
    expect(w.findAll('[data-label-pick]')[5].attributes('aria-pressed')).toBe('true')
    await w.find('[data-label-reset]').trigger('click')
    expect(startAt.value).toBe(1)
    expect(w.find('[data-label-reset]').exists()).toBe(false)
  })

  it('repeats copies, applies offsets and custom layouts', () => {
    const { w } = mountSheet({
      items: parts.slice(0, 2),
      copies: 3,
      offsetX: 1.5,
      offsetY: -1,
      layout: { pageWidth: 100, pageHeight: 50, columns: 2, rows: 2, labelWidth: 50, labelHeight: 25, marginTop: 0, marginLeft: 0, gapX: 0, gapY: 0 },
    })
    expect(w.findAll('.lbl').map((n) => n.text())).toEqual(['P-1#0', 'P-1#1', 'P-1#2', 'P-2#0', 'P-2#1', 'P-2#2'])
    expect(w.findAll('[data-label-page]')).toHaveLength(2)
    expect(w.find('[data-label-slot="3"]').attributes('style')).toContain('left: 51.5mm; top: 24mm')
  })

  it('warns when the layout does not fit and blocks printing invalid ones', async () => {
    const { w } = mountSheet({ layout: { pageWidth: 100, pageHeight: 50, columns: 3, rows: 1, labelWidth: 40, labelHeight: 20, marginTop: 0, marginLeft: 0, gapX: 0, gapY: 0 } })
    expect(w.find('[data-label-problem]').text()).toContain('橫向超出紙張寬度')
    expect(w.find('[data-label-print]').attributes('disabled')).toBeUndefined()
    wrapper!.unmount()
    const bad = mountSheet({ layout: { pageWidth: 100, pageHeight: 50, columns: 0, rows: 1, labelWidth: 40, labelHeight: 20, marginTop: 0, marginLeft: 0, gapX: 0, gapY: 0 } })
    expect(bad.w.find('[data-label-problem]').text()).toContain('規格有誤')
    expect(bad.w.findAll('[data-label-page]')).toHaveLength(0)
    expect(bad.w.find('[data-label-print]').attributes('disabled')).toBeDefined()
  })

  it('prints the sheets at the real paper size with zero margin', async () => {
    vi.useRealTimers()
    let css = ''
    let target = ''
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      css = [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n')
      target = document.querySelector('[data-chpt-print-target]')?.hasAttribute('data-label-sheets') ? 'sheets' : 'other'
      window.dispatchEvent(new Event('afterprint'))
    })
    const { w, printed } = mountSheet({ layout: 'letter-3x10', title: 'parts' })
    const done = (w.findComponent(ChptLabelSheet).vm as unknown as { print: () => Promise<boolean> }).print()
    expect(await done).toBe(true)
    await flushPromises()
    expect(printed).toEqual(['print'])
    expect(printSpy).toHaveBeenCalledTimes(1)
    expect(target).toBe('sheets')
    expect(css).toContain('size: 215.9mm 279.4mm')
    expect(css).toContain('margin: 0')
    printSpy.mockRestore()
  })

  it('follows the locale and hides the toolbar', () => {
    wrapper = mount(
      { render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptLabelSheet, { items: [1], startAt: 3 })) },
      { attachTo: document.body },
    )
    expect(wrapper.find('[data-label-summary]').text()).toBe('1 label, 1 page (24 per page), starting at position 3')
    expect(wrapper.find('[data-label-pick]').attributes('aria-label')).toBe('Start printing at position 1')
    wrapper.unmount()
    const { w } = mountSheet({ toolbar: false })
    expect(w.find('[data-label-toolbar]').exists()).toBe(false)
  })
})
