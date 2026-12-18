import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptIlluminanceSurvey from '@/components/library/ui/ChptIlluminanceSurvey.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { IlSurvey } from '@/components/library/shared/illuminanceSurvey'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 18, 10, 0))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = { setValue: (i: number, v: number | null) => void; record: () => IlSurvey | null }

function mountIt(props: Record<string, unknown> = {}) {
  const records = ref<IlSurvey[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptIlluminanceSurvey, {
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: IlSurvey[]) => (records.value = v),
          onRecord: (s: IlSurvey) => events.push(['record', s.id, s.pass]),
          onFail: (s: IlSurvey) => events.push(['fail', s.area]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptIlluminanceSurvey).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-illuminance-survey]')
  return { records, events, api, root }
}
const selects = () => wrapper!.findAllComponents({ name: 'ChptSelect' })
async function pickStandard(id: string) {
  selects()[selects().length - 1].vm.$emit('update:modelValue', id)
  await nextTick()
}
async function fill(api: Api, vals: number[]) {
  vals.forEach((v, i) => api.setValue(i, v))
  await nextTick()
}

describe('ChptIlluminanceSurvey', () => {
  it('lists the default task types and a 3×3 grid', async () => {
    const { root } = mountIt()
    const labels = (selects()[0].props('options') as { label: string }[]).map((o) => o.label)
    expect(labels[2]).toBe('精細作業（平均 500 lux、均勻度 0.60）')
    expect(root().findAll('[data-il-cell]')).toHaveLength(9)
    expect(root().find('[data-il-message]').text()).toContain('選區域與作業類別後逐點輸入照度')
    const input = root().find('[data-il-cell="4"] input')
    expect(input.attributes('aria-label')).toBe('第 2 列第 2 點照度')
    await input.setValue('480')
    await input.trigger('blur')
    expect(root().find('[data-il-message]').text()).toContain('已量測 1/9 點')
  })

  it('passes when average and uniformity meet the standard', async () => {
    const { api, root } = mountIt()
    await pickStandard('fine')
    await fill(api, [520, 560, 540, 600, 650, 610, 530, 580, 550])
    expect(root().find('[data-il-avg]').text()).toContain('571')
    expect(root().find('[data-il-uniformity]').text()).toBe('0.91')
    expect(root().find('[data-il-result]').attributes('data-tone')).toBe('ok')
    expect(root().find('[data-il-minmax]').text()).toContain('520 lux')
  })

  it('flags low points and explains why it fails', async () => {
    const { api, root } = mountIt()
    await pickStandard('fine')
    await root().find('[data-il-size] [role="radio"]').trigger('click')
    expect(root().findAll('[data-il-cell]')).toHaveLength(4)
    await fill(api, [800, 820, 250, 790])
    expect(root().find('[data-il-cell="2"]').attributes('data-state')).toBe('low')
    expect(root().find('[data-il-cell="0"]').attributes('data-state')).toBe('ok')
    expect(root().find('[data-il-result]').attributes('data-tone')).toBe('bad')
    expect(root().find('[data-il-message]').text()).toContain('均勻度 0.38 低於要求 0.60；1 個點低於要求')
  })

  it('rejects incomplete surveys, records and emits fail', async () => {
    const { api, root, events, records } = mountIt({ areas: ['組裝線 A', '倉庫'], operator: 'EHS', grid: 2 })
    await root().find('[data-il-record]').trigger('click')
    selects()[0].vm.$emit('update:modelValue', '倉庫')
    await pickStandard('general')
    await fill(api, [200, 210, 190])
    await root().find('[data-il-record]').trigger('click')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('還有量測點沒有填')
    await fill(api, [200, 210, 190, 220])
    await root().find('[data-il-note] input').setValue('兩支燈管不亮')
    await root().find('[data-il-record]').trigger('click')
    expect(events).toEqual([['reject', 'noArea'], ['reject', 'incomplete'], ['record', 'IL-261218-001', false], ['fail', '倉庫']])
    expect(records.value[0]).toMatchObject({ area: '倉庫', standard: 'general', rows: 2, cols: 2, values: [200, 210, 190, 220], avg: 205, min: 190, pass: false, note: '兩支燈管不亮', by: 'EHS' })
    await nextTick()
    expect(root().find('[data-il-survey="IL-261218-001"]').text()).toContain('倉庫 · 一般作業')
    expect(root().find('[data-il-cell="0"]').attributes('data-state')).toBe('empty')
  })

  it('accepts custom standards and stays read-only when disabled', async () => {
    const { api, root } = mountIt({ standards: [{ id: 'lab', label: '實驗室', lux: 800, uniformity: 0.7 }], disabled: true })
    expect((selects()[0].props('options') as { label: string }[])[0].label).toBe('實驗室（平均 800 lux、均勻度 0.70）')
    expect(root().find('[data-il-record]').exists()).toBe(false)
    api.setValue(0, 100)
    await nextTick()
    expect(root().find('[data-il-cell="0"]').attributes('data-state')).toBe('empty')
    expect(api.record()).toBeNull()
  })
})
