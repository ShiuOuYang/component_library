import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTrayMap from '@/components/library/ui/ChptTrayMap.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { TrayMarks } from '@/components/library/shared/trayMap'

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

type Api = { mark: (id: string, v?: string) => boolean; markNext: (v?: string) => string | null; fill: (v: string) => void }

function mountTray(props: Record<string, unknown> = {}, initial: TrayMarks = {}) {
  const marks = ref<TrayMarks>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptTrayMap, {
          rows: 2,
          cols: 3,
          ...props,
          modelValue: marks.value,
          'onUpdate:modelValue': (v: TrayMarks) => (marks.value = v),
          onMark: (id: string, v: string, prev: string) => events.push(['mark', id, v, prev]),
          onFull: () => events.push(['full']),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptTrayMap).vm as unknown as Api
  return { marks, events, api }
}
const cell = (id: string) => wrapper!.get(`[data-tray-cell="${id}"]`)
const count = (v: string) => wrapper!.get(`[data-tray-count="${v}"] strong`).text()

describe('ChptTrayMap', () => {
  it('renders the grid with headers and marks cells by click', async () => {
    const { marks, events } = mountTray()
    expect(wrapper!.findAll('button[data-tray-cell]')).toHaveLength(6)
    expect(wrapper!.findAll('[role="rowheader"]').map((r) => r.text())).toEqual(['A', 'B'])
    await cell('A2').trigger('click')
    expect(marks.value).toEqual({ A2: 'good' })
    expect(cell('A2').attributes('data-status')).toBe('good')
    expect(events).toContainEqual(['mark', 'A2', 'good', ''])
    await wrapper!.get('[data-tray-brush="ng"]').trigger('click')
    await cell('A2').trigger('click')
    expect(marks.value).toEqual({ A2: 'ng' })
    // clicking the same status again clears it
    await cell('A2').trigger('click')
    expect(marks.value).toEqual({})
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('A2')
  })

  it('fills a rectangle with shift-click and counts statuses', async () => {
    const { marks } = mountTray({ rows: 3, cols: 3 })
    await cell('A1').trigger('click')
    await cell('B3').trigger('click', { shiftKey: true })
    expect(Object.keys(marks.value).sort()).toEqual(['A1', 'A2', 'A3', 'B1', 'B2', 'B3'])
    expect(count('good')).toBe('6')
    expect(wrapper!.get('[data-tray-summary]').text()).toContain('3 / 9')
  })

  it('supports keyboard navigation and digit shortcuts', async () => {
    const { marks } = mountTray({}, {})
    const grid = wrapper!.get('[data-tray-grid]')
    cell('A1').element.focus()
    await grid.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement?.getAttribute('data-tray-cell')).toBe('A2')
    await grid.trigger('keydown', { key: 'Enter' })
    expect(marks.value).toEqual({ A2: 'good' })
    await grid.trigger('keydown', { key: 'ArrowDown' })
    await grid.trigger('keydown', { key: '2' })
    expect(marks.value).toEqual({ A2: 'good', B2: 'ng' })
    expect(wrapper!.get('[data-tray-brush="ng"]').attributes('aria-checked')).toBe('true')
    await grid.trigger('keydown', { key: 'Delete' })
    expect(marks.value).toEqual({ A2: 'good' })
    await grid.trigger('keydown', { key: 'End' })
    expect(document.activeElement?.getAttribute('data-tray-cell')).toBe('B3')
    await grid.trigger('keydown', { key: 'Home' })
    expect(document.activeElement?.getAttribute('data-tray-cell')).toBe('B1')
    expect(cell('A1').attributes('tabindex')).toBe('-1')
    expect(cell('B1').attributes('tabindex')).toBe('0')
  })

  it('skips missing pockets and fills the next empty position', async () => {
    const { marks, events, api } = mountTray({ missing: ['A2'], showNext: true, order: 'serpentine' })
    expect(cell('A2').attributes('data-missing')).toBeDefined()
    expect(api.mark('A2', 'good')).toBe(false)
    const placed = [api.markNext(), api.markNext(), api.markNext(), api.markNext(), api.markNext()]
    expect(placed).toEqual(['A1', 'A3', 'B3', 'B2', 'B1'])
    expect(api.markNext()).toBeNull()
    await nextTick()
    expect(Object.keys(marks.value)).toHaveLength(5)
    expect(events.filter((e) => e[0] === 'full')).toHaveLength(1)
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('5')
  })

  it('clears everything after a confirming second click', async () => {
    const { marks } = mountTray({}, { A1: 'good', B2: 'ng' })
    const btn = wrapper!.get('[data-tray-clear]')
    await btn.trigger('click')
    expect(Object.keys(marks.value)).toHaveLength(2)
    expect(btn.text()).toContain('確定')
    await btn.trigger('click')
    expect(marks.value).toEqual({})
  })

  it('uses custom statuses and number labels; readonly ignores input', async () => {
    const statuses = [
      { value: 'p', label: 'Pass', short: 'P', tone: 'success' },
      { value: 'f', label: 'Fail', tone: 'danger' },
    ]
    const { marks, api } = mountTray({ statuses, rowLabels: 'number', readonly: true }, { R1C1: 'f' })
    expect(cell('R1C1').text()).toBe('F')
    expect(wrapper!.find('[data-tray-brushes]').exists()).toBe(false)
    await cell('R1C2').trigger('click')
    expect(api.mark('R1C2', 'p')).toBe(false)
    expect(marks.value).toEqual({ R1C1: 'f' })
    expect(count('f')).toBe('1')
  })
})
