import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptTallyCounter from '@/components/library/ui/ChptTallyCounter.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { tallyHotkeys, tallySummary, type TallyCategory, type TallyCounts } from '@/components/library/shared/tally'

const CATS: TallyCategory[] = [
  { key: 'ok', label: '良品', tone: 'good' },
  { key: 'scratch', label: '刮傷', tone: 'bad' },
  { key: 'dent', label: '凹痕', tone: 'bad' },
  { key: 'check', label: '待確認', tone: 'warn', hotkey: 'q' },
]

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

function mountTally(props: Record<string, unknown> = {}) {
  let model: TallyCounts = (props.modelValue as TallyCounts) ?? {}
  const w = mount(ChptTallyCounter, {
    props: {
      categories: CATS,
      ...props,
      modelValue: model,
      'onUpdate:modelValue': (v: TallyCounts) => {
        model = v
        void w.setProps({ modelValue: v })
      },
    },
    attachTo: document.body,
  })
  mounted.push(w)
  return { w, model: () => model }
}
const btn = (w: VueWrapper, key: string) => w.get(`[data-tally-key="${key}"]`)
const press = async (key: string, init: KeyboardEventInit = {}) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }))
  await nextTick()
}

describe('tally helpers', () => {
  it('sums totals, good, defects and yield', () => {
    expect(tallySummary({ ok: 96, scratch: 3, dent: 1, check: 0 }, CATS)).toEqual({ total: 100, good: 96, defects: 4, yield: 0.96 })
    expect(tallySummary({}, CATS).yield).toBeNull()
    expect(tallySummary({ a: 3 }, [{ key: 'a', label: 'A' }]).yield).toBeNull()
    expect(tallySummary({ ok: Number.NaN, scratch: 2 }, CATS).total).toBe(2)
  })
  it('assigns 1–9 to categories without a hotkey', () => {
    expect(tallyHotkeys(CATS)).toEqual(['1', '2', '3', 'q'])
    const many = Array.from({ length: 11 }, (_, i) => ({ key: `k${i}`, label: `${i}` }))
    expect(tallyHotkeys(many).slice(8)).toEqual(['9', '', ''])
  })
})

describe('ChptTallyCounter', () => {
  it('counts on click and shows totals and yield', async () => {
    const { w, model } = mountTally()
    await btn(w, 'ok').trigger('click')
    await btn(w, 'ok').trigger('click')
    await btn(w, 'scratch').trigger('click')
    expect(model()).toEqual({ ok: 2, scratch: 1 })
    expect(w.get('[data-tally-total]').text()).toBe('3')
    expect(w.get('[data-tally-yield]').text()).toContain('66.7%')
    expect(btn(w, 'ok').attributes('aria-label')).toBe('良品，目前 2，快捷鍵 1')
    expect(btn(w, 'ok').get('[data-tally-count]').text()).toBe('2')
    const counts = w.emitted('count')!
    expect(counts[2].slice(0, 2)).toEqual(['scratch', 1])
  })

  it('counts with number keys and undoes with Ctrl+Z / Backspace', async () => {
    const { w, model } = mountTally()
    await press('1')
    await press('3')
    await press('q')
    expect(model()).toEqual({ ok: 1, dent: 1, check: 1 })
    expect(w.get('[data-tally-undo]').text()).toContain('復原（待確認 -1）')
    await press('Backspace')
    expect(model()).toEqual({ ok: 1, dent: 1, check: 0 })
    await press('z', { ctrlKey: true })
    expect(model()).toEqual({ ok: 1, dent: 0, check: 0 })
    const ev = w.emitted('count')!
    expect(ev[ev.length - 1].slice(0, 2)).toEqual(['dent', -1])
  })

  it('ignores hotkeys in inputs, when disabled, and when hotkeys=false', async () => {
    const { w, model } = mountTally()
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }))
    await nextTick()
    expect(model()).toEqual({})
    await w.setProps({ hotkeys: false })
    await press('1')
    expect(model()).toEqual({})
    expect(w.find('[data-kbd]').exists()).toBe(false)
    await w.setProps({ hotkeys: true, disabled: true })
    await press('1')
    await btn(w, 'ok').trigger('click')
    expect(model()).toEqual({})
  })

  it('limits undo history', async () => {
    const { w, model } = mountTally({ undoLimit: 2 })
    for (let i = 0; i < 4; i++) await press('1')
    await press('Backspace')
    await press('Backspace')
    await press('Backspace')
    expect(model().ok).toBe(2)
    expect(w.get('[data-tally-undo]').attributes('disabled')).toBeDefined()
  })

  it('shows target progress and emits target once', async () => {
    const { w } = mountTally({ target: 3, modelValue: { ok: 1 } })
    const bar = w.get('[data-tally-progress]')
    expect(bar.attributes('aria-valuetext')).toBe('1 / 3')
    await press('1')
    await press('2')
    await press('1')
    expect(w.emitted('target')).toHaveLength(1)
    expect(w.get('[data-tally-progress]').attributes('aria-valuenow')).toBe('3')
    await new Promise((r) => setTimeout(r, 200))
    expect(document.body.textContent).toContain('已達目標 3')
  })

  it('resets only after confirmation', async () => {
    const { w, model } = mountTally({ modelValue: { ok: 5, dent: 2 } })
    await w.get('[data-tally-reset]').trigger('click')
    expect(w.get('[data-tally-confirm]').text()).toContain('確定把 7 筆歸零？')
    await nextTick()
    expect(document.activeElement?.hasAttribute('data-tally-reset-confirm')).toBe(true)
    await w.get('[data-tally-reset-cancel]').trigger('click')
    expect(model()).toEqual({ ok: 5, dent: 2 })
    await w.get('[data-tally-reset]').trigger('click')
    await w.get('[data-tally-reset-confirm]').trigger('click')
    expect(model()).toEqual({ ok: 0, scratch: 0, dent: 0, check: 0 })
    expect(w.emitted('reset')![0]).toEqual([{ ok: 5, dent: 2 }])
    expect(w.get('[data-tally-reset]').attributes('disabled')).toBeDefined()
  })

  it('follows external v-model changes', async () => {
    const { w } = mountTally()
    await w.setProps({ modelValue: { scratch: 4 } })
    expect(btn(w, 'scratch').get('[data-tally-count]').text()).toBe('4')
    expect(w.get('[data-tally-total]').text()).toBe('4')
  })

  it('uses the English locale', () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptTallyCounter, { categories: CATS, modelValue: { ok: 1 } }) },
    })
    mounted.push(w)
    expect(w.get('[data-tally-key="ok"]').attributes('aria-label')).toBe('良品, count 1, shortcut 1')
    const undoText = w.get('[data-tally-undo]').text()
    expect(undoText.endsWith('Undo') && !undoText.includes('(')).toBe(true)
  })
})
