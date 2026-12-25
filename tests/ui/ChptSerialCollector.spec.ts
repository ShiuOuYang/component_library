import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptSerialCollector from '@/components/library/ui/ChptSerialCollector.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'

vi.mock('@/components/library/shared/download', () => ({ downloadBlob: vi.fn() }))
import { downloadBlob } from '@/components/library/shared/download'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  vi.mocked(downloadBlob).mockClear()
  document.body.innerHTML = ''
})

function mountCollector(props: Record<string, unknown> = {}, initial: string[] = []) {
  const list = ref<string[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptSerialCollector, {
          sound: false,
          ...props,
          modelValue: list.value,
          'onUpdate:modelValue': (v: string[]) => (list.value = v),
          onAdd: (c: string) => events.push(['add', c]),
          onRemove: (c: string, i: number) => events.push(['remove', c, i]),
          onReject: (c: string, r: string) => events.push(['reject', c, r]),
          onComplete: (l: string[]) => events.push(['complete', l.length]),
          onClear: () => events.push(['clear']),
        }),
    },
    { attachTo: document.body },
  )
  const vm = () => wrapper!.findComponent(ChptSerialCollector).vm as unknown as { add: (c: string) => Promise<boolean>; remove: (i: number) => void; clear: () => void }
  return { list, events, vm }
}

/** 模擬掃描槍：很快的按鍵 + Enter */
async function scan(code: string) {
  for (const key of code) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await vi.advanceTimersByTimeAsync(5)
  }
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await vi.advanceTimersByTimeAsync(0)
  await nextTick()
}

const message = () => wrapper!.find('[data-serial-message]').text()
const state = () => wrapper!.find('[data-chpt-serial-collector]').attributes('data-state')

describe('ChptSerialCollector', () => {
  it('掃描槍掃到的序號整理後加入，最新的在最前面並報讀', async () => {
    const { list, events } = mountCollector()
    expect(wrapper!.find('[data-serial-empty]').exists()).toBe(true)
    await scan('sn001')
    await scan('sn002')
    expect(list.value).toEqual(['SN001', 'SN002'])
    expect(events).toEqual([['add', 'SN001'], ['add', 'SN002']])
    expect(wrapper!.findAll('[data-serial-item]').map((e) => e.attributes('data-serial-item'))).toEqual(['SN002', 'SN001'])
    expect(message()).toBe('已加入，共 2 筆')
    expect(wrapper!.find('[data-serial-count]').text()).toBe('已收 2 筆')
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toContain('已加入，共 2 筆')
  })

  it('格式錯、重複會擋下並標出原本那一筆', async () => {
    const { list, events, vm } = mountCollector({ pattern: /^SN\d{3}$/ }, ['SN001'])
    expect(await vm().add('SN01')).toBe(false)
    await nextTick()
    expect(message()).toBe('格式不符：SN01')
    expect(state()).toBe('error')
    expect(await vm().add('sn001')).toBe(false)
    await nextTick()
    expect(message()).toBe('重複：SN001 已經掃過')
    expect(wrapper!.find('[data-serial-item="SN001"]').classes()).toContain('bg-danger-subtle')
    expect(list.value).toEqual(['SN001'])
    expect(events).toEqual([
      ['reject', 'SN01', 'pattern'],
      ['reject', 'SN001', 'duplicate'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('重複')
    await vi.advanceTimersByTimeAsync(2000)
    expect(wrapper!.find('[data-serial-item="SN001"]').classes()).not.toContain('bg-danger-subtle')
  })

  it('validate 的訊息直接顯示；exists 非同步檢查已用過', async () => {
    const exists = vi.fn((code: string) => new Promise<boolean>((r) => setTimeout(() => r(code === 'SN999'), 100)))
    const validate = (code: string) => (code.startsWith('SN0') ? true : '只收 SN0 開頭')
    const { list, events, vm } = mountCollector({ exists, validate })
    await vm().add('SN100')
    await nextTick()
    expect(message()).toBe('只收 SN0 開頭')
    const pending = vm().add('SN099')
    await nextTick()
    expect(wrapper!.find('[data-serial-banner] [role="status"]').exists()).toBe(true)
    await vi.advanceTimersByTimeAsync(100)
    expect(await pending).toBe(true)
    expect(list.value).toEqual(['SN099'])
    expect(events.at(-1)).toEqual(['add', 'SN099'])
    expect(exists).toHaveBeenCalledTimes(1)
  })

  it('exists 回傳 true 時擋下', async () => {
    const { list, vm } = mountCollector({ exists: async (c: string) => c === 'SN999' })
    expect(await vm().add('SN999')).toBe(false)
    await nextTick()
    expect(message()).toBe('已使用：SN999 已在其他單據')
    expect(list.value).toEqual([])
  })

  it('達到 target 送出 complete，之後不再收、隱藏輸入框', async () => {
    const { list, events, vm } = mountCollector({ target: 2 }, ['A1'])
    expect(wrapper!.find('[data-serial-count]').text()).toBe('1 / 2')
    expect(await vm().add('A2')).toBe(true)
    await nextTick()
    expect(events).toContainEqual(['complete', 2])
    expect(state()).toBe('full')
    expect(message()).toBe('數量已到，完成')
    expect(wrapper!.find('[data-serial-form]').exists()).toBe(false)
    expect(await vm().add('A3')).toBe(false)
    expect(list.value).toEqual(['A1', 'A2'])
    expect(events.at(-1)).toEqual(['reject', 'A3', 'full'])
  })

  it('手動輸入、刪除、清空要按兩下', async () => {
    const { list, events } = mountCollector({ newestFirst: false })
    const input = wrapper!.find('[data-serial-input]')
    await input.setValue('m-01')
    await wrapper!.find('[data-serial-form]').trigger('submit')
    await vi.advanceTimersByTimeAsync(0)
    expect(list.value).toEqual(['M-01'])
    expect((input.element as HTMLInputElement).value).toBe('')
    await input.setValue('m-02')
    await wrapper!.find('[data-serial-form]').trigger('submit')
    await vi.advanceTimersByTimeAsync(0)
    await wrapper!.findAll('[data-serial-remove]')[0].trigger('click')
    expect(list.value).toEqual(['M-02'])
    expect(events).toContainEqual(['remove', 'M-01', 0])
    const clear = wrapper!.find('[data-serial-clear]')
    await clear.trigger('click')
    expect(clear.text()).toContain('再按一次清空')
    expect(list.value).toEqual(['M-02'])
    await clear.trigger('click')
    expect(list.value).toEqual([])
    expect(events.at(-1)).toEqual(['clear'])
  })

  it('匯出 CSV 帶表頭與額外欄位；listen=false 時不收掃描槍', async () => {
    const { list } = mountCollector({ listen: false, filename: 'CTN-1', exportExtra: { Box: 'CTN-1' } }, ['SN1'])
    await wrapper!.find('[data-serial-export]').trigger('click')
    const [blob, name] = vi.mocked(downloadBlob).mock.calls[0]
    expect(name).toBe('CTN-1.csv')
    const text = await (blob as Blob).text()
    expect(text).toContain('項次,序號,Box')
    expect(text).toContain('1,"=""SN1""",CTN-1')
    await scan('SN2')
    expect(list.value).toEqual(['SN1'])
  })

  it('手機鍵盤：會轉大寫的直接切大寫；uppercase=false 時打什麼就是什麼', () => {
    mountCollector()
    const input = () => wrapper!.find('input')
    expect(input().attributes()).toMatchObject({ autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false' })
    wrapper!.unmount()
    mountCollector({ uppercase: false })
    expect(input().attributes('autocapitalize')).toBe('none')
  })
})
