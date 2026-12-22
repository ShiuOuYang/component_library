import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import GanttChart from '@/components/library/charts/GanttChart.vue'
import { ganttConflicts, ganttCriticalPath, ganttDue, ganttOverdue, ganttSlack } from '@/components/library/charts/utils/gantt'

/**
 * 排程檢查：關鍵路徑、逾期、同列重疊。
 * 版面同 GanttChart.spec.ts：繪圖區 800px、10/1～10/11 → 一天 80px。2026-10-04 是星期日。
 */
const DAY = 86_400_000
const DAY_PX = 80
const local = (m: number, d: number, h = 0) => new Date(2026, m - 1, d, h)
const xAt = (date: Date) => ((date.getTime() - local(10, 1).getTime()) / DAY) * DAY_PX

const TASKS = [
  { id: 'a', row: 'M1', name: 'A', start: local(10, 2), end: local(10, 4), status: 'done' },
  { id: 'b', row: 'M1', name: 'B', start: local(10, 5), end: local(10, 8), status: 'running', dependsOn: 'a' },
  { id: 'c', row: 'M2', name: 'C', start: '2026-10-03', end: '2026-10-03', status: 'planned' },
  { id: 'd', row: 'M1', name: 'D', start: local(10, 7), end: local(10, 9), status: 'planned' },
  { id: 'm', row: 'M2', name: '驗收', start: local(10, 9), dependsOn: ['b', 'c'] },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.useRealTimers()
})

async function mountGantt(props: Record<string, unknown> = {}) {
  wrapper = mount(GanttChart, {
    props: {
      data: TASKS,
      width: 1000,
      height: 400,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      labelWidth: 200,
      timeDomain: [local(10, 1), local(10, 11)],
      today: local(10, 6),
      ...props,
    },
    attachTo: document.body,
  })
  await nextTick()
  await nextTick()
  return wrapper
}
const taskEl = (w: VueWrapper, key: string) => w.find(`.gantt-task[data-key="${key}"]`)
const withClass = (w: VueWrapper, cls: string) => w.findAll('.gantt-task').filter((g) => g.classes(cls)).map((g) => g.attributes('data-key')).sort()
const tipText = async (w: VueWrapper, key: string) => {
  await taskEl(w, key).trigger('mouseenter', { clientX: 100, clientY: 20 })
  return w.find('[role="tooltip"]').text()
}

describe('GanttChart：排程檢查', () => {
  it('預設不顯示', async () => {
    const w = await mountGantt()
    expect(w.find('[data-checks]').exists()).toBe(false)
    expect(withClass(w, 'is-critical')).toEqual([])
  })

  it('關鍵路徑：標出任務與箭頭；只強調時其他變淡（v-model:criticalOnly）；提示寫可延後多久', async () => {
    const w = await mountGantt({ showCritical: true })
    expect(w.find('[data-critical-toggle]').text()).toBe('關鍵路徑 3 項，2026/10/09 完成')
    expect(withClass(w, 'is-critical')).toEqual(['a', 'b', 'm'])
    expect(w.findAll('.gantt-link.is-critical')).toHaveLength(2)
    expect(withClass(w, 'is-dim')).toEqual([])
    await w.find('[data-critical-toggle]').trigger('click')
    expect(w.emitted('update:criticalOnly')).toEqual([[true]])
    expect(withClass(w, 'is-dim')).toEqual(['c', 'd'])
    expect(w.findAll('.gantt-link.is-dim')).toHaveLength(1)
    expect(await tipText(w, 'a')).toContain('可延後 1 天，不影響後續任務')
    // 10/4 是星期日：不算餘裕
    await w.setProps({ nonWorkingDays: [0, 6] })
    expect(await tipText(w, 'a')).toContain('延後就會影響後續任務')
    // 沒有相依關係就沒有關鍵路徑
    await w.setProps({ data: TASKS.map((t) => ({ ...t, dependsOn: null })) })
    expect(w.find('[data-checks]').exists()).toBe(false)
  })

  it('逾期：紅框與到今天的尾巴、‹ › 跳過去並說明；點任務後取消標示', async () => {
    const w = await mountGantt({ showOverdue: true })
    expect(w.find('[data-check="overdue"]').text()).toContain('逾期 1 項')
    expect(withClass(w, 'is-overdue')).toEqual(['c'])
    const tail = w.find('[data-overdue-tail]')
    expect(Number(tail.attributes('x1'))).toBeCloseTo(xAt(local(10, 4)))
    expect(Number(tail.attributes('x2'))).toBeCloseTo(xAt(local(10, 6)))
    await w.find('[data-check="overdue"] [data-check-next]').trigger('click')
    expect(w.find('[data-check-text]').text()).toBe('C：逾期 2 天')
    expect(withClass(w, 'is-highlighted')).toEqual(['c'])
    expect(await tipText(w, 'c')).toContain('逾期 2 天')
    await taskEl(w, 'b').trigger('click')
    expect(w.find('[data-check-text]').text()).toBe('')
    expect(withClass(w, 'is-highlighted')).toEqual([])
    // 自訂哪些狀態算完成；沒有逾期時寫 0，沒有按鈕
    await w.setProps({ doneStatuses: ['done', 'planned'] })
    expect(w.find('[data-check="overdue"]').text()).toBe('逾期 0 項')
    expect(w.find('[data-check-next]').exists()).toBe(false)
  })

  it('同列重疊：標出重疊的時間、跳過去時兩個任務都框起來；隱藏的狀態不算', async () => {
    const w = await mountGantt({ showConflicts: true })
    expect(w.find('[data-check="conflict"]').text()).toContain('同列重疊 1 處')
    const rect = w.find('[data-conflict]')
    expect(Number(rect.attributes('x'))).toBeCloseTo(xAt(local(10, 7)))
    expect(Number(rect.attributes('width'))).toBeCloseTo(DAY_PX)
    await w.find('[data-check="conflict"] [data-check-prev]').trigger('click')
    expect(w.find('[data-check-text]').text()).toBe('D：與 B 重疊 1 天')
    expect(withClass(w, 'is-highlighted')).toEqual(['b', 'd'])
    expect(await tipText(w, 'b')).toContain('與 D 重疊 1 天')
    await w.setProps({ hiddenStatuses: ['running'] })
    expect(w.find('[data-check="conflict"]').text()).toBe('同列重疊 0 處')
  })

  it('checks() 與 jumpCheck()；資料更新後重新檢查並取消標示', async () => {
    const w = await mountGantt({ showCritical: true, showOverdue: true, showConflicts: true })
    const api = w.vm as unknown as { checks: () => Record<string, unknown[]>; jumpCheck: (k: string, d: number) => boolean }
    expect(api.checks()).toEqual({
      critical: ['a', 'b', 'm'],
      overdue: ['c'],
      conflicts: [{ first: 'b', second: 'd', start: local(10, 7), end: local(10, 8) }],
    })
    expect(api.jumpCheck('conflict', 1)).toBe(true)
    await nextTick()
    expect(withClass(w, 'is-highlighted')).toEqual(['b', 'd'])
    await w.setProps({ data: TASKS.filter((t) => t.id !== 'd') })
    expect(withClass(w, 'is-highlighted')).toEqual([])
    expect(api.jumpCheck('conflict', 1)).toBe(false)
  })

  it('縮放中跳到畫面外的任務：移到看得到的地方', async () => {
    const w = await mountGantt({ showOverdue: true, timeDomain: [local(10, 7), local(10, 11)] })
    expect(taskEl(w, 'c').exists()).toBe(false)
    await w.find('[data-check-next]').trigger('click')
    await nextTick()
    expect(taskEl(w, 'c').exists()).toBe(true)
  })

  it('沒畫今天線時，逾期也會隨時間更新', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(local(10, 7, 23))
    const w = await mountGantt({ showOverdue: true, showToday: false, today: undefined })
    expect(w.find('[data-check="overdue"]').text()).toContain('逾期 1 項')
    vi.setSystemTime(local(10, 8, 1))
    vi.advanceTimersByTime(60_000)
    await nextTick()
    expect(w.find('[data-check="overdue"]').text()).toContain('逾期 2 項')
  })
})

describe('排程檢查的計算', () => {
  const task = (start: number, end: number, extra: Record<string, unknown> = {}) => ({ index: 0, key: '', row: '', label: '', start, end, displayEnd: end, progress: null, status: '', milestone: false, ...extra })

  it('ganttCriticalPath：每一步取最晚結束的前置任務；一樣晚的都算；繞圈也會停', () => {
    const ts = [task(0, 2), task(2, 5), task(2, 4), task(5, 6), task(8, 20)]
    const links = [{ from: 0, to: 1 }, { from: 0, to: 2 }, { from: 1, to: 3 }, { from: 2, to: 3 }]
    // 任務 4 最晚，但和其他任務沒有關係
    expect(ganttCriticalPath(ts, links)).toEqual([0, 1, 3])
    expect(ganttCriticalPath([task(0, 2), task(0, 2), task(2, 3)], [{ from: 0, to: 2 }, { from: 1, to: 2 }])).toEqual([0, 1, 2])
    expect(ganttCriticalPath([task(0, 2), task(2, 3)], [{ from: 0, to: 1 }, { from: 1, to: 0 }])).toEqual([0, 1])
    expect(ganttCriticalPath(ts, [])).toEqual([])
  })

  it('ganttSlack：取最緊的後續任務，扣掉非工作時間；已經重疊時為 0', () => {
    const ts = [task(0, 2), task(5, 6), task(9, 10), task(1, 3)]
    const links = [{ from: 0, to: 1 }, { from: 0, to: 2 }, { from: 1, to: 2 }]
    expect([...ganttSlack(ts, links)]).toEqual([[0, 3], [1, 3]])
    expect([...ganttSlack(ts, links, () => 2)]).toEqual([[0, 1], [1, 1]])
    expect([...ganttSlack(ts, [{ from: 0, to: 3 }])]).toEqual([[0, 0]])
  })

  it('ganttDue / ganttOverdue：只寫日期的里程碑算到那一天結束；進度 100% 不算逾期', () => {
    const m = task(local(10, 6).getTime(), local(10, 6).getTime(), { milestone: true })
    expect(ganttDue(m)).toBe(local(10, 7).getTime())
    expect(ganttDue({ ...m, end: local(10, 6, 9).getTime() })).toBe(local(10, 6, 9).getTime())
    expect(ganttOverdue([m], local(10, 6, 12).getTime())).toEqual([])
    expect(ganttOverdue([m], local(10, 7).getTime())).toEqual([0])
    const ts = [task(0, 8), task(0, 5), task(0, 5, { progress: 1 }), task(0, 5, { status: 'done' }), task(0, 20)]
    expect(ganttOverdue(ts, 10)).toEqual([1, 0])
  })

  it('ganttConflicts：長任務裡的每一個都算；首尾相接與里程碑不算', () => {
    const ts = [task(0, 10), task(2, 3), task(4, 12), task(12, 13), task(5, 5, { milestone: true })]
    expect(ganttConflicts(ts, [[0, 1, 2, 4, 3]])).toEqual([
      { row: 0, first: 0, second: 1, start: 2, end: 3 },
      { row: 0, first: 0, second: 2, start: 4, end: 10 },
    ])
  })
})
