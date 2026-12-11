import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptDualVerify from '@/components/library/ui/ChptDualVerify.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Operator } from '@/components/library/shared/useOperator'

const T0 = new Date(2026, 11, 11, 9, 0, 0).getTime()
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

const people: Record<string, Operator> = {
  E100: { id: 'E100', name: 'Amy', role: 'operator' },
  E200: { id: 'E200', name: 'Ben', role: 'leader' },
  E300: { id: 'E300', name: 'Cat', role: 'qa' },
}
const verify = vi.fn(async (code: string) => people[code] ?? null)

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(T0)
  verify.mockClear()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountDual(props: Record<string, unknown> = {}) {
  wrapper = mount(ChptDualVerify, {
    props: {
      verify,
      sound: false,
      action: 'Load resin, tank 3',
      items: ['Line cleared', 'Label matches'],
      fields: [
        { id: 'lot', label: 'Lot', type: 'text' },
        { id: 'temp', label: 'Temp', unit: '°C', tolerance: 0.5 },
      ],
      ...props,
    },
    attachTo: document.body,
  })
  return wrapper
}
const step = () => wrapper!.get('[data-chpt-dual-verify]').attributes('data-step')
async function fill(lot: string, temp: string, credential: string, tick = true) {
  if (tick) for (const el of wrapper!.findAll('[data-dual-item] input')) await el.setValue(true)
  await wrapper!.get('[data-dual-field="lot"] input').setValue(lot)
  await wrapper!.get('[data-dual-field="temp"] input').setValue(temp)
  if (credential) await wrapper!.get('[data-dual-credential]').setValue(credential)
  await wrapper!.get('[data-dual-form]').trigger('submit')
  await flushPromises()
}

describe('ChptDualVerify', () => {
  it('performer signs, a different checker re-enters blind, values match → verified', async () => {
    mountDual()
    expect(step()).toBe('perform')
    await fill('LOT-1', '180', 'E100')
    expect(step()).toBe('check')
    expect(wrapper!.emitted('performed')![0][0]).toMatchObject({ performer: { id: 'E100' }, values: { lot: 'LOT-1', temp: '180' } })
    expect(wrapper!.get('[data-dual-performed]').text()).toContain('Amy')
    // blind: inputs cleared and performer values hidden
    expect((wrapper!.get('[data-dual-field="lot"] input').element as HTMLInputElement).value).toBe('')
    expect(wrapper!.find('[data-dual-performer-value]').exists()).toBe(false)
    await fill('lot-1', '180.4', 'E200')
    expect(step()).toBe('done')
    const result = wrapper!.emitted('verified')![0][0] as Record<string, unknown>
    expect(result).toMatchObject({
      action: 'Load resin, tank 3',
      performer: { id: 'E100' },
      checker: { id: 'E200' },
      items: ['Line cleared', 'Label matches'],
      values: { lot: { performer: 'LOT-1', checker: 'lot-1' }, temp: { performer: '180', checker: '180.4' } },
    })
    expect(verify).toHaveBeenLastCalledWith('E200', { step: 'checker', action: 'Load resin, tank 3', method: 'manual' })
    expect(wrapper!.get('[data-dual-done]').text()).toContain('Ben')
    await wrapper!.get('[data-dual-next]').trigger('click')
    expect(step()).toBe('perform')
    expect(wrapper!.emitted('reset')).toHaveLength(1)
  })

  it('blocks missing items, fields, self-check, wrong role and unknown IDs', async () => {
    mountDual({ checkerRoles: ['qa'] })
    await fill('LOT-1', '180', 'E100', false)
    expect(wrapper!.get('[data-dual-error]').text()).toContain('2')
    expect(verify).not.toHaveBeenCalled()
    for (const el of wrapper!.findAll('[data-dual-item] input')) await el.setValue(true)
    await wrapper!.get('[data-dual-field="lot"] input').setValue('')
    await wrapper!.get('[data-dual-form]').trigger('submit')
    expect(wrapper!.get('[data-dual-error]').text()).toContain('Lot')
    await fill('LOT-1', '180', 'E999')
    expect(step()).toBe('perform')
    expect(wrapper!.emitted('error')![0]).toEqual(['denied', 'performer'])
    await fill('LOT-1', '180', 'E100')
    expect(step()).toBe('check')
    await fill('LOT-1', '180', 'E100')
    expect(wrapper!.emitted('error')!.at(-1)).toEqual(['self', 'checker'])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('不能覆核自己')
    await fill('LOT-1', '180', 'E200')
    expect(wrapper!.emitted('error')!.at(-1)).toEqual(['role', 'checker'])
    expect(step()).toBe('check')
    await fill('LOT-1', '180', 'E300')
    expect(step()).toBe('done')
  })

  it('mismatch shows both values, recheck keeps the performer, restart clears', async () => {
    mountDual()
    await fill('LOT-1', '180', 'E100')
    await fill('LOT-2', '181', 'E200')
    expect(step()).toBe('mismatch')
    expect(wrapper!.emitted('mismatch')![0][0]).toEqual(['lot', 'temp'])
    expect(wrapper!.get('[data-dual-diff="temp"]').text()).toContain('180')
    expect(wrapper!.get('[data-dual-diff="temp"]').text()).toContain('181')
    await wrapper!.get('[data-dual-recheck]').trigger('click')
    expect(step()).toBe('check')
    expect(wrapper!.get('[data-dual-performed]').text()).toContain('Amy')
    await fill('LOT-1', '180', 'E200')
    expect(step()).toBe('done')
  })

  it('uses a logged-in performer, shows performer values when not blind, accepts badge scans', async () => {
    mountDual({ performer: people.E100, blind: false, items: [], fields: [{ id: 'qty', label: 'Qty' }] })
    expect(wrapper!.find('[data-dual-credential]').exists()).toBe(false)
    await wrapper!.get('[data-dual-field="qty"] input').setValue('12')
    await wrapper!.get('[data-dual-form]').trigger('submit')
    await flushPromises()
    expect(step()).toBe('check')
    expect(verify).not.toHaveBeenCalled()
    expect(wrapper!.get('[data-dual-performer-value]').text()).toContain('12')
    await wrapper!.get('[data-dual-field="qty"] input').setValue('12')
    ;(document.activeElement as HTMLElement | null)?.blur()
    for (const key of [...'E200', 'Enter']) {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      vi.advanceTimersByTime(5)
    }
    await flushPromises()
    await nextTick()
    expect(verify).toHaveBeenCalledWith('E200', { step: 'checker', action: 'Load resin, tank 3', method: 'scan' })
    expect(step()).toBe('done')
  })

  it('disabled hides actions and submit() does nothing', async () => {
    mountDual({ disabled: true })
    expect(wrapper!.find('[data-dual-submit]').exists()).toBe(false)
    const api = wrapper!.vm as unknown as { submit: () => Promise<boolean> }
    expect(await api.submit()).toBe(false)
  })
})
