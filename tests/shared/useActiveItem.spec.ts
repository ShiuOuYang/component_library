import { afterEach, describe, expect, it } from 'vitest'
import { effectScope, nextTick, reactive, shallowRef, type EffectScope } from 'vue'
import { useActiveItem, type ActiveItemOptions } from '@/components/library/shared/useActiveItem'

interface Row { id: string; off?: boolean }
/** 大寫的是停用的 */
const rows = (text: string): Row[] => text.split(' ').filter(Boolean).map((x) => ({ id: x.toLowerCase(), off: x !== x.toLowerCase() }))

let scope: EffectScope
afterEach(() => {
  scope?.stop()
  document.body.innerHTML = ''
})
function setup(first: string, options: Partial<ActiveItemOptions<Row>> = {}) {
  const list = shallowRef(rows(first))
  scope = effectScope()
  const active = scope.run(() => useActiveItem(() => list.value, { keyOf: (r) => r.id, skip: (r) => r.off, ...options }))!
  const show = async (text: string) => {
    list.value = rows(text)
    await nextTick()
  }
  const now = () => list.value[active.index.value]?.id ?? '-'
  const press = (dir: 1 | -1) => {
    active.index.value = active.next(dir)
    return now()
  }
  return { list, active, show, now, press }
}

describe('停在哪一項', () => {
  it('前面多一筆、順序變了：還是同一項', async () => {
    const { active, show, now, press } = setup('a b c d')
    expect(active.index.value).toBe(-1)
    active.index.value = 2
    expect(active.key.value).toBe('c')
    await show('n a b c d')
    expect([active.index.value, now()]).toEqual([3, 'c'])
    await show('d c b a')
    expect([active.index.value, now()]).toEqual([1, 'c'])
    expect(press(1)).toBe('b')
  })

  it('那一項不見了：-1，按 ↓ 是補上來的、按 ↑ 是前一個', async () => {
    for (const [dir, is] of [[1, 'd'], [-1, 'b']] as const) {
      const { active, show, press } = setup('a b c d')
      active.index.value = 2
      await show('a b d')
      expect(active.index.value).toBe(-1)
      expect(active.key.value).toBe('c')
      expect(press(dir)).toBe(is)
      scope.stop()
    }
  })
  it('不見了又有別的變動：位置跟著旁邊的走；回來了就又是它', async () => {
    const { active, show, now, press } = setup('a b c d')
    active.index.value = 2
    await show('a b d')
    await show('x y a b d')
    expect(active.index.value).toBe(-1)
    expect(press(1)).toBe('d')
    active.index.value = 3
    expect(now()).toBe('b')
    await show('a d')
    await show('a b d')
    expect(now()).toBe('b')
  })
  it('後面的都不見了：接在前一個後面', async () => {
    const { active, show, press } = setup('a b c d')
    active.index.value = 3
    await show('a b')
    expect(press(-1)).toBe('b')
  })
  it('全部換掉了：從頭開始', async () => {
    const { active, show, press } = setup('a b c')
    active.index.value = 2
    await show('x y z')
    expect(press(1)).toBe('x')
  })
  it('直接在原本的陣列上增減也跟得上', async () => {
    const list = reactive(rows('a b c'))
    scope = effectScope()
    const active = scope.run(() => useActiveItem(() => list, { keyOf: (r) => r.id }))!
    active.index.value = 1
    list.unshift({ id: 'n' })
    await nextTick()
    expect(active.index.value).toBe(2)
    list.splice(2, 1)
    await nextTick()
    expect([active.index.value, active.next(1)]).toEqual([-1, 2])
  })
})

describe('往前、往後', () => {
  it('跳過停用的，頭尾相接', () => {
    const { active, now, press } = setup('A b C d')
    expect(press(1)).toBe('b')
    expect(press(1)).toBe('d')
    expect(press(1)).toBe('b')
    expect(press(-1)).toBe('d')
    active.index.value = active.first()
    expect(now()).toBe('b')
    active.index.value = active.first(-1)
    expect(now()).toBe('d')
  })
  it('還沒停在任何一個：↓ 是第一個，↑ 是最後一個', () => {
    expect(setup('a b c').press(1)).toBe('a')
    scope.stop()
    expect(setup('a b c').press(-1)).toBe('c')
  })
  it('全部停用、沒有資料：-1', () => {
    expect(setup('A B').active.next(1)).toBe(-1)
    scope.stop()
    const { active } = setup('')
    expect([active.next(1), active.first(), active.first(-1)]).toEqual([-1, -1, -1])
  })
})

describe('打開時停在預設的', () => {
  it('reset 停在預設的；自己移過之後才算移過', async () => {
    const { active, now, press } = setup('A b c', { initial: (first) => first })
    active.reset()
    expect([now(), active.moved()]).toEqual(['b', false])
    press(1)
    expect([now(), active.moved()]).toEqual(['c', true])
    active.reset()
    expect(now()).toBe('b')
  })
  it('打開時還沒有資料：載入後才停過去', async () => {
    const { active, show, now } = setup('', { initial: (first) => first })
    active.reset()
    expect(active.index.value).toBe(-1)
    await show('a b')
    expect(now()).toBe('a')
  })
  it('沒有預設的：等自己移', async () => {
    const { active, show } = setup('')
    active.reset()
    await show('a b')
    expect(active.index.value).toBe(-1)
  })
})

it('back：項目不見時焦點停在外框上，回來了就放回去；焦點在別處的不動它', async () => {
  document.body.innerHTML = '<div id="box" tabindex="-1"></div><input>'
  const box = document.querySelector<HTMLElement>('#box')!
  const went: number[] = []
  const { active, show } = setup('a b c', { back: { box: () => box, focus: (i) => went.push(i) } })
  active.index.value = 1
  await nextTick()
  expect(went).toEqual([])
  box.focus()
  await show('')
  await show('n a b c')
  expect(went).toEqual([2])
  document.querySelector('input')!.focus()
  await show('')
  await show('a b c')
  expect(went).toEqual([2])
})
