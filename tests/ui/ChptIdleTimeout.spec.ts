import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptIdleTimeout from '@/components/library/ui/ChptIdleTimeout.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-06T08:00:00Z'))
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptIdleTimeout, { props: { timeout: 60_000, warning: 20_000, sync: false, ...props }, attachTo: document.body })
  mounted.push(w)
  return w
}
const dialog = () => document.querySelector<HTMLElement>('[role="alertdialog"]')
const live = () => document.querySelector('[data-idle-live]')?.textContent ?? ''
const advance = async (ms: number) => {
  vi.advanceTimersByTime(ms)
  await nextTick()
  await nextTick()
}
const move = () => window.dispatchEvent(new MouseEvent('mousemove'))

describe('ChptIdleTimeout', () => {
  it('閒置到 timeout - warning 時跳出 alertdialog，標題、說明、倒數', async () => {
    const w = mountIt()
    await advance(39_999)
    expect(dialog()).toBeNull()
    await advance(1)
    const d = dialog()!
    expect(w.emitted('warn')).toHaveLength(1)
    expect(d.getAttribute('aria-modal')).toBe('true')
    expect(document.getElementById(d.getAttribute('aria-labelledby')!)?.textContent).toBe('即將自動登出')
    expect(document.getElementById(d.getAttribute('aria-describedby')!)?.textContent).toBe('您已閒置一段時間，系統將在 20 秒後自動登出。要繼續使用嗎？')
    expect(document.querySelector('[data-idle-countdown]')?.textContent).toBe('0:20')
    await advance(5_000)
    expect(document.querySelector('[data-idle-countdown]')?.textContent).toBe('0:15')
  })

  it('焦點在「繼續使用」；按下後關閉、重新計時並送 continue', async () => {
    const w = mountIt()
    await advance(40_000)
    const btn = document.querySelector<HTMLElement>('[data-idle-continue]')!
    expect(document.activeElement).toBe(btn)
    btn.click()
    await nextTick()
    expect(w.emitted('continue')).toHaveLength(1)
    await advance(200)
    expect(dialog()).toBeNull()
    await advance(39_000)
    expect(dialog()).toBeNull()
    await advance(1_000)
    expect(dialog()).not.toBeNull()
  })

  it('對話框開著時滑鼠晃動不會延長；Esc 等於繼續使用', async () => {
    const w = mountIt()
    await advance(40_000)
    move()
    await advance(2_000)
    expect(dialog()).not.toBeNull()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await advance(200)
    expect(dialog()).toBeNull()
    expect(w.emitted('continue')).toHaveLength(1)
  })

  it('倒數到 0：關閉、送 timeout(idle)、報讀並停止偵測；reset() 重新開始', async () => {
    const w = mountIt()
    await advance(40_000)
    await advance(20_000)
    expect(w.emitted('timeout')).toEqual([['idle']])
    expect(live()).toBe('已因閒置自動登出')
    await advance(200)
    expect(dialog()).toBeNull()
    await advance(120_000)
    expect(dialog()).toBeNull() // 已停止
    ;(w.vm as unknown as { reset: () => void }).reset()
    await advance(39_000)
    expect(dialog()).toBeNull()
    await advance(1_000)
    expect(dialog()).not.toBeNull()
  })

  it('「立即登出」送 timeout(manual)', async () => {
    const w = mountIt()
    await advance(40_000)
    document.querySelector<HTMLElement>('[data-idle-logout]')!.click()
    await nextTick()
    expect(w.emitted('timeout')).toEqual([['manual']])
  })

  it('只在剩 30 秒、10 秒時插話，不每秒報讀', async () => {
    mountIt({ timeout: 120_000, warning: 60_000 })
    await advance(60_000)
    expect(document.getElementById(dialog()!.getAttribute('aria-describedby')!)?.textContent).toContain('1 分 00 秒')
    expect(live()).toBe('')
    await advance(29_000)
    expect(live()).toBe('')
    await advance(1_000)
    expect(live()).toBe('剩 30 秒自動登出')
    await advance(19_000)
    expect(live()).toBe('剩 30 秒自動登出')
    await advance(1_000)
    expect(live()).toBe('剩 10 秒自動登出')
  })

  it('disabled 時不偵測；改回啟用後從頭計時', async () => {
    const w = mountIt({ disabled: true })
    await advance(100_000)
    expect(dialog()).toBeNull()
    await w.setProps({ disabled: false })
    await advance(39_000)
    expect(dialog()).toBeNull()
    await advance(1_000)
    expect(dialog()).not.toBeNull()
    await w.setProps({ disabled: true })
    await advance(200)
    expect(dialog()).toBeNull()
  })

  it('其他分頁有操作時，這個分頁的對話框自動關掉', async () => {
    const channels: { name: string; l: (e: { data: unknown }) => void }[] = []
    vi.stubGlobal(
      'BroadcastChannel',
      class {
        constructor(public name: string) {}
        postMessage() {}
        addEventListener(_: string, l: (e: { data: unknown }) => void) {
          channels.push({ name: this.name, l })
        }
        removeEventListener() {}
        close() {}
      },
    )
    const w = mountIt({ sync: 'app' })
    await advance(40_000)
    expect(dialog()).not.toBeNull()
    channels.filter((c) => c.name === 'chpt-idle:app').forEach((c) => c.l({ data: { type: 'active', at: Date.now() } }))
    await advance(200)
    expect(dialog()).toBeNull()
    expect(w.emitted('continue')).toBeUndefined()
  })

  it('自訂文字與 message 插槽', async () => {
    const w = mount(ChptIdleTimeout, {
      props: { timeout: 10_000, warning: 5_000, sync: false, title: '工作階段即將結束', continueText: '我還在', logoutText: '登出' },
      slots: { message: ({ time }: { time: string }) => `${time}後結束` },
      attachTo: document.body,
    })
    mounted.push(w)
    await advance(5_000)
    expect(dialog()!.textContent).toContain('工作階段即將結束')
    expect(dialog()!.textContent).toContain('5 秒後結束')
    expect(document.querySelector('[data-idle-continue]')!.textContent?.trim()).toBe('我還在')
    expect(document.querySelector('[data-idle-logout]')!.textContent?.trim()).toBe('登出')
  })

  it('英文語系', async () => {
    const w = mount(
      { render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptIdleTimeout, { timeout: 100_000, warning: 90_000, sync: false })) },
      { attachTo: document.body },
    )
    mounted.push(w)
    await advance(10_000)
    const d = dialog()!
    expect(d.textContent).toContain('You will be signed out soon')
    expect(d.textContent).toContain('signed out in 1 min 30 s')
    expect(document.querySelector('[data-idle-continue]')!.textContent?.trim()).toBe('Stay signed in')
  })
})
