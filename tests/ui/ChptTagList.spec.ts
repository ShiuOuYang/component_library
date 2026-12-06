import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptTagList from '@/components/library/ui/ChptTagList.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

// jsdom 沒有排版：每個標籤 60px、「+N」30px、間距 4px；容器寬度由 containerWidth 決定
let containerWidth = 1000
beforeEach(() => {
  containerWidth = 1000
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.hasAttribute('data-measure-item')) return 60
    if (this.hasAttribute('data-measure-more')) return 30
    return 0
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.hasAttribute('data-tag-list') ? containerWidth : 0
  })
})
const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
})

const skills = ['SMT', '回焊', 'AOI', '目檢', 'ICT', '包裝']

async function mountIt(props: Record<string, unknown> = {}, width = 1000) {
  containerWidth = width
  const w = mount(ChptTagList, { props: { items: skills, ...props }, attachTo: document.body })
  mounted.push(w)
  await nextTick()
  ;(w.vm as unknown as { recompute: () => void }).recompute()
  await nextTick()
  return w
}
const shown = (w: VueWrapper) => w.findAll('[data-tag-item]').map((li) => li.find('.truncate').text())
const moreBtn = (w: VueWrapper) => w.find('[data-tag-more] button')

describe('ChptTagList', () => {
  it('放得下全部時不出現 +N；外層 group 帶名稱', async () => {
    const w = await mountIt({ label: '技能' })
    expect(shown(w)).toEqual(skills)
    expect(w.find('[data-tag-more]').exists()).toBe(false)
    expect(w.attributes('role')).toBe('group')
    expect(w.attributes('aria-label')).toBe('技能')
  })

  it('寬度不夠時只顯示放得下的，留位置給 +N', async () => {
    // 6×60 + 5×4 = 380 > 300；留 +N：300 − 30 − 4 = 266 → 放 4 個（4×64 = 256）
    const w = await mountIt({}, 300)
    expect(shown(w)).toEqual(['SMT', '回焊', 'AOI', '目檢'])
    expect(moreBtn(w).text()).toContain('+2')
    expect(moreBtn(w).find('.sr-only').text()).toBe('還有 2 個')
  })

  it('剛好放得下全部就不收（不必為 +N 留位置）', async () => {
    const w = await mountIt({}, 380)
    expect(shown(w)).toHaveLength(6)
    expect(w.find('[data-tag-more]').exists()).toBe(false)
  })

  it('非常窄時至少顯示一個，可截斷並帶 title', async () => {
    const w = await mountIt({}, 50)
    expect(shown(w)).toEqual(['SMT'])
    const li = w.find('[data-tag-item]')
    expect(li.classes()).toContain('min-w-0')
    expect(li.find('[title]').attributes('title')).toBe('SMT')
    expect(moreBtn(w).text()).toContain('+5')
  })

  it('max 限制數量；wrap 模式不量寬度、全部換行', async () => {
    const w = await mountIt({ max: 2 })
    expect(shown(w)).toEqual(['SMT', '回焊'])
    expect(moreBtn(w).text()).toContain('+4')
    await w.setProps({ overflow: 'wrap', max: 0 })
    await nextTick()
    containerWidth = 50
    ;(w.vm as unknown as { recompute: () => void }).recompute()
    await nextTick()
    expect(shown(w)).toHaveLength(6)
    expect(w.find('ul').classes()).toContain('flex-wrap')
    expect(w.find('[data-measure-item]').exists()).toBe(false)
  })

  it('+N 點開列出其餘標籤，Esc 關閉回到按鈕', async () => {
    const w = await mountIt({}, 300)
    await moreBtn(w).trigger('click')
    const rest = w.find('[data-tag-rest]')
    expect(rest.exists()).toBe(true)
    expect(rest.attributes('aria-label')).toBe('其他標籤')
    expect(rest.findAll('li').map((li) => li.text())).toEqual(['ICT', '包裝'])
    expect(moreBtn(w).attributes('aria-expanded')).toBe('true')
    await w.find('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-tag-rest]').exists()).toBe(false)
    expect(document.activeElement).toBe(moreBtn(w).element)
  })

  it('closable：關閉鈕送出 close(item, index)，收起來的也帶正確索引', async () => {
    const w = await mountIt({ closable: true, items: [{ key: 1, label: 'SMT', color: 'success' }, 'AOI', 'ICT'] }, 150)
    const close = w.find('[data-tag-item] button')
    expect(close.attributes('aria-label')).toContain('SMT')
    await close.trigger('click')
    expect(w.emitted('close')![0]).toEqual([{ key: 1, label: 'SMT', color: 'success' }, 0])
    await moreBtn(w).trigger('click')
    const restClose = w.findAll('[data-tag-rest] button')
    await restClose[restClose.length - 1].trigger('click')
    expect(w.emitted('close')![1]).toEqual([{ label: 'ICT' }, 2])
  })

  it('items 改變時重新計算', async () => {
    const w = await mountIt({}, 300)
    expect(shown(w)).toHaveLength(4)
    await w.setProps({ items: ['A', 'B'] })
    await nextTick()
    await nextTick()
    expect(shown(w)).toEqual(['A', 'B'])
    expect(w.find('[data-tag-more]').exists()).toBe(false)
  })

  it('英文語系', async () => {
    containerWidth = 300
    const w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptTagList, { items: skills }) } })
    mounted.push(w)
    await nextTick()
    await nextTick()
    expect(w.find('[data-tag-list]').attributes('aria-label')).toBe('Tags')
    expect(w.find('[data-tag-more] .sr-only').text()).toBe('2 more')
  })
})
