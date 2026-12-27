import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, withDirectives, type Ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { vControlled } from '@/components/library/shared/controlled'
import { listenIn, really, settled } from './realEvent'

/** 外面怎麼處理：收下、拒絕、晚一點才收下 */
type Answer = 'yes' | 'no' | 'later'
type Control = HTMLInputElement | HTMLSelectElement

let w: VueWrapper | undefined
let stop = () => {}
beforeEach(() => {
  vi.useFakeTimers()
  stop = listenIn()
})
afterEach(() => {
  w?.unmount()
  w = undefined
  stop()
  vi.useRealTimers()
})

function answering<T>(model: Ref<T>, answer: Ref<Answer>) {
  const asked = vi.fn((value: T) => {
    if (answer.value === 'yes') model.value = value
    if (answer.value === 'later') setTimeout(() => (model.value = value), 500)
  })
  return asked
}
const change = (el: Control) => really(el, new Event('change', { bubbles: true }))
const all = <T extends Element>(selector: string) => w!.findAll(selector).map((x) => x.element as T)

describe('v-controlled：外面沒收下就改回畫著的', () => {
  it('勾選框：收下的打勾，拒絕的改回來、再按一次還會問，晚一點才收下的收下時再打勾', async () => {
    const on = ref(false)
    const answer = ref<Answer>('no')
    const asked = answering(on, answer)
    w = mount({
      render: () => withDirectives(h('input', { type: 'checkbox', checked: on.value, onChange: (e: Event) => asked((e.target as HTMLInputElement).checked) }), [[vControlled]]),
    })
    const [box] = all<HTMLInputElement>('input')
    /** 瀏覽器自己先勾好，才送 change */
    const press = async () => {
      box.checked = !box.checked
      await change(box)
      return box.checked
    }
    expect(await press()).toBe(false)
    expect(await press()).toBe(false)
    expect(asked.mock.calls).toEqual([[true], [true]])
    answer.value = 'later'
    expect(await press()).toBe(false)
    vi.advanceTimersByTime(500)
    await nextTick()
    expect(box.checked).toBe(true)
    answer.value = 'yes'
    expect(await press()).toBe(false)
    expect(await press()).toBe(true)
    expect(asked.mock.calls.slice(3)).toEqual([[false], [true]])
  })

  it('「全選」只勾了一部分的橫線，沒收下時留著', async () => {
    const some = ref(true)
    w = mount({ render: () => withDirectives(h('input', { type: 'checkbox', checked: false, indeterminate: some.value, onChange: () => {} }), [[vControlled]]) })
    const [box] = all<HTMLInputElement>('input')
    expect(box.indeterminate).toBe(true)
    box.checked = true
    box.indeterminate = false
    await change(box)
    expect([box.checked, box.indeterminate]).toEqual([false, true])
    some.value = false
    await nextTick()
    expect(box.indeterminate).toBe(false)
  })

  it('單選：拒絕時整組改回來，再選同一個還有反應；沒寫 name 的只管自己', async () => {
    const picked = ref('早')
    const answer = ref<Answer>('no')
    const asked = answering(picked, answer)
    const name = ref<string | undefined>('shift')
    w = mount(
      {
        render: () =>
          h('div', { key: name.value }, ['早', '中', '晚'].map((v) => withDirectives(h('input', { type: 'radio', name: name.value, value: v, checked: picked.value === v, onChange: () => asked(v) }), [[vControlled]]))),
      },
      { attachTo: document.body }
    )
    const marks = () => all<HTMLInputElement>('input').map((el) => el.checked)
    const press = async (i: number) => {
      const el = all<HTMLInputElement>('input')[i]
      // 已經選著的再按一次，瀏覽器不會送 change
      if (el.checked) return
      el.checked = true
      await change(el)
    }
    await press(1)
    expect(marks()).toEqual([true, false, false])
    await press(1)
    expect(asked.mock.calls).toEqual([['中'], ['中']])
    answer.value = 'yes'
    await press(1)
    expect(marks()).toEqual([false, true, false])
    name.value = undefined
    answer.value = 'no'
    await nextTick()
    await press(2)
    expect(marks()).toEqual([false, true, false])
  })

  it('下拉、滑桿、取色：選的時候讀得到新的，拒絕才改回來', async () => {
    const model = ref<Record<string, string | number | null>>({ select: 'b', range: 20, color: '#00ff00' })
    const answer = ref<Answer>('yes')
    const asked: [string, string][] = []
    const on = (key: string) => (e: Event) => {
      const { value } = e.target as Control
      asked.push([key, value])
      if (answer.value === 'yes') model.value = { ...model.value, [key]: value }
    }
    const options = ['', 'a', 'b', 'c'].map((v) => h('option', { value: v }, v))
    w = mount({
      render: () => [
        withDirectives(h('select', { value: model.value.select, onChange: on('select') }, options), [[vControlled]]),
        withDirectives(h('input', { type: 'range', value: model.value.range, onChange: on('range') }), [[vControlled]]),
        withDirectives(h('input', { type: 'color', value: model.value.color, onChange: on('color') }), [[vControlled]]),
      ],
    })
    const controls = () => all<Control>('select, input')
    const shown = () => controls().map((el) => el.value)
    const set = async (values: string[]) => {
      for (const [i, el] of controls().entries()) {
        el.value = values[i]
        await change(el)
      }
    }
    expect(shown()).toEqual(['b', '20', '#00ff00'])
    await set(['c', '50', '#ff0000'])
    expect(asked).toEqual([['select', 'c'], ['range', '50'], ['color', '#ff0000']])
    expect(shown()).toEqual(['c', '50', '#ff0000'])
    answer.value = 'no'
    await set(['a', '80', '#0000ff'])
    expect(asked.slice(3)).toEqual([['select', 'a'], ['range', '80'], ['color', '#0000ff']])
    expect(shown()).toEqual(['c', '50', '#ff0000'])
    // 沒選（null）的改回「請選擇」
    model.value = { ...model.value, select: null }
    await nextTick()
    controls()[0].value = 'a'
    await change(controls()[0])
    expect(controls()[0].value).toBe('')
  })
})

it('realEvent：每個監聽之間都先做完排隊的工作，擋下來的後面收不到', async () => {
  const seen: string[] = []
  const outer = document.createElement('div')
  const inner = outer.appendChild(document.createElement('button'))
  document.body.append(outer)
  const note = (text: string) => () => {
    seen.push(text)
    void Promise.resolve().then(() => seen.push(`${text} 之後`))
  }
  const removed = note('拿掉的')
  outer.addEventListener('click', note('外層先'), { capture: true })
  inner.addEventListener('click', note('自己'))
  inner.addEventListener('click', { handleEvent: note('物件') })
  inner.addEventListener('click', removed)
  inner.removeEventListener('click', removed)
  outer.addEventListener('click', (e) => (note('外層')(), e.stopPropagation()))
  document.body.addEventListener('click', note('擋下來了'), { once: true })
  const event = await really(inner, new MouseEvent('click', { bubbles: true }))
  expect(seen).toEqual(['外層先', '外層先 之後', '自己', '自己 之後', '物件', '物件 之後', '外層', '外層 之後'])
  expect(event.target).toBe(inner)
  outer.addEventListener('click', (e) => e.stopImmediatePropagation(), true)
  outer.addEventListener('click', note('同一層的也擋'), true)
  seen.length = 0
  await really(inner, new MouseEvent('click', { bubbles: true }))
  await settled()
  expect(seen).toEqual(['外層先', '外層先 之後'])
  outer.remove()
})
