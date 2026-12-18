import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptAirLeakCost from '@/components/library/ui/ChptAirLeakCost.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { AirLeak } from '@/components/library/shared/airLeak'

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

type Api = { add: (i?: { location: string; diameter: number; pressure?: number }) => AirLeak | null; fix: (tag: string) => AirLeak | null }

function mountIt(props: Record<string, unknown> = {}, initial: AirLeak[] = []) {
  const leaks = ref<AirLeak[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptAirLeakCost, {
          operator: '節能小組',
          ...props,
          modelValue: leaks.value,
          'onUpdate:modelValue': (v: AirLeak[]) => (leaks.value = v),
          onAdd: (l: AirLeak) => events.push(['add', l.tag, l.diameter]),
          onFix: (l: AirLeak) => events.push(['fix', l.tag]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const al = wrapper.findComponent(ChptAirLeakCost)
  return { leaks, events, al, api: al.vm as unknown as Api }
}

const leak = (tag: string, diameter: number): AirLeak => ({ id: tag, tag, location: `${tag} 位置`, diameter, foundAt: T0 - 86_400_000 })

describe('ChptAirLeakCost', () => {
  it('從表單登記洩漏並估算成本', async () => {
    const { al, leaks, events } = mountIt()
    expect(al.find('[data-al-empty]').exists()).toBe(true)
    await al.find('[data-al-location] input').setValue('A 線 3 號氣缸接頭')
    const d = al.find('[data-al-diameter] input')
    await d.setValue('3')
    await d.trigger('blur')
    expect(al.find('[data-al-preview]').text()).toBe('約 433 L/min，每年 $78,806')
    await al.find('[data-al-form]').trigger('submit')
    expect(events).toEqual([['add', 'AL-001', 3]])
    expect(leaks.value[0]).toMatchObject({ tag: 'AL-001', location: 'A 線 3 號氣缸接頭', foundAt: T0, by: '節能小組' })
    expect(al.find('[data-al-cost]').text()).toBe('$78,806／年')
    expect(al.find('[data-al-open-count]').text()).toBe('1 處未修')
    expect(al.find('[data-al-flow]').text()).toBe('433 L/min')
    expect(al.find('[data-al-message]').text()).toContain('已登記 AL-001，每年約 $78,806')
    expect((al.find('[data-al-location] input').element as HTMLInputElement).value).toBe('')
  })

  it('缺位置或孔徑時拒絕', async () => {
    const { api, events } = mountIt()
    expect(api.add({ location: '', diameter: 1 })).toBeNull()
    expect(api.add({ location: 'B', diameter: 0 })).toBeNull()
    expect(events).toEqual([
      ['reject', 'noLocation'],
      ['reject', 'noSize'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('請輸入等效孔徑')
  })

  it('依成本排序，修復後移到最後並累計省下金額', async () => {
    const { al, api, events } = mountIt({}, [leak('AL-001', 1), leak('AL-002', 3)])
    const tags = () => al.findAll('[data-al-leak]').map((r) => r.attributes('data-al-leak'))
    expect(tags()).toEqual(['AL-002', 'AL-001'])
    expect(al.find('[data-al-cost]').text()).toBe('$87,560／年')
    await al.find('[data-al-fix="AL-002"]').trigger('click')
    expect(events).toEqual([['fix', 'AL-002']])
    expect(tags()).toEqual(['AL-001', 'AL-002'])
    expect(al.find('[data-al-leak="AL-002"]').attributes('data-fixed')).toBe('true')
    expect(al.find('[data-al-leak="AL-002"]').text()).toContain('2026/12/18 修復')
    expect(al.find('[data-al-saved]').text()).toBe('已修復 1 處，每年省下 $78,806')
    expect(al.find('[data-al-cost]').text()).toBe('$8,754／年')
    expect(api.fix('AL-002')).toBeNull()
    expect(api.fix('AL-999')).toBeNull()
    expect(events.slice(1)).toEqual([
      ['reject', 'alreadyFixed'],
      ['reject', 'notFound'],
    ])
  })

  it('調整電價與該處壓力會重新計算', async () => {
    const { al, api } = mountIt({ currency: 'NT$' }, [leak('AL-001', 3)])
    const price = al.find('[data-al-price] input')
    await price.setValue('7')
    await price.trigger('blur')
    expect(al.find('[data-al-cost]').text()).toBe('NT$157,612／年')
    const p = api.add({ location: '低壓吹氣', diameter: 1, pressure: 0.5 })
    expect(p?.pressure).toBe(0.5)
    await al.vm.$nextTick()
    expect(al.find('[data-al-leak="AL-002"]').text()).toContain('8.7 L/min')
  })

  it('停用時隱藏表單與修復按鈕', () => {
    const { al, api, events } = mountIt({ disabled: true }, [leak('AL-001', 1)])
    expect(al.find('[data-al-form]').exists()).toBe(false)
    expect(al.find('[data-al-fix="AL-001"]').exists()).toBe(false)
    expect(api.add({ location: 'X', diameter: 1 })).toBeNull()
    expect(api.fix('AL-001')).toBeNull()
    expect(events).toEqual([])
  })
})
