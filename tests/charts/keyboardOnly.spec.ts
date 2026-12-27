import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSample } from './mountSample'
import { mouse } from './plotMouse'

/**
 * 只用鍵盤也看得到、點得到圖上的每一樣東西：
 * 每一種東西只佔一個 Tab 停駐點，方向鍵逐一看，Enter 等同點擊，停在哪裡看得出來
 */

let w: VueWrapper
afterEach(() => {
  w?.unmount()
  document.body.innerHTML = ''
})

const open = async (name: string, extra: Record<string, unknown> = {}) => (w = await mountSample(name, extra))
const one = <T extends Element = HTMLElement>(sel: string) => w.element.querySelector<T>(sel)
const all = (sel: string) => [...w.element.querySelectorAll<SVGElement>(sel)]
/** 可以用 Tab 停到的 */
const stops = (sel: string) => all(sel).filter((el) => el.getAttribute('tabindex') === '0')
const label = (el: Element | null) => el?.getAttribute('aria-label') ?? ''
const focused = () => document.activeElement!
const tip = () => one('.absolute[data-export-ignore]')?.textContent?.replace(/\s+/g, ' ').trim() ?? ''

/** 用 Tab 走過來（最近一次動作是鍵盤） */
async function tabTo(el: Element): Promise<void> {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
  ;(el as HTMLElement).focus()
  await flushPromises()
}
/** 用滑鼠點過去的焦點 */
async function clickTo(el: Element): Promise<void> {
  mouse(el, 'mousedown', 0, 0)
  ;(el as HTMLElement).focus()
  mouse(window, 'mouseup', 0, 0)
  await flushPromises()
}
/** 在有焦點的東西上按鍵；回傳有沒有被攔下來（沒有的話頁面照常捲動、外層的對話框會關） */
async function press(...keys: string[]): Promise<boolean> {
  let used = false
  for (const key of keys) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    focused().dispatchEvent(event)
    used = event.defaultPrevented
    await flushPromises()
    await nextTick()
  }
  return used
}

describe('GanttChart', () => {
  const day = (d: number) => `2026-03-${String(d).padStart(2, '0')}`
  /** M2 沒有任務；M3 的三個離 A2 中間點由近到遠是 C2、C3、C1 */
  const data = [
    { id: 'a1', row: 'M1', name: 'A1', start: day(2), end: day(4) },
    { id: 'a2', row: 'M1', name: 'A2', start: day(8), end: day(12) },
    { id: 'c1', row: 'M3', name: 'C1', start: day(1), end: day(3) },
    { id: 'c2', row: 'M3', name: 'C2', start: day(9), end: day(11) },
    { id: 'c3', row: 'M3', name: 'C3', start: day(14), end: day(15) },
  ]
  const rows = ['M1', 'M2', 'M3']
  const at = () => focused().getAttribute('data-key')

  it('不能編輯的：整張圖一個停駐點；←→ 同一列、↑↓ 上下有任務的列裡時間最接近的、Home／End；提示跟著走', async () => {
    await open('GanttChart', { data, rows })
    expect(one('svg[role="group"]')).not.toBeNull()
    expect(stops('.gantt-task').map((el) => el.getAttribute('data-key'))).toEqual(['a1'])
    // 沒有人聽 task-click：不說自己是按鈕
    const [first] = stops('.gantt-task')
    expect(first.getAttribute('role')).toBe('img')
    expect(label(first)).toMatch(/^A1：2026\/03\/02 .* 2026\/03\/04$/)
    await tabTo(first)
    expect(tip()).toContain('A1')
    await press('ArrowRight')
    expect([at(), tip().includes('A2')]).toEqual(['a2', true])
    // 右邊沒有了：停在原處
    expect(await press('ArrowRight')).toBe(true)
    expect(at()).toBe('a2')
    await press('ArrowDown')
    expect(at()).toBe('c2')
    await press('End')
    expect(at()).toBe('c3')
    await press('Home')
    expect(at()).toBe('c1')
    await press('ArrowUp')
    expect(at()).toBe('a1')
    expect(stops('.gantt-task').map((el) => el.getAttribute('data-key'))).toEqual(['a1'])
    // 其他的鍵留給瀏覽器
    expect(await press('x')).toBe(false)
    ;(focused() as HTMLElement).blur()
    await flushPromises()
    expect(tip()).toBe('')
  })

  it('Enter、空白鍵等同點一下；Esc 收起提示，再按一次交給外層；用滑鼠點的不另外跳出提示', async () => {
    const click = vi.fn()
    await open('GanttChart', { data, rows, onTaskClick: click })
    const [first] = stops('.gantt-task')
    expect(first.getAttribute('role')).toBe('button')
    await tabTo(first)
    await press('ArrowRight', 'Enter', ' ')
    expect(click.mock.calls.map(([e]) => e.key)).toEqual(['a2', 'a2'])
    expect(await press('Escape')).toBe(true)
    expect(tip()).toBe('')
    expect(await press('Escape')).toBe(false)
    ;(focused() as HTMLElement).blur()
    await clickTo(stops('.gantt-task')[0])
    expect(tip()).toBe('')
  })

  it('列名：有人聽 row-click 才停得到，↑↓、Home／End 換列，Enter 送出一次', async () => {
    await open('GanttChart', { data, rows })
    expect(all('[data-row-button]')).toEqual([])
    w.unmount()
    const click = vi.fn()
    await open('GanttChart', { data, rows, onRowClick: click })
    expect(stops('[data-row-button]').map(label)).toEqual(['M1'])
    await tabTo(stops('[data-row-button]')[0])
    await press('ArrowDown')
    expect(label(focused())).toBe('M2')
    await press('End')
    expect(label(focused())).toBe('M3')
    await press('ArrowDown')
    expect(label(focused())).toBe('M3')
    ;(focused() as HTMLElement).click()
    expect(click).toHaveBeenCalledTimes(1)
    expect(click.mock.calls[0][0]).toMatchObject({ row: 'M3' })
    await press('Home')
    expect(label(focused())).toBe('M1')
    expect(await press('Enter')).toBe(false)
  })
})

describe('UpSetChart：集合', () => {
  it('有人聽 set-click 才停得到；↑↓ 換集合、Enter 等同點擊、Esc 先收提示', async () => {
    await open('UpSetChart')
    expect(all('[data-set][tabindex]')).toEqual([])
    w.unmount()
    const click = vi.fn()
    await open('UpSetChart', { onSetClick: click })
    const names = all('[data-set]').map((el) => el.getAttribute('data-set'))
    expect(stops('[data-set]')).toHaveLength(1)
    await tabTo(stops('[data-set]')[0])
    expect(label(focused())).toMatch(new RegExp(`^${names[0]}：.*2.*50`))
    expect(all('[data-set-ring]')).toHaveLength(1)
    await press('ArrowDown')
    expect(focused().getAttribute('data-set')).toBe(names[1])
    expect(focused().querySelector('[data-set-ring]')).not.toBeNull()
    await press('End')
    expect(focused().getAttribute('data-set')).toBe(names[2])
    await press('ArrowDown', 'Enter')
    expect(click).toHaveBeenCalledTimes(1)
    expect(click.mock.calls[0][0]).toMatchObject({ name: names[2] })
    await press('Home', ' ')
    expect(click.mock.calls[1][0]).toMatchObject({ name: names[0] })
    expect(await press('Escape')).toBe(true)
    expect(await press('Escape')).toBe(false)
    expect(await press('x')).toBe(false)
    ;(focused() as HTMLElement).blur()
    await nextTick()
    expect(all('[data-set-ring]')).toEqual([])
  })

  it('可以篩選時名稱說得出目前是包含、排除還是不限', async () => {
    await open('UpSetChart', { filterable: true, onSetClick: () => {} })
    const [first] = stops('[data-set]')
    await tabTo(first)
    const before = label(focused())
    await press('Enter')
    expect(label(focused())).not.toBe(before)
  })
})

describe('SankeyChart：連線', () => {
  const links = [
    { source: '進料', target: 'A 線', value: 60 },
    { source: '進料', target: 'B 線', value: 40 },
    { source: 'A 線', target: '良品', value: 50 },
    { source: 'A 線', target: '報廢', value: 10 },
    { source: 'B 線', target: '良品', value: 40 },
  ]
  const nodes = ['進料', 'A 線', 'B 線', '良品', '報廢'].map((id) => ({ id }))
  const at = () => label(focused()).split(',')[0]

  it('節點之後是連線：↑↓ 同一段、←→ 上下游最大的那一條、Home／End；停著的那一條有外框、有提示', async () => {
    await open('SankeyChart', { nodes, links })
    expect(stops('[data-link-stop]')).toHaveLength(1)
    const [first] = stops('[data-link-stop]')
    expect(first.getAttribute('role')).toBe('img')
    await tabTo(first)
    const begin = at()
    expect(begin).toMatch(/^進料 → /)
    expect(tip()).toContain('進料')
    expect(all('[data-link-ring]')).toHaveLength(1)
    await press('Home')
    const top = at()
    await press('End')
    const bottom = at()
    expect([top, bottom].sort()).toEqual(['進料 → A 線', '進料 → B 線'])
    // 到底了停在原處
    expect(await press('ArrowDown')).toBe(true)
    expect(at()).toBe(bottom)
    await press('ArrowUp')
    expect(at()).toBe(top)
    if (at() !== '進料 → A 線') await press('ArrowDown')
    await press('ArrowRight')
    expect(at()).toBe('A 線 → 良品')
    // 再過去沒有了
    await press('ArrowRight')
    expect(at()).toBe('A 線 → 良品')
    await press('ArrowLeft')
    expect(at()).toBe('進料 → A 線')
    expect(await press('x')).toBe(false)
    ;(focused() as HTMLElement).blur()
    await nextTick()
    expect([all('[data-link-ring]').length, tip()]).toEqual([0, ''])
  })

  it('Enter 等同點擊；Esc 先收提示、再取消追蹤、最後交給外層；用滑鼠點的不畫外框', async () => {
    const click = vi.fn()
    await open('SankeyChart', { nodes, links, onLinkClick: click, selectable: true, selected: 'A 線' })
    const [first] = stops('[data-link-stop]')
    expect(first.getAttribute('role')).toBe('button')
    await tabTo(first)
    await press('Enter', ' ')
    expect(click).toHaveBeenCalledTimes(2)
    expect(click.mock.calls[0][0]).toMatchObject({ source: '進料' })
    expect(await press('Escape')).toBe(true)
    expect(tip()).toBe('')
    expect(w.props('selected')).toBe('A 線')
    expect(await press('Escape')).toBe(true)
    expect(w.props('selected')).toBeNull()
    expect(await press('Escape')).toBe(false)
    ;(focused() as HTMLElement).blur()
    await clickTo(stops('[data-link-stop]')[0])
    expect(all('[data-link-ring]')).toEqual([])
  })
})

describe('ParallelCoordinatesChart：逐條看線', () => {
  const lines = () => one<SVGElement>('[data-hit]')!
  const live = () => one('[aria-live]')!.textContent!.trim()

  it('↑↓ 照這條軸上的高低、←→ 換一條軸（還是同一條線）、Home／End；念出名稱與這條軸的數值', async () => {
    await open('ParallelCoordinatesChart', { labelKey: 'id' })
    expect([lines().getAttribute('role'), label(lines())]).toEqual(['img', expect.stringContaining('↑↓')])
    await tabTo(lines())
    expect(one('[data-lines-focus]')).not.toBeNull()
    expect(one('[data-lines-mark]')).toBeNull()
    // 溫度：r1 90 最高、r3 10 最低
    await press('ArrowDown')
    expect(live()).toMatch(/r1.*溫度.*90/)
    expect(tip()).toContain('r1')
    await press('ArrowDown')
    expect(live()).toMatch(/r2.*溫度.*60/)
    await press('End')
    expect(live()).toMatch(/r3.*溫度.*10/)
    await press('ArrowRight')
    expect(live()).toMatch(/r3.*壓力.*9/)
    // 壓力：r3 最高，再往上停在原處
    await press('ArrowUp')
    expect(live()).toMatch(/r3.*壓力/)
    await press('ArrowDown')
    expect(live()).toMatch(/r2.*壓力.*5/)
    await press('ArrowLeft', 'ArrowLeft', 'Home')
    expect(live()).toMatch(/r1.*溫度/)
    expect(one('[data-lines-mark]')).not.toBeNull()
    ;(focused() as HTMLElement).blur()
    await nextTick()
    expect([one('[data-lines-focus]'), tip()]).toEqual([null, ''])
  })

  it('框選後只走符合的；Enter 送出 line-click；Esc 先放開這條線、再清框選、最後交給外層', async () => {
    const click = vi.fn()
    await open('ParallelCoordinatesChart', { labelKey: 'id', brushes: { a: [0, 70] }, onLineClick: click })
    expect(lines().getAttribute('role')).toBe('button')
    await tabTo(lines())
    // 還沒停在任何一條上
    expect(await press('Enter')).toBe(false)
    await press('ArrowUp')
    expect(live()).toMatch(/r3/)
    await press('ArrowUp')
    expect(live()).toMatch(/r2/)
    await press('ArrowUp')
    expect(live()).toMatch(/r2/)
    await press('Enter')
    expect(click).toHaveBeenCalledTimes(1)
    expect(click.mock.calls[0][0]).toMatchObject({ id: 'r2' })
    expect(await press('Escape')).toBe(true)
    expect(w.props('brushes')).toEqual({ a: [0, 70] })
    expect(await press('Escape')).toBe(true)
    expect(w.props('brushes')).toEqual({})
    expect(await press('Escape')).toBe(false)
  })

  it('這條線在旁邊的軸上沒有值：換成高度最接近的', async () => {
    const data = [{ id: 'r1', a: 90, b: null, c: 1 }, { id: 'r2', a: 60, b: 9, c: 2 }, { id: 'r3', a: 10, b: 1, c: 3 }]
    await open('ParallelCoordinatesChart', { labelKey: 'id', data })
    await tabTo(lines())
    await press('Home')
    expect(live()).toMatch(/r1/)
    await press('ArrowRight')
    expect(live()).toMatch(/r2.*壓力.*9/)
  })
})

describe('SunburstChart、ParallelCoordinatesChart：焦點停在哪裡', () => {
  it('中心的「回上層」停到時畫一圈，離開或回到最上層就收掉；用滑鼠點的不畫', async () => {
    await open('SunburstChart', { path: ['SMT'] })
    const back = () => all('g[role="button"]:not([data-arc])')[0]
    expect(label(back())).toContain('回到')
    await clickTo(back())
    expect(one('[data-back-ring]')).toBeNull()
    ;(focused() as HTMLElement).blur()
    await tabTo(back())
    expect(one('[data-back-ring]')).not.toBeNull()
    ;(focused() as HTMLElement).blur()
    await nextTick()
    expect(one('[data-back-ring]')).toBeNull()
    await tabTo(back())
    await press('Enter')
    expect(w.props('path')).toEqual([])
    expect(one('[data-back-ring]')).toBeNull()
    expect(focused().getAttribute('data-arc')).toBe('SMT')
  })

  it('平行座標的軸名稱：鍵盤停到才有外框，用滑鼠拖過的不留著', async () => {
    await open('ParallelCoordinatesChart')
    const title = all('g[role="button"]').find((el) => el.querySelector('[data-title-hit]'))!
    const box = () => title.querySelectorAll('rect')[1].style.stroke
    await clickTo(title)
    expect(box()).toBe('none')
    title.blur()
    await tabTo(title)
    expect(box()).not.toBe('none')
    title.blur()
    await nextTick()
    expect(box()).toBe('none')
  })
})

describe('StackedAreaChart：↑↓ 換系列', () => {
  const plot = () => one<SVGElement>('[data-plot]')!
  const strong = () => all('.font-semibold').map((el) => el.textContent!.trim())
  const faded = () => all('[data-layer]').filter((el) => Number(getComputedStyle(el).opacity || 1) < 1 || Number(el.getAttribute('opacity') ?? 1) < 1 || Number(el.getAttribute('fill-opacity') ?? 1) < 0.5).length

  it('沒有綁 v-model:selected 也看得出停在哪個系列；Enter 送出 series-click；Esc 最後放開它', async () => {
    const click = vi.fn()
    await open('StackedAreaChart', { onSeriesClick: click })
    await tabTo(plot())
    expect(await press('Enter')).toBe(false)
    await press('ArrowRight', 'ArrowUp')
    const top = strong().join()
    expect(top).not.toBe('')
    await press('Enter')
    await press('ArrowDown')
    expect(strong().join()).not.toBe(top)
    await press(' ')
    const keys = click.mock.calls.map(([k]) => k)
    expect(keys).toHaveLength(2)
    expect(keys[0]).not.toBe(keys[1])
    expect(faded()).toBeGreaterThan(0)
    // Esc：先收提示，再放開系列，最後交給外層
    expect(await press('Escape')).toBe(true)
    expect(await press('Escape')).toBe(true)
    expect(faded()).toBe(0)
    expect(await press('Escape')).toBe(false)
  })

  it('↑↓ 選到的，離開圖還在；:selected 固定不選的，離開就放開', async () => {
    const leave = async (extra: Record<string, unknown>) => {
      await open('StackedAreaChart', extra)
      await tabTo(plot())
      await press('ArrowUp')
      expect(faded()).toBeGreaterThan(0)
      ;(focused() as HTMLElement).blur()
      await nextTick()
      const left = faded()
      w.unmount()
      return left
    }
    expect(await leave({})).toBeGreaterThan(0)
    expect(await leave({ selected: null })).toBeGreaterThan(0)
    expect(await leave({ selected: null, 'onUpdate:selected': () => {} })).toBe(0)
  })
})

describe('BoxPlotChart：這一組的點', () => {
  const live = () => one('[aria-live]')!.textContent!.trim()
  // A：離群值在上下兩邊；B：沒有
  const data = [
    ...[1, 50, 51, 52, 53, 54, 55, 99, 98].map((v, i) => ({ g: 'A', v, id: `a${i}` })),
    ...[10, 11, 12, 13].map((v, i) => ({ g: 'B', v, id: `b${i}` })),
  ]
  it('↑↓ 由箱子往外一個一個看，到底停住；念出名稱、數值、是不是離群；Enter 送出那一點', async () => {
    const [point, group] = [vi.fn(), vi.fn()]
    await open('BoxPlotChart', { data, nameField: 'id', onPointClick: point, onGroupClick: group })
    const svg = one<SVGElement>('svg[tabindex="0"]')!
    expect(label(svg)).toContain('上下鍵看這一組的點')
    await tabTo(svg)
    await press('ArrowRight')
    const box = live()
    await press('ArrowUp')
    expect(live()).toMatch(/a8 98.*離群/)
    expect(tip()).toContain('a8')
    await press('ArrowUp', 'ArrowUp')
    expect(live()).toMatch(/a7 99/)
    await press('Enter')
    expect(point.mock.calls.map(([e]) => e.datum.id)).toEqual(['a7'])
    await press('ArrowDown', 'ArrowDown')
    expect(live()).toBe(box)
    await press('Enter')
    expect(group).toHaveBeenCalledTimes(1)
    await press('ArrowDown')
    expect(live()).toMatch(/a0 1/)
    // 沒有點的組：停在箱子上
    await press('ArrowRight')
    const b = live()
    await press('ArrowUp')
    expect(live()).toBe(b)
  })

  it('圖上沒有畫出任何點：說明不提上下鍵', async () => {
    await open('BoxPlotChart', { data: data.filter((d) => d.g === 'B') })
    expect(label(one('svg[tabindex="0"]'))).not.toContain('上下鍵')
  })
})

describe('BeeswarmChart：組名', () => {
  it.each(['horizontal', 'vertical'])('%s：有人聽 group-click 才停得到；方向鍵換組、Enter 等同點擊，圖本身不跟著動', async (orientation) => {
    await open('BeeswarmChart', { orientation })
    expect(one('.bs-svg')!.getAttribute('role')).toBe('img')
    expect(all('[data-group-label][tabindex]')).toEqual([])
    w.unmount()
    const click = vi.fn()
    await open('BeeswarmChart', { orientation, onGroupClick: click })
    expect(one('.bs-svg')!.getAttribute('role')).toBe('group')
    expect(stops('[data-group-label]')).toHaveLength(1)
    await tabTo(stops('[data-group-label]')[0])
    expect(label(focused())).toMatch(/^早班：.*3.*52/)
    expect(all('[data-label-ring]')).toHaveLength(1)
    await press('ArrowDown')
    expect(label(focused())).toMatch(/^晚班：/)
    await press('ArrowRight', 'Enter')
    expect(click.mock.calls.map(([g]) => g.name)).toEqual(['晚班'])
    await press('ArrowLeft', ' ')
    expect(click.mock.calls.map(([g]) => g.name)).toEqual(['晚班', '早班'])
    await press('End')
    expect(label(focused())).toMatch(/^晚班：/)
    await press('Home')
    expect(label(focused())).toMatch(/^早班：/)
    expect(tip()).toBe('')
    expect(await press('x')).toBe(false)
    ;(focused() as HTMLElement).blur()
    await nextTick()
    expect(all('[data-label-ring]')).toEqual([])
  })
})

describe('GageRRChart：每張圖', () => {
  const text = () => focused().getAttribute('aria-valuetext')!

  it('六張圖都停得到，←→ 逐一看，念得出看到的是哪一個；到底停住', async () => {
    await open('GageRRChart')
    const panels = all('svg[role="slider"]')
    expect(panels).toHaveLength(6)
    expect(panels.every((el) => el.getAttribute('tabindex') === '0' && label(el).includes('← →'))).toBe(true)
    for (const el of panels) {
      await tabTo(el)
      const n = Number(el.getAttribute('aria-valuemax'))
      expect(n).toBeGreaterThan(1)
      expect(el.getAttribute('aria-valuenow')).toBe('1')
      const first = text()
      expect(first).not.toBe('')
      expect(tip()).not.toBe('')
      await press('ArrowRight')
      expect(el.getAttribute('aria-valuenow')).toBe('2')
      expect(text()).not.toBe(first)
      await press('End', 'ArrowRight')
      expect(el.getAttribute('aria-valuenow')).toBe(String(n))
      await press('Home', 'ArrowLeft')
      expect(text()).toBe(first)
      ;(el as unknown as HTMLElement).blur()
      await nextTick()
      expect(tip()).toBe('')
    }
  })

  it('作業員 × 零件的圖：↑↓ 是另一位作業員量的同一個零件；Enter 標示、Esc 依序清除', async () => {
    const click = vi.fn()
    await open('GageRRChart', { onCellClick: click, selectedPart: null })
    const range = all('svg[role="slider"]').find((el) => label(el).includes('UCL'))!
    await tabTo(range)
    await press('ArrowRight')
    expect(text()).toMatch(/P2 · .* A/)
    await press('ArrowDown')
    expect(text()).toMatch(/P2 · .* B/)
    await press('ArrowDown', 'ArrowDown')
    expect(text()).toMatch(/P2 · .* C/)
    await press('ArrowUp', 'ArrowUp', 'ArrowUp')
    expect(text()).toMatch(/P2 · .* A/)
    await press('Enter')
    expect(click.mock.calls[0][0]).toMatchObject({ part: 'P2', operator: 'A' })
    expect(w.props('selectedPart')).toBe('P2')
    expect(await press('Escape')).toBe(true)
    expect([w.props('selectedPart'), tip() !== '']).toEqual([null, true])
    expect(await press('Escape')).toBe(true)
    expect(tip()).toBe('')
    expect(await press('Escape')).toBe(false)
    expect(await press('x')).toBe(false)
  })

  it('用滑鼠點過的地方，方向鍵從那裡接著走；零件變少時停在最後一個', async () => {
    await open('GageRRChart')
    const byPart = all('svg[role="slider"]').find((el) => el.querySelector('[data-part]'))!
    ;(byPart.querySelector('[data-part="P4"]') as unknown as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(byPart.getAttribute('aria-valuenow')).toBe('4')
    await tabTo(byPart)
    await press('ArrowRight')
    expect(text()).toContain('P5')
    const rows = (w.props('data') as { part: string }[]).filter((d) => ['P1', 'P2', 'P3'].includes(d.part))
    await w.setProps({ data: rows })
    await flushPromises()
    expect([byPart.getAttribute('aria-valuemax'), byPart.getAttribute('aria-valuenow')]).toEqual(['3', '3'])
  })
})
