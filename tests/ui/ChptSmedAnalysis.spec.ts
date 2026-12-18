import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptSmedAnalysis from '@/components/library/ui/ChptSmedAnalysis.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { SmedStep } from '@/components/library/shared/smed'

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

type Api = {
  add: (i: { name: string; seconds: number; type?: 'internal' | 'external'; convertible?: boolean }) => SmedStep | null
  setType: (id: string, t: 'internal' | 'external') => boolean
  setConvertible: (id: string, on: boolean) => boolean
  remove: (id: string) => boolean
}

function mountIt(props: Record<string, unknown> = {}, initial: SmedStep[] = []) {
  const steps = ref<SmedStep[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptSmedAnalysis, {
          ...props,
          modelValue: steps.value,
          'onUpdate:modelValue': (v: SmedStep[]) => (steps.value = v),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptSmedAnalysis)
  return { steps, events, w, api: w.vm as unknown as Api }
}

const sum = (w: ReturnType<typeof mountIt>['w'], k: string) => w.find(`[data-smed-sum="${k}"] dd`).text()

describe('ChptSmedAnalysis', () => {
  it('從表單加入步驟並統計', async () => {
    const { w, steps } = mountIt()
    expect(w.find('[data-smed-message]').text()).toContain('加入換模步驟開始分析')
    await w.find('[data-smed-name] input').setValue('拆下舊模具')
    const sec = w.find('[data-smed-seconds] input')
    await sec.setValue('420')
    await sec.trigger('blur')
    await w.find('[data-smed-form]').trigger('submit')
    expect(steps.value).toEqual([{ id: 'S1', name: '拆下舊模具', seconds: 420, type: 'internal' }])
    expect(sum(w, 'internal')).toBe('7:00')
    expect(w.find('[data-smed-message]').text()).toContain('已加入「拆下舊模具」')
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-smed-summary]').attributes('data-tone')).toBe('ok')
    expect(w.find('[data-smed-message]').text()).toContain('改善後停機 7:00，達成 10 分鐘目標（縮短 0%）')
  })

  it('切換外部作業與可外部化後重新計算', async () => {
    const { w, api, steps } = mountIt({}, [
      { id: 'S1', name: '找工具', seconds: 300, type: 'internal' },
      { id: 'S2', name: '預熱新模', seconds: 900, type: 'internal' },
      { id: 'S3', name: '調整', seconds: 600, type: 'internal' },
    ])
    expect(w.find('[data-smed-summary]').attributes('data-tone')).toBe('warn')
    expect(w.find('[data-smed-message]').text()).toContain('改善後停機 30:00，還差 20:00')
    w.findAllComponents({ name: 'ChptSegmented' })[1].vm.$emit('update:modelValue', 'external')
    await w.vm.$nextTick()
    expect(steps.value[1].type).toBe('external')
    expect(sum(w, 'external')).toBe('15:00')
    await w.find('[data-smed-conv="S1"] button, [data-smed-conv="S1"] input').trigger('click')
    expect(steps.value[0].convertible).toBe(true)
    expect(sum(w, 'after')).toBe('10:00')
    expect(w.find('[data-smed-message]').text()).toContain('達成 10 分鐘目標（縮短 33%）')
    expect(w.findAll('[data-smed-top-item]').map((i) => i.attributes('data-smed-top-item'))).toEqual(['S3'])
    api.setConvertible('S1', false)
    expect(steps.value[0]).not.toHaveProperty('convertible')
    api.setConvertible('S1', true)
    api.setType('S1', 'external')
    expect(steps.value[0]).toEqual({ id: 'S1', name: '找工具', seconds: 300, type: 'external' })
  })

  it('分段計時記錄步驟', async () => {
    const { w, steps } = mountIt()
    await w.find('[data-smed-lap-start]').trigger('click')
    await vi.advanceTimersByTimeAsync(95_000)
    expect(w.find('[data-smed-lap-clock]').text()).toBe('1:35')
    await w.find('[data-smed-name] input').setValue('鬆開夾具')
    await w.find('[data-smed-lap]').trigger('click')
    await vi.advanceTimersByTimeAsync(40_000)
    await w.find('[data-smed-lap]').trigger('click')
    expect(steps.value.map((s) => [s.name, s.seconds])).toEqual([
      ['鬆開夾具', 95],
      ['步驟 2', 40],
    ])
    await w.find('[data-smed-lap-stop]').trigger('click')
    expect(w.find('[data-smed-lap-clock]').exists()).toBe(false)
  })

  it('缺名稱、時間不合理或找不到時拒絕；可刪除；停用時唯讀', async () => {
    const { w, api, events, steps } = mountIt({}, [{ id: 'S1', name: 'A', seconds: 60, type: 'internal' }])
    expect(api.add({ name: ' ', seconds: 10 })).toBeNull()
    expect(api.add({ name: 'B', seconds: 0 })).toBeNull()
    expect(api.setType('S9', 'external')).toBe(false)
    expect(events).toEqual([
      ['reject', 'noName'],
      ['reject', 'badTime'],
      ['reject', 'notFound'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('找不到這個步驟')
    await w.find('[data-smed-remove="S1"]').trigger('click')
    expect(steps.value).toEqual([])
    wrapper?.unmount()
    const m = mountIt({ disabled: true }, [{ id: 'S1', name: 'A', seconds: 60, type: 'internal', convertible: true }])
    expect(m.w.find('[data-smed-form]').exists()).toBe(false)
    expect(m.w.find('[data-smed-step="S1"]').text()).toContain('可外部化')
    expect(m.api.add({ name: 'B', seconds: 5 })).toBeNull()
    expect(m.events).toEqual([])
  })
})
