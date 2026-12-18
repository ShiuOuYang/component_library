import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptLadderSetup from '@/components/library/ui/ChptLadderSetup.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { LadderCheck } from '@/components/library/shared/ladderSetup'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()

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

type Api = { record: () => LadderCheck | null; setMeasure: (m: { length?: number | null; base?: number | null; landing?: number | null }) => void }

function mountIt(props: Record<string, unknown> = {}, initial: LadderCheck[] = []) {
  const checks = ref<LadderCheck[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptLadderSetup, {
          operator: '工務 李',
          ...props,
          modelValue: checks.value,
          'onUpdate:modelValue': (v: LadderCheck[]) => (checks.value = v),
          onRecord: (c: LadderCheck) => events.push(['record', c.id, c.pass]),
          onUnsafe: (c: LadderCheck) => events.push(['unsafe', c.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const ld = wrapper.findComponent(ChptLadderSetup)
  return { checks, events, ld, api: ld.vm as unknown as Api }
}

async function num(ld: ReturnType<typeof mountIt>['ld'], sel: string, v: string) {
  const i = ld.find(`${sel} input`)
  await i.setValue(v)
  await i.trigger('blur')
}
async function checkAll(ld: ReturnType<typeof mountIt>['ld']) {
  for (const k of ['feet', 'secured', 'condition', 'ground', 'clear']) await ld.find(`[data-ld-item="${k}"] button, [data-ld-item="${k}"] input`).trigger('click')
}

describe('ChptLadderSetup', () => {
  it('輸入梯長與底距算角度，全部確認後合格', async () => {
    const { ld, checks, events } = mountIt()
    expect(ld.find('[data-ld-message]').text()).toContain('輸入梯長與底距')
    await num(ld, '[data-ld-length]', '4')
    expect(ld.find('[data-ld-range]').text()).toBe('底距應在 0.69–1.37 m，理想 1 m（4:1）')
    await num(ld, '[data-ld-base]', '1')
    await num(ld, '[data-ld-landing]', '2.8')
    expect(ld.find('[data-ld-angle]').text()).toBe('75.5°')
    expect(ld.find('[data-ld-height]').text()).toBe('3.87 m')
    expect(ld.find('[data-ld-extension]').text()).toBe('1.07 m')
    expect(ld.find('[data-ld-ladder]').exists()).toBe(true)
    expect(ld.find('[data-ld-result]').attributes('data-tone')).toBe('warn')
    expect(ld.find('[data-ld-message]').text()).toContain('還有 5 項現場確認')
    await checkAll(ld)
    expect(ld.find('[data-ld-result]').attributes('data-tone')).toBe('ok')
    expect(ld.find('[data-ld-issues]').exists()).toBe(false)
    await ld.find('[data-ld-location] input').setValue('B 棟夾層')
    await ld.find('[data-ld-record]').trigger('click')
    expect(events).toEqual([['record', 'LD-261218-001', true]])
    expect(checks.value[0]).toMatchObject({ location: 'B 棟夾層', length: 4, base: 1, landing: 2.8, extension: 1.07, angle: 75.5, pass: true, issues: [], by: '工務 李' })
    expect(ld.find('[data-ld-message]').text()).toContain('已記錄 B 棟夾層：合格')
    expect(ld.find('[data-ld-entry="LD-261218-001"]').text()).toContain('09:00 · 75.5°')
    expect(ld.find('[data-ld-message]').exists()).toBe(true)
  })

  it('太陡、太平或梯頂不夠高時不合格並發出 unsafe', async () => {
    const { ld, api, checks, events } = mountIt()
    await checkAll(ld)
    api.setMeasure({ length: 4, base: 0.5 })
    await ld.vm.$nextTick()
    expect(ld.find('[data-ld-result]').attributes('data-tone')).toBe('bad')
    expect(ld.find('[data-ld-issue="tooSteep"]').text()).toContain('角度超過 80°')
    api.setMeasure({ base: 1.6, landing: 3 })
    await ld.vm.$nextTick()
    expect(ld.findAll('[data-ld-issue]').map((i) => i.attributes('data-ld-issue'))).toEqual(['tooShallow', 'shortTop'])
    await ld.find('[data-ld-location] input').setValue('倉庫貨架')
    api.record()
    expect(events).toEqual([
      ['record', 'LD-261218-001', false],
      ['unsafe', 'LD-261218-001'],
    ])
    expect(checks.value[0].issues).toEqual(['tooShallow', 'shortTop'])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('已記錄 倉庫貨架：不合格（2 項）')
  })

  it('可放寬角度標準', async () => {
    const { ld, api } = mountIt({ limits: { minAngle: 65 } })
    await checkAll(ld)
    api.setMeasure({ length: 4, base: 1.6 })
    await ld.vm.$nextTick()
    expect(ld.find('[data-ld-result]').attributes('data-tone')).toBe('ok')
  })

  it('缺位置或幾何不合理時拒絕；停用時不能記錄', async () => {
    const { ld, api, events } = mountIt()
    await ld.find('[data-ld-record]').trigger('click')
    await ld.find('[data-ld-location] input').setValue('X')
    api.setMeasure({ length: 3, base: 3 })
    await ld.vm.$nextTick()
    expect(ld.find('[data-ld-message]').text()).toContain('請輸入作業位置')
    await vi.advanceTimersByTimeAsync(5000)
    expect(ld.find('[data-ld-message]').text()).toContain('底距需小於梯長')
    expect(api.record()).toBeNull()
    expect(events).toEqual([
      ['reject', 'noLocation'],
      ['reject', 'noGeometry'],
    ])
    wrapper?.unmount()
    const m = mountIt({ disabled: true })
    expect(m.ld.find('[data-ld-record]').exists()).toBe(false)
    m.api.setMeasure({ length: 4, base: 1 })
    expect(m.api.record()).toBeNull()
    expect(m.events).toEqual([])
  })
})
