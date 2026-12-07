import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptTextDiff from '@/components/library/ui/ChptTextDiff.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

const lines = (n: number, change: Record<number, string> = {}) => Array.from({ length: n }, (_, i) => change[i] ?? `第 ${i + 1} 行`).join('\n')

function mountDiff(props: Record<string, unknown>) {
  const w = mount(ChptTextDiff, { props: { mode: 'split', ...props }, attachTo: document.body })
  mounted.push(w)
  return w
}

const rowTypes = (w: VueWrapper) => w.findAll('[data-text-diff-line]').map((r) => r.attributes('data-text-diff-line'))

describe('ChptTextDiff', () => {
  it('並排：修改的行標出行內差異（del / ins），統計正確', () => {
    const w = mountDiff({ left: '溫度 245\n時間 60', right: '溫度 250\n時間 60\n冷卻 30' })
    expect(rowTypes(w)).toEqual(['changed', 'equal', 'added'])
    expect(w.find('del').text()).toBe('245')
    expect(w.find('ins').text()).toBe('250')
    expect(w.find('[data-text-diff-stats]').text()).toContain('新增 1 行、刪除 0 行、修改 1 行')
    // 狀態不只靠顏色
    expect(w.find('[data-text-diff-line="changed"]').text()).toContain('修改：')
  })

  it('合併檢視：修改拆成刪除＋新增兩列，有 − / + 符號', () => {
    const w = mountDiff({ left: 'a\nb', right: 'a\nB', mode: 'unified' })
    expect(rowTypes(w)).toEqual(['equal', 'removed', 'added'])
    const [, del, add] = w.findAll('tbody tr')
    expect(del.text()).toContain('−')
    expect(add.text()).toContain('+')
  })

  it('摺疊沒變更的行，點一下展開；context=-1 不摺疊', async () => {
    const w = mountDiff({ left: lines(30), right: lines(30, { 15: '改了' }), context: 2 })
    expect(w.findAll('[data-text-diff-line]').length).toBe(5)
    const gaps = w.findAll('[data-text-diff-expand]')
    expect(gaps.map((g) => g.text())).toEqual(['顯示 13 行未變更的內容', '顯示 12 行未變更的內容'])
    await gaps[0].trigger('click')
    expect(w.findAll('[data-text-diff-line]').length).toBe(18)
    const all = mountDiff({ left: lines(30), right: lines(30, { 15: '改了' }), context: -1 })
    expect(all.findAll('[data-text-diff-line]').length).toBe(30)
  })

  it('上一處 / 下一處變更：焦點移到該列、顯示位置，循環', async () => {
    const w = mountDiff({ left: lines(20), right: lines(20, { 2: 'x', 15: 'y' }) })
    await w.find('[data-text-diff-next]').trigger('click')
    expect(w.find('[data-text-diff-position]').text()).toBe('第 1 / 2 處變更')
    expect((document.activeElement as HTMLElement).textContent).toContain('x')
    await w.find('[data-text-diff-next]').trigger('click')
    expect((document.activeElement as HTMLElement).textContent).toContain('y')
    await w.find('[data-text-diff-next]').trigger('click')
    expect(w.find('[data-text-diff-position]').text()).toBe('第 1 / 2 處變更')
    await w.find('[data-text-diff-prev]').trigger('click')
    expect(w.find('[data-text-diff-position]').text()).toBe('第 2 / 2 處變更')
  })

  it('忽略空白切換；兩邊相同時顯示提示', async () => {
    const w = mountDiff({ left: 'a  b\nc', right: 'a b\nc' })
    expect(rowTypes(w)).toContain('changed')
    await w.find('[data-text-diff-ws] input, [data-text-diff-ws] button, [data-text-diff-ws][role="switch"]').trigger('click')
    await nextTick()
    expect(w.find('[data-text-diff-same]').text()).toBe('兩邊內容相同')
    const same = mountDiff({ left: 'x', right: 'x' })
    expect(same.find('[data-text-diff-same]').exists()).toBe(true)
    expect(same.find('[data-text-diff-next]').exists()).toBe(false)
  })

  it('切換檢視方式；英文語系', async () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptTextDiff, { left: 'a', right: 'b', mode: 'split' })) }, { attachTo: document.body })
    mounted.push(w)
    expect(w.text()).toContain('Before')
    expect(w.text()).toContain('0 added, 0 removed, 1 changed')
    const unified = w.findAll('[data-text-diff-mode] button, [data-text-diff-mode] [role="radio"]').find((b) => b.text().includes('Unified'))!
    await unified.trigger('click')
    expect(w.findAll('[data-text-diff-line]').map((r) => r.attributes('data-text-diff-line'))).toEqual(['removed', 'added'])
  })
})
