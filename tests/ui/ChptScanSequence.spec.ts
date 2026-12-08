import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptScanSequence from '@/components/library/ui/ChptScanSequence.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ScanSequenceItem } from '@/components/library'

const items: ScanSequenceItem[] = [
  { key: 'base', label: '底座', match: 'MB-100', description: '治具 A 位' },
  { key: 'screw', label: '螺絲', match: /^SC-\d+$/, qty: 2 },
  { key: 'label', label: '標籤', match: (c) => c.startsWith('LBL-') },
]

const polite = () => document.querySelector('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector('[data-chpt-announcer="assertive"]')?.textContent ?? ''

/** 模擬掃描槍：很快地打字再按 Enter */
function gun(code: string) {
  for (const ch of code) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true }))
    vi.advanceTimersByTime(5)
  }
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
}

describe('ChptScanSequence', () => {
  const mounted: VueWrapper[] = []
  const make = (props: Record<string, unknown> = {}) => {
    const w = mount(ChptScanSequence, {
      props: { items, 'onUpdate:modelValue': (v: unknown) => w.setProps({ modelValue: v }), ...props },
      attachTo: document.body,
    })
    mounted.push(w)
    return w
  }
  type Exposed = { scan: (c: string) => boolean; restart: () => void }
  const vm = (w: VueWrapper) => w.vm as unknown as Exposed
  const steps = (w: VueWrapper) => w.findAll('[data-scan-step]').map((s) => s.attributes('data-step-state'))

  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    mounted.splice(0).forEach((w) => w.unmount())
    clearAnnouncements()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('prompts for the first item and marks the current step', () => {
    const w = make({ label: 'WO-1' })
    expect(w.attributes('aria-label')).toBe('WO-1')
    expect(w.find('[data-scan-prompt]').text()).toBe('請掃描：底座')
    expect(w.find('[data-scan-progress]').text()).toBe('0 / 4')
    expect(steps(w)).toEqual(['current', 'pending', 'pending'])
    expect(w.find('[aria-current="step"]').attributes('data-scan-step')).toBe('base')
    expect(w.find('[role="progressbar"]').attributes('aria-valuemax')).toBe('4')
  })

  it('accepts correct scans, tracks qty, announces and completes', async () => {
    const w = make()
    expect(vm(w).scan('MB-100')).toBe(true)
    await nextTick()
    vi.advanceTimersByTime(200)
    expect(polite()).toBe('底座 正確，1 / 4, 請掃描：螺絲')
    expect(w.emitted('scan')![0][1]).toBe('MB-100')
    vm(w).scan('SC-1')
    await nextTick()
    expect(w.find('[data-scan-step="screw"] [data-scan-qty]').text()).toBe('1/2')
    expect(steps(w)).toEqual(['done', 'current', 'pending'])
    vm(w).scan('SC-2')
    vm(w).scan('LBL-7')
    await nextTick()
    expect(w.attributes('data-state')).toBe('complete')
    expect(w.find('[data-scan-complete]').text()).toBe('全部完成')
    expect(w.emitted('complete')![0][0]).toEqual({ base: ['MB-100'], screw: ['SC-1', 'SC-2'], label: ['LBL-7'] })
    expect(w.props('modelValue')).toEqual({ base: ['MB-100'], screw: ['SC-1', 'SC-2'], label: ['LBL-7'] })
    expect(w.find('[data-scan-form]').exists()).toBe(false)
    expect(vm(w).scan('LBL-8')).toBe(false)
  })

  it('blocks wrong, out-of-order and duplicate scans with an assertive message', async () => {
    const w = make()
    expect(vm(w).scan('SC-1')).toBe(false)
    await nextTick()
    expect(w.attributes('data-state')).toBe('error')
    expect(w.find('[data-scan-error]').text()).toBe('順序錯誤：SC-1，現在應掃 底座')
    vi.advanceTimersByTime(200)
    expect(assertive()).toBe('順序錯誤：SC-1，現在應掃 底座')
    expect(w.emitted('reject')![0]).toEqual(['SC-1', 'order', items[0]])

    vm(w).scan('ZZZ')
    await nextTick()
    expect(w.find('[data-scan-error]').text()).toBe('不在清單上：ZZZ')
    vm(w).scan('MB-100')
    vm(w).scan('SC-1')
    vm(w).scan('SC-1')
    await nextTick()
    expect(w.find('[data-scan-error]').text()).toBe('重複掃描：SC-1')
    expect(w.emitted('reject')!.map((e) => e[1])).toEqual(['order', 'unknown', 'duplicate'])
    vm(w).scan('SC-2')
    await nextTick()
    expect(w.find('[data-scan-error]').exists()).toBe(false)
  })

  it('accepts any order when ordered is false', async () => {
    const w = make({ ordered: false })
    expect(w.find('[data-scan-prompt]').text()).toBe('請掃描清單上的料件（還有 3 項）')
    expect(vm(w).scan('LBL-1')).toBe(true)
    await nextTick()
    expect(steps(w)).toEqual(['pending', 'pending', 'done'])
    expect(w.find('[aria-current]').exists()).toBe(false)
  })

  it('listens to the scanner, accepts manual input and restarts', async () => {
    const w = make()
    gun('MB-100')
    await nextTick()
    expect(w.props('modelValue')).toEqual({ base: ['MB-100'] })

    await w.find('[data-scan-input]').setValue('SC-5')
    await w.find('[data-scan-form]').trigger('submit')
    expect(w.props('modelValue')).toEqual({ base: ['MB-100'], screw: ['SC-5'] })
    expect((w.find('[data-scan-input]').element as HTMLInputElement).value).toBe('')

    await w.find('[data-scan-restart]').trigger('click')
    expect(w.props('modelValue')).toEqual({})
    expect(w.emitted('restart')).toHaveLength(1)
    expect(steps(w)).toEqual(['current', 'pending', 'pending'])
  })

  it('ignores the scanner when listen is off or disabled', async () => {
    const w = make({ listen: false })
    gun('MB-100')
    await nextTick()
    expect(w.emitted('scan')).toBeUndefined()
    await w.setProps({ listen: true, disabled: true })
    gun('MB-100')
    expect(vm(w).scan('MB-100')).toBe(false)
    expect(w.emitted('scan')).toBeUndefined()
  })

  it('restores from v-model and auto-restarts after completion', async () => {
    const w = make({ modelValue: { base: ['MB-100'], screw: ['SC-1', 'SC-2'] }, autoRestart: 1500 })
    expect(steps(w)).toEqual(['done', 'done', 'current'])
    vm(w).scan('LBL-1')
    await nextTick()
    expect(w.attributes('data-state')).toBe('complete')
    vi.advanceTimersByTime(1500)
    await nextTick()
    expect(w.props('modelValue')).toEqual({})
    expect(w.attributes('data-state')).toBe('scanning')
  })

  it('uses the locale', () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptScanSequence, { items }) },
    })
    mounted.push(w)
    expect(w.find('[data-scan-prompt]').text()).toBe('Scan: 底座')
    expect(w.find('[data-scan-step="base"] .sr-only').text()).toBe(', current')
  })
})
