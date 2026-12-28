import { afterEach, describe, expect, it } from 'vitest'
import { computed, effectScope, nextTick, ref, shallowRef, watch, type EffectScope } from 'vue'
import { useRowAnchor, type RowAnchorOptions } from '@/components/library/shared/useRowAnchor'

const HEIGHT = 20
const VIEW = 100
let scope: EffectScope
afterEach(() => scope?.stop())

/** 高 100、一列 20 的捲動區；tall 是比較高的列 */
function setup(count: number, options: Partial<RowAnchorOptions<string>> = {}) {
  const names = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `r${i + from}`)
  const list = shallowRef(names(count))
  const tall = shallowRef<Record<string, number>>({})
  const scrollTop = ref(0)
  let real = 0
  const height = () => list.value.reduce((sum, r) => sum + (tall.value[r] ?? HEIGHT), 0)
  /** 跟瀏覽器一樣：捲不過頭；畫出來之後高度才是新的 */
  let drawn = height()
  const box = { clientHeight: VIEW, get scrollTop() { return real }, set scrollTop(v: number) { real = Math.max(0, Math.min(v, drawn - VIEW)) } } as unknown as HTMLElement
  const offsets = computed(() => {
    const [all, sizes] = [list.value, tall.value]
    return (i: number) => all.slice(0, i).reduce((sum, r) => sum + (sizes[r] ?? HEIGHT), 0)
  })
  scope = effectScope()
  scope.run(() => {
    watch(height, (h) => {
      drawn = h
      box.scrollTop = real
    }, { flush: 'post' })
    useRowAnchor<string>({ scroller: () => box, rows: () => list.value, keyOf: (r) => r, offsets: () => offsets.value, scrollTop, ...options })
  })
  const scrollTo = (y: number) => {
    box.scrollTop = y
    scrollTop.value = box.scrollTop
  }
  const show = async (rows: string[]) => {
    list.value = rows
    await nextTick()
    await nextTick()
  }
  /** 這一列現在離頂端多遠 */
  const y = (r: string) => offsets.value(list.value.indexOf(r)) - box.scrollTop
  return { list, tall, box, scrollTop, scrollTo, show, y, names }
}

describe('看到的還是同樣那幾列', () => {
  it('上面多了、少了、換了順序', async () => {
    const { list, scrollTo, scrollTop, show, y, box } = setup(50)
    scrollTo(405)
    expect(y('r20')).toBe(-5)
    await show(['n', ...list.value])
    expect(y('r20')).toBe(-5)
    expect(scrollTop.value).toBe(box.scrollTop)
    await show(list.value.slice(11))
    expect(y('r20')).toBe(-5)
    // 下面加的不用動
    const before = box.scrollTop
    await show([...list.value, 'x', 'y'])
    expect(box.scrollTop).toBe(before)
  })
  it('頂端那一列不見了：它下面的留在原位', async () => {
    const { list, scrollTo, show, y } = setup(50)
    scrollTo(405)
    await show(['n', ...list.value.filter((r) => r !== 'r20')])
    expect(y('r21')).toBe(15)
  })
  it('上面的列變高了也一樣', async () => {
    const { tall, scrollTo, y } = setup(50)
    scrollTo(400)
    tall.value = { r3: 60, r30: 60 }
    await nextTick()
    await nextTick()
    expect(y('r20')).toBe(0)
  })
  it('捲在最上面：新的一筆在眼前出現', async () => {
    const { list, box, show } = setup(50)
    await show(['n', ...list.value])
    expect(box.scrollTop).toBe(0)
  })
  it('全部換掉了、少到捲不過去：照實際的位置', async () => {
    const { scrollTo, scrollTop, show, box, names } = setup(50)
    scrollTo(400)
    await show(names(50, 100))
    expect(box.scrollTop).toBe(400)
    await show(names(8, 100))
    expect([box.scrollTop, scrollTop.value]).toEqual([60, 60])
  })
})

describe('停著的那一列（hold）', () => {
  it('看得到的話是它留在原位，不是最上面那一列；就算捲在最上面', async () => {
    const { list, scrollTo, show, y } = setup(50, { hold: () => 'r22' })
    scrollTo(400)
    await show(['n', ...list.value.filter((r) => r !== 'r21')])
    expect(y('r22')).toBe(40)
    scope.stop()
    const top = setup(50, { hold: () => 'r2' })
    await top.show(['n', ...top.list.value])
    expect(top.y('r2')).toBe(40)
  })
  it('看不到的話照平常的', async () => {
    const { list, scrollTo, show, y } = setup(50, { hold: () => 'r2' })
    scrollTo(400)
    await show(['n', ...list.value])
    expect(y('r20')).toBe(0)
  })
  it('先清空再載入：回到原本的地方', async () => {
    const { list, scrollTo, show, y, box } = setup(50, { hold: () => 'r22' })
    scrollTo(405)
    const all = list.value
    await show([])
    expect(box.scrollTop).toBe(0)
    await show(['n', ...all])
    expect(y('r22')).toBe(35)
  })
  it('清空時沒有停著的、停著的看不到：載入後在最上面', async () => {
    for (const hold of [undefined, () => 'r2']) {
      const { list, scrollTo, show, box } = setup(50, { hold })
      scrollTo(400)
      const all = list.value
      await show([])
      await show(all)
      expect(box.scrollTop).toBe(0)
      scope.stop()
    }
  })
})

it('skip：這次不調；同時被指定捲到別處的以它為準', async () => {
  let skip = true
  const { list, scrollTo, scrollTop, show, box, y } = setup(50, { skip: () => skip })
  scrollTo(400)
  await show(['n', ...list.value])
  expect(box.scrollTop).toBe(400)
  skip = false
  list.value = ['m', ...list.value]
  await Promise.resolve()
  // scrollToIndex(0)
  scrollTo(0)
  await nextTick()
  await nextTick()
  expect([box.scrollTop, scrollTop.value]).toEqual([0, 0])
  expect(y('m')).toBe(0)
})
