import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import * as library from '@/components/library'
import { listenIn, really, settled } from '../shared/realEvent'

/**
 * 外面沒收下（確認視窗按了取消、伺服器說不行）：控制項回到原本的值，再按一次同一個還會再問
 */
const LIBRARY = library as unknown as Record<string, Component>
const OPTIONS = [{ label: '早班', value: '早' }, { label: '中班', value: '中' }]

let w: VueWrapper | undefined
let stop = () => {}
beforeEach(() => (stop = listenIn()))
afterEach(() => {
  w?.unmount()
  w = undefined
  stop()
  document.body.innerHTML = ''
})

/** 綁著、但外面都不收下 */
function refusing(name: string, props: Record<string, unknown>, model = 'modelValue') {
  const asked = vi.fn()
  w = mount(LIBRARY[name], { props: { ...props, [`onUpdate:${model}`]: asked }, attachTo: document.body })
  return asked
}
const el = <T extends HTMLElement>(selector: string) => w!.find(selector).element as unknown as T
const field = (selector = 'input') => el<HTMLInputElement>(selector)
const fire = (target: Element, type: string) => really(target, new Event(type, { bubbles: true }))
/** 打完字離開輸入框 */
async function enter(text: string, input = field()) {
  await really(input, new FocusEvent('focus'))
  input.value = text
  await fire(input, 'input')
  await fire(input, 'change')
  await leave(input)
}
const leave = (input = field()) => really(input, new FocusEvent('blur')).then(settled)

describe('外面沒收下：回到原本的值', () => {
  it('下拉（原生的）：畫面改回來，再選同一個還會再問；change 也送', async () => {
    const asked = refusing('ChptSelect', { options: OPTIONS, modelValue: '早' })
    const select = el<HTMLSelectElement>('select')
    for (let i = 0; i < 2; i++) {
      select.value = '中'
      await fire(select, 'change')
      expect(select.value).toBe('早')
    }
    expect(asked.mock.calls).toEqual([['中'], ['中']])
    expect(w!.findComponent(LIBRARY.ChptSelect).emitted('change')).toEqual([['中'], ['中']])
  })

  it('開關、分段按鈕、單選、選項卡：樣子不變，再按還會再問', async () => {
    const cases: [string, Record<string, unknown>, string, unknown, () => unknown][] = [
      ['ChptSwitch', { modelValue: false }, '[role="switch"]', true, () => el('[role="switch"]').getAttribute('aria-checked')],
      ['ChptSegmented', { modelValue: '早', options: OPTIONS }, '[role="radio"]:nth-of-type(2)', '中', () => w!.findAll('[role="radio"]').map((x) => x.attributes('aria-checked')).join()],
      ['ChptRadio', { modelValue: '早', items: OPTIONS }, 'input[value="中"]', '中', () => w!.findAll('input').map((x) => x.element.checked).join()],
      ['ChptCheckCard', { modelValue: '早', options: OPTIONS }, 'input[value="中"]', '中', () => w!.findAll('input').map((x) => x.element.checked).join()],
    ]
    for (const [name, props, selector, value, look] of cases) {
      const asked = refusing(name, props)
      const before = look()
      for (let i = 0; i < 2; i++) {
        const target = field(selector)
        if (target instanceof HTMLInputElement) {
          target.checked = true
          await fire(target, 'change')
        } else await fire(target, 'click')
        expect([name, look()]).toEqual([name, before])
      }
      expect([name, asked.mock.calls]).toEqual([name, [[value], [value]]])
      w!.unmount()
    }
  })

  it('時間：打的字改回原本的，離開時不再送一次', async () => {
    const asked = refusing('ChptTimePicker', { modelValue: '08:00' })
    const input = field()
    await really(input, new FocusEvent('focus'))
    input.value = '0930'
    await fire(input, 'input')
    await really(input, new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(input.value).toBe('08:00')
    await leave()
    expect(asked.mock.calls).toEqual([['09:30']])
  })

  it('顏色：打的色碼改回原本的，離開時不再送一次', async () => {
    const asked = refusing('ChptColorPicker', { modelValue: '#112233', label: '標記色' })
    await fire(el('button[aria-haspopup="dialog"]'), 'click')
    const input = field('input[type="text"]')
    input.value = '#ff0000'
    await fire(input, 'input')
    await really(input, new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await settled()
    expect(input.value).toBe('#112233')
    await fire(input, 'change')
    await leave(input)
    expect(asked.mock.calls).toEqual([['#ff0000']])
  })

  it('數字範圍、單位、時間長度：外面有接更新才改回來；只給一開始的值、沒接的，自己記著', async () => {
    const cases: [string, Record<string, unknown>, string, string, string][] = [
      ['ChptNumberRange', { modelValue: [1, 5] }, '3', '1', '3'],
      ['ChptUnitInput', { modelValue: 1500, defaultUnit: 'kg' }, '2', '1.5', '2'],
      ['ChptDurationInput', { modelValue: 600 }, '1h', '10 分鐘', '1 小時'],
    ]
    for (const [name, props, text, before, after] of cases) {
      const asked = refusing(name, props)
      await enter(text)
      expect([name, field().value, asked.mock.calls.length]).toEqual([name, before, 1])
      w!.unmount()
      w = mount(LIBRARY[name], { props, attachTo: document.body })
      await enter(text)
      expect([name, field().value]).toEqual([name, after])
      w!.unmount()
    }
  })

  it('單位：選的單位改回來', async () => {
    const asked = refusing('ChptUnitInput', { modelValue: 1500, unit: 'g' }, 'unit')
    const select = el<HTMLSelectElement>('select')
    select.value = 'kg'
    await fire(select, 'change')
    await settled()
    expect([select.value, field().value, asked.mock.calls]).toEqual(['g', '1500', [['kg']]])
  })

  it('穿梭框：還在原來那邊、勾選留著，可以直接再試一次', async () => {
    const asked = refusing('ChptTransfer', { data: [{ key: 'a', label: 'Alice' }, { key: 'b', label: 'Bob' }], modelValue: [] })
    const tick = w!.findAll('li input')[0].element as HTMLInputElement
    tick.checked = true
    await fire(tick, 'change')
    const add = el('button')
    for (let i = 0; i < 2; i++) {
      await fire(add, 'click')
      expect([tick.isConnected, tick.checked, add.textContent]).toEqual([true, true, expect.stringContaining('(1)')])
    }
    expect(asked.mock.calls).toEqual([[['a']], [['a']]])
  })
})
