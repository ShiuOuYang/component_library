import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, reactive, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptStepForm from '@/components/library/ui/ChptStepForm.vue'
import ChptFormItem from '@/components/library/ui/ChptFormItem.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptTextarea from '@/components/library/ui/ChptTextarea.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { StepFormStep } from '@/components/library/ui/ChptStepForm.vue'

const STEPS: StepFormStep[] = [
  { key: 'basic', title: '基本資料', description: '料號與數量', fields: ['part'] },
  { key: 'ship', title: '出貨資訊', fields: ['addr'] },
  { key: 'confirm', title: '確認' },
]
const RULES = { part: [{ required: true, message: '請輸入料號' }], addr: [{ required: true, message: '請輸入地址' }] }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
function mountIt(props: Record<string, unknown> = {}, init: Record<string, string> = {}) {
  const model = reactive({ part: '', addr: '', note: '', ...init })
  const step = ref(0)
  const field = (prop: string, label: string) => h(ChptFormItem, { prop, label }, () => h(ChptInput, { modelValue: model[prop as 'part'], 'onUpdate:modelValue': (v: string) => (model[prop as 'part'] = v) }))
  w = mount(
    {
      render: () =>
        h(
          ChptStepForm,
          { model, rules: RULES, steps: STEPS, step: step.value, 'onUpdate:step': (v: number) => (step.value = v), ...props },
          {
            'step-basic': () => field('part', '料號'),
            'step-ship': () => [field('addr', '地址'), h(ChptTextarea, { modelValue: model.note, 'onUpdate:modelValue': (v: string) => (model.note = v) })],
            'step-confirm': () => h('p', { 'data-summary': '' }, `${model.part} → ${model.addr}`),
            extra: ({ index }: { index: number }) => h('span', { 'data-extra': '' }, `extra-${index}`),
          },
        ),
    },
    { attachTo: document.body },
  )
  return { model, step, inner: () => w!.findComponent(ChptStepForm) }
}
const panel = (key: string) => w!.find(`[data-step-panel="${key}"]`)
const nav = (key: string) => w!.find(`[data-step-nav="${key}"]`)
const visible = (key: string) => (panel(key).element as HTMLElement).style.display !== 'none'

describe('ChptStepForm', () => {
  it('下一步只驗證這一步；通過才前進；焦點到標題；上一步不驗證', async () => {
    const { model, step, inner } = mountIt()
    expect(visible('basic')).toBe(true)
    expect(visible('ship')).toBe(false)
    expect(nav('basic').attributes('aria-current')).toBe('step')
    expect(nav('ship').attributes('disabled')).toBeDefined() // 還沒走到
    expect(w!.find('[data-prev]').exists()).toBe(false)
    expect(w!.find('[data-extra]').text()).toBe('extra-0')
    await w!.find('[data-next]').trigger('click')
    await flushPromises()
    expect(step.value).toBe(0)
    expect(w!.text()).toContain('請輸入料號')
    expect(w!.text()).not.toContain('請輸入地址') // 只驗證這一步
    expect(nav('basic').text()).toContain('有錯誤')
    model.part = 'MB-26'
    await w!.find('[data-next]').trigger('click')
    await flushPromises()
    expect(step.value).toBe(1)
    expect(inner().emitted('change')![0]).toEqual([1, 0])
    expect(visible('ship')).toBe(true)
    expect(document.activeElement?.textContent).toContain('第 2 步，共 3 步：出貨資訊')
    expect(nav('basic').text()).toContain('已完成')
    expect(w!.text()).toContain('第 2 步，共 3 步：出貨資訊')
    // 上一步：不驗證
    await w!.find('[data-prev]').trigger('click')
    await flushPromises()
    expect(step.value).toBe(0)
    // 點步驟列回到走過的步驟
    await nav('ship').trigger('click')
    await flushPromises()
    expect(step.value).toBe(1)
    expect(nav('confirm').attributes('disabled')).toBeDefined()
  })

  it('Enter 是下一步（多行文字照常），最後一步按 Enter 送出', async () => {
    const { step, inner } = mountIt({}, { part: 'P1', addr: '台北' })
    await panel('basic').find('input').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(step.value).toBe(1)
    await panel('ship').find('textarea').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(step.value).toBe(1)
    await panel('ship').find('input').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(step.value).toBe(2)
    expect(panel('confirm').find('[data-summary]').text()).toBe('P1 → 台北')
    expect(w!.find('[data-next]').exists()).toBe(false)
    // 最後一步裡的 Enter 送出
    await panel('confirm').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(inner().emitted('submit')).toHaveLength(1)
    expect(inner().emitted('submit')![0][0]).toMatchObject({ part: 'P1', addr: '台北' })
  })

  it('送出時前面步驟有錯：跳回那一步並標錯', async () => {
    const { model, step, inner } = mountIt({ linear: false }, { part: 'P1' })
    // 非 linear：可以直接點到最後一步（會先驗證目前這一步）
    await nav('confirm').trigger('click')
    await flushPromises()
    expect(step.value).toBe(2)
    model.part = ''
    await w!.find('[data-submit]').trigger('click')
    await flushPromises()
    expect(inner().emitted('invalid')![0][0]).toEqual({ part: '請輸入料號', addr: '請輸入地址' })
    expect(step.value).toBe(0)
    expect(nav('basic').text()).toContain('有錯誤')
    expect(nav('ship').text()).toContain('有錯誤')
    expect(w!.text()).toContain('有 2 個欄位需要修正')
    // 非 linear 往後跳但這一步不合格：留在原地
    await nav('ship').trigger('click')
    await flushPromises()
    expect(step.value).toBe(0)
  })

  it('受控 step、submitting、disabled、沒有欄位的步驟、自訂文字、expose', async () => {
    const { step, inner } = mountIt({ submitting: true, nextText: '繼續', prevText: '返回', submitText: '建立工單' }, { part: 'P', addr: 'A' })
    expect(w!.find('[data-next]').text()).toBe('繼續')
    step.value = 2
    await nextTick()
    expect(visible('confirm')).toBe(true)
    expect(w!.find('[data-prev]').text()).toContain('返回')
    expect(w!.find('[data-submit]').text()).toContain('建立工單')
    // submitting 時按送出沒反應
    await w!.find('[data-submit]').trigger('click')
    await flushPromises()
    expect(inner().emitted('submit')).toBeUndefined()
    const api = inner().vm as unknown as { next: () => Promise<void>; prev: () => void; goTo: (i: number) => Promise<void>; submit: () => Promise<void>; validateStep: (i?: number) => Promise<boolean> }
    expect(await api.validateStep()).toBe(true) // 確認步驟沒有欄位
    expect(await api.validateStep(0)).toBe(true)
    await api.next() // 已是最後一步
    api.prev()
    await flushPromises()
    expect(step.value).toBe(1)
    await api.goTo(1) // 同一步：不動
    w!.unmount()
    const r = mountIt({ disabled: true })
    expect(nav('basic').attributes('disabled')).toBeDefined()
    expect(w!.find('[data-next]').attributes('disabled')).toBeDefined()
    void r
  })

  it('英文', () => {
    w = mount({
      render: () =>
        h(ChptConfigProvider, { locale: enUS }, { default: () => h(ChptStepForm, { model: {}, steps: STEPS }, { 'step-basic': () => h('p', 'x') }) }),
    })
    expect(w.find('nav').attributes('aria-label')).toBe('Form steps')
    expect(w.find('[data-next]').text()).toBe('Next')
    expect(w.find('h3').text()).toBe('Step 1 of 3: 基本資料')
  })
})
