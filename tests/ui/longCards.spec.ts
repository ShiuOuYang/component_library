/**
 * 現場的清單與卡片（序號、盤點、點名、感測點、料盤…）有上百筆時只畫看得到的附近（shared/useRowWindow）：
 * 掃到的、填到一半的、正在確認的都不能因為沒畫出來而不見。
 */
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, type ComponentPublicInstance } from 'vue'
import ChptEnvMonitor from '@/components/library/ui/ChptEnvMonitor.vue'
import ChptEsdCheck from '@/components/library/ui/ChptEsdCheck.vue'
import ChptExtinguisherCheck from '@/components/library/ui/ChptExtinguisherCheck.vue'
import ChptFileList, { type FileListItem } from '@/components/library/ui/ChptFileList.vue'
import ChptFloorLife from '@/components/library/ui/ChptFloorLife.vue'
import ChptMoldLife from '@/components/library/ui/ChptMoldLife.vue'
import ChptMusterRoll from '@/components/library/ui/ChptMusterRoll.vue'
import ChptSerialCollector from '@/components/library/ui/ChptSerialCollector.vue'
import ChptSignInSheet from '@/components/library/ui/ChptSignInSheet.vue'
import ChptStockCount from '@/components/library/ui/ChptStockCount.vue'
import ChptToolCheckout from '@/components/library/ui/ChptToolCheckout.vue'
import { countReads } from '../shared/countReads'
import { click, drawsOnlyNearby, find, range, settled, show, type Case } from './longList'

const NOW = Date.now()
const HOUR = 3_600_000
const QUIET = { listen: false, sound: false }
const people = (n: number, area = (_: number) => '組裝區') => range(n, (i) => ({ id: `E${i}`, name: `員工 ${i}`, area: area(i) }))
const CASES: Case[] = [
  { name: 'ChptSerialCollector', component: ChptSerialCollector, props: (n) => ({ ...QUIET, modelValue: range(n, (i) => `SN${i}`) }), box: '[data-serial-list]', row: '[data-serial-item]', counts: true },
  { name: 'ChptFloorLife', component: ChptFloorLife, props: (n) => ({ sound: false, modelValue: range(n, (i) => ({ id: `R${i}`, limitHours: 168, events: [{ type: 'open', at: NOW - (i % 100) * HOUR }] })) }), box: 'ul', row: '[data-floor-life-item]', counts: true },
  { name: 'ChptMoldLife', component: ChptMoldLife, props: (n) => ({ ...QUIET, modelValue: range(n, (i) => ({ id: `M${i}`, name: `模具 ${i}`, shots: i, sincePm: i, pmInterval: 3000, life: 500_000 })) }), box: '[data-mold-list]', row: '[data-mold]', counts: true },
  { name: 'ChptEnvMonitor', component: ChptEnvMonitor, props: (n) => ({ sound: false, sensors: range(n, (i) => ({ id: `t${i}`, label: `溫度 ${i}`, value: 30, min: 20, max: 26 })) }), box: '[data-env-list]', row: '[data-sensor]', counts: true },
  { name: 'ChptFileList', component: ChptFileList, props: (n) => ({ removable: true, items: range(n, (i) => ({ name: `報告-${i}.pdf`, size: 1000 })) }), box: 'ul', row: '[data-file-item]', counts: true },
  { name: 'ChptStockCount', component: ChptStockCount, props: (n) => ({ ...QUIET, items: range(n, (i) => ({ code: `P-${i}`, systemQty: 10 })), modelValue: {} }), box: '[data-stock-count-list]', row: '[data-stock-count-row]', counts: true },
  { name: 'ChptMusterRoll', component: ChptMusterRoll, props: (n) => ({ modelValue: [{ id: 'd1', startedAt: NOW, roster: people(n), marks: {} }] }), box: '[data-ev-area] ul', row: '[data-ev-missing]', counts: true },
  { name: 'ChptEsdCheck', component: ChptEsdCheck, props: (n) => ({ ...QUIET, modelValue: range(n, (i) => ({ operator: `E${i}`, at: NOW - i, results: {}, pass: true })) }), box: '[data-esd-roster] ul', row: '[data-esd-row]', counts: true },
  { name: 'ChptExtinguisherCheck', component: ChptExtinguisherCheck, props: (n) => ({ modelValue: range(n, (i) => ({ id: `FE-${i}`, location: `第 ${i} 區`, type: 'abc', madeAt: NOW })) }), box: '[data-ext-list]', row: '[data-ext-unit]', counts: true },
  { name: 'ChptSignInSheet', component: ChptSignInSheet, props: (n) => ({ ...QUIET, roster: [], startAt: NOW, modelValue: range(n, (i) => ({ id: `E${i}`, name: `員工 ${i}`, at: NOW + i })) }), box: '[data-signin-present] ul', row: '[data-signin-record]', counts: true },
  { name: 'ChptToolCheckout', component: ChptToolCheckout, props: (n) => ({ ...QUIET, tools: range(n, (i) => ({ id: `T${i}`, name: `工具 ${i}` })), modelValue: range(n, (i) => ({ id: `l${i}`, toolId: `T${i}`, borrower: 'E1', at: NOW, dueAt: NOW + HOUR + i })) }), box: '[data-tool-list] ul', row: '[data-tool-row]', counts: true },
]
const byName = (name: string) => CASES.find((c) => c.name === name)!
/** 元件自己的方法 */
const api = <T,>({ wrapper }: Awaited<ReturnType<typeof show>>, component: unknown) => wrapper!.findComponent(component as never).vm as ComponentPublicInstance & T
/** 整個都看得到 */
const inView = (box: Element, el: Element) => {
  const [outer, inner] = [box.getBoundingClientRect(), el.getBoundingClientRect()]
  return inner.top >= outer.top && inner.bottom <= outer.bottom
}

drawsOnlyNearby(CASES)

describe('一排好幾張的卡片', () => {
  const GRIDS: [string, Record<string, unknown>][] = [
    ['ChptSerialCollector', {}],
    ['ChptFloorLife', {}],
    ['ChptMoldLife', {}],
    ['ChptEnvMonitor', {}],
    ['ChptFileList', { layout: 'grid' }],
  ]
  it.each(GRIDS)('%s：整排整排地畫，變寬變窄也不會露出空白', async (name, props) => {
    const { layout, box, rows, to } = await show(byName(name), 1000, props, undefined, { across: 4, height: () => 180 })
    const starts = () => rows().map((row) => Number(row.dataset.windowRow)).filter((at, i, all) => all[i - 1] !== at - 1)
    expect(layout.total(box())).toBe(250 * 180)
    for (const y of [900, 20_000, 44_700]) {
      await to(y)
      expect(layout.blank(box()), `捲到 ${y}`).toBe(0)
      expect(starts().every((at) => at % 4 === 0), `捲到 ${y}`).toBe(true)
      expect(rows().length, `捲到 ${y}`).toBeLessThan(80)
    }
    layout.across = 3
    layout.width = 250
    await layout.resized()
    await settled()
    expect(layout.blank(box())).toBe(0)
    expect(starts().every((at) => at % 3 === 0)).toBe(true)
  })
})

describe('ChptSerialCollector', () => {
  it('掃到很久以前掃過的：捲到那一筆，標成紅色', async () => {
    const view = await show(byName('ChptSerialCollector'), 1000)
    expect(find('[data-serial-item="SN3"]')).toBeNull()
    expect(await api<{ add: (code: string) => Promise<boolean> }>(view, ChptSerialCollector).add('sn3')).toBe(false)
    await settled()
    const row = find('[data-serial-item="SN3"]')
    expect(row.className).toContain('border-danger')
    expect(inView(view.box(), row)).toBe(true)
    expect(view.layout.blank(view.box())).toBe(0)
  })
})

describe('ChptStockCount', () => {
  it('掃到沒畫出來的料號：捲過去，游標在它的數量欄；捲走再回來打的字還在', async () => {
    const view = await show(byName('ChptStockCount'), 1000)
    api<{ locate: (code: string) => void }>(view, ChptStockCount).locate('p-900')
    await settled()
    const input = find<HTMLInputElement>('[data-stock-count-row="P-900"] input')
    expect(document.activeElement).toBe(input)
    expect(inView(view.box(), input)).toBe(true)
    input.value = '7'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await view.to(0)
    expect(document.activeElement).toBe(input)
    await view.to(28_600)
    expect(find<HTMLInputElement>('[data-stock-count-row="P-900"] input').value).toBe('7')
  })

  it('篩選之後的清單照樣捲得到；掃到被篩掉的就回到全部', async () => {
    const view = await show(byName('ChptStockCount'), 1000, { modelValue: Object.fromEntries(range(500, (i) => [`P-${i * 2}`, 9])) })
    await click([...document.querySelectorAll<HTMLElement>('[role=radio], [role=tab], button')].find((el) => el.textContent?.includes('未盤'))!)
    expect(view.layout.total(view.box())).toBe(500 * 32)
    api<{ locate: (code: string) => void }>(view, ChptStockCount).locate('P-998')
    await settled()
    expect(view.layout.total(view.box())).toBe(1000 * 32)
    expect(inView(view.box(), find('[data-stock-count-row="P-998"]'))).toBe(true)
  })
})

describe('ChptFileList', () => {
  const button = (row: Element) => row.querySelector<HTMLElement>('[data-file-remove]')!
  async function files(props: Record<string, unknown> = {}) {
    const removed: number[] = []
    const view = await show(byName('ChptFileList'), 400, {
      ...props,
      onRemove: (item: FileListItem, index: number) => {
        removed.push(index)
        view.all.value = { ...view.all.value, items: (view.all.value.items as FileListItem[]).filter((f) => f !== item) }
      },
    })
    const at = (index: number) => view.box().querySelector<HTMLElement>(`[data-window-row="${index}"]`)!
    return { ...view, removed, at }
  }

  it('問要不要刪除的時候捲走了：還在，確認之後焦點到下一個', async () => {
    const { at, to, removed } = await files()
    await to(200 * 32)
    await click(button(at(205)))
    const yes = find('[data-file-confirm-yes]')
    expect(document.activeElement).toBe(yes)
    yes.blur()
    await to(0)
    expect(yes.isConnected).toBe(true)
    await click(yes)
    expect(removed).toEqual([205])
    expect(document.activeElement?.getAttribute('aria-label')).toContain('報告-206.pdf')
  })

  it('不用確認的：焦點所在的那一列捲走了再按，也接到下一個；刪的是最後一個就往前', async () => {
    const { at, to, box, removed, layout } = await files({ confirmRemove: false })
    button(at(3)).focus()
    await to(300 * 32)
    ;(document.activeElement as HTMLElement).click()
    await settled()
    expect(removed).toEqual([3])
    expect(document.activeElement?.getAttribute('aria-label')).toContain('報告-4.pdf')
    await to(398 * 32)
    await click(button(at(398)))
    expect(document.activeElement?.getAttribute('aria-label')).toContain('報告-398.pdf')
    expect(layout.blank(box())).toBe(0)
  })
})

describe('ChptExtinguisherCheck', () => {
  it('填到一半捲走再回來，勾的、寫的都還在', async () => {
    const { rows, to } = await show(byName('ChptExtinguisherCheck'), 300)
    const id = rows()[5].dataset.extUnit!
    await click(rows()[5].querySelector<HTMLElement>('[data-ext-open]')!)
    await click(find(`[data-ext-form="${id}"] [data-ext-item="pin"] button, [data-ext-form="${id}"] [data-ext-item="pin"] input`))
    const note = find<HTMLInputElement>(`[data-ext-form="${id}"] [data-ext-note] input`)
    note.value = '插銷不見'
    note.dispatchEvent(new Event('input', { bubbles: true }))
    // 焦點在裡面的本來就會留著，這裡要看的是不在裡面的時候
    ;(document.activeElement as HTMLElement).blur()
    await to(250 * 32)
    expect(note.isConnected).toBe(true)
    await to(0)
    expect(find<HTMLInputElement>(`[data-ext-form="${id}"] [data-ext-note] input`).value).toBe('插銷不見')
  })
})

describe('ChptEnvMonitor', () => {
  it('全部靜音：沒畫出來的也算', async () => {
    const muted: string[] = []
    await show(byName('ChptEnvMonitor'), 300, { onAcknowledge: (sensor: { id: string }) => muted.push(sensor.id) })
    await click(find('[data-env-ack-all]'))
    expect(muted).toHaveLength(300)
    expect(document.querySelector('[data-env-ack-all], [data-env-ack]')).toBeNull()
  })
})

describe('ChptSignInSheet', () => {
  it('輸入工號時不重畫還沒到的人；有人到了才重畫', async () => {
    const { rows, reads } = countReads(range(300, (i) => ({ id: `E${i}`, name: `員工 ${i}`, dept: '組裝' })), 'dept')
    const wrapper = mount(ChptSignInSheet, { props: { ...QUIET, roster: rows, startAt: NOW, modelValue: [] } })
    const before = reads()
    expect(before).toBeGreaterThanOrEqual(300)
    await wrapper.get('[data-signin-manual] input').setValue('E5')
    expect(reads()).toBe(before)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.find('[data-signin-absent-id="E5"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-signin-absent-id]')).toHaveLength(299)
    await wrapper.setProps({ disabled: true })
    expect(wrapper.findAll('[data-signin-absent-id][disabled], [data-signin-absent-id][aria-disabled=true]')).toHaveLength(299)
    wrapper.unmount()
  })
})

describe('ChptMusterRoll', () => {
  it('只打一個字符合很多人：先列還沒到的 30 個，說還有幾人沒列出來', async () => {
    const marks = Object.fromEntries(range(20, (i) => [`E${i}`, { status: 'safe', at: NOW }]))
    const wrapper = mount(ChptMusterRoll, { props: { modelValue: [{ id: 'd1', startedAt: NOW, roster: people(70), marks }] } })
    const search = async (text: string) => {
      await wrapper.get('[data-ev-query] input').setValue(text)
      await wrapper.get('[data-ev-form]').trigger('submit')
      return wrapper.findAll('[data-ev-candidate]').map((el) => el.attributes('data-ev-candidate'))
    }
    expect(await search('員工')).toEqual(range(30, (i) => `E${i + 20}`))
    expect(wrapper.get('[data-ev-message]').text()).toContain('符合 70 人')
    expect(wrapper.get('[data-ev-more]').text()).toBe('還有 40 人沒有列出來，多打幾個字')
    expect(await search('員工 1')).toEqual(['E1', ...range(10, (i) => `E${i + 10}`)])
    expect(wrapper.find('[data-ev-more]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('計時每秒走一格、別區有人到了：沒變的區域不重畫', async () => {
    vi.useFakeTimers()
    try {
      const drawn: string[] = []
      const updated = function (this: ComponentPublicInstance) {
        drawn.push(`${(this.$options as { __name?: string }).__name} ${(this.$props as { area?: string }).area ?? ''}`)
      }
      const roster = people(60, (i) => ['組裝區', '倉庫', '辦公室'][i % 3])
      const wrapper = mount(ChptMusterRoll, { props: { modelValue: [{ id: 'd1', startedAt: Date.now(), roster, marks: {} }] }, global: { mixins: [{ updated }] } })
      const areas = () => drawn.filter((name) => name.startsWith('MusterArea'))
      await vi.advanceTimersByTimeAsync(3000)
      expect(drawn).toContain('ChptMusterRoll ')
      expect(areas()).toEqual([])
      await wrapper.get('[data-ev-safe="E1"]').trigger('click')
      await nextTick()
      expect(areas()).toEqual(['MusterArea 倉庫'])
      expect(wrapper.find('[data-ev-missing="E1"]').exists()).toBe(false)
      expect(wrapper.findAll('[data-ev-missing]')).toHaveLength(59)
      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }
  })
})
