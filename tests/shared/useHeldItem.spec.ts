import { expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { useHeldItem } from '@/components/library/shared/useHeldItem'

it('拿著的是哪一筆：內容改了讀到新的，不在了留著最後看到的', () => {
  const rows = shallowRef([{ id: 'a', price: 1 }, { id: 'b', price: 2 }])
  const held = useHeldItem(() => rows.value, (r) => r.id)
  expect(held.value).toBeNull()
  held.value = rows.value[1]
  expect(held.value).toBe(rows.value[1])
  rows.value = [{ id: 'n', price: 9 }, { id: 'a', price: 1 }, { id: 'b', price: 5 }]
  expect(held.value).toEqual({ id: 'b', price: 5 })
  rows.value = [{ id: 'a', price: 1 }]
  expect(held.value).toEqual({ id: 'b', price: 5 })
  // 又拿了另一筆，馬上也不在了：不會是前一筆的
  held.value = { id: 'z', price: 7 }
  expect(held.value).toEqual({ id: 'z', price: 7 })
  held.value = null
  expect(held.value).toBeNull()
})
