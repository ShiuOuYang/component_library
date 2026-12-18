import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptRespiratorFit from '@/components/library/ui/ChptRespiratorFit.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { FitMask, FitRecord } from '@/components/library/shared/respiratorFit'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const MASKS: FitMask[] = [
  { id: 'h1', name: '3M 6200', type: 'halfMask', sizes: ['S', 'M', 'L'] },
  { id: 'f1', name: '3M 6800', type: 'fullFace' },
]
const IDS = ['normal1', 'deep', 'sideToSide', 'upDown', 'talking', 'bending', 'normal2']

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(T0)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = { setFactor: (id: string, v: number | null) => void; record: () => FitRecord | null; reset: () => void }

function mountIt(props: Record<string, unknown> = {}, initial: FitRecord[] = []) {
  const records = ref<FitRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptRespiratorFit, {
          masks: MASKS,
          operator: 'Safety',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: FitRecord[]) => (records.value = v),
          onRecord: (r: FitRecord) => events.push(['record', r.overall, r.pass]),
          onFail: (r: FitRecord) => events.push(['fail', r.person]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const fit = wrapper.findComponent(ChptRespiratorFit)
  return { records, events, fit, api: fit.vm as unknown as Api }
}

async function fill(fit: ReturnType<typeof mountIt>['fit'], person: string, mask: string) {
  await fit.find('[data-rf-person] input').setValue(person)
  fit.findComponent({ name: 'ChptSelect' }).vm.$emit('update:modelValue', mask)
  await fit.vm.$nextTick()
}

describe('ChptRespiratorFit', () => {
  it('預設 8 個動作，做鬼臉標示不列入計算', () => {
    const { fit } = mountIt()
    expect(fit.findAll('[data-rf-exercise]')).toHaveLength(8)
    expect(fit.find('[data-rf-exercise="grimace"]').text()).toContain('不列入計算')
    expect(fit.find('[data-rf-overall]').text()).toBe('—')
  })

  it('填完各動作即時算出整體密合係數並判定', async () => {
    const { fit, api } = mountIt()
    await fill(fit, '王小明', 'h1')
    expect(fit.find('[data-rf-threshold]').text()).toContain('半面體需達 100')
    for (const id of IDS) api.setFactor(id, 200)
    await fit.vm.$nextTick()
    expect(fit.find('[data-rf-overall]').text()).toBe('200')
    expect(fit.find('[data-rf-result]').attributes('data-tone')).toBe('ok')
    api.setFactor('deep', 10)
    await fit.vm.$nextTick()
    // 7 ÷ (6/200 + 1/10) = 53.8
    expect(fit.find('[data-rf-overall]').text()).toBe('54')
    expect(fit.find('[data-rf-result]').attributes('data-tone')).toBe('bad')
    expect(fit.find('[data-rf-exercise="deep"]').attributes('data-low')).toBe('true')
  })

  it('全面體門檻 500，可用 passLevels 覆寫', async () => {
    const { fit, api } = mountIt({ passLevels: { fullFace: 300 } })
    await fill(fit, 'A', 'f1')
    expect(fit.find('[data-rf-threshold]').text()).toContain('全面體需達 300')
    expect(fit.find('[data-rf-size]').exists()).toBe(false)
    for (const id of IDS) api.setFactor(id, 350)
    await fit.vm.$nextTick()
    expect(fit.find('[data-rf-result]').attributes('data-tone')).toBe('ok')
  })

  it('欄位不完整時拒絕', async () => {
    const { fit, api, events } = mountIt()
    expect(api.record()).toBeNull()
    await fill(fit, 'A', '')
    expect(api.record()).toBeNull()
    await fill(fit, 'A', 'h1')
    api.setFactor('normal1', 100)
    expect(api.record()).toBeNull()
    expect(events).toEqual([['reject', 'noPerson'], ['reject', 'noMask'], ['reject', 'incomplete']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('還有動作沒有填密合係數')
  })

  it('合格時記錄下次期限與尺寸，並清空數值', async () => {
    const { fit, api, records, events } = mountIt()
    await fill(fit, '王小明', 'h1')
    await fit.findAll('[data-rf-size] [role="radio"]')[1].trigger('click')
    for (const id of IDS) api.setFactor(id, 150)
    const r = api.record()
    expect(r).toMatchObject({ id: 'FT-261218-001', person: '王小明', mask: 'h1', size: 'M', overall: 150, pass: true, by: 'Safety' })
    expect(r?.nextDue).toBe(new Date(2027, 11, 18, 9, 0).getTime())
    expect(Object.keys(r?.factors ?? {})).toHaveLength(7)
    expect(records.value).toHaveLength(1)
    expect(events).toEqual([['record', 150, true]])
    await fit.vm.$nextTick()
    expect(fit.find('[data-rf-message]').text()).toContain('2027/12/18 前要重測')
    expect(fit.find('[data-rf-status]').attributes('data-status')).toBe('valid')
    expect(fit.find('[data-rf-history] [data-pass="true"]').exists()).toBe(true)
    await vi.advanceTimersByTimeAsync(5000)
    expect(fit.find('[data-rf-overall]').text()).toBe('—')
  })

  it('不合格時發出 fail，不設期限', async () => {
    const { fit, api, events } = mountIt()
    await fill(fit, 'B', 'h1')
    for (const id of IDS) api.setFactor(id, 60)
    const r = api.record()
    expect(r?.pass).toBe(false)
    expect(r?.nextDue).toBeUndefined()
    expect(events).toEqual([['record', 60, false], ['fail', 'B']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('B 密合度 60 不合格')
    expect(fit.find('[data-rf-status]').attributes('data-status')).toBe('failed')
  })

  it('輸入人員時顯示既有狀態', async () => {
    const old: FitRecord = { id: 'FT-260101-001', at: new Date(2026, 0, 2).getTime(), person: 'C', mask: 'h1', maskName: '3M 6200', maskType: 'halfMask', factors: {}, overall: 300, pass: true, nextDue: new Date(2027, 0, 2).getTime() }
    const { fit } = mountIt({}, [old])
    await fit.find('[data-rf-person] input').setValue('C')
    expect(fit.find('[data-rf-status]').attributes('data-status')).toBe('dueSoon')
    expect(fit.find('[data-rf-status]').text()).toContain('2027/01/02')
  })

  it('停用時不能填寫或記錄', async () => {
    const { fit, api, events } = mountIt({ disabled: true })
    api.setFactor('deep', 100)
    expect(api.record()).toBeNull()
    expect(events).toEqual([])
    expect(fit.find('[data-rf-record]').exists()).toBe(false)
  })
})
