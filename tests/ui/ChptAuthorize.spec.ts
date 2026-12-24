import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptAuthorize, { type AuthorizeResult } from '@/components/library/ui/ChptAuthorize.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'

const people: Record<string, { id: string; name: string }> = {
  S001: { id: 'S001', name: '王主管' },
  E1001: { id: 'E1001', name: '陳小明' },
}
const pins: Record<string, string> = { '1234': 'S001' }

let wrapper: VueWrapper | null = null
let verify: ReturnType<typeof vi.fn>

beforeEach(() => {
  verify = vi.fn(async (code: string) => people[code] ?? people[pins[code]] ?? null)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel)

async function type(sel: string, value: string) {
  const el = $<HTMLInputElement>(sel)!
  el.value = value
  el.dispatchEvent(new Event('input'))
  await nextTick()
}
async function submit() {
  $('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}
async function scan(code: string) {
  ;(document.activeElement as HTMLElement | null)?.blur?.()
  for (const key of [...code, 'Enter']) document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await flushPromises()
}

function mountAuth(props: Record<string, unknown> = {}) {
  const open = ref(Boolean(props.modelValue))
  const events: Array<[string, unknown]> = []
  wrapper = mount(
    {
      render: () =>
        h(ChptAuthorize, {
          verify,
          sound: false,
          ...props,
          modelValue: open.value,
          'onUpdate:modelValue': (v: boolean) => (open.value = v),
          onAuthorized: (r: AuthorizeResult) => events.push(['authorized', r]),
          onCancel: () => events.push(['cancel', null]),
          onError: (k: string) => events.push(['error', k]),
        }),
    },
    { attachTo: document.body },
  )
  const api = () => wrapper!.findComponent(ChptAuthorize).vm as unknown as { request: (i?: object) => Promise<AuthorizeResult | null>; cancel: () => void }
  return { open, events, api }
}

describe('ChptAuthorize', () => {
  it('request() opens with the action, rejects a wrong code, then resolves with the approver', async () => {
    const { api, events } = mountAuth({ maxAttempts: 3 })
    expect($('[data-chpt-authorize]')).toBeNull()
    const pending = api().request({ action: '放行 NG 品 SN 1001' })
    await flushPromises()
    expect($('[data-authorize-title]')!.textContent).toBe('需要主管授權')
    expect($('[data-authorize-action]')!.textContent).toBe('放行 NG 品 SN 1001')
    expect($('[role="dialog"]')!.getAttribute('aria-modal')).toBe('true')

    await submit()
    expect(verify).not.toHaveBeenCalled()
    expect($('[data-authorize-error]')!.textContent).toContain('請刷主管識別證或輸入授權碼')

    await type('[data-authorize-credential]', '0000')
    await submit()
    expect(events).toEqual([['error', 'denied']])
    expect($('[data-authorize-error]')!.textContent).toContain('授權失敗：號碼錯誤或沒有授權權限。 還可以再試 2 次。')
    expect($<HTMLInputElement>('[data-authorize-credential]')!.value).toBe('')

    await type('[data-authorize-credential]', '1234')
    await submit()
    const result = await pending
    expect(result).toMatchObject({ approver: { id: 'S001', name: '王主管' }, action: '放行 NG 品 SN 1001', reason: null, note: '', method: 'manual' })
    expect(result!.at).toBeInstanceOf(Date)
    expect(verify).toHaveBeenLastCalledWith('1234', { action: '放行 NG 品 SN 1001', reason: null, note: '', method: 'manual' })
    expect(events.at(-1)![0]).toBe('authorized')
    await flushPromises()
    expect($('[data-chpt-authorize]')).toBeNull()
  })

  it('requires a reason and note before verifying, and passes them along', async () => {
    const { events } = mountAuth({ modelValue: true, reasons: ['客戶特採', { value: 'retest', label: '已複測合格' }], note: true, requireNote: true, action: '跳過防錯' })
    await flushPromises()
    expect(document.querySelectorAll('[data-authorize-reason]')).toHaveLength(2)
    await type('[data-authorize-credential]', '1234')
    await submit()
    expect($('[data-authorize-error]')!.textContent).toContain('請選擇原因')
    const radio = document.querySelectorAll<HTMLInputElement>('[data-authorize-reason] input')[1]
    radio.checked = true
    radio.dispatchEvent(new Event('change'))
    await submit()
    expect($('[data-authorize-error]')!.textContent).toContain('請填寫說明')
    expect(verify).not.toHaveBeenCalled()
    await type('[data-authorize-note]', '  三次複測都在規格內 ')
    await submit()
    expect(events.at(-1)).toEqual(['authorized', expect.objectContaining({ reason: 'retest', note: '三次複測都在規格內', action: '跳過防錯' })])
  })

  it('accepts a badge scan without focusing the field and submits right away', async () => {
    const { open, events } = mountAuth({ modelValue: true })
    await flushPromises()
    await scan('S001')
    expect(verify).toHaveBeenCalledWith('S001', expect.objectContaining({ method: 'scan' }))
    expect(events).toEqual([['authorized', expect.objectContaining({ method: 'scan', approver: people.S001 })]])
    expect(open.value).toBe(false)
  })

  it('refuses the requester approving their own action', async () => {
    const { events } = mountAuth({ modelValue: true, requester: 'E1001' })
    await flushPromises()
    await scan('E1001')
    expect(events).toEqual([['error', 'self']])
    expect($('[data-authorize-error]')!.textContent).toContain('不能授權自己發起的操作')
  })

  it('locks after too many failures and unlocks after the lockout', async () => {
    vi.useFakeTimers()
    const { events } = mountAuth({ modelValue: true, maxAttempts: 2, lockout: 3000 })
    await flushPromises()
    for (const code of ['x1', 'x2']) {
      await type('[data-authorize-credential]', code)
      await submit()
    }
    expect(events.map((e) => e[1])).toEqual(['denied', 'denied', 'locked'])
    expect($('[data-authorize-error]')!.textContent).toContain('失敗次數過多，3 秒後再試')
    expect($<HTMLButtonElement>('[data-authorize-submit]')!.disabled).toBe(true)
    // 焦點還在這裡：先不真的停用，只是打不進去
    const credential = $<HTMLInputElement>('[data-authorize-credential]')!
    expect([credential.readOnly, credential.getAttribute('aria-disabled')]).toEqual([true, 'true'])
    await vi.advanceTimersByTimeAsync(3100)
    expect($('[data-authorize-error]')).toBeNull()
    expect([credential.readOnly, credential.disabled, credential.hasAttribute('aria-disabled')]).toEqual([false, false, false])
  })

  it('treats a throwing verify as failed and cancels with Escape', async () => {
    verify.mockRejectedValueOnce(new Error('network'))
    const { api, events } = mountAuth()
    const pending = api().request({ title: '修改鎖定參數' })
    await flushPromises()
    expect($('[data-authorize-title]')!.textContent).toBe('修改鎖定參數')
    await type('[data-authorize-credential]', '1234')
    await submit()
    expect(events).toEqual([['error', 'failed']])
    $('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(await pending).toBeNull()
    expect(events.at(-1)).toEqual(['cancel', null])
  })

  it('follows the locale', async () => {
    wrapper = mount(
      { render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptAuthorize, { verify, modelValue: true, sound: false })) },
      { attachTo: document.body },
    )
    await flushPromises()
    expect($('[data-authorize-title]')!.textContent).toBe('Supervisor approval required')
    expect($('[data-authorize-submit]')!.textContent).toContain('Approve')
    expect($('[data-authorize-cancel]')!.textContent).toContain('Cancel')
  })
})
