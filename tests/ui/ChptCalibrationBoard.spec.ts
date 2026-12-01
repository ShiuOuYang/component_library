import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptCalibrationBoard from '@/components/library/ui/ChptCalibrationBoard.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { Gauge, GaugeUsage } from '@/components/library/shared/calibration'

const GAUGES: Gauge[] = [
  { id: 'C-01', name: '卡尺', type: '卡尺', owner: 'CNC', interval: 180, results: [{ date: '2026-06-20', asFound: 'pass', certNo: 'X1', by: '張', note: 'ok' }] },
  {
    id: 'C-02',
    name: '分厘卡',
    owner: '品保',
    interval: 365,
    results: [
      { date: '2026-11-20', asFound: 'fail', asLeft: 'pass' },
      { date: '2025-11-18', asFound: 'pass' },
    ],
  },
  { id: 'C-03', name: '扭力扳手', interval: 90, lastCal: '2026-08-10' },
  { id: 'C-04', name: '針規', interval: 365 },
  { id: 'C-05', name: '舊卡尺', interval: 180, retired: true, lastCal: '2025-01-10' },
]
const USAGE: GaugeUsage[] = [
  { gaugeId: 'C-02', lot: 'L1', date: '2026-03-01', part: 'SFT', station: '巡檢' },
  { gaugeId: 'C-02', lot: 'L2', date: '2026-11-19' },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const gauges = ref<Gauge[]>(structuredClone(GAUGES))
  const comp = () => h(ChptCalibrationBoard, { gauges: gauges.value, 'onUpdate:gauges': (v: Gauge[]) => (gauges.value = v), usage: USAGE, today: '2026-12-01', ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { gauges, inner: () => wrapper!.findComponent(ChptCalibrationBoard) }
}
const row = (id: string) => wrapper!.find(`[data-gauge="${id}"]`)
const ids = () => wrapper!.findAll('[data-gauge]').map((r) => r.attributes('data-gauge'))

describe('ChptCalibrationBoard', () => {
  it('依急迫程度排序、狀態文字、篩選、搜尋', async () => {
    mountIt({ title: '量具' })
    expect(ids()).toEqual(['C-03', 'C-04', 'C-01', 'C-02', 'C-05'])
    expect(row('C-03').find('[data-badge]').text()).toBe('逾期 23 天')
    expect(row('C-04').find('[data-badge]').text()).toBe('未校驗')
    expect(row('C-01').find('[data-badge]').text()).toBe('剩 16 天')
    expect(row('C-05').find('[data-badge]').text()).toBe('停用')
    expect(row('C-02').find('[data-impact-flag]').exists()).toBe(true)
    expect(row('C-01').find('[data-impact-flag]').exists()).toBe(false)
    expect(wrapper!.find('[data-filter="due"]').text()).toBe('即將到期 1')
    await wrapper!.find('[data-filter="overdue"]').trigger('click')
    expect(ids()).toEqual(['C-03'])
    await wrapper!.find('[data-filter="ok"]').trigger('click')
    expect(ids()).toEqual(['C-02'])
    await wrapper!.find('[data-filter="all"]').trigger('click')
    wrapper!.findComponent(ChptInput).vm.$emit('update:modelValue', '品保')
    await nextTick()
    expect(ids()).toEqual(['C-02'])
    wrapper!.findComponent(ChptInput).vm.$emit('update:modelValue', 'zzz')
    await nextTick()
    expect(wrapper!.find('[data-none]').text()).toBe('沒有符合條件的量具')
  })

  it('展開：紀錄、影響評估、登錄合格', async () => {
    const { gauges, inner } = mountIt({ operator: '王' })
    await row('C-02').find('[data-open]').trigger('click')
    expect(row('C-02').find('[data-open]').attributes('aria-expanded')).toBe('true')
    expect(wrapper!.find('[data-interval]').text()).toBe('校驗週期 365 天，下次到期 2027-11-20')
    expect(wrapper!.find('[data-results]').text()).toContain('調整後 合格')
    expect(wrapper!.find('[data-impacts]').text()).toContain('自上次合格（2025-11-18）之後用這支量具量過 2 批')
    expect(wrapper!.findAll('[data-lot]').map((l) => l.text())).toEqual([expect.stringContaining('L1'), expect.stringContaining('L2')])
    // 登錄
    const inputs = wrapper!.find('[data-record-form]').findAllComponents(ChptInput)
    inputs[1].vm.$emit('update:modelValue', ' C-99 ')
    await nextTick()
    await wrapper!.find('[data-record]').trigger('click')
    const g2 = gauges.value.find((g) => g.id === 'C-02')!
    expect(g2.lastCal).toBe('2026-12-01')
    expect(g2.results![0]).toEqual({ date: '2026-12-01', asFound: 'pass', certNo: 'C-99', by: '王' })
    expect((inner().emitted('record')![0][0] as { result: { asFound: string } }).result.asFound).toBe('pass')
    expect(wrapper!.text()).toContain('已登錄 C-02 的校驗結果：合格')
    // 收合
    await row('C-02').find('[data-open]').trigger('click')
    expect(wrapper!.find('[data-detail]').exists()).toBe(false)
  })

  it('登錄超差、日期格式錯誤、沒有紀錄、停用不能登錄', async () => {
    const { gauges } = mountIt()
    await row('C-04').find('[data-open]').trigger('click')
    expect(wrapper!.find('[data-detail]').text()).toContain('還沒有校驗紀錄')
    expect(wrapper!.find('[data-left="fail"]').exists()).toBe(false)
    await wrapper!.find('[data-found="fail"]').trigger('click')
    expect(wrapper!.find('[data-record-warn]').exists()).toBe(true)
    await wrapper!.find('[data-left="fail"]').trigger('click')
    const date = wrapper!.find('[data-record-form]').findAllComponents(ChptInput)[0]
    date.vm.$emit('update:modelValue', '2026/12/01')
    await nextTick()
    expect(wrapper!.find('[data-record]').attributes('disabled')).toBeDefined()
    expect(wrapper!.find('[data-record-form]').text()).toContain('日期格式 YYYY-MM-DD')
    await wrapper!.find('[data-record]').trigger('click')
    expect(gauges.value.find((g) => g.id === 'C-04')!.results).toBeUndefined()
    date.vm.$emit('update:modelValue', '2026-11-30')
    await nextTick()
    await wrapper!.find('[data-record]').trigger('click')
    expect(gauges.value.find((g) => g.id === 'C-04')!.results).toEqual([{ date: '2026-11-30', asFound: 'fail', asLeft: 'fail' }])
    await row('C-05').find('[data-open]').trigger('click')
    expect(wrapper!.find('[data-record-form]').exists()).toBe(false)
  })

  it('唯讀、空狀態、expose、英文', async () => {
    const { inner } = mountIt({ readonly: true })
    await row('C-01').find('[data-open]').trigger('click')
    expect(wrapper!.find('[data-record-form]').exists()).toBe(false)
    const api = inner().vm as unknown as { summary: () => Record<string, number>; impacts: (id: string) => unknown[] }
    expect(api.summary()).toEqual({ overdue: 1, due: 1, ok: 1, never: 1, retired: 1 })
    expect(api.impacts('C-02')).toHaveLength(1)
    expect(api.impacts('nope')).toEqual([])
    wrapper!.unmount()
    mountIt({ gauges: [] })
    expect(wrapper!.text()).toContain('沒有量具資料')
    wrapper!.unmount()
    mountIt({ today: undefined, gauges: [GAUGES[3]] }, enUS)
    expect(row('C-04').find('[data-badge]').text()).toBe('Never calibrated')
    wrapper!.unmount()
    mountIt({}, enUS)
    expect(row('C-03').find('[data-badge]').text()).toBe('23 days overdue')
    expect(row('C-01').find('[data-badge]').text()).toBe('16 days left')
  })
})
