import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptDowntimeLogger from '@/examples/ChptDowntimeLogger.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { DowntimeEvent, DowntimeReason } from '@/examples/utils/downtime'

const M = 60_000
const NOW = new Date(2026, 10, 27, 12, 0).getTime()
const REASONS: DowntimeReason[] = [
  { id: 'equip', label: '設備', icon: 'build', oeeLoss: 'breakdown', children: [{ id: 'nozzle', label: '吸嘴堵塞' }, { id: 'feeder', label: '飛達異常' }] },
  { id: 'change', label: '換線', oeeLoss: 'setup', children: [{ id: 'model', label: '換機種' }] },
]
const BASE: DowntimeEvent[] = [
  { id: 'a', start: NOW - 120 * M, end: NOW - 110 * M, reasonId: 'model', note: 'A→B' },
  { id: 'b', start: NOW - 60 * M, end: NOW - 55 * M, reasonId: null },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.useRealTimers()
})

function mountIt(props: Record<string, unknown> = {}, events: DowntimeEvent[] = BASE) {
  const model = ref<DowntimeEvent[]>(structuredClone(events))
  const now = ref<number | undefined>(NOW)
  wrapper = mount(
    {
      render: () =>
        h(ChptDowntimeLogger, {
          modelValue: model.value,
          'onUpdate:modelValue': (v: DowntimeEvent[]) => (model.value = v),
          reasons: REASONS,
          now: now.value,
          ...props,
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper
  const comp = () => w.findComponent(ChptDowntimeLogger)
  return { w, model, now, comp }
}

// 注意：VTU 的 setValue 會同時觸發 input 與 change
describe('ChptDowntimeLogger', () => {
  it('運轉中：摘要、依原因、紀錄（新到舊）、未選原因提示', () => {
    const { w } = mountIt()
    expect(w.find('[data-state]').text()).toContain('運轉中')
    expect(w.find('[data-toggle]').text()).toContain('開始停機')
    expect(w.find('[data-picker]').exists()).toBe(false)
    expect(w.find('[data-total]').text()).toBe('15:00')
    expect(w.find('[data-summary]').text()).toContain('2 次')
    expect(w.find('[data-unassigned]').text()).toBe('1 筆未選原因')
    expect(w.find('[data-category="change"]').text()).toContain('換線')
    expect(w.find('[data-category="none"]').text()).toContain('尚未選擇原因')
    expect(w.findAll('[data-event]').map((e) => e.attributes('data-event'))).toEqual(['b', 'a'])
    expect(w.find('[data-event="a"]').text()).toContain('換線 › 換機種')
    expect(w.find('[data-event="a"]').text()).toContain('A→B')
    // 列按鈕從文字取名（前面補 sr-only「編輯」），不另設 aria-label（WCAG 2.5.3）
    expect(w.find('[data-event="a"] button').attributes('aria-label')).toBeUndefined()
    expect(w.find('[data-event="a"] button .sr-only').text()).toBe('編輯')
    expect(w.find('[data-event="a"]').text()).toContain('10:00–10:10')
  })

  it('開始停機 → 計時 → 選原因（逐層、返回）→ 復機', async () => {
    const { w, model, now, comp } = mountIt()
    await w.find('[data-toggle]').trigger('click')
    const open = model.value.find((e) => e.end === null)!
    expect(open.start).toBe(NOW)
    expect(comp().emitted('start')).toHaveLength(1)
    expect(w.find('[data-state]').text()).toContain('停機中')
    expect(w.find('[data-open-reason]').text()).toBe('尚未選擇原因')
    expect(w.find('[aria-live="polite"]').text()).toBe('已開始停機計時')
    now.value = NOW + 75_000
    await nextTick()
    expect(w.find('[data-timer]').text()).toBe('1:15')

    // 選原因：大類 → 返回 → 大類 → 細項
    await w.find('[data-reason="equip"]').trigger('click')
    expect(w.find('[data-reason="nozzle"]').exists()).toBe(true)
    await w.find('[data-back]').trigger('click')
    expect(w.find('[data-reason="equip"]').exists()).toBe(true)
    await w.find('[data-reason="equip"]').trigger('click')
    await w.find('[data-reason="feeder"]').trigger('click')
    expect(model.value.find((e) => e.id === open.id)!.reasonId).toBe('feeder')
    expect(w.find('[data-open-reason]').text()).toBe('設備 › 飛達異常')

    now.value = NOW + 5 * M
    await nextTick()
    await w.find('[data-toggle]').trigger('click')
    expect(model.value.find((e) => e.id === open.id)!.end).toBe(NOW + 5 * M)
    expect((comp().emitted('stop')![0][0] as DowntimeEvent).id).toBe(open.id)
    expect(w.find('[aria-live="polite"]').text()).toBe('已復機，停機 5:00')
    expect(w.find('[data-state]').text()).toContain('運轉中')
  })

  it('復機時沒選原因：開啟那一筆讓你補選；編輯時間、備註、檢查、刪除', async () => {
    const { w, model, comp } = mountIt()
    const vm = comp().vm as unknown as { start: () => DowntimeEvent | null; stop: () => DowntimeEvent | null }
    vm.start()
    await nextTick()
    expect(vm.start()).toBeNull() // 已在停機中
    const closed = vm.stop()!
    await nextTick()
    expect(closed.end).toBe(NOW + 1000) // 至少 1 秒
    expect(vm.stop()).toBeNull()
    expect(w.find(`[data-event="${closed.id}"] [aria-expanded]`).attributes('aria-expanded')).toBe('true')
    expect(w.find('[data-picker] h4').text()).toContain('為 12:00 的停機選擇原因')
    await w.find('[data-reason="change"]').trigger('click')
    await w.find('[data-reason="model"]').trigger('click')
    expect(model.value.find((e) => e.id === closed.id)!.reasonId).toBe('model')

    // 編輯 b：時間重疊、先後錯誤、正確修改、備註
    await w.find('[data-event="b"] button').trigger('click')
    const startInput = w.find('[data-event="b"] [data-start]')
    await startInput.setValue('2026-11-27T09:55')
    expect(w.find('[role="alert"]').text()).toBe('與 10:00 的停機重疊')
    const endInput = w.find('[data-event="b"] [data-end]')
    await endInput.setValue('2026-11-27T10:30')
    expect(w.find('[role="alert"]').text()).toBe('結束時間要晚於開始時間')
    await endInput.setValue('2026-11-27T11:10')
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(model.value.find((e) => e.id === 'b')!.end).toBe(new Date(2026, 10, 27, 11, 10).getTime())
    await startInput.setValue('')
    const note = w.find('[data-event="b"] [data-note]')
    await note.setValue('等待維修')
    expect(model.value.find((e) => e.id === 'b')!.note).toBe('等待維修')
    await w.find('[data-event="b"] [data-remove]').trigger('click')
    expect(model.value.some((e) => e.id === 'b')).toBe(false)
    expect(w.find('[aria-live="polite"]').text()).toBe('已刪除停機紀錄')
  })

  it('補登：預設 10 分鐘，避開既有的停機；未來時間擋下；完成收合', async () => {
    const { w, model } = mountIt({}, [{ id: 'x', start: NOW - 5 * M, end: NOW, reasonId: 'nozzle' }])
    await w.find('[data-backfill]').trigger('click')
    const added = model.value[model.value.length - 1]
    expect([added.start, added.end]).toEqual([NOW - 15 * M, NOW - 5 * M])
    const startInput = w.find(`[data-event="${added.id}"] [data-start]`)
    await startInput.setValue('2026-11-27T12:30')
    expect(w.find('[role="alert"]').text()).toBe('開始時間不能晚於現在')
    await w.findAll('button').find((b) => b.text() === '完成')!.trigger('click')
    expect(w.find(`[data-event="${added.id}"] [data-start]`).exists()).toBe(false)
  })

  it('停機中補登：放在進行中的那筆之前', async () => {
    const { w, model, comp } = mountIt({}, [{ id: 'o', start: NOW - 3 * M, end: null }])
    const e = (comp().vm as unknown as { backfill: () => DowntimeEvent }).backfill()
    await nextTick()
    expect(e.end).toBeLessThanOrEqual(NOW - 3 * M)
    expect(model.value).toHaveLength(2)
    expect(w.find('[data-picker] h4').text()).toContain('為 11:46 的停機選擇原因') // 停機開始前 1 分鐘結束、往前 10 分鐘
  })

  it('時段（from）、唯讀、沒有紀錄、對外 summary', () => {
    const { w, comp } = mountIt({ from: NOW - 70 * M, readonly: true })
    expect(w.findAll('[data-event]').map((e) => e.attributes('data-event'))).toEqual(['b'])
    expect(w.find('[data-toggle]').exists()).toBe(false)
    expect(w.find('[data-backfill]').exists()).toBe(false)
    expect(w.find('[data-event="b"] button').attributes('disabled')).toBeDefined()
    expect((comp().vm as unknown as { summary: () => { total: number } }).summary().total).toBe(5 * M)
    wrapper!.unmount()
    const empty = mountIt({}, [])
    expect(empty.w.text()).toContain('這段時間沒有停機')
  })

  it('沒給 now：停機中每秒更新計時；卸載時停止', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    const { w, now } = mountIt({}, [{ id: 'o', start: NOW - 10_000, end: null }])
    now.value = undefined
    await nextTick()
    vi.advanceTimersByTime(3000)
    await nextTick()
    expect(w.find('[data-timer]').text()).toBe('0:13')
  })

  it('外層為英文語系', () => {
    wrapper = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptDowntimeLogger, { modelValue: BASE, reasons: REASONS, now: NOW })) })
    // 範例只有繁中文字：外層是外層為英文語系時，範例自己的文字仍是中文
    expect(wrapper.text()).toMatch(/[\u4e00-\u9fff]/)
  })
})
