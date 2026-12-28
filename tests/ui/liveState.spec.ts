import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, shallowRef, type Component } from 'vue'
import ChptBomTree from '@/examples/ChptBomTree.vue'
import ChptDiffViewer from '@/components/library/ui/ChptDiffViewer.vue'
import ChptJsonViewer from '@/components/library/ui/ChptJsonViewer.vue'
import ChptMasterDetail from '@/components/library/ui/ChptMasterDetail.vue'
import ChptOrgChart from '@/components/library/ui/ChptOrgChart.vue'
import ChptRespiratorFit from '@/components/library/ui/ChptRespiratorFit.vue'
import ChptSafetyObservation from '@/components/library/ui/ChptSafetyObservation.vue'

/**
 * 資料的內容變了：自己收起來的、打開的、找到第幾個、選好的、填到一半的都還在，只有變的那裡跟著變。
 * 內容沒變的在 liveData.spec.ts
 */
let wrapper: VueWrapper | undefined
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
async function settle() {
  await flushPromises()
  for (let i = 0; i < 4; i++) await nextTick()
}
type Props = Record<string, unknown>
async function show(component: unknown, first: Props, slots?: Props) {
  const props = shallowRef(first)
  wrapper = mount({ render: () => h(component as Component, props.value, slots) }, { attachTo: document.body })
  await settle()
  const change = async (next: Props) => {
    props.value = { ...props.value, ...next }
    await settle()
  }
  return { w: wrapper, change }
}
const click = async (el: Element | null | undefined) => {
  ;(el as HTMLElement).click()
  await settle()
}
const button = (label: string) => [...document.querySelectorAll('button')].find((b) => `${b.getAttribute('aria-label') ?? ''}${b.textContent}`.includes(label))
const type = async (input: Element | null, value: string) => {
  ;(input as HTMLInputElement).value = value
  input!.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}

describe('收起來的、打開的', () => {
  it('ChptOrgChart：收起來的部門還是收著、打開的還開著，新來的照預設', async () => {
    const chart = (extra: object[] = [], title = 'SMT 一線') => ({
      id: 'r',
      label: '廠長',
      children: [
        { id: 'a', label: '製造部', children: [{ id: 'a1', label: '周子豪', title }] },
        { id: 'b', label: '品保部', children: [{ id: 'b1', label: 'IQC', children: [{ id: 'b11', label: '曾冠宇' }] }] },
        ...extra,
      ],
    })
    const { change } = await show(ChptOrgChart, { data: chart(), defaultExpandDepth: 2 })
    const nodes = () => [...document.querySelectorAll('[data-node]')].map((el) => el.getAttribute('data-node')).sort()
    expect(nodes()).toEqual(['a', 'a1', 'b', 'b1', 'r'])
    await click(document.querySelector('[data-toggle="a"]'))
    await click(document.querySelector('[data-toggle="b1"]'))
    expect(nodes()).toEqual(['a', 'b', 'b1', 'b11', 'r'])
    await change({ data: chart([{ id: 'c', label: '生管', children: [{ id: 'c1', label: '新人', children: [{ id: 'c11', label: '助理' }] }] }], 'SMT 二線') })
    expect(nodes()).toEqual(['a', 'b', 'b1', 'b11', 'c', 'c1', 'r'])
  })

  it('ChptOrgChart：找到第二個時名單更新了，還是停在那一個', async () => {
    const data = (first: object[] = []) => ({ id: 'r', label: '廠長', children: [...first, { id: 'x', label: 'IQC 甲' }, { id: 'y', label: 'IQC 乙' }, { id: 'z', label: 'IQC 丙' }] })
    const { change } = await show(ChptOrgChart, { data: data() })
    await type(document.querySelector('[data-search]'), 'IQC')
    document.querySelector('[data-search]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await settle()
    const count = () => document.querySelector('[data-match-count]')!.textContent!.trim()
    expect(count()).toBe('2 / 3')
    await change({ data: data([{ id: 'w', label: 'IQC 新' }]) })
    expect(count()).toBe('3 / 4') // 還是乙，前面多了一個
  })

  it('ChptJsonViewer：收起來的、打開的、找到第幾個', async () => {
    const data = (count: number) => ({ count, list: [1, 2], nested: { deep: { value: 'hello' } }, tail: 'hello' })
    const { change } = await show(ChptJsonViewer, { data: data(1), expandDepth: 2 })
    const row = (name: string) => [...document.querySelectorAll('[role="treeitem"]')].find((el) => el.textContent!.includes(`"${name}"`))
    const open = (name: string) => row(name)?.getAttribute('aria-expanded')
    expect([open('list'), open('nested'), open('deep')]).toEqual(['true', 'true', 'false'])
    await click(row('list'))
    await click(row('deep'))
    expect([open('list'), open('nested'), open('deep')]).toEqual(['false', 'true', 'true'])
    await change({ data: data(2) })
    expect(row('count')!.textContent).toContain('2')
    expect([open('list'), open('nested'), open('deep')]).toEqual(['false', 'true', 'true'])
    // 搜尋停在第二個
    await type(document.querySelector('input[type="search"]'), 'hello')
    document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle()
    const count = () => document.querySelector('form [aria-live]')!.textContent!.trim()
    expect(count()).toBe('2 / 2')
    await change({ data: { first: 'hello', ...data(3) } })
    expect(count()).toBe('3 / 3') // 還是最後那一個，前面多了一個
  })

  it('ChptDiffViewer：收起來的群組', async () => {
    const right = (n: number, extra = {}) => ({ oven: { speed: 85 + n, temp: 150 + n }, printer: { pressure: 6 + n, clean: 5 + n }, ...extra })
    const { change } = await show(ChptDiffViewer, { left: right(0), right: right(1) })
    const group = (name: string) => [...document.querySelectorAll('tbody th button')].find((b) => b.textContent!.includes(name))!
    await click(group('oven'))
    expect(group('oven').getAttribute('aria-expanded')).toBe('false')
    await change({ right: right(2, { cooler: { fan: 1, pump: 2 } }) })
    expect(group('oven').getAttribute('aria-expanded')).toBe('false')
    expect(group('printer').getAttribute('aria-expanded')).toBe('true')
    expect(group('cooler').getAttribute('aria-expanded')).toBe('true')
    // 全部收起之後新出現的也收著
    await click(button('全部摺疊'))
    await change({ right: right(3, { washer: { water: 2, soap: 1 } }) })
    expect(group('washer').getAttribute('aria-expanded')).toBe('false')
  })

  it('ChptBomTree：收起來的上階；搜尋打開的收得起來', async () => {
    const data = (qty: number) => ({ partNo: 'FG', name: '成品', qty: 1, children: [{ partNo: 'SUB', name: '半成品', qty, children: [{ partNo: 'R1', name: '電阻', qty: 10 }] }, { partNo: 'C1', name: '電容', qty: 4 }] })
    const { change } = await show(ChptBomTree, { data: data(2) })
    const row = (part: string) => [...document.querySelectorAll('tbody tr')].find((tr) => tr.querySelector('td')!.textContent!.includes(part))
    const toggle = () => click(row('SUB')!.querySelector('button'))
    expect(row('R1')).toBeTruthy()
    await toggle()
    expect(row('R1')).toBeUndefined()
    await change({ data: data(3) })
    expect(row('SUB')!.textContent).toContain('3')
    expect(row('R1')).toBeUndefined()
    // 搜尋打開了上階，自己又收起來
    await type(document.querySelector('input[type="search"], input[type="text"]'), '電阻')
    expect(row('R1')).toBeTruthy()
    await toggle()
    await change({ data: data(4) })
    expect(row('R1')).toBeUndefined()
  })
})

it('ChptMasterDetail：窄畫面回到清單後資料更新了，不會又跳進明細；外面再選同一筆以外的才進去', async () => {
  const items = (note: string) => ['A', 'B', 'C'].map((no) => ({ no, note }))
  const { change } = await show(
    ChptMasterDetail,
    { items: items('舊'), itemKey: 'no', mode: 'stack', modelValue: 'B', 'onUpdate:modelValue': () => {} },
    { item: ({ item }: { item: { no: string } }) => h('span', item.no), detail: ({ item }: { item: { note: string } }) => h('p', { 'data-note': '' }, item.note) },
  )
  const inDetail = () => document.querySelector<HTMLElement>('[data-master-detail-detail]')!.style.display !== 'none'
  expect(inDetail()).toBe(true)
  await change({ items: items('新') })
  expect(document.querySelector('[data-note]')!.textContent).toBe('新') // 正在看的跟著更新
  await click(document.querySelector('[data-master-detail-back]'))
  expect(inDetail()).toBe(false)
  await change({ items: items('更新') })
  expect(inDetail()).toBe(false)
  await change({ modelValue: 'C' })
  expect(inDetail()).toBe(true)
})

describe('選好的、填到一半的', () => {
  it('ChptRespiratorFit：面罩清單更新了，選好的尺寸還在；那個尺寸沒有了才換', async () => {
    const masks = (sizes: string[], brand = '3M') => [{ id: 'h1', name: `${brand} 6200`, type: 'halfMask', sizes }, { id: 'f1', name: `${brand} 6800`, type: 'fullFace' }]
    const { w, change } = await show(ChptRespiratorFit, { masks: masks(['S', 'M', 'L']), modelValue: [], operator: 'Safety' })
    w.findComponent({ name: 'ChptSelect' }).vm.$emit('update:modelValue', 'h1')
    await settle()
    const size = () => document.querySelector('[role="radio"][aria-checked="true"]')?.textContent?.trim()
    const pick = (name: string) => click([...document.querySelectorAll('[role="radio"]')].find((el) => el.textContent!.trim() === name))
    expect(size()).toBe('S')
    await pick('L')
    expect(size()).toBe('L')
    await change({ masks: masks(['S', 'M', 'L', 'XL'], 'Honeywell') })
    expect(size()).toBe('L')
    await change({ masks: masks(['S', 'M']) })
    expect(size()).toBe('S')
  })

  it('ChptSafetyObservation：類別更新了，數到一半的人數還在', async () => {
    const categories = (extra: object[] = []) => [{ id: 'ppe', label: '防護具' }, ...extra, { id: 'tools', label: '工具' }]
    const { change } = await show(ChptSafetyObservation, { areas: ['沖壓區'], observer: 'EHS1', modelValue: [], categories: categories() })
    const count = (id: string) => document.querySelector<HTMLInputElement>(`[data-so-safe="${id}"] input`)!
    count('ppe').focus()
    await type(count('ppe'), '6')
    count('ppe').dispatchEvent(new Event('change', { bubbles: true }))
    count('ppe').blur()
    await settle()
    expect(count('ppe').value).toBe('6')
    await change({ categories: categories([{ id: 'line', label: '動線' }]) })
    expect(count('ppe').value).toBe('6')
    expect(count('line').value).toBe('')
  })
})
