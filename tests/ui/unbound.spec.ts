import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import * as library from '@/components/library'

/**
 * 沒寫 v-model 也能用：要先打開的、要有相機的、套件用到才載入的（其他元件看 ownValue.spec.ts）
 */
const LIBRARY = library as unknown as Record<string, Component>
let w: VueWrapper | undefined
beforeEach(() => localStorage.clear())
afterEach(() => {
  w?.unmount()
  w = undefined
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
function put(name: string, props: Record<string, unknown> = {}, slots: Record<string, () => string> = {}) {
  w = mount(LIBRARY[name], { props, slots, attachTo: document.body })
  return w.vm as unknown as Record<string, (...args: unknown[]) => unknown>
}
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)
const dialog = () => $('[role="dialog"]')
const click = async (el: Element | null | undefined) => {
  el!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flushPromises()
}

describe('沒寫 v-model 也能用', () => {
  it.each(['ChptModal', 'ChptDrawer'])('%s：用 ref 的 open()、close() 開關，按右上角的關閉也收得起來', async (name) => {
    const vm = put(name, { title: '工單' }, { default: () => '內容' })
    expect(dialog()).toBeNull()
    vm.open()
    await flushPromises()
    expect(dialog()?.textContent).toContain('內容')
    vm.close()
    await flushPromises()
    expect(dialog()).toBeNull()
    vm.open()
    await flushPromises()
    await click(dialog()!.querySelector('button'))
    expect(dialog()).toBeNull()
    expect(w!.emitted('update:modelValue')).toEqual([[true], [false], [true], [false]])
    expect(w!.emitted('close')).toHaveLength(2)
  })

  it('指令面板：Ctrl + K 打開、選了就關上', async () => {
    put('ChptCommandPalette', { commands: [{ id: 'wo', label: '工單查詢' }] })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }))
    await flushPromises()
    await click(document.querySelector('[role="option"]'))
    expect(document.querySelector('[role="option"]')).toBeNull()
    expect(w!.emitted('select')![0][0]).toMatchObject({ id: 'wo' })
  })

  it('平板模式：enter()、exit()', async () => {
    const vm = put('ChptKioskMode', { pin: '1234', fullscreen: false, keepAwake: false })
    await vm.enter()
    await flushPromises()
    expect($('[data-kiosk-corner]')).not.toBeNull()
    await vm.exit()
    await flushPromises()
    expect($('[data-kiosk-corner]')).toBeNull()
  })

  it('日期：選了留著，按清除會清掉', async () => {
    put('ChptDatePicker', { format: 'yyyy-MM-dd' })
    await vi.dynamicImportSettled()
    await flushPromises()
    const picker = w!.findComponent({ name: 'VueDatePicker' })
    const input = () => $<HTMLInputElement>('input.dp__input')!
    picker.vm.$emit('update:modelValue', '2026-03-12')
    await flushPromises()
    expect(input().value).toContain('2026')
    picker.vm.$emit('update:modelValue', null)
    await flushPromises()
    expect(input().value).toBe('')
    expect(w!.emitted('clear')).toHaveLength(1)
  })

  describe('相機', () => {
    const stopped = vi.fn()
    beforeEach(() => {
      stopped.mockClear()
      vi.stubGlobal('isSecureContext', true)
      vi.stubGlobal('BarcodeDetector', Object.assign(vi.fn().mockImplementation(() => ({ detect: async () => [] })), { getSupportedFormats: async () => ['qr_code'] }))
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: async () => ({ getTracks: () => [{ stop: stopped }], getVideoTracks: () => [{ getSettings: () => ({ deviceId: 'back' }) }] }),
          enumerateDevices: async () => [{ kind: 'videoinput', deviceId: 'back' }],
        },
      })
      vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    })
    afterEach(() => Reflect.deleteProperty(navigator, 'mediaDevices'))

    it.each(['ChptCameraScanner', 'ChptPhotoCapture'])('%s：stop() 關掉，按畫面上的鈕再打開', async (name) => {
      const vm = put(name)
      // 掃描的一開始就開著，拍照的要按才開
      if (name === 'ChptPhotoCapture') void vm.start()
      await flushPromises()
      expect(stopped).not.toHaveBeenCalled()
      vm.stop()
      await flushPromises()
      expect(stopped).toHaveBeenCalledTimes(1)
      const sent = w!.emitted('update:active')!
      expect(sent.at(-1)).toEqual([false])
      await click(w!.find('button').element)
      expect(sent.at(-1)).toEqual([true])
      vm.stop()
      await flushPromises()
      expect(stopped).toHaveBeenCalledTimes(2)
    })
  })
})
