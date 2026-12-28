import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptControlPlan from '@/examples/ChptControlPlan.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { ControlPlanRow } from '@/examples/utils/controlPlan'
import type { FmeaRow } from '@/components/library/shared/fmea'

const ROWS: ControlPlanRow[] = [
  { id: 'a', process: '10 印刷', characteristic: '錫膏厚度', kind: 'product', special: 'SC', spec: '120 µm', method: 'SPI', sampleSize: '全數', frequency: '每片', control: 'SPC', reaction: '停線', fmeaId: 'f1' },
  { id: 'b', process: '10 印刷', characteristic: '刮刀壓力', kind: 'process', method: '參數', frequency: '每班' },
  { id: 'c', process: '30 迴焊', characteristic: '爐溫', kind: 'process', special: 'CC', method: '測溫板', frequency: '' },
]
const FMEA: FmeaRow[] = [
  { id: 'f1', item: '印刷', failureMode: '錫膏不足', severity: 8, occurrence: 6, detection: 3 },
  { id: 'f2', item: '迴焊', failureMode: '冷焊', severity: 6, occurrence: 3, detection: 7, detectionControl: '目視' },
  { id: 'f3', item: '包裝', failureMode: '漏標籤', severity: 2, occurrence: 2, detection: 2 },
  { id: 'f4', item: '測試', failureMode: '漏測', severity: 5, occurrence: 5, detection: 5 },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const rows = ref<ControlPlanRow[]>(structuredClone(ROWS))
  const comp = () => h(ChptControlPlan, { modelValue: rows.value, 'onUpdate:modelValue': (v: ControlPlanRow[]) => (rows.value = v), ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { rows, inner: () => wrapper!.findComponent(ChptControlPlan) }
}
const r = (id: string) => wrapper!.find(`[data-row="${id}"]`)
const setVal = async (el: ReturnType<typeof r>, v: string) => {
  ;(el.element as HTMLInputElement).value = v
  await el.trigger('change')
}

describe('ChptControlPlan', () => {
  it('分組顯示、問題標示、階段', () => {
    mountIt({ phase: 'prelaunch', partNo: 'P-1', title: '控制計畫 A' })
    expect(wrapper!.find('h3').text()).toBe('控制計畫 A')
    expect(wrapper!.find('[data-phase]').text()).toBe('試產')
    expect(wrapper!.findAll('[data-process]').map((p) => p.attributes('data-process'))).toEqual(['10 印刷', '30 迴焊'])
    expect(wrapper!.find('[data-process="10 印刷"]').attributes('rowspan')).toBe('2')
    expect(wrapper!.find('[data-issue-count]').text()).toBe('2 個欄位待補')
    expect(wrapper!.find('[data-issues]').text()).toContain('30 迴焊 / 爐溫：特殊特性要有反應計畫')
    expect(r('c').find('[data-field="reaction"]').attributes('aria-invalid')).toBe('true')
    expect(r('c').find('[data-field="frequency"]').classes()).toContain('border-danger')
    expect(r('a').find('[data-fmea-link]').exists()).toBe(true)
    expect(r('a').find('[data-field="spec"]').attributes('aria-label')).toBe('錫膏厚度 的規格 / 公差')
  })

  it('編輯、改工序名稱、新增、刪除、移動', async () => {
    const { rows } = mountIt()
    await setVal(r('c').find('[data-field="reaction"]'), '隔離並重新測溫')
    await setVal(r('c').find('[data-field="frequency"]'), '每日')
    expect(wrapper!.find('[data-issue-count]').text()).toBe('必填欄位都已填寫')
    await setVal(r('b').find('[data-field="kind"]'), 'product')
    expect(rows.value[1].kind).toBe('product')
    await setVal(r('b').find('[data-field="special"]'), 'SC')
    expect(rows.value[1].special).toBe('SC')
    await setVal(r('b').find('[data-field="special"]'), '')
    expect(rows.value[1].special).toBeNull()
    await setVal(r('a').find('[data-field="characteristic"]'), '錫膏體積')
    expect(rows.value[0].characteristic).toBe('錫膏體積')
    // 改工序名稱：同組全部跟著改；空白不改
    await setVal(wrapper!.find('[data-process="10 印刷"] [data-edit-process]'), '10 錫膏印刷')
    expect(rows.value.filter((x) => x.process === '10 錫膏印刷')).toHaveLength(2)
    await setVal(wrapper!.find('[data-process="10 錫膏印刷"] [data-edit-process]'), '  ')
    expect(rows.value[0].process).toBe('10 錫膏印刷')
    // 新增特性：插在該工序最後
    await wrapper!.find('[data-add-to="10 錫膏印刷"]').trigger('click')
    expect(rows.value.map((x) => x.process)).toEqual(['10 錫膏印刷', '10 錫膏印刷', '10 錫膏印刷', '30 迴焊'])
    expect(wrapper!.text()).toContain('已在 10 錫膏印刷 新增一列')
    // 新增工序
    await wrapper!.find('[data-add-process]').trigger('click')
    expect(rows.value[4].process).toBe('30 新工序')
    // 移動與刪除
    await r('b').find('[data-up]').trigger('click')
    expect(rows.value.map((x) => x.id).slice(0, 2)).toEqual(['b', 'a'])
    await r('c').find('[data-down]').trigger('click') // 後面沒有同工序的列：不動
    await r('c').find('[data-remove]').trigger('click')
    expect(rows.value.some((x) => x.id === 'c')).toBe(false)
    expect(wrapper!.text()).toContain('已刪除 爐溫')
  })

  it('改了工序名稱就到下一格去填：還是同一格，焦點、打到一半的都在；改成一樣的名稱併在一起也是', async () => {
    const { rows } = mountIt()
    const next = async (from: string, name: string, to: string) => {
      const cell = r(to).find<HTMLInputElement>('[data-field="spec"]').element
      const process = wrapper!.find<HTMLInputElement>(`[data-process="${from}"] [data-edit-process]`)
      process.element.focus()
      process.element.value = name
      // 瀏覽器在離開的時候先送出 change，畫面更新完才換焦點
      await process.trigger('change')
      cell.focus()
      cell.value = '打到一半'
      await nextTick()
      expect(r(to).find('[data-field="spec"]').element).toBe(cell)
      expect(document.activeElement).toBe(cell)
      expect(cell.value).toBe('打到一半')
      cell.blur()
    }
    await next('10 印刷', '10 錫膏印刷', 'b')
    expect(rows.value.map((x) => x.process)).toEqual(['10 錫膏印刷', '10 錫膏印刷', '30 迴焊'])
    await next('30 迴焊', '10 錫膏印刷', 'c')
    expect(wrapper!.findAll('[data-process]')).toHaveLength(1)
    expect(wrapper!.get('[data-process]').attributes('rowspan')).toBe('3')
  })

  it('FMEA 涵蓋與帶入（併入名稱相符的工序）', async () => {
    const { rows } = mountIt({ fmea: FMEA })
    expect(wrapper!.find('[data-coverage-count]').text()).toBe('1 / 3 已有管制')
    expect(wrapper!.findAll('[data-uncovered]').map((x) => x.attributes('data-uncovered'))).toEqual(['f2', 'f4'])
    await wrapper!.find('[data-import="f2"]').trigger('click')
    const added = rows.value.find((x) => x.fmeaId === 'f2')!
    expect(added.process).toBe('30 迴焊') // 「30 迴焊」包含「迴焊」
    expect(rows.value.indexOf(added)).toBe(3)
    expect(wrapper!.text()).toContain('已由 FMEA 帶入：冷焊')
    await wrapper!.find('[data-import="f4"]').trigger('click')
    expect(rows.value.at(-1)!.process).toBe('測試') // 沒有相符的工序：開新工序
    await nextTick()
    expect(wrapper!.find('[data-coverage]').text()).toContain('高風險的失效模式都已有對應的管制列')
  })

  it('唯讀、空狀態、問題太多、expose、英文', () => {
    const many = Array.from({ length: 6 }, (_, i): ControlPlanRow => ({ id: `x${i}`, process: 'P', characteristic: '' }))
    const { inner } = mountIt({ modelValue: many, issueLimit: 3 })
    expect(wrapper!.findAll('[data-issues] li')).toHaveLength(4)
    expect(wrapper!.find('[data-issues]').text()).toContain('還有')
    const api = inner().vm as unknown as { issues: () => unknown[]; coverage: () => { highRisk: number } }
    expect(api.issues().length).toBeGreaterThan(3)
    expect(api.coverage().highRisk).toBe(0)
    wrapper!.unmount()
    mountIt({ readonly: true, fmea: FMEA })
    expect(wrapper!.find('input').exists()).toBe(false)
    expect(wrapper!.find('[data-add-process]').exists()).toBe(false)
    expect(wrapper!.find('[data-import="f2"]').exists()).toBe(false)
    expect(r('a').text()).toContain('SC')
    expect(r('c').text()).toContain('CC')
    wrapper!.unmount()
    mountIt({ modelValue: [] })
    expect(wrapper!.text()).toContain('還沒有管制項目')
    wrapper!.unmount()
    mountIt({}, enUS)
    // 範例只有繁中文字：外層是外層為英文語系時，範例自己的文字仍是中文
    expect(wrapper!.text()).toMatch(/[\u4e00-\u9fff]/)
  })
})
