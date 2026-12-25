import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptPinInput from '@/components/library/ui/ChptPinInput.vue'
import ChptFormItem from '@/components/library/ui/ChptFormItem.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locales/enUS'

/** 驗證碼輸入：逐格輸入、貼上拆格、Backspace、方向鍵、只能從前往後填、complete、遮蔽、名稱 */

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})

function mountIt(initial = '', props: Record<string, unknown> = {}) {
  const model = ref(initial)
  const completes: string[] = []
  w = mount(
    {
      render: () =>
        h(ChptPinInput, {
          label: '驗證碼',
          modelValue: model.value,
          'onUpdate:modelValue': (v: string) => (model.value = v),
          onComplete: (v: string) => completes.push(v),
          ...props,
        }),
    },
    { attachTo: document.body },
  )
  return { model, completes }
}
const cells = () => w!.findAll('input[data-pin-cell]')
const cell = (i: number) => cells()[i]
const values = () => cells().map((c) => (c.element as HTMLInputElement).value).join('|')
const tick = async () => {
  await nextTick()
  await nextTick()
}
async function type(i: number, text: string) {
  const el = cell(i).element as HTMLInputElement
  el.value = text
  await cell(i).trigger('input')
  await tick()
}
async function key(i: number, k: string) {
  await cell(i).trigger('keydown', { key: k })
  await tick()
}
async function paste(i: number, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  cell(i).element.dispatchEvent(event)
  await tick()
}
const active = () => cells().findIndex((c) => c.element === document.activeElement)

describe('ChptPinInput', () => {
  it('預設 6 格；每格有名稱，外層群組以標籤命名；第一格有 one-time-code', () => {
    mountIt()
    expect(cells()).toHaveLength(6)
    expect(cell(0).attributes('aria-label')).toBe('驗證碼 第 1 位，共 6 位')
    expect(cell(5).attributes('aria-label')).toBe('驗證碼 第 6 位，共 6 位')
    expect(cell(0).attributes('autocomplete')).toBe('one-time-code')
    expect(cell(0).attributes('inputmode')).toBe('numeric')
    const group = w!.find('[role="group"]')
    expect(document.getElementById(group.attributes('aria-labelledby')!)?.textContent?.trim()).toBe('驗證碼')
  })

  it('打一個字跳下一格；填滿送 complete', async () => {
    const { model, completes } = mountIt('', { length: 4 })
    await type(0, '1')
    expect(model.value).toBe('1')
    expect(active()).toBe(1)
    await type(1, '2')
    await type(2, '3')
    expect(completes).toEqual([])
    await type(3, '4')
    expect(model.value).toBe('1234')
    expect(completes).toEqual(['1234'])
    // 最後一格之後停在最後一格
    expect(active()).toBe(3)
  })

  it('numeric 不收字母；輸入框裡打錯的字會清掉', async () => {
    const { model } = mountIt()
    await type(0, 'a')
    expect(model.value).toBe('')
    expect((cell(0).element as HTMLInputElement).value).toBe('')
  })

  it('alphanumeric 收英數並轉大寫', async () => {
    const { model } = mountIt('', { type: 'alphanumeric', length: 4 })
    expect(cell(0).attributes('inputmode')).toBe('text')
    await paste(0, 'ab-1c')
    expect(model.value).toBe('AB1C')
  })

  it('貼上自動拆到各格（略過空白與符號），並觸發 complete', async () => {
    const { model, completes } = mountIt()
    await paste(0, ' 123 456 ')
    expect(model.value).toBe('123456')
    expect(values()).toBe('1|2|3|4|5|6')
    expect(completes).toEqual(['123456'])
  })

  it('簡訊自動填入：整串進到第一格時一樣拆開', async () => {
    const { model } = mountIt()
    await type(0, '987654')
    expect(model.value).toBe('987654')
    expect(values()).toBe('9|8|7|6|5|4')
  })

  it('在已填的格子打字是取代', async () => {
    const { model } = mountIt('1234')
    await type(1, '9')
    expect(model.value).toBe('1934')
    expect(active()).toBe(2)
  })

  it('Backspace：空格刪前一個字並回到前一格；有字的格子刪掉自己', async () => {
    const { model } = mountIt('123')
    cell(3).element.focus()
    await key(3, 'Backspace')
    expect(model.value).toBe('12')
    expect(active()).toBe(2)
    cell(0).element.focus()
    await key(0, 'Backspace')
    expect(model.value).toBe('2')
    expect(active()).toBe(0)
  })

  it('← → Home End 移動；→ 不會越過第一個空格', async () => {
    mountIt('12')
    cell(1).element.focus()
    await key(1, 'ArrowLeft')
    expect(active()).toBe(0)
    await key(0, 'End')
    expect(active()).toBe(2)
    await key(2, 'ArrowRight')
    expect(active()).toBe(2)
    await key(2, 'Home')
    expect(active()).toBe(0)
  })

  it('只能從前往後填：聚焦後面的空格時跳到第一個空格', async () => {
    mountIt('1')
    cell(4).element.focus()
    await tick()
    expect(active()).toBe(1)
  })

  it('mask 時用密碼框；groupSize 加分隔線', () => {
    mountIt('', { mask: true, groupSize: 3 })
    expect(cell(0).attributes('type')).toBe('password')
    expect(w!.findAll('[role="group"] > span[aria-hidden="true"]')).toHaveLength(1)
  })

  it('errorText：輸入框 aria-invalid、群組 aria-describedby 指向訊息', () => {
    mountIt('12', { errorText: '驗證碼錯誤' })
    expect(cell(0).attributes('aria-invalid')).toBe('true')
    const err = w!.find('[role="alert"]')
    expect(err.text()).toBe('驗證碼錯誤')
    expect(w!.find('[role="group"]').attributes('aria-describedby')).toBe(err.attributes('id'))
  })

  it('整組只有一個 Tab 停靠點：第一個空格，全滿時最後一格；聚焦時是那一格', async () => {
    const stops = () => cells().flatMap((c, i) => (c.attributes('tabindex') === '0' ? [i] : []))
    const { model } = mountIt()
    expect(stops()).toEqual([0])
    ;(cell(0).element as HTMLElement).focus()
    await type(0, '1')
    await type(1, '2')
    expect([active(), stops()]).toEqual([2, [2]])
    // 往回改第一格：停靠點跟著焦點，再按 Tab 就離開
    await key(2, 'Home')
    expect([active(), stops()]).toEqual([0, [0]])
    ;(cell(0).element as HTMLElement).blur()
    await tick()
    expect(stops()).toEqual([2])
    model.value = '123456'
    await tick()
    expect(stops()).toEqual([5])
  })

  it('點標籤聚焦第一個空格；clear() 清空並回到第一格', async () => {
    mountIt('12')
    await w!.find('span[id$="-label"]').trigger('click')
    expect(active()).toBe(2)
    const vm = w!.findComponent(ChptPinInput).vm as unknown as { clear: () => void }
    vm.clear()
    await tick()
    expect(values()).toBe('|||||')
    expect(active()).toBe(0)
  })

  it('在 ChptFormItem 裡：label for 指向第一格、群組以 FormItem 標籤命名', async () => {
    const Host = defineComponent({ setup: () => () => h(ChptFormItem, { label: '授權碼', prop: 'code' }, () => h(ChptPinInput, { length: 4 })) })
    w = mount(Host, { attachTo: document.body })
    await nextTick()
    const label = w.find('label')
    expect(label.attributes('for')).toBe(cell(0).attributes('id'))
    expect(w.find('[role="group"]').attributes('aria-labelledby')).toBe(label.attributes('id'))
  })

  it('英文語系', () => {
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptPinInput, { length: 4 })) }, { attachTo: document.body })
    expect(cell(2).attributes('aria-label')).toBe('Character 3 of 4')
  })
})
