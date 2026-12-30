import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { cursor, kindOf, look, onePerKind, spotsOf, tips } from './hoverSpots'
import { cleanUp, click, current, empty, extra, faint, NAMES, refresh, renamed, reverse, rotate, same, show, shown } from './liveData'

/** 看板抓回來的資料換了順序、換了項目：選取、焦點、提示都跟著同一個；不在了就放掉 */

afterEach(cleanUp)

/** 前後順序本身就是資料：累計、站良率這些數字會變，另外在各自的 spec 驗 */
const IN_SEQUENCE = ['EwmaCusumChart', 'WaterfallChart', 'YieldFunnel']

describe('順序換了：選取的還是同一個', () => {
  it.each(NAMES.filter((n) => !IN_SEQUENCE.includes(n)))('%s', async (name) => {
    let { el, spots, outside } = await show(name)
    const idle = shown(el)
    const untouched = look(el)
    for (let k = 0; k < spots.length; k++) {
      if (look(el) !== untouched) ({ el, spots, outside } = await show(name))
      const { target, at } = spots[k]
      const go = cursor()
      await go(target, at)
      await click(target, at)
      await go(outside, [-50, -50])
      const picked = extra(shown(el), idle)
      if (!picked.length) continue
      await refresh(name, rotate)
      // 點了才有的文字、按下的按鈕都還在
      expect.soft(extra(picked, shown(el)).join('\n'), kindOf(target)).toBe('')
    }
  }, 20_000)
})

/** 停在同一個位置、同一段數值範圍的（直方圖的一格、第幾筆），換了一批資料還是在那裡；代碼沒有換的（key、實驗因子的 A、B）也是 */
const BY_PLACE: Record<string, RegExp> = {
  AbcXyzChart: /abc-rect/,
  CandlestickChart: /data-candle-hit/,
  CapabilityHistogram: /ch-/,
  ContourPlot: /data-plot-area/,
  CorrelationMatrix: /./,
  DoeEffectsChart: /./,
  DotPlotChart: /SPAN/,
  EwmaCusumChart: /./,
  HexbinChart: /data-overlay/,
  HistogramChart: /data-hit/,
  MarginalScatterChart: /^rect/,
  MarimekkoChart: /SPAN|data-col-/,
  OeeChart: /line|text|rect/,
  ParallelCoordinatesChart: /data-hit/,
  StackedAreaChart: /data-layer/,
  StackedBarChart: /SPAN/,
}
/** 圖例、篩選鈕是設定，換了資料還是照著篩 */
const isSetting = (target: Element) => !!target.closest('button, label') || !!target.closest('[data-legend]')

/** 按 Esc；用掉了但畫面沒變時回傳 true */
async function wastesEscape(el: HTMLElement): Promise<boolean> {
  const before = look(el)
  const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  ;(el.querySelector('[tabindex="0"]') ?? el).dispatchEvent(e)
  await flushPromises()
  return e.defaultPrevented && look(el) === before
}

describe('整批換成別的：沒有一個是滑過或選取的，其他的就不能是淡的，也不攔 Esc', () => {
  it.each(NAMES)('%s', async (name) => {
    const other = renamed(name)
    const fresh = faint((await show(name, { change: other })).el)
    let { el, spots, outside } = await show(name)
    const untouched = look(el)
    const picks = onePerKind(name, spots)
    for (const pick of [false, true]) {
      for (const k of picks) {
        if (look(el) !== untouched) ({ el, spots, outside } = await show(name))
        const { target, at } = spots[k]
        const kind = kindOf(target)
        if (BY_PLACE[name]?.test(kind) || (pick && isSetting(target))) continue
        const go = cursor()
        await go(target, at)
        if (pick) {
          await click(target, at)
          await go(outside, [-50, -50])
        }
        if (look(el) === untouched) continue
        await refresh(name, other)
        expect.soft(faint(el).join('\n'), `${pick ? '點了' : '滑到'} ${kind}`).toBe(fresh.join('\n'))
        if (pick) expect.soft(await wastesEscape(el), `點了 ${kind}，Esc 沒有東西可清卻被用掉`).toBe(false)
      }
    }
  }, 20_000)
})

/** 離開時送的是 tooltip-hide（*-hover 的內容不會是 null） */
const TOOLTIP_HIDE = ['BoxPlotChart', 'ControlChart', 'DualAxisComboChart', 'EnterpriseHeatmap', 'EnterprisePareto', 'GanttChart', 'HorizontalBarChart', 'PieChart', 'StateTimeline', 'StatusScatterMap', 'WaterfallChart']

describe('提示框開著時一定有資料；那一個不在了就收起來，也通知外面', () => {
  it.each(NAMES)('%s', async (name) => {
    let open = false
    let slotted = false
    let step = ''
    const wrong = new Set<string>()
    const tooltip = ({ tooltipData, tooltipVisible }: { tooltipData: unknown; tooltipVisible: boolean }) => {
      slotted = true
      open ||= tooltipVisible
      if (tooltipVisible && !tooltipData) wrong.add(`沒有資料：${step}`)
      return []
    }
    const { el, outside } = await show(name, { slots: { tooltip } })
    /** 提示框現在開著嗎；自訂的內容重畫一次才知道 */
    const isOpen = async () => {
      open = false
      current().vm.$forceUpdate()
      await flushPromises()
      return open || tips(el).length > 0
    }
    const batches = [['順序換了', rotate], ['清空', empty], ['換了一批', renamed(name)]] as const
    let opened = 0
    for (const k of onePerKind(name, spotsOf(name, el))) {
      for (const [label, change] of batches) {
        const spot = spotsOf(name, el)[k]
        if (!spot) break
        step = `${label} ${kindOf(spot.target)}`
        const go = cursor()
        await go(spot.target, spot.at)
        if (!(await isOpen())) break
        opened++
        await refresh(name, change)
        if (!(await isOpen()) && !TOOLTIP_HIDE.includes(name)) {
          for (const [event, calls] of Object.entries(current().emitted())) {
            const last = (calls[calls.length - 1] as unknown[])[0]
            if (/-hover$/.test(event) && last !== null && last !== undefined) wrong.add(`${event} 沒有通知：${step}`)
          }
        }
        await go(outside, [-50, -50])
        await refresh(name, same)
      }
      await cursor()(outside, [-50, -50])
    }
    expect([...wrong].join('\n')).toBe('')
    if (slotted) expect(opened, '要真的打開過').toBeGreaterThan(0)
  }, 20_000)
})

const labelOf = (e: Element) => e.getAttribute('aria-label') ?? e.textContent

describe('鍵盤焦點：順序換了還在同一個項目上', () => {
  it.each(NAMES)('%s', async (name) => {
    const { el } = await show(name)
    const kinds = new Map<string, HTMLElement[]>()
    for (const stop of el.querySelectorAll<HTMLElement>('[tabindex], button, select, input')) kinds.set(kindOf(stop), [...(kinds.get(kindOf(stop)) ?? []), stop])
    let turned = false
    for (const [kind, list] of kinds) {
      for (const stop of new Set([list[0], list[list.length - 1]])) {
        if (!stop.isConnected) continue
        stop.focus()
        if (document.activeElement !== stop) continue
        const label = labelOf(stop)
        await refresh(name, turned ? same : reverse)
        turned = !turned
        // 名稱裡有合計、排名這些的會跟著資料變：找不到同名的，至少還要是同一個元素
        const now = document.activeElement!
        if ([...el.querySelectorAll(stop.tagName)].some((e) => kindOf(e) === kind && labelOf(e) === label)) expect.soft(el.contains(now) ? labelOf(now) : '（沒有焦點）', kind).toBe(label)
        else if (stop.isConnected) expect.soft(now === stop, kind).toBe(true)
        ;(document.activeElement as HTMLElement).blur()
        await flushPromises()
      }
    }
  })
})
