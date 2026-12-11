import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptLabelVerify from '@/components/library/ui/ChptLabelVerify.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { LabelField } from '@/components/library/shared/labelVerify'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

const fields: LabelField[] = [
  { key: 'part', label: 'Part', expected: 'AB-100', prefix: 'P' },
  { key: 'lot', label: 'Lot', expected: 'L2412', prefix: '1T', ai: '10' },
  { key: 'qty', label: 'Qty', expected: 100, prefix: 'Q', ai: '30' },
  { key: 'exp', label: 'Expiry', expected: '2026-12-31', ai: '17', optional: true },
]

let wrapper: VueWrapper | null = null
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountVerify(props: Record<string, unknown> = {}) {
  wrapper = mount(ChptLabelVerify, { props: { fields, sound: false, ...props }, attachTo: document.body })
  return wrapper
}
async function scan(code: string) {
  for (const key of code) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await vi.advanceTimersByTimeAsync(5)
  }
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await vi.advanceTimersByTimeAsync(0)
  await nextTick()
}
const state = () => wrapper!.get('[data-chpt-label-verify]').attributes('data-state')
const fieldStatus = (k: string) => wrapper!.get(`[data-label-field="${k}"]`).attributes('data-status')

describe('ChptLabelVerify', () => {
  it('passes when all required fields match', async () => {
    mountVerify()
    expect(state()).toBe('pending')
    await scan('PAB-100')
    expect(fieldStatus('part')).toBe('match')
    expect(wrapper!.get('[data-label-message]').text()).toContain('Lot')
    await scan('1TL2412')
    await scan('Q100')
    expect(state()).toBe('pass')
    const pass = wrapper!.emitted('pass') as [Record<string, string>][]
    expect(pass[0][0]).toEqual({ part: 'AB-100', lot: 'L2412', qty: '100' })
    expect(fieldStatus('exp')).toBe('pending')
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('PASS')
  })

  it('fails on a mismatch and lists it', async () => {
    mountVerify()
    await scan('(10)L2499(30)100')
    expect(state()).toBe('fail')
    expect(fieldStatus('lot')).toBe('mismatch')
    expect(fieldStatus('qty')).toBe('match')
    expect(wrapper!.get('[data-label-banner]').text()).toContain('L2499')
    expect(wrapper!.emitted('fail')).toHaveLength(1)
    vi.advanceTimersByTime(200)
    expect(assertive()).toContain('Lot')
  })

  it('warns about barcodes that match no field', async () => {
    mountVerify()
    await scan('HELLO')
    expect(wrapper!.get('[data-label-flash]').text()).toContain('HELLO')
    expect((wrapper!.emitted('scan') as [string, string[]][])[0]).toEqual(['HELLO', []])
    await vi.advanceTimersByTimeAsync(4100)
    expect(wrapper!.find('[data-label-flash]').exists()).toBe(false)
  })

  it('resets manually and automatically after pass', async () => {
    mountVerify({ autoReset: 1500 })
    await scan('PAB-100')
    await wrapper!.get('[data-label-reset]').trigger('click')
    expect(fieldStatus('part')).toBe('pending')
    await scan('PAB-100')
    await scan('(10)L2412(30)100')
    expect(state()).toBe('pass')
    await vi.advanceTimersByTimeAsync(1600)
    expect(state()).toBe('pending')
    expect(wrapper!.find('[data-label-reset]').exists()).toBe(false)
  })

  it('starts the next label when scanned before the auto reset', async () => {
    mountVerify({ autoReset: 5000 })
    await scan('PAB-100')
    await scan('(10)L2412(30)100')
    expect(state()).toBe('pass')
    await scan('PZZ-1')
    expect(state()).toBe('fail')
    expect(fieldStatus('lot')).toBe('pending')
  })

  it('accepts manual input and ignores scans when disabled', async () => {
    mountVerify()
    await wrapper!.get('[data-label-manual] input').setValue('Q100')
    await wrapper!.get('form').trigger('submit')
    expect(fieldStatus('qty')).toBe('match')
    await wrapper!.setProps({ disabled: true })
    await scan('PAB-100')
    expect(fieldStatus('part')).toBe('pending')
  })
})
