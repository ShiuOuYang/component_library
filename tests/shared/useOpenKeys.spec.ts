import { expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { useOpenKeys } from '@/components/library/shared/useOpenKeys'

const setup = () => {
  const data = shallowRef(['a', 'b', 'c'])
  const first = shallowRef(1)
  const open = useOpenKeys({ initial: () => data.value.slice(0, first.value), all: () => data.value })
  const now = () => [...open.keys.value].sort().join('')
  return { data, first, open, now }
}

it('沒按過的照預設，按過的留著', () => {
  const { data, first, open, now } = setup()
  expect(now()).toBe('a')
  open.toggle('a')
  open.toggle('c')
  expect(now()).toBe('c')
  // 資料更新：收起來的還是收著
  data.value = ['a', 'b', 'c']
  expect(now()).toBe('c')
  // 預設改了：沒按過的跟著變
  first.value = 2
  expect(now()).toBe('bc')
  // 先清空再載入
  data.value = []
  data.value = ['a', 'b', 'c']
  expect(now()).toBe('bc')
  open.set(['a', 'b'], false)
  expect(now()).toBe('c')
  open.reset()
  expect(now()).toBe('ab')
})

it('全部展開、全部收起之後，新出現的也一樣', () => {
  const { data, open, now } = setup()
  open.expandAll()
  expect(now()).toBe('abc')
  open.toggle('b')
  data.value = ['a', 'b', 'c', 'd']
  expect(now()).toBe('acd')
  open.collapseAll()
  data.value = ['a', 'b', 'c', 'd', 'e']
  expect(now()).toBe('')
  open.toggle('e')
  expect(now()).toBe('e')
})
