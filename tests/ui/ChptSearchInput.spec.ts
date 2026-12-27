import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptSearchInput from '@/components/library/ui/ChptSearchInput.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
beforeEach(() => localStorage.clear())
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  document.body.innerHTML = ''
})

/** v-model 接起來的搜尋框 */
function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptSearchInput, {
    attachTo: document.body,
    props: {
      modelValue: '',
      'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }),
      ...props,
    },
  })
  mounted.push(w)
  return w
}
const input = (w: VueWrapper) => w.find<HTMLInputElement>('[data-search-field]')
async function type(w: VueWrapper, value: string) {
  await input(w).setValue(value)
  await nextTick()
}
const terms = (w: VueWrapper) => w.findAll('[role="option"] [data-search-term]').map((o) => o.text())
const searches = (w: VueWrapper) => (w.emitted('search') ?? []).map((e) => e[0])

describe('ChptSearchInput', () => {
  it('v-model 即時更新，search 在 debounce 後才送；不足 minLength 不送', async () => {
    vi.useFakeTimers()
    const w = mountIt({ debounce: 300, minLength: 2 })
    await type(w, 'S')
    expect(w.props('modelValue')).toBe('S')
    vi.advanceTimersByTime(400)
    expect(searches(w)).toEqual([])
    await type(w, 'SM')
    await type(w, 'SMT')
    vi.advanceTimersByTime(299)
    expect(searches(w)).toEqual([])
    vi.advanceTimersByTime(1)
    expect(searches(w)).toEqual(['SMT'])
    // 清空立刻送
    await type(w, '')
    expect(searches(w)).toEqual(['SMT', ''])
  })

  it('Enter 送的是框裡看到的字：外面晚一點才收下，或只給一開始的值', async () => {
    const w = mountIt({ 'onUpdate:modelValue': () => {} })
    await type(w, 'SMT')
    await input(w).trigger('keydown', { key: 'Enter' })
    expect(searches(w)).toEqual(['SMT'])
  })

  it('Enter 立刻送出（取消等待中的），同一個值再按 Enter 也會再送', async () => {
    vi.useFakeTimers()
    const w = mountIt()
    await type(w, 'WO-101')
    await input(w).trigger('keydown', { key: 'Enter' })
    expect(searches(w)).toEqual(['WO-101'])
    vi.advanceTimersByTime(500)
    expect(searches(w)).toEqual(['WO-101'])
    await input(w).trigger('keydown', { key: 'Enter' })
    expect(searches(w)).toEqual(['WO-101', 'WO-101'])
  })

  it('清除鈕與 Esc：清空、送 clear 與 search("")', async () => {
    const w = mountIt({ debounce: 0 })
    expect(w.find('[data-search-clear]').exists()).toBe(false)
    await type(w, 'abc')
    const btn = w.find('[data-search-clear]')
    expect(btn.attributes('aria-label')).toBe('清除搜尋')
    await btn.trigger('click')
    expect(w.props('modelValue')).toBe('')
    expect(w.emitted('clear')).toHaveLength(1)
    expect(document.activeElement).toBe(input(w).element)
    await type(w, 'xyz')
    await input(w).trigger('keydown', { key: 'Escape' })
    expect(w.props('modelValue')).toBe('')
    expect(searches(w)).toEqual(['abc', '', 'xyz', ''])
  })

  it('按 / 從頁面聚焦；焦點在其他輸入框時不攔；顯示快捷鍵提示與 aria-keyshortcuts', async () => {
    const w = mountIt()
    expect(input(w).attributes('aria-keyshortcuts')).toBe('/')
    expect(w.find('[data-search-hint]').exists()).toBe(true)
    const other = document.createElement('input')
    document.body.appendChild(other)
    other.focus()
    other.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))
    expect(document.activeElement).toBe(other)
    other.blur()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))
    expect(document.activeElement).toBe(input(w).element)
    await input(w).trigger('focus')
    expect(w.find('[data-search-hint]').exists()).toBe(false)
    const off = mountIt({ hotkey: '' })
    expect(off.find('[data-search-hint]').exists()).toBe(false)
    expect(input(off).attributes('aria-keyshortcuts')).toBeUndefined()
  })

  it('沒有 recentKey 時不是 combobox', () => {
    const w = mountIt()
    expect(input(w).attributes('role')).toBeUndefined()
    expect(w.find('[role="listbox"]').exists()).toBe(false)
  })

  it('最近搜尋：Enter 記錄、聚焦列出、↓ + Enter 套用、打字篩選、上限', async () => {
    const w = mountIt({ recentKey: 't-recent', recentMax: 3, debounce: 0 })
    for (const term of ['SMT-1', 'DIP', 'SMT-2', 'AOI']) {
      await type(w, term)
      await input(w).trigger('keydown', { key: 'Enter' })
    }
    expect(JSON.parse(localStorage.getItem('t-recent')!)).toEqual(['AOI', 'SMT-2', 'DIP'])
    await type(w, '')
    await input(w).trigger('focus')
    const el = input(w)
    expect(el.attributes('role')).toBe('combobox')
    expect(el.attributes('aria-expanded')).toBe('true')
    expect(terms(w)).toEqual(['AOI', 'SMT-2', 'DIP'])
    await el.trigger('keydown', { key: 'ArrowDown' })
    await el.trigger('keydown', { key: 'ArrowDown' })
    expect(el.attributes('aria-activedescendant')).toBe(w.findAll('[role="option"]')[1].attributes('id'))
    expect(w.findAll('[role="option"]')[1].attributes('aria-selected')).toBe('true')
    await el.trigger('keydown', { key: 'Enter' })
    expect(w.props('modelValue')).toBe('SMT-2')
    expect(searches(w).slice(-1)).toEqual(['SMT-2'])
    expect(el.attributes('aria-expanded')).toBe('false')
    expect(JSON.parse(localStorage.getItem('t-recent')!)).toEqual(['SMT-2', 'AOI', 'DIP'])
    // 打字篩選（不含完全相同的）
    await type(w, 'i')
    expect(terms(w)).toEqual(['AOI', 'DIP'])
  })

  it('最近搜尋：↑ ↓ 移到看不到的那一筆會捲出來', async () => {
    localStorage.setItem('t-recent', JSON.stringify(['A1', 'B2', 'C3']))
    const w = mountIt({ recentKey: 't-recent' })
    await input(w).trigger('focus')
    const seen: string[] = []
    for (const li of w.findAll('[role="option"]')) li.element.scrollIntoView = (() => seen.push(li.find('[data-search-term]').text())) as never
    await input(w).trigger('keydown', { key: 'ArrowUp' })
    await input(w).trigger('keydown', { key: 'ArrowDown' })
    expect(seen).toEqual(['C3', 'A1'])
  })

  it('最近搜尋：Delete 移除並報讀、滑鼠移除、清除紀錄、Esc 先關清單', async () => {
    localStorage.setItem('t-recent', JSON.stringify(['A1', 'B2', 'C3']))
    const w = mountIt({ recentKey: 't-recent' })
    const el = input(w)
    await el.trigger('focus')
    await el.trigger('keydown', { key: 'ArrowDown' })
    expect(el.attributes('aria-describedby')).toBeTruthy()
    await el.trigger('keydown', { key: 'Delete' })
    await nextTick()
    expect(terms(w)).toEqual(['B2', 'C3'])
    expect(w.find('[data-search-live]').text()).toBe('已移除「A1」')
    await w.findAll('[data-search-remove]')[1].trigger('click')
    expect(JSON.parse(localStorage.getItem('t-recent')!)).toEqual(['B2'])
    await el.trigger('keydown', { key: 'Escape' })
    expect(el.attributes('aria-expanded')).toBe('false')
    await el.trigger('keydown', { key: 'ArrowDown' })
    expect(el.attributes('aria-expanded')).toBe('true')
    await w.find('[data-search-clear-recent]').trigger('click')
    expect(JSON.parse(localStorage.getItem('t-recent')!)).toEqual([])
    expect(el.attributes('aria-expanded')).toBe('false')
  })

  it('壞掉的 localStorage 資料當作沒有', async () => {
    localStorage.setItem('t-bad', '{"x":1}')
    const w = mountIt({ recentKey: 't-bad' })
    await input(w).trigger('focus')
    expect(w.findAll('[role="option"]')).toHaveLength(0)
  })

  it('resultCount 改變時報讀；loading 顯示轉圈', async () => {
    const w = mountIt({ debounce: 0 })
    await type(w, 'x')
    await w.setProps({ resultCount: 12, loading: true })
    await nextTick()
    await nextTick()
    expect(w.find('[data-search-live]').text()).toBe('找到 12 筆')
    expect(w.find('[data-search-loading]').exists()).toBe(true)
    expect(input(w).attributes('aria-busy')).toBe('true')
    await w.setProps({ resultCount: 0 })
    await nextTick()
    await nextTick()
    expect(w.find('[data-search-live]').text()).toBe('沒有符合的結果')
  })

  it('英文語系', () => {
    const w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptSearchInput, { modelValue: 'a' }) } })
    mounted.push(w)
    expect(w.find('input').attributes('aria-label')).toBe('Search')
    expect(w.find('input').attributes('placeholder')).toBe('Search…')
    expect(w.find('[data-search-clear]').attributes('aria-label')).toBe('Clear search')
  })
})
