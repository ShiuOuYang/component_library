import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptPrintArea from '@/components/library/ui/ChptPrintArea.vue'

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

type Api = { print: (o?: Record<string, unknown>) => Promise<boolean>; printing: boolean }

function mountArea(props: Record<string, unknown> = {}) {
  const w = mount(ChptPrintArea, {
    props,
    attrs: { id: 'area', class: 'rounded' },
    slots: {
      default: () => h('p', { id: 'body' }, '內容'),
      header: ({ printedAt }: { printedAt: Date }) => h('span', { id: 'hdr' }, `H${printedAt.getFullYear()}`),
      footer: () => h('span', { id: 'ftr' }, 'F'),
    },
    attachTo: document.body,
  })
  mounted.push(w)
  return w
}

describe('ChptPrintArea', () => {
  it('頁首頁尾放在 thead / tfoot（每頁重複），畫面上預設藏起來；attrs 給外層', () => {
    const w = mountArea()
    expect(w.attributes('id')).toBe('area')
    expect(w.classes()).toContain('rounded')
    expect(w.find('table').attributes('role')).toBe('presentation')
    expect(w.find('thead #hdr').exists()).toBe(true)
    expect(w.find('tfoot #ftr').exists()).toBe(true)
    expect(w.find('thead').classes()).toEqual(expect.arrayContaining(['hidden', 'print:table-header-group']))
    expect(w.find('tbody #body').exists()).toBe(true)
  })

  it('showOnScreen 讓頁首頁尾在畫面上也顯示；沒有插槽就不產生 thead / tfoot', () => {
    expect(mountArea({ showOnScreen: true }).find('thead').classes()).toContain('block')
    const bare = mount(ChptPrintArea, { slots: { default: () => 'x' } })
    mounted.push(bare)
    expect(bare.find('thead').exists()).toBe(false)
    expect(bare.find('tfoot').exists()).toBe(false)
  })

  it('print() 只印這一塊，帶入 props 的選項與事件', async () => {
    let state = { target: '', css: '', title: '' }
    vi.spyOn(window, 'print').mockImplementation(() => {
      state = {
        target: document.querySelector('[data-chpt-print-target]')?.id ?? '',
        css: document.querySelector('style[data-chpt-print]')!.textContent!,
        title: document.title,
      }
      window.dispatchEvent(new Event('afterprint'))
    })
    const w = mountArea({ title: '報表', size: 'A4', orientation: 'landscape', pageNumbers: true })
    const api = w.vm as unknown as Api
    expect(await api.print()).toBe(true)
    expect(state.target).toBe('area')
    expect(state.title).toBe('報表')
    expect(state.css).toContain('size: A4 landscape;')
    expect(state.css).toContain('counter(pages)')
    expect(w.emitted('print')).toHaveLength(1)
    expect(w.emitted('after-print')).toHaveLength(1)
  })

  it('beforePrint 回傳 false 取消；overrides 可覆蓋', async () => {
    const spy = vi.spyOn(window, 'print').mockImplementation(() => window.dispatchEvent(new Event('afterprint')))
    const w = mountArea({ beforePrint: () => false })
    const api = w.vm as unknown as Api
    expect(await api.print()).toBe(false)
    expect(spy).not.toHaveBeenCalled()
    expect(w.emitted('print')).toBeUndefined()
    expect(w.emitted('after-print')).toBeUndefined()
    expect(await api.print({ beforePrint: () => true })).toBe(true)
    await nextTick()
    expect(w.emitted('print')).toHaveLength(1)
  })
})
