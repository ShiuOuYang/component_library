/**
 * 清單很長時只畫看得到的附近：不管怎麼捲、資料怎麼變，看得到的地方不能露出空白，
 * 焦點、正在看的那一列、瀏覽器的搜尋與列印都要跟全部畫出來時一樣。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { useRowWindow } from '@/components/library/shared/useRowWindow'
import { fakeList, type FakeListOptions } from './fakeList'

interface Row {
  id: number
  tall?: boolean
}
const range = (from: number, count: number): Row[] => Array.from({ length: count }, (_, i) => ({ id: from + i }))

const rows = shallowRef<Row[]>([])
/** 第二份清單（b）自己的資料；沒有就跟第一份一樣 */
const other = shallowRef<Row[]>()
const keep = ref<number[]>([])
const shows = ref(true)
/** 外面會捲的卡片的樣式、清單自己的角色 */
const card = ref('overflow-auto')
const role = ref<string>()
/** 一排好幾個的卡片 */
const cards = ref(false)
/** 藏起來的是哪一份清單 */
const hidden = ref<string>()
/** 第幾列到第幾列要一起畫 */
const blocks = ref<[number, number][]>([])
/** 畫過的就留著 */
const stays = ref(false)
/** 瀏覽器的搜尋要找得到每一列 */
const finds = ref(false)
/** 現在的排法可以只畫一部分 */
const fits = ref(true)
let renders = 0

const List = defineComponent({
  props: { name: { type: String, default: undefined } },
  setup(props) {
    const box = ref<HTMLElement | null>(null)
    const shown = useRowWindow({
      rows: () => (props.name === 'b' && other.value) || rows.value,
      keyOf: (row) => row.id,
      box: () => box.value,
      estimate: (row) => (row.tall ? 60 : 32),
      keep: () => keep.value,
      together: (index) => blocks.value.find(([first, last]) => first <= index && index <= last) ?? [index, index],
      stay: () => stays.value,
      find: finds.value,
      when: () => fits.value,
    })
    return () => ++renders && [
      h('input'),
      h('div', { class: [card.value, hidden.value && hidden.value === props.name ? 'hidden' : ''] }, [
        shows.value
          ? h('ul', { ref: box, id: props.name, role: role.value, class: { grid: cards.value } }, shown.items.map(({ key, gap, row, index }) =>
              gap ? h('li', { key, ...gap }) : h('li', { key, 'data-window-row': shown.long ? index : undefined, 'data-id': row.id }, [h('button', String(row.id))])
            ))
          : null,
      ]),
    ]
  },
})

let wrapper: VueWrapper
const list = () => wrapper.get('ul').element
const drawn = () => wrapper.findAll('[data-id]').map((row) => Number(row.attributes('data-id')))
const button = (id: number) => wrapper.get<HTMLButtonElement>(`[data-id="${id}"] button`).element
const settled = async () => {
  for (let i = 0; i < 4; i++) await nextTick()
}

const drawAll = { render: () => h(ChptConfigProvider, { renderAll: true }, () => h(List)) }
/** 同一頁兩份清單 */
const pair = { render: () => [h(List, { name: 'a' }), h(List, { name: 'b' })] }

async function show(count: number, options: FakeListOptions = {}, page: Parameters<typeof mount>[0] = List) {
  const layout = fakeList(options)
  rows.value = range(1, count)
  wrapper = mount(page, { attachTo: document.body })
  await settled()
  return Object.assign(layout, {
    async to(y: number) {
      layout.scroll(list(), y)
      await settled()
    },
  })
}

beforeEach(() => {
  keep.value = []
  shows.value = true
  card.value = 'overflow-auto'
  role.value = undefined
  cards.value = false
  hidden.value = undefined
  other.value = undefined
  blocks.value = []
  stays.value = false
  finds.value = false
  fits.value = true
})
afterEach(() => {
  wrapper?.unmount()
  document.getSelection()?.removeAllRanges()
  document.head.querySelectorAll('style').forEach((style) => style.remove())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('全部畫出來的時候', () => {
  // 要排第一個：瀏覽器有在排版的話只會問一次
  it('量不到高度的環境（jsdom）', async () => {
    rows.value = range(1, 500)
    wrapper = mount(List, { attachTo: document.body })
    await settled()
    expect(drawn()).toHaveLength(500)
    expect(wrapper.find('[data-window-row], [data-window-gap]').exists()).toBe(false)
  })

  it('不超過 100 列', async () => {
    await show(100)
    expect(drawn()).toHaveLength(100)
    expect(wrapper.find('[data-window-row], [data-window-gap]').exists()).toBe(false)
  })

  it('外面的 ChptConfigProvider 寫了 render-all', async () => {
    await show(500, {}, drawAll)
    expect(drawn()).toHaveLength(500)
    expect(wrapper.find('[data-window-gap]').exists()).toBe(false)
  })
})

describe('排法不能只畫一部分時（when）', () => {
  it('全部畫；改成可以的排法之後才只畫一部分，再改回來又全部畫', async () => {
    fits.value = false
    const at = await show(400)
    expect(drawn()).toHaveLength(400)
    expect(wrapper.find('[data-window-row], [data-window-gap]').exists()).toBe(false)
    fits.value = true
    await settled()
    expect(drawn().length).toBeLessThan(60)
    expect(at.blank(list())).toBe(0)
    fits.value = false
    await settled()
    expect(drawn()).toHaveLength(400)
  })
})

describe('畫過的就留著（stay）', () => {
  beforeEach(() => (stays.value = true))

  it('捲走的還在（同一個元素），沒捲到的不畫', async () => {
    const at = await show(1000)
    const first = button(1)
    const before = drawn()
    await at.to(16_000)
    expect(button(1)).toBe(first)
    expect(drawn()).toEqual(expect.arrayContaining(before))
    expect(drawn()).toContain(501)
    expect(drawn()).not.toContain(300)
    expect(drawn().length).toBeLessThan(120)
    expect(at.blank(list())).toBe(0)
    expect(at.total(list())).toBe(32_000)
  })

  it('前面多了幾筆、重新排序：留著的是同一筆，不是同一個位置', async () => {
    const at = await show(1000)
    await at.to(16_000)
    const before = drawn()
    rows.value = [...range(5000, 200), ...rows.value].reverse()
    await settled()
    expect(drawn()).toEqual(expect.arrayContaining(before))
  })

  it('篩掉的不留：清掉篩選之後照看得到的畫', async () => {
    const at = await show(1000)
    rows.value = range(700, 5)
    await settled()
    rows.value = range(1, 1000)
    await settled()
    expect(drawn()).toEqual(expect.arrayContaining([1, 700, 704]))
    expect(drawn()).not.toContain(600)
    expect(at.blank(list())).toBe(0)
  })

  it('全部捲過一遍之後跟短的清單一樣：沒有空白，捲動時不再量', async () => {
    const at = await show(150)
    for (let y = 0; y <= 4800; y += 300) await at.to(y)
    expect(drawn()).toHaveLength(150)
    expect(wrapper.find('[data-window-gap]').exists()).toBe(false)
    const ask = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockClear()
    renders = 0
    await at.to(1000)
    expect(ask).not.toHaveBeenCalled()
    expect(renders).toBe(0)
    // 又多了很多筆：新的照樣捲到才畫
    rows.value = range(1, 1000)
    await settled()
    expect(drawn().length).toBeLessThan(260)
    expect(at.blank(list())).toBe(0)
  })
})

describe('只畫看得到的附近', () => {
  it('一千列只畫幾十列，捲動軸跟全部畫出來時一樣長', async () => {
    const at = await show(1000)
    expect(drawn().length).toBeLessThan(60)
    expect(drawn()[0]).toBe(1)
    expect(at.total(list())).toBe(1000 * 32)
  })

  it('慢慢捲、一下捲很遠、捲到底，都不會露出空白', async () => {
    const at = await show(1000)
    for (const y of [40, 200, 480, 900, 15_000, 15_100, 1000 * 32 - 256, 0]) {
      await at.to(y)
      expect(at.blank(list()), `捲到 ${y}`).toBe(0)
      expect(drawn().length, `捲到 ${y}`).toBeLessThan(60)
    }
  })

  it('整頁在捲的也一樣', async () => {
    card.value = ''
    const at = await show(1000, { above: 200 })
    for (const y of [0, 700, 20_000, 1000 * 32 - 400]) {
      await at.to(y)
      expect(at.blank(list()), `捲到 ${y}`).toBe(0)
    }
    expect(drawn()).toContain(1000)
    expect(drawn()).not.toContain(1)
  })

  it('捲一點點不重畫', async () => {
    const at = await show(1000)
    await at.to(16_000)
    const before = drawn()
    await at.to(16_060)
    expect(drawn()).toEqual(before)
  })

  it('高度不一樣的列：畫過的用量到的，沒畫過的用同一種的平均', async () => {
    const at = await show(400, { height: (row) => (Number(row.dataset.id) % 2 ? 40 : 30) })
    const off = () => Math.abs(at.total(list()) - 400 * 35)
    expect(off()).toBeLessThan(100)
    for (const y of [3000, 9000, 13_744]) {
      await at.to(y)
      expect(at.blank(list()), `捲到 ${y}`).toBe(0)
      expect(off(), `捲到 ${y}`).toBeLessThan(100)
    }
  })

  it('不同種的列各算各的平均', async () => {
    const at = await show(100, { height: (row) => (Number(row.dataset.id) % 10 === 0 ? 72 : 32) })
    rows.value = range(1, 1000).map((row) => ({ ...row, tall: row.id % 10 === 0 }))
    await settled()
    expect(at.total(list())).toBeCloseTo(900 * 32 + 100 * 72, 0)
  })

  it('開關動畫中量的差一點點：之後換成準的', async () => {
    const at = await show(1000, { height: () => 32.1 })
    expect(at.total(list())).toBeCloseTo(32_100, 0)
    at.height = () => 32
    await at.to(4000)
    expect(at.total(list())).toBeCloseTo(32_000, 0)
  })

  it('變寬、變窄之後重新量', async () => {
    const at = await show(1000)
    at.width = 150
    at.height = () => 64
    window.dispatchEvent(new Event('resize'))
    await settled()
    expect(at.total(list())).toBeCloseTo(64_000, 0)
  })

  it('一開始看不到（關著的選單）：先畫開頭，顯示之後照看得到的畫', async () => {
    const at = await show(1000, { width: 0 })
    expect(drawn()[0]).toBe(1)
    expect(drawn().length).toBeLessThan(60)
    at.width = 300
    await at.to(8000)
    expect(at.blank(list())).toBe(0)
  })

  it('捲到畫面外的清單只留幾列', async () => {
    card.value = ''
    const at = await show(1000)
    await at.to(100_000)
    expect(drawn().length).toBeLessThan(40)
    expect(drawn()).toContain(1000)
  })

  it('整份都捲過去的變高、變矮、變多了：下面正在看的不會跟著跑', async () => {
    card.value = ''
    const at = await show(1000, { below: 20_000 })
    await at.to(40_000)
    const end = () => list().getBoundingClientRect().bottom
    expect(end()).toBe(32_000 - 40_000)
    rows.value = [...rows.value, ...range(1001, 50)]
    await settled()
    expect(at.total(list())).toBe(1050 * 32)
    expect(end()).toBe(32_000 - 40_000)
    for (const [width, height] of [[150, 64], [400, 32]]) {
      at.width = width
      at.height = () => height
      await at.resized()
      await settled()
      expect(at.total(list()), `寬 ${width}`).toBeCloseTo(1050 * height, 0)
      expect(end(), `寬 ${width}`).toBeCloseTo(32_000 - 40_000, 0)
    }
  })

  it('整份都捲過去的，瀏覽器自己會把下面的留住：不去動捲軸，兩邊一起調會越調越遠', async () => {
    card.value = ''
    const at = await show(1000, { below: 20_000, anchors: true })
    await at.to(40_000)
    at.width = 150
    at.height = () => 64
    await at.resized()
    await settled()
    expect(at.total(list())).toBeCloseTo(64_000, 0)
    expect(at.scrolled).toBe(40_000)
  })

  it('變寬變窄的同時又捲了（打開旁邊的面板，順便捲到選取的那一筆）：不會被拉回去', async () => {
    const at = await show(1000)
    await at.to(1000)
    at.width = 150
    at.height = () => 64
    at.scroll(list(), 1200)
    const topmost = () => wrapper.findAll('[data-id]').find((row) => row.element.getBoundingClientRect().bottom > 0)!
    const now = topmost()
    const { top } = now.element.getBoundingClientRect()
    await settled()
    expect(at.total(list())).toBeCloseTo(64_000, 0)
    expect(now.element.getBoundingClientRect().top).toBeCloseTo(top, 0)
    expect(topmost().attributes('data-id')).toBe(now.attributes('data-id'))
  })

  it('變寬之後內容變短，瀏覽器把捲軸退回底部：正在看的還在原位', async () => {
    const at = await show(1000)
    await at.to(31_360)
    const top = () => button(981).getBoundingClientRect().top
    expect(top()).toBe(0)
    at.width = 600
    at.height = () => 16
    const end = at.total(list()) - at.panel
    expect(end).toBeLessThan(31_360)
    at.scroll(list(), end)
    await settled()
    expect(at.total(list())).toBeCloseTo(16_000, 0)
    expect(top()).toBe(0)
  })

  it('外面只是左右捲動的框：上下是整頁在捲，變寬變窄時調的是整頁', async () => {
    card.value = 'overflow-x-auto'
    const at = await show(1000, { below: 20_000 })
    await at.to(20_000)
    const top = () => button(626).getBoundingClientRect().top
    expect(top()).toBe(0)
    at.width = 150
    at.height = () => 64
    await at.resized()
    await settled()
    expect(at.total(list())).toBeCloseTo(64_000, 0)
    expect(top()).toBe(0)
  })

  it('高度一直變的列不會無止盡地重算', async () => {
    let extra = 0
    const at = await show(1000, { height: () => 32 + (extra += 1) })
    renders = 0
    await at.to(12_000)
    for (let i = 0; i < 20; i++) await nextTick()
    expect(renders).toBeLessThan(12)
  })
})

describe('同一頁好幾份', () => {
  const box = (name: string) => wrapper.get(`#${name}`).element
  const topOf = (name: string, id: number) => box(name).querySelector(`[data-id="${id}"]`)!.getBoundingClientRect().top
  beforeEach(() => {
    card.value = ''
  })

  it('一份接著一份：一起變窄，前面的都變高了，正在看的還在原位', async () => {
    const at = await show(1000, { below: 20_000 }, pair)
    at.start = (el) => (el.id === 'b' ? at.total(box('a')) : 0)
    await at.to(32_000 + 10_000)
    expect(topOf('b', 313)).toBe(-16)
    for (const [width, height] of [[150, 64], [400, 32], [90, 100]]) {
      at.width = width
      at.height = () => height
      await at.resized()
      await settled()
      expect(topOf('b', 313), `寬 ${width}`).toBeCloseTo(-16, 0)
      expect(at.total(box('a')), `寬 ${width}`).toBeCloseTo(1000 * height, 0)
    }
  })

  // 誰先掛上去的先重排，不一定是上面的那份
  it.each([['a', 'b'], ['b', 'a']])('一份接著一份的卡片（%s 在上面）：一排放得下的不一樣多也一樣', async (above, below) => {
    cards.value = true
    const at = await show(1000, { across: 4, height: () => 150, below: 20_000 }, pair)
    at.start = (el) => (el.id === below ? at.total(box(above)) : 0)
    await at.to(250 * 150 + 100 * 150)
    expect(topOf(below, 401)).toBe(0)
    for (const across of [5, 2, 1, 4]) {
      at.across = across
      at.width = across * 100
      window.dispatchEvent(new Event('resize'))
      await settled()
      expect(topOf(below, 401), `一排 ${across} 個`).toBe(0)
      expect(at.total(box(above)), `一排 ${across} 個`).toBe((1000 / across) * 150)
    }
  })

  it('左右並排，短的那份已經捲過去了：以還看得到的那份為準', async () => {
    const height = (times: number) => (row: HTMLElement) => (row.closest('#b') ? 16 : 32) * times
    const at = await show(1000, { height: height(1), below: 20_000 }, pair)
    await at.to(20_000)
    expect(topOf('a', 626)).toBe(0)
    for (const times of [2, 1]) {
      at.width = 300 / times
      at.height = height(times)
      await at.resized()
      await settled()
      expect(topOf('a', 626), `${times} 倍高`).toBeCloseTo(0, 0)
    }
    other.value = [...rows.value, ...range(1001, 50)]
    await settled()
    expect(at.total(box('b'))).toBeCloseTo(1050 * 16, 0)
    expect(topOf('a', 626)).toBe(0)
  })

  it('藏起來的那份（別的分頁裡）沒有位置，不拿它當準', async () => {
    const at = await show(1000, { below: 20_000 }, pair)
    await at.to(10_000)
    hidden.value = 'b'
    await settled()
    await at.to(40_000)
    const end = () => box('a').getBoundingClientRect().bottom
    expect(end()).toBe(-8000)
    at.width = 150
    at.height = () => 64
    await at.resized()
    await settled()
    expect(at.total(box('a'))).toBeCloseTo(64_000, 0)
    expect(end()).toBeCloseTo(-8000, 0)
  })
})

describe('一定要畫出來的', () => {
  it('焦點所在的那一列，捲遠了也留著，前後各多留幾列', async () => {
    const at = await show(1000)
    button(5).focus()
    await at.to(16_000)
    expect(document.activeElement).toBe(button(5))
    expect(drawn()).toEqual(expect.arrayContaining([2, 3, 4, 5, 6, 7, 8]))
    expect(drawn()).not.toContain(12)
    button(5).blur()
    await at.to(20_000)
    expect(drawn()).not.toContain(5)
  })

  it('列裡面又有一個很長的清單：認的是外面這一列，不是裡面的第幾列', async () => {
    const at = await show(1000)
    button(20).insertAdjacentHTML('afterend', '<ul><li data-window-row="0"><button type="button">裡面</button></li></ul>')
    const inner = wrapper.get('[data-id="20"] ul button').element as HTMLButtonElement
    inner.focus()
    await at.to(16_000)
    expect(document.activeElement).toBe(inner)
    expect(drawn()).toEqual(expect.arrayContaining([17, 18, 19, 20, 21, 22, 23]))
    expect(drawn()).not.toContain(1)
  })

  it('焦點走到畫出來的邊上：前後要有下一列，按 Tab 才走得下去', async () => {
    await show(1000)
    const last = Math.max(...drawn())
    button(last).focus()
    await settled()
    expect(drawn()).toEqual(expect.arrayContaining([last, last + 1, last + 2, last + 3]))
  })

  it('keep 給的（停著的那一個）', async () => {
    const at = await show(1000)
    keep.value = [0, 777]
    await settled()
    expect(drawn()).toContain(778)
    await at.to(12_000)
    expect(drawn()).toEqual(expect.arrayContaining([1, 778]))
    expect(at.total(list())).toBe(32_000)
    keep.value = [-1, 5000]
    await settled()
    expect(drawn()).not.toContain(778)
  })

  it('正在選字：已經選到的不拿掉', async () => {
    const at = await show(1000)
    document.getSelection()!.setBaseAndExtent(button(3), 0, button(4), 1)
    await at.to(3000)
    expect(drawn()).toEqual(expect.arrayContaining([1, 3, 50, 95]))
    document.getSelection()!.removeAllRanges()
    await at.to(16_000)
    expect(drawn()).not.toContain(3)
  })
})

describe('一排好幾個的（格狀排列）', () => {
  const showCards = (count: number, options: FakeListOptions = {}) => {
    cards.value = true
    return show(count, { across: 4, height: () => 150, ...options })
  }
  /** 畫出來的每一段都從一排的開頭開始 */
  const isWholeLines = (across: number) => drawn().every((id, i, ids) => ids[i - 1] === id - 1 || (id - 1) % across === 0)

  it('一排幾個照算出來的欄數，整排整排地畫；捲動軸跟全部畫出來時一樣長', async () => {
    const at = await showCards(1000)
    expect(at.total(list())).toBe(250 * 150)
    expect(drawn()[0]).toBe(1)
    expect(drawn().length).toBeLessThan(60)
    for (const y of [130, 700, 5000, 20_000, 37_500 - 256, 3]) {
      await at.to(y)
      expect(at.blank(list()), `捲到 ${y}`).toBe(0)
      expect(isWholeLines(4), `捲到 ${y}`).toBe(true)
    }
  })

  it('最後一排沒排滿的也畫得出來', async () => {
    const at = await showCards(1002)
    expect(at.total(list())).toBe(251 * 150)
    await at.to(251 * 150 - 256)
    expect(drawn().slice(-2)).toEqual([1001, 1002])
    expect(at.blank(list())).toBe(0)
  })

  it('一排裡高低不一的照最高的算', async () => {
    const at = await showCards(1000, { height: (row) => (Number(row.dataset.id) % 4 === 2 ? 200 : 150) })
    for (const y of [900, 10_000, 40_000]) {
      await at.to(y)
      expect(at.blank(list()), `捲到 ${y}`).toBe(0)
    }
    expect(at.total(list())).toBe(250 * 200)
  })

  it('變寬、變窄，一排放得下的不一樣多：正在看的那幾個還在原位', async () => {
    const at = await showCards(1000)
    await at.to(150 * 100)
    const top = () => button(401).getBoundingClientRect().top
    expect(top()).toBe(0)
    for (const across of [5, 2, 1, 4]) {
      at.across = across
      at.width = across * 100
      await at.resized()
      await settled()
      expect(top(), `一排 ${across} 個`).toBe(0)
      expect(at.blank(list()), `一排 ${across} 個`).toBe(0)
      expect(isWholeLines(across), `一排 ${across} 個`).toBe(true)
      expect(at.total(list()), `一排 ${across} 個`).toBe((1000 / across) * 150)
    }
  })

  it('一排的個數沒變、換行變高了：正在看的也還在原位', async () => {
    const at = await showCards(1000)
    await at.to(150 * 100 + 40)
    const top = () => button(401).getBoundingClientRect().top
    for (const [width, height] of [[250, 190], [210, 260], [390, 150]]) {
      at.width = width
      at.height = () => height
      await at.resized()
      await settled()
      expect(top(), `寬 ${width}`).toBe(-40)
      expect(at.blank(list()), `寬 ${width}`).toBe(0)
      expect(at.total(list()), `寬 ${width}`).toBe(250 * height)
    }
  })

  it('焦點所在的、keep 給的：整排留著', async () => {
    keep.value = [901]
    const at = await showCards(1000)
    expect(drawn().slice(-4)).toEqual([901, 902, 903, 904])
    button(6).focus()
    await at.to(20_000)
    // 第 6 個在第二排：前後各留一排
    expect(drawn().slice(0, 12)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(document.activeElement).toBe(button(6))
  })

  it('前面多了一個：整個往後移一格，畫面不動', async () => {
    const at = await showCards(1000)
    await at.to(150 * 100)
    rows.value = [{ id: 0 }, ...rows.value]
    await settled()
    expect(at.blank(list())).toBe(0)
    expect(button(401).getBoundingClientRect().top).toBe(0)
    expect(at.total(list())).toBe(251 * 150)
  })
})

describe('要一起畫的（跨列合併的儲存格）', () => {
  it('有一列要畫，那幾列就都畫', async () => {
    blocks.value = [[20, 39], [900, 920]]
    keep.value = [910]
    const at = await show(1000)
    const has = (from: number, to: number) => range(from, to - from + 1).every(({ id }) => drawn().includes(id))
    expect(has(901, 921)).toBe(true)
    expect(drawn()).not.toContain(900)
    // 捲到只看得到這一組的最後一列
    await at.to(39 * 32)
    expect(has(21, 40)).toBe(true)
    expect(at.blank(list())).toBe(0)
    await at.to(600 * 32)
    expect(drawn()).not.toContain(21)
    expect(at.total(list())).toBe(32_000)
  })
})

describe('資料變了', () => {
  const topRow = () => drawn().map((id) => ({ id, top: button(id).getBoundingClientRect().top })).find(({ top }) => top + 32 > 0)

  it('上面多了幾筆、少了幾筆：正在看的那一列留在原位', async () => {
    const at = await show(1000)
    await at.to(16_010)
    const seen = topRow()
    rows.value = [...range(-399, 400), ...rows.value]
    await settled()
    expect(topRow()).toEqual(seen)
    expect(at.blank(list())).toBe(0)
    rows.value = rows.value.slice(700)
    await settled()
    expect(topRow()).toEqual(seen)
    expect(at.blank(list())).toBe(0)
  })

  it('還在最上面時，新來的看得到', async () => {
    const at = await show(1000)
    rows.value = [{ id: 5000 }, ...rows.value]
    await settled()
    expect(drawn()[0]).toBe(5000)
    expect(at.total(list())).toBe(1001 * 32)
  })

  it('篩到剩幾筆、清掉篩選', async () => {
    const at = await show(1000)
    await at.to(20_000)
    rows.value = range(1, 1000).filter((row) => row.id % 200 === 0)
    await settled()
    expect(drawn()).toEqual([200, 400, 600, 800, 1000])
    at.scroll(list(), 0)
    rows.value = range(1, 1000)
    await settled()
    expect(drawn().length).toBeLessThan(60)
    expect(at.blank(list())).toBe(0)
  })

  it('整份換掉：量過的高度不留著', async () => {
    const at = await show(400, { height: (row) => (Number(row.dataset.id) <= 20 ? 80 : 32) })
    await at.to(2000)
    rows.value = range(5000, 300)
    at.height = () => 32
    await at.to(0)
    expect(at.blank(list())).toBe(0)
    expect(at.total(list())).toBe(300 * 32)
  })

  it('整個清單拿掉再放回來', async () => {
    const at = await show(1000)
    shows.value = false
    await settled()
    document.dispatchEvent(new Event('scroll'))
    shows.value = true
    await settled()
    await at.to(16_000)
    expect(at.blank(list())).toBe(0)
  })
})

describe('要用到全部的時候', () => {
  const press = (key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))
    return settled()
  }

  it.each([['f', { ctrlKey: true }], ['F', { metaKey: true }], ['g', { ctrlKey: true }], ['F3', {}], ['a', { ctrlKey: true }]] as const)('按 %s %o 先全部畫出來', async (key, init) => {
    const at = await show(400)
    await at.to(4000)
    await press(key, init)
    expect(drawn()).toHaveLength(400)
    expect(at.total(list())).toBe(400 * 32)
    // 回來操作清單
    list().dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await settled()
    expect(drawn().length).toBeLessThan(60)
    expect(at.blank(list())).toBe(0)
  })

  it('搜尋完改了寬度，再回來操作：現在看到的留在原位', async () => {
    const at = await show(1000)
    await at.to(4000)
    await press('f', { ctrlKey: true })
    // 捲到找到的那一筆
    await at.to(20_000)
    at.width = 150
    at.height = (row) => (Number(row.dataset.id) % 10 ? 64 : 200)
    const top = () => button(258).getBoundingClientRect().top
    expect(top()).toBe(257 * 64 + 25 * (200 - 64) - 20_000)
    list().dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await settled()
    expect(drawn().length).toBeLessThan(60)
    expect(at.blank(list())).toBe(0)
    expect(top()).toBeCloseTo(257 * 64 + 25 * (200 - 64) - 20_000, 0)
  })

  it('在清單裡按別的鍵也算回來操作；接著找下一個不算', async () => {
    await show(400)
    await press('f', { ctrlKey: true })
    await press('g', { ctrlKey: true }, button(1))
    await press('F3', {}, button(1))
    expect(drawn()).toHaveLength(400)
    await press('ArrowDown', {}, button(1))
    expect(drawn().length).toBeLessThan(60)
  })

  it('在輸入框裡全選、別的快捷鍵、已經被處理掉的：不用', async () => {
    await show(400)
    await press('a', { ctrlKey: true }, wrapper.get('input').element)
    await press('f')
    await press('f', { ctrlKey: true, altKey: true })
    const stop = (event: Event) => event.preventDefault()
    document.body.addEventListener('keydown', stop)
    await press('f', { ctrlKey: true })
    document.body.removeEventListener('keydown', stop)
    expect(drawn().length).toBeLessThan(60)
  })

  it('自己有搜尋的選單（listbox）不用；不是選單的（find）要', async () => {
    role.value = 'listbox'
    await show(400)
    await press('f', { ctrlKey: true })
    expect(drawn().length).toBeLessThan(60)
    wrapper.unmount()
    finds.value = true
    await show(400)
    await press('f', { ctrlKey: true })
    expect(drawn()).toHaveLength(400)
  })

  it('列印：瀏覽器還在通知的時候就要全部畫好，印完再收', async () => {
    await show(400)
    window.dispatchEvent(new Event('beforeprint'))
    expect(drawn()).toHaveLength(400)
    window.dispatchEvent(new Event('afterprint'))
    await settled()
    expect(drawn().length).toBeLessThan(60)
  })

  it('離開之後不再聽整頁的事件', async () => {
    const removed = vi.spyOn(window, 'removeEventListener')
    await show(400)
    wrapper.unmount()
    expect(removed.mock.calls.map(([type]) => type)).toEqual(expect.arrayContaining(['resize', 'keydown', 'beforeprint', 'afterprint']))
    expect(() => window.dispatchEvent(new Event('beforeprint'))).not.toThrow()
  })
})
