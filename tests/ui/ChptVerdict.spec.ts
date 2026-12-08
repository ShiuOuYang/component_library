import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptVerdict from '@/components/library/ui/ChptVerdict.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

describe('ChptVerdict', () => {
  const mounted: VueWrapper[] = []
  const make = (props: Record<string, unknown> = {}) => {
    const w = mount(ChptVerdict, {
      props: { 'onUpdate:modelValue': (v: unknown) => w.setProps({ modelValue: v }), ...props },
      attachTo: document.body,
    })
    mounted.push(w)
    return w
  }
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    mounted.splice(0).forEach((w) => w.unmount())
    clearAnnouncements()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('shows the idle state, then OK / NG / warn / pending with tone and spoken name', async () => {
    const w = make({ label: 'SN 1001' })
    const root = () => w.find('[data-chpt-verdict]')
    expect(root().attributes('data-verdict')).toBe('idle')
    expect(w.find('[data-verdict-word]').text()).toBe('待測')
    expect(w.find('[data-verdict-label]').text()).toBe('SN 1001')

    await w.setProps({ modelValue: 'ok', reason: '外徑 10.02' })
    expect(root().attributes('data-verdict')).toBe('ok')
    expect(root().classes()).toContain('bg-success-solid')
    expect(w.find('[data-verdict-word]').text()).toBe('OK')
    expect(w.find('[data-verdict-word]').attributes('aria-hidden')).toBe('true')
    expect(w.find('.sr-only').text()).toBe('合格')
    expect(w.find('[data-verdict-reason]').text()).toBe('外徑 10.02')

    await w.setProps({ modelValue: 'ng' })
    expect(root().classes()).toContain('bg-danger-solid')
    expect(w.find('.sr-only').text()).toBe('不合格')
    await w.setProps({ modelValue: 'warn', variant: 'subtle' })
    expect(root().classes()).toContain('bg-warning-subtle')
    expect(w.find('[data-verdict-word]').text()).toBe('注意')
    await w.setProps({ modelValue: 'pending' })
    expect(w.find('[data-verdict-word]').text()).toBe('判定中')
  })

  it('announces changes, NG assertively, and not when announce is off or pending', async () => {
    const w = make({ label: 'SN 7' })
    await w.setProps({ modelValue: 'pending' })
    vi.advanceTimersByTime(200)
    expect(polite()).toBe('')
    await w.setProps({ modelValue: 'ok', reason: '扭力 12.1' })
    vi.advanceTimersByTime(200)
    expect(polite()).toBe('SN 7, 合格, 扭力 12.1')
    await w.setProps({ modelValue: 'ng', reason: '漏鎖 1 顆' })
    vi.advanceTimersByTime(200)
    expect(assertive()).toBe('SN 7, 不合格, 漏鎖 1 顆')
    clearAnnouncements()
    await w.setProps({ announce: false, modelValue: 'ok' })
    vi.advanceTimersByTime(200)
    expect(polite()).toBe('')
  })

  it('auto-resets OK and warn but keeps NG unless autoResetNg', async () => {
    const w = make({ autoReset: 2000 })
    await w.setProps({ modelValue: 'ok' })
    vi.advanceTimersByTime(1999)
    expect(w.props('modelValue')).toBe('ok')
    vi.advanceTimersByTime(1)
    await nextTick()
    expect(w.props('modelValue')).toBeNull()
    expect(w.emitted('reset')).toHaveLength(1)
    expect(w.emitted('change')!.map((e) => e[0])).toEqual(['ok', null])

    await w.setProps({ modelValue: 'ng' })
    vi.advanceTimersByTime(5000)
    expect(w.props('modelValue')).toBe('ng')

    await w.setProps({ autoResetNg: true, modelValue: 'warn' })
    await w.setProps({ modelValue: 'ng' })
    vi.advanceTimersByTime(2000)
    await nextTick()
    expect(w.props('modelValue')).toBeNull()
  })

  it('a new verdict restarts the auto-reset timer', async () => {
    const w = make({ autoReset: 1000 })
    await w.setProps({ modelValue: 'ok' })
    vi.advanceTimersByTime(800)
    await w.setProps({ modelValue: 'warn' })
    vi.advanceTimersByTime(800)
    expect(w.props('modelValue')).toBe('warn')
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(w.props('modelValue')).toBeNull()
  })

  it('shows an acknowledge button for NG that resets', async () => {
    const w = make({ acknowledge: true, modelValue: 'ok' })
    expect(w.find('[data-verdict-ack]').exists()).toBe(false)
    await w.setProps({ modelValue: 'ng' })
    const ack = w.find('[data-verdict-ack]')
    expect(ack.find('[data-verdict-ack-text]').text()).toBe('確認')
    await ack.trigger('click')
    expect(w.emitted('acknowledge')).toHaveLength(1)
    expect(w.emitted('reset')).toHaveLength(1)
    expect(w.props('modelValue')).toBeNull()
    expect(w.find('[data-verdict-ack]').exists()).toBe(false)
  })

  it('flashes on NG only when flash is on', async () => {
    const w = make()
    await w.setProps({ modelValue: 'ng' })
    expect(w.find('[data-chpt-verdict]').classes()).toContain('chpt-verdict--flash')
    await w.find('[data-chpt-verdict]').trigger('animationend')
    expect(w.find('[data-chpt-verdict]').classes()).not.toContain('chpt-verdict--flash')
    await w.setProps({ modelValue: 'ok' })
    await w.setProps({ flash: false, modelValue: 'ng' })
    expect(w.find('[data-chpt-verdict]').classes()).not.toContain('chpt-verdict--flash')
  })

  it('supports custom text, the default slot and exposes reset()', async () => {
    const w = make({ modelValue: 'ok', text: 'PASS' })
    expect(w.find('[data-verdict-word]').text()).toBe('PASS')
    expect(w.find('.sr-only').text()).toBe('PASS (合格)')
    ;(w.vm as unknown as { reset: () => void }).reset()
    await nextTick()
    expect(w.props('modelValue')).toBeNull()

    const s = mount(ChptVerdict, { props: { modelValue: 'ng' }, slots: { default: () => h('strong', '2 點超規') } })
    mounted.push(s)
    expect(s.find('[data-verdict-reason] strong').text()).toBe('2 點超規')
  })

  it('uses the locale', async () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptVerdict, { modelValue: 'ng', acknowledge: true }) },
    })
    mounted.push(w)
    expect(w.find('[data-verdict-word]').text()).toBe('NG')
    expect(w.find('.sr-only').text()).toBe('Fail')
    expect(w.find('[data-verdict-ack-text]').text()).toBe('Acknowledge')
  })
})
