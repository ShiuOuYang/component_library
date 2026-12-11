import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptWasteLog from '@/components/library/ui/ChptWasteLog.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { WasteCategory, WasteEntry, WasteTotal } from '@/components/library/shared/wasteLog'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const NOW = new Date(2026, 11, 11, 10, 0).getTime()

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const categories: WasteCategory[] = [
  { code: 'PAPER', name: '紙類', limit: 50 },
  { code: 'SOLVENT', name: '廢溶劑', hazardous: true },
]
type Api = {
  select: (c: string) => WasteCategory | null
  scan: (c: string) => void
  submit: () => WasteEntry | null
  cancel: () => void
  remove: (id: string) => WasteEntry | null
}

function mountIt(props: Record<string, unknown> = {}, initial: WasteEntry[] = []) {
  const entries = ref<WasteEntry[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptWasteLog, {
          sound: false,
          categories,
          operator: 'E01',
          ...props,
          modelValue: entries.value,
          'onUpdate:modelValue': (v: WasteEntry[]) => (entries.value = v),
          onAdd: (e: WasteEntry) => events.push(['add', e.category, e.weight, e.manifest ?? '', e.source ?? '']),
          onRemove: (e: WasteEntry) => events.push(['remove', e.category]),
          onReject: (k: string, d: string) => events.push(['reject', k, d]),
          onOverLimit: (tot: WasteTotal) => events.push(['over-limit', tot.category.code, tot.weight]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptWasteLog).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-waste-log]')
  return { entries, events, api, root }
}

async function typeWeight(root: () => ReturnType<VueWrapper['find']>, v: string) {
  const input = root().find('[data-waste-weight] input')
  await input.setValue(v)
  await input.trigger('blur')
}

describe('ChptWasteLog', () => {
  it('logs weighed waste and tracks the monthly total against the limit', async () => {
    const { entries, events, root } = mountIt({ source: '組裝線' })
    await root().find('[data-waste-category="PAPER"]').trigger('click')
    expect(root().attributes('data-selected')).toBe('PAPER')
    await typeWeight(root, '30')
    await root().find('[data-waste-submit]').trigger('click')
    await nextTick()
    expect(entries.value[0]).toMatchObject({ category: 'PAPER', weight: 30, source: '組裝線', by: 'E01', at: NOW })
    expect(root().find('[data-waste-total="PAPER"]').text()).toBe('30 / 50 kg')
    expect(root().find('[data-waste-month-total]').text()).toBe('2026-12 合計 30 kg')
    await root().find('[data-waste-category="PAPER"]').trigger('click')
    await typeWeight(root, '25.5')
    await root().find('[data-waste-submit]').trigger('click')
    await nextTick()
    expect(events).toEqual([
      ['add', 'PAPER', 30, '', '組裝線'],
      ['add', 'PAPER', 25.5, '', '組裝線'],
      ['over-limit', 'PAPER', 55.5],
    ])
    expect(root().find('[data-waste-category="PAPER"]').attributes('data-over')).toBe('true')
    expect(root().find('[data-waste-panel]').attributes('data-tone')).toBe('warning')
  })

  it('requires a valid, unique manifest for hazardous waste and takes it from a scan', async () => {
    const { events, api, root } = mountIt({ reading: 12.4 })
    api.scan('solvent')
    await nextTick()
    expect(root().find('[data-waste-manifest]').exists()).toBe(true)
    await root().find('[data-waste-use-reading]').trigger('click')
    await nextTick()
    await root().find('[data-waste-submit]').trigger('click')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toBe('有害廢棄物需要聯單編號')
    api.scan('AB')
    await root().find('[data-waste-submit]').trigger('click')
    api.scan('MF-2026-0001')
    await nextTick()
    expect((root().find('[data-waste-manifest] input').element as HTMLInputElement).value).toBe('MF-2026-0001')
    await root().find('[data-waste-submit]').trigger('click')
    api.select('SOLVENT')
    await nextTick()
    await typeWeight(root, '3')
    api.scan('mf-2026-0001')
    api.submit()
    expect(events).toEqual([
      ['reject', 'needManifest', ''],
      ['reject', 'badManifest', 'AB'],
      ['add', 'SOLVENT', 12.4, 'MF-2026-0001', ''],
      ['reject', 'duplicateManifest', 'mf-2026-0001'],
    ])
  })

  it('rejects unknown codes and missing weight, and cancels', async () => {
    const { events, api, root } = mountIt()
    api.scan('XYZ')
    api.select('PAPER')
    api.submit()
    api.cancel()
    await nextTick()
    expect(root().find('[data-waste-form]').exists()).toBe(false)
    api.submit()
    expect(events).toEqual([
      ['reject', 'noCategory', 'XYZ'],
      ['reject', 'noWeight', ''],
      ['reject', 'noCategory', ''],
    ])
  })

  it('removes an entry and counts only the current month', async () => {
    const old: WasteEntry = { id: 'old', category: 'PAPER', weight: 40, at: new Date(2026, 10, 20).getTime() }
    const cur: WasteEntry = { id: 'cur', category: 'PAPER', weight: 10, at: NOW }
    const { entries, events, root } = mountIt({}, [old, cur])
    expect(root().find('[data-waste-total="PAPER"]').text()).toBe('10 / 50 kg')
    await root().find('[data-waste-remove="cur"]').trigger('click')
    expect(entries.value.map((e) => e.id)).toEqual(['old'])
    expect(events).toEqual([['remove', 'PAPER']])
    await nextTick()
    expect(root().find('[data-waste-message]').text()).toContain('已刪除 紙類 10 kg')
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(api.select('PAPER')).toBeNull()
    api.scan('PAPER')
    expect(api.submit()).toBeNull()
    await nextTick()
    expect(root().find('[data-waste-form]').exists()).toBe(false)
    expect(events).toEqual([])
  })
})
