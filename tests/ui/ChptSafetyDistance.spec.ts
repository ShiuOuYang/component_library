import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptSafetyDistance from '@/components/library/ui/ChptSafetyDistance.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { SdRecord } from '@/components/library/shared/safetyDistance'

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

function mountIt(props: Record<string, unknown> = {}) {
  const records = ref<SdRecord[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptSafetyDistance, {
          operator: 'EHS',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: SdRecord[]) => (records.value = v),
          onRecord: (r: SdRecord) => events.push(['record', r.machine, r.pass]),
          onFail: (r: SdRecord) => events.push(['fail', r.issues]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const sd = wrapper.findComponent(ChptSafetyDistance)
  return { records, events, sd }
}

async function num(sd: ReturnType<typeof mountIt>['sd'], key: string, v: number) {
  const inp = sd.find(`[data-sd-${key}] input`)
  await inp.setValue(String(v))
  await inp.trigger('blur')
}

describe('ChptSafetyDistance', () => {
  it('輸入後算出最小安全距離與公式', async () => {
    const { sd } = mountIt()
    expect(sd.find('[data-sd-distance]').text()).toBe('—')
    await num(sd, 'lc', 15)
    await num(sd, 'stop', 200)
    await num(sd, 'resolution', 14)
    expect(sd.find('[data-sd-distance]').text()).toBe('430 mm')
    expect(sd.find('[data-sd-formula]').text()).toBe('S = K × T + C = 2000 × 0.215 + 0 = 430 mm')
    expect(sd.find('[data-sd-message]').text()).toContain('輸入實際安裝距離')
    await num(sd, 'resolution', 30)
    expect(sd.find('[data-sd-distance]').text()).toBe('500 mm')
    expect(sd.find('[data-sd-clamped]').text()).toContain('K = 1600')
  })

  it('比對實際距離並顯示可接受的最長停止時間', async () => {
    const { sd } = mountIt({ initial: { lightCurtainMs: 15, stopMs: 200, resolution: 14 } })
    await num(sd, 'actual', 600)
    expect(sd.find('[data-sd-result]').attributes('data-tone')).toBe('ok')
    expect(sd.find('[data-sd-message]').text()).toContain('餘裕 170 mm')
    expect(sd.find('[data-sd-max-stop]').text()).toContain('360 ms')
    await num(sd, 'actual', 400)
    expect(sd.find('[data-sd-result]').attributes('data-tone')).toBe('bad')
    expect(sd.find('[data-sd-issues]').text()).toContain('至少要 430 mm')
  })

  it('水平進入需要高度並檢查解析度', async () => {
    const { sd } = mountIt({ initial: { approach: 'parallel', lightCurtainMs: 15, stopMs: 200, resolution: 80 } })
    expect(sd.find('[data-sd-distance]').text()).toBe('—')
    await num(sd, 'height', 300)
    expect(sd.find('[data-sd-distance]').text()).toBe('1424 mm')
    expect(sd.find('[data-sd-issues]').text()).toContain('不可大於 70 mm')
    await sd.findAll('[data-sd-approach] [role="radio"]')[0].trigger('click')
    expect(sd.find('[data-sd-height]').exists()).toBe(false)
    expect(sd.find('[data-sd-distance]').text()).toBe('1194 mm')
  })

  it('停止時間係數', () => {
    const { sd } = mountIt({ stopFactor: 1.2, initial: { lightCurtainMs: 15, stopMs: 150, resolution: 14 } })
    expect(sd.find('[data-sd-factor]').text()).toContain('1.2')
    expect(sd.find('[data-sd-distance]').text()).toBe('390 mm')
  })

  it('記錄合格與不合格', async () => {
    const { sd, events, records } = mountIt({ initial: { machine: 'P-01', lightCurtainMs: 15, stopMs: 200, resolution: 14, actual: 450 } })
    await sd.find('[data-sd-record]').trigger('click')
    expect(records.value[0]).toMatchObject({ id: 'SD-261218-001', machine: 'P-01', actual: 450, pass: true, by: 'EHS' })
    await num(sd, 'actual', 420)
    await sd.find('[data-sd-record]').trigger('click')
    expect(events).toEqual([
      ['record', 'P-01', true],
      ['record', 'P-01', false],
      ['fail', ['tooClose']],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('P-01：不符合')
    expect(sd.findAll('[data-sd-history] [data-sd-entry]')).toHaveLength(2)
  })

  it('欄位不完整時拒絕', async () => {
    const { sd, events } = mountIt()
    await sd.find('[data-sd-record]').trigger('click')
    await sd.find('[data-sd-machine] input').setValue('P-02')
    await sd.find('[data-sd-record]').trigger('click')
    await num(sd, 'lc', 15)
    await num(sd, 'stop', 200)
    await num(sd, 'resolution', 14)
    await sd.find('[data-sd-record]').trigger('click')
    expect(events).toEqual([['reject', 'noMachine'], ['reject', 'noTime'], ['reject', 'noActual']])
  })

  it('停用時不能記錄', () => {
    const { sd } = mountIt({ disabled: true })
    expect(sd.find('[data-sd-record]').exists()).toBe(false)
  })
})
