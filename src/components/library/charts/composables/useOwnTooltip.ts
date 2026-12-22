import { getCurrentInstance, useSlots } from 'vue'

/**
 * 使用端是不是自己顯示提示框：給了 tooltip 插槽，或監聽了 tooltip-show。
 * 是的話圖表就不顯示內建的，才不會出現兩個。
 *
 * 插槽與監聽都不是響應式的，所以回傳函式，要用的時候才讀
 * @internal
 */
export function useOwnTooltip(): { hasSlot: () => boolean; listens: () => boolean } {
  const instance = getCurrentInstance()
  const slots = useSlots()
  return {
    hasSlot: () => !!slots.tooltip,
    listens: () => {
      const given = instance?.vnode.props
      return !!(given?.onTooltipShow || given?.['onTooltip-show'])
    },
  }
}
