import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h, nextTick, onUpdated, ref } from 'vue'
import { RowSlot, useRowSlots, type RowSlots } from '@/components/library/shared/useRowSlots'

/** 把外面給的插槽交給每一列自己的元件去畫：插槽沒換，列就不重畫 */

/** 列重畫了幾次 */
let updates = 0
const given: RowSlots[] = []
const Row = {
  props: ['index', 'from'],
  components: { RowSlot },
  setup: () => onUpdated(() => updates++),
  template: '<li><RowSlot :from="from" name="item" :scope="{ index }"><i>原本的 {{ index }}</i></RowSlot></li>',
}
const List = {
  props: ['label'],
  components: { Row },
  setup() {
    const rowSlots = useRowSlots()
    return { from: () => (given.push(rowSlots()), rowSlots()) }
  },
  template: '<p>{{ label }}</p><Row v-for="index in 3" :key="index" :index="index" :from="from()" />',
}
const label = ref('一')
const word = ref('甲')
const has = ref(true)
const page = (template: string) => ({ components: { List }, setup: () => ({ label, word, has }), template })
const items = (w: ReturnType<typeof mount>) => w.findAll('li').map((li) => li.text())

describe('useRowSlots', () => {
  it('清單自己重畫（別的參數變了）：插槽沒換，列都不重畫；插槽用到的變了才重畫', async () => {
    const w = mount(page('<List :label="label"><template #item="{ index }">{{ word }}{{ index }}</template></List>'))
    expect(items(w)).toEqual(['甲1', '甲2', '甲3'])
    updates = 0
    given.length = 0
    label.value = '二'
    await nextTick()
    expect(w.find('p').text()).toBe('二')
    expect(given.length).toBeGreaterThan(0)
    expect(new Set(given).size).toBe(1)
    expect(updates).toBe(0)
    word.value = '乙'
    await nextTick()
    expect(items(w)).toEqual(['乙1', '乙2', '乙3'])
  })

  it('插槽有時有、有時沒有：跟著換', async () => {
    const w = mount(page('<List :label="label"><template v-if="has" #item="{ index }">{{ word }}{{ index }}</template></List>'))
    has.value = false
    await nextTick()
    expect(items(w)).toEqual(['原本的 1', '原本的 2', '原本的 3'])
    has.value = true
    await nextTick()
    expect(items(w)[0]).toBe(`${word.value}1`)
  })

  it('用 h() 寫的插槽：每次都是新的，照樣換得到', async () => {
    const render = () => {
      const now = word.value
      return h(List as never, { label: label.value }, { item: ({ index }: { index: number }) => `${now}-${index}` })
    }
    const w = mount({ render })
    expect(items(w)[2]).toBe(`${word.value}-3`)
    word.value = '丙'
    await nextTick()
    expect(items(w)).toEqual(['丙-1', '丙-2', '丙-3'])
  })

  it('沒給、給了但沒有內容：畫自己的', () => {
    expect(items(mount(List as never, { props: { label: '' } }))).toEqual(['原本的 1', '原本的 2', '原本的 3'])
    const w = mount(page('<List :label="label"><template #item="{ index }"><b v-if="index === 2">有</b></template></List>'))
    expect(items(w)).toEqual(['原本的 1', '有', '原本的 3'])
  })
})
