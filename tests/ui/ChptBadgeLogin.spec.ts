import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { effectScope, h, nextTick } from 'vue'
import ChptBadgeLogin from '@/components/library/ui/ChptBadgeLogin.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { resetOperatorStores, useOperator, type Operator } from '@/components/library/shared/useOperator'

const PEOPLE: Record<string, Operator> = {
  E1001: { id: 'A1023', name: '王小明', role: '組裝' },
  E1002: { id: 'A1088', name: '陳美玲', role: '品檢' },
}
const resolve = (code: string) => PEOPLE[code] ?? null

const mounted: VueWrapper[] = []
beforeEach(() => {
  localStorage.clear()
  resetOperatorStores()
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountLogin(props: Record<string, unknown> = {}) {
  const w = mount(ChptBadgeLogin, { props: { resolve, pattern: /^E\d{4}$/, ...props }, attachTo: document.body })
  mounted.push(w)
  return w
}

// 掃描槍：快速送出按鍵再按 Enter
async function scan(code: string) {
  ;(document.activeElement as HTMLElement | null)?.blur?.()
  for (const key of [...code, 'Enter']) document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await flushPromises()
  await nextTick()
}
const stateOf = (w: VueWrapper) => w.get('[data-badge-login]').attributes('data-state')

describe('useOperator', () => {
  it('shares state per storage key, persists and expires', () => {
    const scope = effectScope()
    const [a, b, local] = scope.run(() => [useOperator(), useOperator(), useOperator({ storageKey: false })])!
    a.login(PEOPLE.E1001)
    expect(b.operator.value?.name).toBe('王小明')
    expect(b.loggedIn.value).toBe(true)
    expect(local.operator.value).toBeNull()
    expect(JSON.parse(localStorage.getItem('chpt-operator')!).operator.id).toBe('A1023')
    // 重新載入頁面：從 localStorage 讀回
    resetOperatorStores()
    const c = scope.run(() => useOperator())!
    expect(c.operator.value?.id).toBe('A1023')
    // 超過 maxAge 的登入不算
    const stored = JSON.parse(localStorage.getItem('chpt-operator')!)
    localStorage.setItem('chpt-operator', JSON.stringify({ ...stored, since: Date.now() - 3 * 3600_000 }))
    resetOperatorStores()
    const d = scope.run(() => useOperator({ maxAge: 3600_000 }))!
    expect(d.operator.value).toBeNull()
    expect(localStorage.getItem('chpt-operator')).toBeNull()
    c.logout()
    scope.stop()
  })

  it('ignores malformed stored data and syncs from other tabs', async () => {
    localStorage.setItem('chpt-operator', '{"operator":{"id":1}}')
    const scope = effectScope()
    const r = scope.run(() => useOperator())!
    expect(r.operator.value).toBeNull()
    const value = JSON.stringify({ operator: PEOPLE.E1002, since: Date.now() })
    localStorage.setItem('chpt-operator', value)
    window.dispatchEvent(new StorageEvent('storage', { key: 'chpt-operator', newValue: value }))
    expect(r.operator.value?.name).toBe('陳美玲')
    window.dispatchEvent(new StorageEvent('storage', { key: 'chpt-operator', newValue: null }))
    expect(r.operator.value).toBeNull()
    scope.stop()
  })
})

describe('ChptBadgeLogin', () => {
  it('logs in by scanning a badge and logs out by scanning it again', async () => {
    const w = mountLogin()
    expect(stateOf(w)).toBe('out')
    expect(w.get('[data-badge-prompt]').text()).toBe('請刷識別證')
    await scan('E1001')
    expect(stateOf(w)).toBe('in')
    expect(w.get('[data-badge-name]').text()).toBe('王小明')
    expect(w.get('[data-badge-meta]').text()).toMatch(/^A1023 · 組裝 · \d\d:\d\d 登入$/)
    expect(w.emitted('login')![0]).toEqual([PEOPLE.E1001])
    await new Promise((r) => setTimeout(r, 200))
    expect(document.body.textContent).toContain('王小明 已登入')
    await scan('E1001')
    expect(stateOf(w)).toBe('out')
    expect(w.emitted('logout')![0]).toEqual([PEOPLE.E1001, 'scan'])
  })

  it('ignores scans that do not match the pattern and reports unknown badges', async () => {
    const w = mountLogin()
    await scan('WO-2611-0042')
    expect(w.emitted('error')).toBeUndefined()
    await scan('E9999')
    expect(w.emitted('error')![0]).toEqual(['E9999', 'unknown'])
    expect(w.get('[data-badge-error]').text()).toBe('找不到識別證 E9999')
    await scan('E1001')
    expect(w.find('[data-badge-error]').exists()).toBe(false)
    await scan('E9999')
    expect(w.get('[data-badge-error]').text()).toBe('找不到識別證 E9999')
    expect(w.get('[data-badge-name]').text()).toBe('王小明')
  })

  it('asks before switching operators; scanning again confirms', async () => {
    const w = mountLogin()
    await scan('E1001')
    await scan('E1002')
    expect(stateOf(w)).toBe('confirm')
    expect(w.get('[data-badge-switch]').text()).toContain('要從 王小明 換成 陳美玲？')
    expect(document.activeElement).toBe(w.get('[data-badge-confirm]').element)
    await w.get('[data-badge-cancel]').trigger('click')
    expect(w.get('[data-badge-name]').text()).toBe('王小明')
    await scan('E1002')
    await scan('E1002')
    expect(w.get('[data-badge-name]').text()).toBe('陳美玲')
    expect(w.emitted('switch')![0]).toEqual([PEOPLE.E1002, PEOPLE.E1001])
    expect(w.emitted('logout')![0]).toEqual([PEOPLE.E1001, 'switch'])
  })

  it('switches directly without confirmSwitch, and Esc cancels a pending switch', async () => {
    const w = mountLogin({ confirmSwitch: false })
    await scan('E1001')
    await scan('E1002')
    expect(w.get('[data-badge-name]').text()).toBe('陳美玲')
    await w.setProps({ confirmSwitch: true })
    await scan('E1001')
    expect(stateOf(w)).toBe('confirm')
    await w.get('[data-badge-login]').trigger('keydown', { key: 'Escape' })
    expect(stateOf(w)).toBe('in')
    expect(w.get('[data-badge-name]').text()).toBe('陳美玲')
  })

  it('accepts manual entry, validates the pattern and handles lookup failures', async () => {
    const failing = vi.fn().mockRejectedValue(new Error('down'))
    const w = mountLogin({ resolve: failing })
    const input = w.get('[data-badge-input]')
    await input.setValue('12')
    await w.get('[data-badge-form]').trigger('submit')
    expect(w.emitted('error')![0]).toEqual(['12', 'invalid'])
    expect(failing).not.toHaveBeenCalled()
    await input.setValue('E1001')
    await w.get('[data-badge-form]').trigger('submit')
    await flushPromises()
    expect(w.emitted('error')![1]).toEqual(['E1001', 'failed'])
    await w.setProps({ resolve: (c: string) => Promise.resolve(resolve(c)) })
    await w.get('[data-badge-form]').trigger('submit')
    await flushPromises()
    expect(w.get('[data-badge-name]').text()).toBe('王小明')
  })

  it('logs out after the idle timeout with a countdown', async () => {
    vi.useFakeTimers()
    const w = mountLogin({ idleTimeout: 90_000 })
    ;(w.vm as unknown as { login(op: Operator): void }).login(PEOPLE.E1001)
    await nextTick()
    expect(w.find('[data-badge-idle]').exists()).toBe(false)
    await vi.advanceTimersByTimeAsync(31_000)
    expect(w.get('[data-badge-idle]').text()).toBe('59 秒後自動登出')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(stateOf(w)).toBe('out')
    expect(w.emitted('logout')![0]).toEqual([PEOPLE.E1001, 'idle'])
  })

  it('shares the login between instances; listen=false does not react to scans', async () => {
    const card = mountLogin()
    const inline = mountLogin({ variant: 'inline', listen: false })
    await scan('E1002')
    expect(card.emitted('login')).toHaveLength(1)
    expect(inline.emitted('login')).toBeUndefined()
    expect(inline.get('[data-badge-name]').text()).toBe('陳美玲')
    await inline.get('[data-badge-logout]').trigger('click')
    expect(stateOf(card)).toBe('out')
    expect(inline.emitted('logout')![0]).toEqual([PEOPLE.E1002, 'manual'])
  })

  it('uses the English locale', async () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptBadgeLogin, { resolve, storageKey: false }) },
      attachTo: document.body,
    })
    mounted.push(w)
    expect(w.get('[data-badge-login]').attributes('aria-label')).toBe('Operator sign-in')
    expect(w.get('[data-badge-prompt]').text()).toBe('Scan your badge')
    await scan('E1001')
    expect(w.get('[data-badge-logout]').text()).toContain('Sign out')
  })
})
