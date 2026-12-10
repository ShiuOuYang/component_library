import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptKioskMode from '@/components/library/ui/ChptKioskMode.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel)

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(history, 'back').mockImplementation(() => undefined)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  vi.mocked(history.back).mockRestore()
  document.body.innerHTML = ''
})

function mountKiosk(props: Record<string, unknown> = {}) {
  const active = ref(false)
  const events: string[] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptKioskMode, {
          ref: 'kiosk',
          pin: '1234',
          fullscreen: false,
          keepAwake: false,
          maxAttempts: 3,
          lockout: 10_000,
          ...props,
          modelValue: active.value,
          'onUpdate:modelValue': (v: boolean) => (active.value = v),
          onEnter: () => events.push('enter'),
          onExit: () => events.push('exit'),
          onBlocked: (k: string) => events.push(`blocked:${k}`),
          onError: (k: string) => events.push(`error:${k}`),
        }),
    },
    { attachTo: document.body },
  )
  const vm = () => wrapper!.findComponent(ChptKioskMode).vm as unknown as { enter: () => Promise<boolean>; exit: () => Promise<void>; openExit: () => void }
  return { active, events, vm }
}

function hold(ms: number) {
  const corner = $('[data-kiosk-corner]')!
  corner.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
  return vi.advanceTimersByTimeAsync(ms)
}

async function typePin(pin: string) {
  const cells = document.querySelectorAll<HTMLInputElement>('[data-pin-cell]')
  for (let i = 0; i < pin.length; i++) {
    cells[i].value = pin[i]
    cells[i].dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
  }
  await vi.advanceTimersByTimeAsync(0)
}

describe('ChptKioskMode', () => {
  it('enter() 進入並更新 v-model、報讀；角落出現在右上', async () => {
    const { active, events, vm } = mountKiosk()
    expect($('[data-chpt-kiosk]')).toBeNull()
    await vm().enter()
    await nextTick()
    expect(active.value).toBe(true)
    expect(events).toEqual(['enter'])
    const corner = $('[data-kiosk-corner]')!
    expect(corner.style.top).toBe('0px')
    expect(corner.style.right).toBe('0px')
    expect(corner.getAttribute('aria-label')).toBe('離開平板模式（長按）')
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toContain('已進入平板模式')
  })

  it('v-model 設 true 也會進入；按住不夠久不會開 PIN', async () => {
    const { active } = mountKiosk({ holdMs: 2000 })
    active.value = true
    await nextTick()
    await nextTick()
    expect($('[data-kiosk-corner]')).not.toBeNull()
    await hold(1500)
    $('[data-kiosk-corner]')!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    await vi.advanceTimersByTimeAsync(1000)
    expect($('[data-kiosk-exit]')).toBeNull()
  })

  it('長按角落後輸入正確 PIN 離開', async () => {
    const { active, events, vm } = mountKiosk({ holdMs: 2000 })
    await vm().enter()
    await nextTick()
    await hold(500)
    expect($('[data-kiosk-hold]')).not.toBeNull()
    await vi.advanceTimersByTimeAsync(1600)
    expect($('[role="dialog"]')).not.toBeNull()
    await typePin('1234')
    expect(active.value).toBe(false)
    expect(events).toEqual(['enter', 'exit'])
    expect($('[data-chpt-kiosk]')).toBeNull()
  })

  it('PIN 錯誤顯示剩餘次數，錯太多次鎖定', async () => {
    const { active, events, vm } = mountKiosk()
    await vm().enter()
    vm().openExit()
    await nextTick()
    await typePin('0000')
    expect(document.body.textContent).toContain('PIN 碼錯誤，還可以再試 2 次')
    await typePin('1111')
    await typePin('2222')
    expect(events).toEqual(['enter', 'error:pin', 'error:pin', 'error:locked'])
    expect(document.body.textContent).toContain('錯誤次數過多，請 10 秒後再試')
    expect($<HTMLInputElement>('[data-pin-cell]')!.disabled).toBe(true)
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('錯誤次數過多')
    await vi.advanceTimersByTimeAsync(10_000)
    expect($<HTMLInputElement>('[data-pin-cell]')!.disabled).toBe(false)
    await typePin('1234')
    expect(active.value).toBe(false)
  })

  it('pin 給函式時交給父層驗證；鍵盤點角落直接開 PIN', async () => {
    const verify = vi.fn(async (pin: string) => pin === '987654')
    const { active, vm } = mountKiosk({ pin: verify, pinLength: 6 })
    await vm().enter()
    await nextTick()
    $('[data-kiosk-corner]')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    await nextTick()
    expect(document.querySelectorAll('[data-pin-cell]')).toHaveLength(6)
    await typePin('987654')
    expect(verify).toHaveBeenCalledWith('987654')
    expect(active.value).toBe(false)
  })

  it('滑鼠單擊角落不開 PIN；被擋下上一頁時顯示提示', async () => {
    const { events, vm } = mountKiosk()
    await vm().enter()
    await nextTick()
    $('[data-kiosk-corner]')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await nextTick()
    expect($('[data-kiosk-exit]')).toBeNull()
    window.dispatchEvent(new PopStateEvent('popstate'))
    await nextTick()
    expect(events).toContain('blocked:back')
    expect($('[data-kiosk-hint]')?.textContent).toContain('長按角落')
    await vi.advanceTimersByTimeAsync(3000)
    expect($('[data-kiosk-hint]')).toBeNull()
  })

  it('Esc 關閉 PIN 視窗；exit() 不用 PIN 直接離開', async () => {
    const { active, events, vm } = mountKiosk()
    await vm().enter()
    vm().openExit()
    await nextTick()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect($('[data-kiosk-exit]')).toBeNull()
    await vm().exit()
    await nextTick()
    expect(active.value).toBe(false)
    expect(events).toEqual(['enter', 'exit'])
  })
})
