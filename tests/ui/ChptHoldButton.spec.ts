import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptHoldButton from '@/components/library/ui/ChptHoldButton.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

let clock = 0
const mounted: VueWrapper[] = []
beforeEach(() => {
  clock = 0
  vi.useFakeTimers()
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

function mountButton(props: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) {
  const w = mount(ChptHoldButton, { props: { label: '報廢', ...props }, slots, attachTo: document.body })
  mounted.push(w)
  return w
}
async function advance(ms: number) {
  clock += ms
  await vi.advanceTimersByTimeAsync(ms)
  await nextTick()
}
const btn = (w: VueWrapper) => w.get('[data-hold-button]')
const pointer = (type: string) => new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1 })
async function press(w: VueWrapper) {
  btn(w).element.dispatchEvent(pointer('pointerdown'))
  await nextTick()
}
async function releasePointer(w: VueWrapper) {
  btn(w).element.dispatchEvent(pointer('pointerup'))
  await nextTick()
}
const liveText = () =>
  Array.from(document.querySelectorAll('[aria-live]'))
    .map((el) => el.textContent)
    .join(' ')

describe('ChptHoldButton', () => {
  it('describes the hold requirement', () => {
    const w = mountButton({ duration: 2000 })
    const id = btn(w).attributes('aria-describedby')!
    expect(document.getElementById(id)?.textContent).toBe('按住 2 秒確認')
    expect(btn(w).attributes('title')).toBe('按住 2 秒確認')
    expect(btn(w).attributes('type')).toBe('button')
    expect(btn(w).text()).toContain('報廢')
  })

  it('confirms after holding for the full duration', async () => {
    const w = mountButton({ duration: 1500 })
    await press(w)
    expect(w.emitted('start')).toHaveLength(1)
    expect(btn(w).attributes('data-state')).toBe('holding')
    await advance(1499)
    expect(w.emitted('confirm')).toBeUndefined()
    await advance(1)
    expect(w.emitted('confirm')).toHaveLength(1)
    expect(btn(w).attributes('data-state')).toBe('done')
    expect((w.get('[data-hold-fill]').element as HTMLElement).style.clipPath).toBe('inset(0 0% 0 0)')
    await advance(200)
    expect(liveText()).toContain('已確認')
  })

  it('cancels when released early and reports the progress', async () => {
    const w = mountButton({ duration: 1000 })
    await press(w)
    await advance(400)
    await releasePointer(w)
    expect(w.emitted('cancel')).toEqual([[0.4]])
    expect(btn(w).attributes('data-state')).toBe('idle')
    await advance(2000)
    expect(w.emitted('confirm')).toBeUndefined()
  })

  it('cancels on pointercancel and blur', async () => {
    const w = mountButton()
    await press(w)
    btn(w).element.dispatchEvent(pointer('pointercancel'))
    await nextTick()
    expect(w.emitted('cancel')).toHaveLength(1)
    ;(btn(w).element as HTMLButtonElement).focus()
    await btn(w).trigger('keydown', { key: ' ' })
    await btn(w).trigger('blur')
    expect(w.emitted('cancel')).toHaveLength(2)
  })

  it('does not repeat while still held after confirming', async () => {
    const w = mountButton({ duration: 500, resetAfter: 300 })
    await press(w)
    await advance(500)
    expect(w.emitted('confirm')).toHaveLength(1)
    await advance(300)
    expect(btn(w).attributes('data-state')).toBe('idle')
    // 還沒放開：再一次 pointerdown（例如多點觸控）也不會開始
    await press(w)
    await advance(1000)
    expect(w.emitted('confirm')).toHaveLength(1)
    await releasePointer(w)
    await press(w)
    await advance(500)
    expect(w.emitted('confirm')).toHaveLength(2)
  })

  it('supports holding Space or Enter and ignores key repeat', async () => {
    const w = mountButton({ duration: 1000 })
    const down = await btn(w).trigger('keydown', { key: 'Enter' })
    expect(down).toBeUndefined()
    await advance(500)
    await btn(w).trigger('keydown', { key: 'Enter', repeat: true })
    expect(w.emitted('start')).toHaveLength(1)
    await advance(500)
    expect(w.emitted('confirm')).toHaveLength(1)
    await btn(w).trigger('keyup', { key: 'Enter' })

    await advance(2000)
    await btn(w).trigger('keydown', { key: ' ' })
    await advance(300)
    await btn(w).trigger('keyup', { key: ' ' })
    expect(w.emitted('cancel')).toHaveLength(1)
    // 其他按鍵不理會
    await btn(w).trigger('keydown', { key: 'a' })
    expect(w.emitted('start')).toHaveLength(2)
  })

  it('prevents the native click from keyboard activation', () => {
    const w = mountButton()
    const ev = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, bubbles: true })
    btn(w).element.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(true)
    const up = new KeyboardEvent('keyup', { key: ' ', cancelable: true, bubbles: true })
    btn(w).element.dispatchEvent(up)
    expect(up.defaultPrevented).toBe(true)
  })

  it('uses a two-step confirm for assistive-technology clicks (detail 0)', async () => {
    const w = mountButton()
    ;(btn(w).element as HTMLButtonElement).click()
    await nextTick()
    expect(btn(w).attributes('data-state')).toBe('armed')
    expect(btn(w).text()).toContain('再按一次確認')
    await advance(200)
    expect(liveText()).toContain('再按一次確認')
    ;(btn(w).element as HTMLButtonElement).click()
    await nextTick()
    expect(w.emitted('confirm')).toHaveLength(1)
  })

  it('the armed state expires after 5 seconds', async () => {
    const w = mountButton()
    ;(btn(w).element as HTMLButtonElement).click()
    await advance(5000)
    expect(btn(w).attributes('data-state')).toBe('idle')
    ;(btn(w).element as HTMLButtonElement).click()
    await nextTick()
    expect(w.emitted('confirm')).toBeUndefined()
  })

  it('ignores mouse clicks (detail >= 1) without holding', async () => {
    const w = mountButton()
    btn(w).element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await nextTick()
    expect(btn(w).attributes('data-state')).toBe('idle')
    expect(w.emitted('confirm')).toBeUndefined()
  })

  it('prevents the context menu while holding (touch long-press)', async () => {
    const w = mountButton()
    const idle = new MouseEvent('contextmenu', { cancelable: true, bubbles: true })
    btn(w).element.dispatchEvent(idle)
    expect(idle.defaultPrevented).toBe(false)
    await press(w)
    const held = new MouseEvent('contextmenu', { cancelable: true, bubbles: true })
    btn(w).element.dispatchEvent(held)
    expect(held.defaultPrevented).toBe(true)
  })

  it('stops when disabled mid-hold and does nothing while disabled', async () => {
    const w = mountButton({ duration: 1000 })
    await press(w)
    await advance(300)
    await w.setProps({ disabled: true })
    expect(w.emitted('cancel')).toHaveLength(1)
    await advance(1000)
    expect(w.emitted('confirm')).toBeUndefined()
    expect(btn(w).attributes('disabled')).toBeDefined()
  })

  it('shows the done label / slot and vibrates', async () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    const w = mountButton({ duration: 100, doneLabel: '已報廢' })
    await press(w)
    await advance(100)
    expect(w.get('[data-hold-label]').text()).toContain('已報廢')
    expect(vibrate).toHaveBeenCalledWith(30)
    delete (navigator as unknown as Record<string, unknown>).vibrate

    const s = mountButton({ duration: 100 }, { done: () => '完成！' })
    await press(s)
    await advance(100)
    expect(s.get('[data-hold-label]').text()).toContain('完成！')
  })

  it('exposes reset()', async () => {
    const w = mountButton({ duration: 100, resetAfter: 10_000 })
    await press(w)
    await advance(100)
    ;(w.vm as unknown as { reset: () => void }).reset()
    await nextTick()
    expect(btn(w).attributes('data-state')).toBe('idle')
  })

  it('uses the English locale', () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptHoldButton, { label: 'Scrap', duration: 1000 }) },
      attachTo: document.body,
    })
    mounted.push(w)
    expect(w.get('[data-hold-button]').attributes('title')).toBe('Press and hold for 1 second to confirm')
  })
})
