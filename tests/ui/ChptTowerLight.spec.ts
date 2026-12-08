import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptTowerLight from '@/components/library/ui/ChptTowerLight.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { TOWER_LIGHT_PERIOD, towerLightMode, towerLightPreset } from '@/components/library/shared/towerLight'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  document.body.innerHTML = ''
})
function mountLight(props: Record<string, unknown> = {}) {
  const w = mount(ChptTowerLight, { props, attachTo: document.body })
  mounted.push(w)
  return w
}
const lamp = (w: VueWrapper, color: string) => w.get(`[data-lamp="${color}"]`)

describe('towerLight helpers', () => {
  it('maps presets to states (copies, not shared objects)', () => {
    expect(towerLightPreset('run')).toEqual({ green: 'on' })
    expect(towerLightPreset('alarm')).toEqual({ red: 'blink' })
    expect(towerLightPreset('off')).toEqual({})
    const a = towerLightPreset('idle')
    a.red = 'on'
    expect(towerLightPreset('idle')).toEqual({ yellow: 'on' })
  })
  it('normalises modes', () => {
    expect(towerLightMode({ red: true }, 'red')).toBe('on')
    expect(towerLightMode({ red: false }, 'red')).toBe('off')
    expect(towerLightMode({ red: 'fast' }, 'red')).toBe('fast')
    expect(towerLightMode(undefined, 'green')).toBe('off')
  })
})

describe('ChptTowerLight', () => {
  it('renders red / yellow / green from top with modes', () => {
    const w = mountLight({ state: { red: 'blink', green: true } })
    const colors = w.findAll('[data-lamp]').map((el) => el.attributes('data-lamp'))
    expect(colors).toEqual(['red', 'yellow', 'green'])
    expect(lamp(w, 'red').attributes('data-mode')).toBe('blink')
    expect(lamp(w, 'red').classes()).toContain('is-blink')
    expect(lamp(w, 'yellow').attributes('data-mode')).toBe('off')
    expect(lamp(w, 'green').classes()).toContain('is-on')
  })

  it('describes the state as an image label', () => {
    const w = mountLight({ state: { red: 'blink' }, meanings: { red: '異常停機' }, buzzer: true, label: 'SMT-1' })
    const root = w.get('[data-tower-light]')
    expect(root.attributes('role')).toBe('img')
    expect(root.attributes('aria-label')).toBe('SMT-1：紅燈閃爍（異常停機）、蜂鳴器響')
    expect(w.get('[data-tower-buzzer]').attributes('data-active')).toBe('true')
  })

  it('says all off when nothing is lit', () => {
    const w = mountLight()
    expect(w.get('[data-tower-light]').attributes('aria-label')).toBe('燈號：燈號全部熄滅')
  })

  it('aligns blink animations to the document timeline so separate lights blink together', async () => {
    const anims = new Map<Element, { startTime: number | null }[]>()
    const proto = HTMLElement.prototype as HTMLElement & { getAnimations?: () => unknown[] }
    const original = proto.getAnimations
    proto.getAnimations = function (this: HTMLElement) {
      if (!anims.has(this)) anims.set(this, [{ startTime: 1234 }])
      return anims.get(this)!
    }
    try {
      const w = mountLight({ state: { red: 'blink', yellow: 'fast' } })
      const red = lamp(w, 'red').element
      expect((red as HTMLElement).style.animationDuration).toBe(`${TOWER_LIGHT_PERIOD.blink}ms`)
      expect((lamp(w, 'yellow').element as HTMLElement).style.animationDuration).toBe(`${TOWER_LIGHT_PERIOD.fast}ms`)
      expect(anims.get(red)?.[0].startTime).toBe(0)
      expect(anims.get(lamp(w, 'yellow').element)?.[0].startTime).toBe(0)
      expect(anims.has(lamp(w, 'green').element)).toBe(false)
      // 之後才變成閃爍的燈也對齊
      await w.setProps({ state: { green: 'blink' } })
      expect(anims.get(lamp(w, 'green').element)?.[0].startTime).toBe(0)
    } finally {
      if (original) proto.getAnimations = original
      else delete proto.getAnimations
    }
  })

  it('supports custom lamps and the horizontal layout', () => {
    const w = mountLight({ lamps: ['red', 'yellow', 'green', 'blue'], state: { blue: 'on' }, orientation: 'horizontal', buzzer: true })
    expect(w.findAll('.chpt-tower-light__dot')).toHaveLength(4)
    expect(w.find('.chpt-tower-light__lamp').exists()).toBe(false)
    expect(lamp(w, 'blue').classes()).toContain('is-on')
    expect(w.find('[data-tower-buzzer]').exists()).toBe(true)
  })

  it('shows a legend of active or all lamps', async () => {
    const w = mountLight({ state: { yellow: 'blink' }, meanings: { red: '異常', yellow: '換線中', green: '生產中' }, legend: 'active' })
    let rows = w.findAll('[data-tower-legend] li')
    expect(rows).toHaveLength(1)
    expect(rows[0].text()).toContain('換線中')
    expect(rows[0].text()).toContain('閃爍')
    await w.setProps({ legend: 'all' })
    rows = w.findAll('[data-tower-legend] li')
    expect(rows.map((r) => r.text())).toEqual(['異常', '換線中閃爍', '生產中'])
    await w.setProps({ legend: 'none' })
    expect(w.find('[data-tower-legend]').exists()).toBe(false)
  })

  it('announces changes only when asked, assertively for red', async () => {
    vi.useFakeTimers()
    const w = mountLight({ state: { green: 'on' }, label: 'M-01', announce: true })
    await w.setProps({ state: { red: 'blink' } })
    await vi.advanceTimersByTimeAsync(200)
    const assertive = document.querySelector('[aria-live="assertive"]')?.textContent ?? ''
    expect(assertive).toContain('M-01：紅燈閃爍')
    await w.setProps({ state: { yellow: 'on' } })
    await vi.advanceTimersByTimeAsync(200)
    expect(document.querySelector('[aria-live="polite"]')?.textContent ?? '').toContain('M-01：黃燈亮')

    const quiet = mountLight({ state: { green: 'on' }, label: 'M-02' })
    await quiet.setProps({ state: { red: 'on' } })
    await vi.advanceTimersByTimeAsync(200)
    const all = Array.from(document.querySelectorAll('[aria-live]')).map((e) => e.textContent).join(' ')
    expect(all).not.toContain('M-02')
    await nextTick()
  })

  it('uses the English locale', () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptTowerLight, { state: { yellow: 'fast' }, meanings: { yellow: 'Changeover' }, label: 'Line 2' }) },
      attachTo: document.body,
    })
    mounted.push(w)
    expect(w.get('[data-tower-light]').attributes('aria-label')).toBe('Line 2: Amber fast blinking (Changeover)')
  })
})
