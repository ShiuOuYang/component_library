import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptRecipeEditor from '@/components/library/ui/ChptRecipeEditor.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { RecipeParam, RecipeValues } from '@/components/library/shared/recipe'

const PARAMS: RecipeParam[] = [
  { key: 'z1', label: '一區', group: '溫區', unit: '°C', min: 100, max: 200, step: 1, tolerance: 3 },
  { key: 'peak', label: '迴焊區', group: '溫區', unit: '°C', min: 230, max: 260, critical: true, description: '峰值' },
  { key: 'speed', label: '速度', group: '輸送', unit: 'cm/min', step: 0.5 },
  { key: 'n2', label: '氮氣', group: '氣氛', type: 'boolean' },
  { key: 'fan', label: '風扇', group: '氣氛', type: 'select', options: [{ value: 'lo', label: '低' }, { value: 'hi', label: '高' }] },
  { key: 'lvl', label: '等級', type: 'select', options: [{ value: 1, label: '一' }, { value: 2, label: '二' }] },
  { key: 'memo', label: '備註', type: 'text', optional: true },
]
const VALUES: RecipeValues = { z1: 150, peak: 245, speed: 80, n2: true, fan: 'lo', lvl: 1, memo: '' }
const GOLDEN: RecipeValues = { z1: 152, peak: 245, speed: 78, n2: true, fan: 'hi', lvl: 1, memo: '' }

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const model = ref<RecipeValues>(structuredClone(VALUES))
  const comp = () =>
    h(ChptRecipeEditor, {
      params: PARAMS,
      modelValue: model.value,
      'onUpdate:modelValue': (v: RecipeValues) => (model.value = v),
      user: 'amy',
      target: 'R-1',
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { model, inner: () => wrapper!.findComponent(ChptRecipeEditor) }
}
const row = (k: string) => wrapper!.find(`[data-param="${k}"]`)
const input = (k: string) => row(k).find('[data-input]')

describe('ChptRecipeEditor', () => {
  it('依群組列出參數、關鍵標記與範圍', () => {
    mountIt()
    expect(wrapper!.findAll('[data-group]').map((g) => g.attributes('data-group'))).toEqual(['溫區', '輸送', '氣氛', '-'])
    expect(wrapper!.find('[data-group="-"]').text()).toContain('其他')
    expect(row('peak').find('[data-critical]').exists()).toBe(true)
    expect(row('peak').text()).toContain('峰值')
    expect(row('z1').text()).toContain('範圍 100 ~ 200')
    expect(row('speed').text()).not.toContain('範圍')
    expect(wrapper!.find('[data-changes]').text()).toContain('尚未修改任何參數')
    expect((wrapper!.find('[data-save]').element as HTMLButtonElement).disabled).toBe(true)
    // 沒有 golden：不顯示比較欄與套用按鈕
    expect(wrapper!.find('[data-golden]').exists()).toBe(false)
    expect(wrapper!.find('[data-apply-all]').exists()).toBe(false)
  })

  it('修改數字：標示變更、原值、還原', async () => {
    const { inner } = mountIt()
    await input('speed').setValue('80.5')
    expect(row('speed').attributes('data-changed')).toBe('true')
    expect(row('speed').find('[data-was]').text()).toBe('原 80')
    expect(wrapper!.find('[data-change="speed"]').text()).toContain('80→80.5')
    expect(wrapper!.find('[data-count="changed"]').text()).toBe('1 項變更')
    expect(wrapper!.find('[data-group="輸送"] [data-group-toggle]').text()).toContain('1 項變更')
    expect(inner().emitted('change')!.at(-1)![1]).toHaveLength(1)
    await row('speed').find('[data-undo]').trigger('click')
    expect(row('speed').attributes('data-changed')).toBeUndefined()
    // 清空必填 → 錯誤；輸入非數字也是錯誤
    await input('z1').setValue('')
    expect(row('z1').find('[data-error]').text()).toBe('必填')
    expect(input('z1').attributes('aria-invalid')).toBe('true')
    expect(input('z1').attributes('aria-describedby')).toBe(row('z1').find('[data-error]').attributes('id'))
  })

  it('超出範圍時不能儲存', async () => {
    const { inner } = mountIt()
    await input('z1').setValue('250')
    expect(row('z1').find('[data-error]').text()).toBe('不能大於 200')
    await input('peak').setValue('200')
    expect(row('peak').find('[data-error]').text()).toBe('不能小於 230')
    expect(wrapper!.find('[data-count="errors"]').text()).toBe('2 項錯誤')
    expect(wrapper!.find('[data-blocker]').text()).toBe('還有 2 項參數不合法')
    await wrapper!.find('[data-save]').trigger('click')
    expect(inner().emitted('save')).toBeUndefined()
  })

  it('關鍵參數要填原因；儲存送出變更與稽核紀錄', async () => {
    const { model, inner } = mountIt()
    await input('peak').setValue('248')
    await input('memo').setValue('試產')
    await wrapper!.find('[data-save]').trigger('click')
    expect(inner().emitted('save')).toBeUndefined()
    expect(wrapper!.find('[data-blocker]').text()).toBe('還有 1 項關鍵參數沒填原因')
    expect(wrapper!.find('[data-reason]').attributes('aria-invalid')).toBe('true')
    await wrapper!.find('[data-reason]').setValue(' 新錫膏 ')
    await wrapper!.find('[data-note]').setValue('ECN-12')
    await wrapper!.find('[data-save]').trigger('click')
    const payload = inner().emitted('save')![0][0] as { values: RecipeValues; changes: { reason?: string }[]; note: string; entry: Record<string, unknown> }
    expect(payload.values).toMatchObject({ peak: 248, memo: '試產' })
    expect(payload.changes.map((c) => c.reason)).toEqual(['新錫膏', undefined])
    expect(payload.note).toBe('ECN-12')
    expect(payload.entry).toMatchObject({ user: 'amy', target: 'R-1', note: 'ECN-12\n迴焊區：新錫膏', changes: [{ field: 'peak', from: 245, to: 248 }, { field: 'memo', from: '', to: '試產' }] })
    expect(model.value.peak).toBe(248)
    await nextTick()
    // 新的值成為基準：沒有變更
    expect(wrapper!.find('[data-changes]').text()).toContain('尚未修改任何參數')
    expect(wrapper!.text()).toContain('已儲存 2 項變更')
  })

  it('開關、選項（數字值）與全部還原', async () => {
    const { inner } = mountIt()
    await input('n2').trigger('click')
    expect(input('n2').attributes('aria-checked')).toBe('false')
    expect(row('n2').text()).toContain('關')
    await input('fan').setValue('hi')
    await input('lvl').setValue('2')
    expect(wrapper!.find('[data-change="lvl"]').text()).toContain('一→二')
    const api = inner().vm as unknown as { changes: () => { key: string; to: unknown }[]; errors: () => object; save: () => unknown; reset: () => void }
    expect(api.changes().map((c) => [c.key, c.to])).toEqual([
      ['n2', false],
      ['fan', 'hi'],
      ['lvl', 2],
    ])
    expect(api.errors()).toEqual({})
    await wrapper!.find('[data-reset]').trigger('click')
    expect(api.changes()).toEqual([])
    expect(api.save()).toBeNull()
  })

  it('與標準配方比較、套用、篩選與收合', async () => {
    mountIt({ golden: GOLDEN })
    expect(row('z1').attributes('data-golden') ?? row('z1').find('[data-golden]').attributes('data-golden')).toBe('within')
    expect(row('z1').find('[data-golden]').text()).toContain('差 -2')
    expect(row('speed').find('[data-golden]').attributes('data-golden')).toBe('off')
    expect(row('fan').find('[data-golden]').text()).toContain('偏離標準')
    expect(row('peak').find('[data-golden]').text()).toContain('與標準相同')
    expect(row('peak').find('[data-apply]').exists()).toBe(false)
    expect(wrapper!.find('[data-count="off"]').text()).toBe('2 項偏離標準')
    await wrapper!.find('[data-only-off]').trigger('click')
    expect(wrapper!.findAll('[data-param]').map((r) => r.attributes('data-param'))).toEqual(['speed', 'fan'])
    await row('speed').find('[data-apply]').trigger('click')
    expect(wrapper!.findAll('[data-param]').map((r) => r.attributes('data-param'))).toEqual(['fan'])
    await wrapper!.find('[data-apply-all]').trigger('click')
    expect(wrapper!.text()).toContain('沒有符合的參數')
    expect(wrapper!.text()).toContain('已套用 1 項標準值')
    await wrapper!.find('[data-only-off]').trigger('click')
    await wrapper!.find('[data-only-changed]').trigger('click')
    expect(wrapper!.findAll('[data-param]').map((r) => r.attributes('data-param'))).toEqual(['speed', 'fan'])
    await wrapper!.find('[data-only-changed]').trigger('click')
    await wrapper!.find('[data-search]').setValue('氣氛')
    expect(wrapper!.findAll('[data-param]').map((r) => r.attributes('data-param'))).toEqual(['n2', 'fan'])
    await wrapper!.find('[data-search]').setValue('LVL')
    expect(wrapper!.findAll('[data-param]').map((r) => r.attributes('data-param'))).toEqual(['lvl'])
    await wrapper!.find('[data-search]').setValue('')
    const toggle = wrapper!.find('[data-group="溫區"] [data-group-toggle]')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(row('z1').isVisible()).toBe(false)
    await toggle.trigger('click')
    expect(row('z1').isVisible()).toBe(true)
  })

  it('外部值改變時重新載入；唯讀', async () => {
    const { model } = mountIt({ readonly: true, golden: GOLDEN })
    expect(wrapper!.find('[data-changes]').exists()).toBe(false)
    expect(wrapper!.find('[data-apply]').exists()).toBe(false)
    expect(input('z1').attributes('readonly')).toBeDefined()
    model.value = { ...VALUES, z1: 160 }
    await nextTick()
    expect((input('z1').element as HTMLInputElement).value).toBe('160')
  })

  it('英文語系', async () => {
    mountIt({ golden: GOLDEN }, enUS)
    expect(row('z1').text()).toContain('Range 100 – 200')
    expect(row('peak').find('[data-critical]').text()).toContain('Critical')
    await input('peak').setValue('250')
    await wrapper!.find('[data-save]').trigger('click')
    expect(wrapper!.find('[data-blocker]').text()).toBe('1 critical change needs a reason')
    expect(row('fan').find('[data-apply]').attributes('aria-label')).toBe('Apply the standard value to "風扇"')
  })
})
