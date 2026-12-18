import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptChemExposure from '@/components/library/ui/ChptChemExposure.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ChemLimit, ChemResult, ChemSample } from '@/components/library/shared/chemExposure'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const CHEMS: ChemLimit[] = [
  { id: 'tol', name: '甲苯', pel: 100, stel: 125 },
  { id: 'xyl', name: '二甲苯', pel: 100, stel: 150 },
  { id: 'fa', name: '甲醛', pel: 1, ceiling: 2 },
]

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

function mountIt(props: Record<string, unknown> = {}, initial: ChemSample[] = []) {
  const samples = ref<ChemSample[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptChemExposure, {
          chemicals: CHEMS,
          operator: 'IH',
          ...props,
          modelValue: samples.value,
          'onUpdate:modelValue': (v: ChemSample[]) => (samples.value = v),
          onAdd: (s: ChemSample) => events.push(['add', s.chemical, s.conc, s.minutes]),
          onRemove: (s: ChemSample) => events.push(['remove', s.id]),
          onExceed: (r: ChemResult) => events.push(['exceed', r.chemical.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const ce = wrapper.findComponent(ChptChemExposure)
  return { samples, events, ce }
}

async function addSample(ce: ReturnType<typeof mountIt>['ce'], chem: string, conc: number, minutes: number) {
  ce.findComponent({ name: 'ChptSelect' }).vm.$emit('update:modelValue', chem)
  await ce.vm.$nextTick()
  const c = ce.find('[data-ce-conc] input')
  await c.setValue(String(conc))
  await c.trigger('blur')
  const m = ce.find('[data-ce-minutes] input')
  await m.setValue(String(minutes))
  await m.trigger('blur')
  await ce.find('[data-ce-add]').trigger('click')
}

const sample = (id: string, chemical: string, conc: number, minutes: number): ChemSample => ({ id, chemical, conc, minutes, at: T0 - 3_600_000 })

describe('ChptChemExposure', () => {
  it('沒有採樣時提示，選了化學品顯示容許濃度', async () => {
    const { ce } = mountIt()
    expect(ce.find('[data-ce-message]').text()).toContain('尚無採樣')
    ce.findComponent({ name: 'ChptSelect' }).vm.$emit('update:modelValue', 'tol')
    await ce.vm.$nextTick()
    expect(ce.find('[data-ce-hint]').text()).toContain('PEL 100 ppm · STEL 125 ppm')
  })

  it('新增採樣後換算時量平均', async () => {
    const { ce, samples, events } = mountIt()
    await addSample(ce, 'tol', 80, 240)
    expect(events).toEqual([['add', 'tol', 80, 240]])
    expect(samples.value[0]).toMatchObject({ id: 'CE-261218-001', by: 'IH' })
    expect(ce.find('[data-ce-result="tol"] [data-ce-twa]').text()).toBe('40 ppm')
    expect(ce.find('[data-ce-result="tol"] [data-ce-ratio]').text()).toBe('40%')
    expect(ce.find('[data-ce-result="tol"]').attributes('data-level')).toBe('ok')
    expect(ce.find('[data-ce-message]').text()).toContain('時量平均 40 ppm')
    await addSample(ce, 'tol', 40, 120)
    expect(ce.find('[data-ce-result="tol"]').attributes('data-level')).toBe('action')
    await vi.advanceTimersByTimeAsync(5000)
    expect(ce.find('[data-ce-message]').attributes('data-tone')).toBe('warn')
    expect(ce.find('[data-ce-message]').text()).toContain('甲苯達行動基準')
  })

  it('短時間採樣超過 STEL 時超標並發出一次 exceed', async () => {
    const { ce, events } = mountIt({}, [sample('a', 'tol', 20, 400)])
    await addSample(ce, 'tol', 140, 15)
    expect(ce.find('[data-ce-result="tol"]').attributes('data-level')).toBe('over')
    expect(ce.find('[data-ce-short]').text()).toContain('STEL 125')
    expect(events).toEqual([['add', 'tol', 140, 15], ['exceed', 'tol']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('暴露超標')
    await addSample(ce, 'tol', 10, 10)
    expect(events.filter((e) => e[0] === 'exceed')).toHaveLength(1)
  })

  it('刪除採樣後重算，再超標時會再通知', async () => {
    const { ce, events } = mountIt({}, [sample('a', 'fa', 3, 10)])
    expect(events).toEqual([['exceed', 'fa']])
    expect(ce.find('[data-ce-short]').text()).toContain('最高容許濃度 2')
    await ce.find('[data-ce-sample="a"] [data-ce-remove]').trigger('click')
    expect(events[events.length - 1]).toEqual(['remove', 'a'])
    expect(ce.find('[data-ce-results]').exists()).toBe(false)
    await addSample(ce, 'fa', 2.5, 5)
    expect(events.filter((e) => e[0] === 'exceed')).toHaveLength(2)
  })

  it('相加效應大於 1 時警示', async () => {
    const init = [sample('a', 'tol', 60, 480), sample('b', 'xyl', 50, 480)]
    const { ce } = mountIt({ additive: true }, init)
    expect(ce.find('[data-ce-mixture-value]').text()).toBe('1.10')
    expect(ce.find('[data-ce-mixture]').attributes('data-over')).toBe('true')
    expect(ce.find('[data-ce-message]').attributes('data-tone')).toBe('bad')
    wrapper?.unmount()
    const b = mountIt({}, init)
    expect(b.ce.find('[data-ce-mixture]').exists()).toBe(false)
    expect(b.ce.find('[data-ce-message]').attributes('data-tone')).toBe('warn')
  })

  it('欄位不完整或累計超過一個班時拒絕', async () => {
    const { ce, events } = mountIt({}, [sample('a', 'tol', 10, 450)])
    await ce.find('[data-ce-add]').trigger('click')
    await addSample(ce, 'tol', 10, 60)
    expect(events).toEqual([['reject', 'noChemical'], ['reject', 'overShift']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('累計採樣時間超過一個班')
  })

  it('停用時不顯示表單與刪除', () => {
    const { ce } = mountIt({ disabled: true }, [sample('a', 'tol', 10, 60)])
    expect(ce.find('[data-ce-form]').exists()).toBe(false)
    expect(ce.find('[data-ce-remove]').exists()).toBe(false)
    expect(ce.find('[data-ce-result="tol"]').exists()).toBe(true)
  })
})
