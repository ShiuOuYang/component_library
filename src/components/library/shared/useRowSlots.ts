/**
 * useRowSlots — 把外面給的插槽交給每一列自己的元件去畫
 *
 * 列很多時一列一個元件：捲動、選取、打字時，畫過的列不用再比一次。插槽要在列裡面執行，
 * 內容用到的資料變了，也只重畫那一列。
 *
 * ```vue
 * <!-- 清單 -->
 * <MyRow v-for="(item, index) in items" :key="item.id" :item="item" :index="index" :from="rowSlots()" />
 *
 * const rowSlots = useRowSlots()
 *
 * <!-- MyRow：沒給插槽、插槽沒有內容時，畫自己裡面的 -->
 * <li><RowSlot :from="props.from" name="item" :scope="{ item: props.item, index: props.index }">{{ props.item.title }}</RowSlot></li>
 * ```
 * @internal
 */
import { renderSlot, useSlots, type FunctionalComponent, type Slots } from 'vue'

export interface RowSlots {
  slots: Slots
}

/**
 * 在樣板裡呼叫，當作一個參數給每一列。
 *
 * 外面重畫時插槽沒有換（一般寫在樣板裡的），拿到的是同一個物件，列不用跟著重畫；
 * 換了（插槽加了 `v-if`、用 `h()` 寫的）才給新的
 */
export function useRowSlots(): () => RowSlots {
  const slots = useSlots()
  let known: Record<string, unknown> = {}
  let given: RowSlots = { slots }
  return () => {
    const names = Object.keys(slots)
    if (names.length !== Object.keys(known).length || names.some((name) => slots[name] !== known[name])) {
      known = { ...slots }
      given = { slots }
    }
    return given
  }
}

/** 在列的樣板裡放外面給的插槽 */
export const RowSlot: FunctionalComponent<{ from: RowSlots; name: string; scope: Record<string, unknown> }> = ({ from, name, scope }, { slots }) =>
  renderSlot(from.slots, name, scope, slots.default && (() => slots.default!()))
RowSlot.props = ['from', 'name', 'scope']
