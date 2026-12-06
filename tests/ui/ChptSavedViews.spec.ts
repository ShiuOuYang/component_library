import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import ChptSavedViews, { type SavedView } from '@/components/library/ui/ChptSavedViews.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
  localStorage.clear()
})

const flush = async () => {
  for (let i = 0; i < 4; i++) await nextTick()
}

function baseViews(): SavedView[] {
  return [
    { id: 'all', name: '全部', state: { line: null }, builtin: true },
    { id: 'smt', name: 'SMT 線', state: { line: 'SMT' } },
    { id: 'dip', name: 'DIP 線', state: { line: 'DIP' } },
  ]
}

/** 父層：v-model / v-model:views / state，apply 時套回 state */
function mountHost(opts: { views?: SavedView[]; active?: string | null; state?: Record<string, unknown> } = {}) {
  const views = ref<SavedView[]>(opts.views ?? baseViews())
  const active = ref<string | null>(opts.active ?? null)
  const state = reactive<Record<string, unknown>>(opts.state ?? { line: null })
  const events: { name: string; args: unknown[] }[] = []
  const Host = defineComponent({
    setup: () => () =>
      h(ChptSavedViews, {
        modelValue: active.value,
        'onUpdate:modelValue': (v: string | null) => (active.value = v),
        views: views.value,
        'onUpdate:views': (v: SavedView[]) => (views.value = v),
        state,
        onApply: (s: Record<string, unknown>, v: SavedView) => {
          Object.assign(state, s)
          events.push({ name: 'apply', args: [s, v.id] })
        },
        onCreate: (v: SavedView) => events.push({ name: 'create', args: [v] }),
        onUpdate: (v: SavedView) => events.push({ name: 'update', args: [v] }),
        onRemove: (v: SavedView) => events.push({ name: 'remove', args: [v.id] }),
      }),
  })
  const w = mount(Host, { attachTo: document.body })
  mounted.push(w)
  return { w, views, active, state, events }
}

const trigger = (w: VueWrapper) => w.find('[data-saved-views-trigger]')
const panel = () => document.querySelector('[data-saved-views-panel]') as HTMLElement | null
const row = (id: string) => panel()!.querySelector(`[data-saved-view="${id}"]`) as HTMLElement
async function open(w: VueWrapper) {
  await trigger(w).trigger('click')
  await flush()
}
const live = (w: VueWrapper) => w.find('[data-saved-views-live]').text()

describe('ChptSavedViews', () => {
  it('觸發鈕顯示目前檢視；列出檢視、內建標記', async () => {
    const { w } = mountHost({ active: 'smt', state: { line: 'SMT' } })
    expect(trigger(w).text()).toContain('SMT 線')
    expect(w.find('[data-saved-views-modified]').exists()).toBe(false)
    await open(w)
    expect(panel()!.querySelectorAll('[data-saved-view]')).toHaveLength(3)
    expect(row('all').textContent).toContain('內建')
    expect(row('all').querySelector('[data-saved-views-rename]')).toBeNull()
    expect(row('all').querySelector('[data-saved-views-remove]')).toBeNull()
    expect(row('smt').querySelector('[data-saved-views-apply]')!.getAttribute('aria-current')).toBe('true')
  })

  it('選檢視：送 apply（深拷貝）、更新 v-model、關閉面板並報讀', async () => {
    const { w, active, state, events } = mountHost()
    expect(trigger(w).text()).toContain('未選擇檢視')
    await open(w)
    ;(row('dip').querySelector('[data-saved-views-apply]') as HTMLElement).click()
    await flush()
    expect(active.value).toBe('dip')
    expect(state.line).toBe('DIP')
    expect(events[0]).toEqual({ name: 'apply', args: [{ line: 'DIP' }, 'dip'] })
    expect(panel()).toBeNull()
    expect(live(w)).toBe('已套用「DIP 線」')
  })

  it('狀態與檢視不同時顯示已修改；儲存覆寫、還原套回', async () => {
    const { w, views, state, events } = mountHost({ active: 'smt', state: { line: 'SMT' } })
    state.line = 'SMT-2'
    await flush()
    expect(w.find('[data-saved-views-modified]').text()).toContain('已修改')
    await w.find('[data-saved-views-revert]').trigger('click')
    await flush()
    expect(state.line).toBe('SMT')
    expect(w.find('[data-saved-views-modified]').exists()).toBe(false)
    expect(live(w)).toBe('已還原為「SMT 線」')

    state.line = 'SMT-3'
    await flush()
    await w.find('[data-saved-views-save]').trigger('click')
    await flush()
    expect(views.value.find((v) => v.id === 'smt')!.state).toEqual({ line: 'SMT-3' })
    expect(events.some((e) => e.name === 'update')).toBe(true)
    expect(w.find('[data-saved-views-modified]').exists()).toBe(false)
    // 存的是快照：之後再改 state 不會改到檢視
    state.line = 'X'
    expect(views.value.find((v) => v.id === 'smt')!.state).toEqual({ line: 'SMT-3' })
  })

  it('內建檢視修改後只能還原或另存，不能覆寫', async () => {
    const { w, state } = mountHost({ active: 'all', state: { line: null } })
    state.line = 'SMT'
    await flush()
    expect(w.find('[data-saved-views-save]').exists()).toBe(false)
    expect(w.find('[data-saved-views-revert]').exists()).toBe(true)
  })

  it('另存新檢視：驗證空白與重名，成功後成為目前檢視', async () => {
    const { w, views, active, events } = mountHost({ state: { line: 'AOI' } })
    await open(w)
    ;(panel()!.querySelector('[data-saved-views-save-as]') as HTMLElement).click()
    await flush()
    const input = panel()!.querySelector('[data-saved-views-create-input]') as HTMLInputElement
    expect(document.activeElement).toBe(input)
    input.closest('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flush()
    expect(panel()!.textContent).toContain('請輸入名稱')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    input.value = ' smt 線 '
    input.dispatchEvent(new Event('input'))
    input.closest('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flush()
    expect(panel()!.textContent).toContain('已有同名的檢視')
    input.value = 'AOI 站'
    input.dispatchEvent(new Event('input'))
    input.closest('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flush()
    const created = views.value[3]
    expect(created.name).toBe('AOI 站')
    expect(created.state).toEqual({ line: 'AOI' })
    expect(active.value).toBe(created.id)
    expect(events.find((e) => e.name === 'create')).toBeTruthy()
    expect(live(w)).toBe('已新增檢視「AOI 站」')
    expect(document.activeElement).toBe(row(created.id).querySelector('[data-saved-views-apply]'))
  })

  it('重新命名與刪除（焦點移到下一列）', async () => {
    const { w, views, active, events } = mountHost({ active: 'smt', state: { line: 'SMT' } })
    await open(w)
    ;(row('smt').querySelector('[data-saved-views-rename]') as HTMLElement).click()
    await flush()
    const input = panel()!.querySelector('[data-saved-views-rename-input]') as HTMLInputElement
    expect(input.value).toBe('SMT 線')
    input.value = 'SMT 一線'
    input.dispatchEvent(new Event('input'))
    input.closest('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flush()
    expect(views.value.find((v) => v.id === 'smt')!.name).toBe('SMT 一線')
    expect(live(w)).toBe('已重新命名為「SMT 一線」')

    ;(row('smt').querySelector('[data-saved-views-remove]') as HTMLElement).click()
    await flush()
    expect(views.value.map((v) => v.id)).toEqual(['all', 'dip'])
    expect(active.value).toBeNull()
    expect(events.find((e) => e.name === 'remove')!.args).toEqual(['smt'])
    expect(live(w)).toBe('已刪除「SMT 一線」')
    expect(document.activeElement).toBe(row('dip').querySelector('[data-saved-views-apply]'))
  })

  it('設為預設（只會有一個）、取消預設；aria-pressed', async () => {
    const { w, views } = mountHost()
    await open(w)
    const star = (id: string) => row(id).querySelector('[data-saved-views-default]') as HTMLElement
    expect(star('dip').getAttribute('aria-pressed')).toBe('false')
    expect(star('dip').getAttribute('aria-label')).toBe('把「DIP 線」設為預設')
    star('dip').click()
    await flush()
    expect(views.value.filter((v) => v.isDefault).map((v) => v.id)).toEqual(['dip'])
    star('smt').click()
    await flush()
    expect(views.value.filter((v) => v.isDefault).map((v) => v.id)).toEqual(['smt'])
    expect(star('smt').getAttribute('aria-pressed')).toBe('true')
    star('smt').click()
    await flush()
    expect(views.value.some((v) => v.isDefault)).toBe(false)
  })

  it('載入時套用預設檢視（沒選檢視時）', async () => {
    const v = baseViews()
    v[2].isDefault = true
    const { active, state, events } = mountHost({ views: v })
    await flush()
    expect(active.value).toBe('dip')
    expect(state.line).toBe('DIP')
    expect(events[0].name).toBe('apply')
  })

  it('載入時有目前檢視就套用它（狀態已相同則不送）；applyOnMount=false 不套用', async () => {
    const restored = mountHost({ active: 'smt', state: { line: null } })
    await flush()
    expect(restored.state.line).toBe('SMT')
    expect(restored.events.map((e) => e.name)).toEqual(['apply'])

    const same = mountHost({ active: 'smt', state: { line: 'SMT' } })
    await flush()
    expect(same.events).toHaveLength(0)

    const v = baseViews()
    v[2].isDefault = true
    const off = mount(ChptSavedViews, { props: { views: v, applyOnMount: false } })
    mounted.push(off)
    await flush()
    expect(off.emitted('apply')).toBeUndefined()
  })

  it('套用後焦點回到觸發鈕', async () => {
    const { w } = mountHost()
    await open(w)
    ;(row('dip').querySelector('[data-saved-views-apply]') as HTMLElement).click()
    await flush()
    expect(document.activeElement).toBe(trigger(w).element)
  })

  it('沒有檢視時顯示空狀態', async () => {
    const { w } = mountHost({ views: [] })
    await open(w)
    expect(panel()!.querySelector('[data-saved-views-empty]')!.textContent).toBe('還沒有儲存任何檢視')
  })

  it('英文語系', async () => {
    const w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptSavedViews, { views: [] }) }, attachTo: document.body })
    mounted.push(w)
    expect(w.find('[data-saved-views-trigger]').text()).toContain('No view selected')
  })
})
