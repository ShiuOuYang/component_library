import { watch, type Ref } from 'vue'

/**
 * 開著的提示框跟著資料更新：資料定時換新時滑鼠沒動，裡面的數字也要換成新的
 *
 * content 算出目前指到的那一筆現在的內容，沒寫到的欄位（通常是位置）維持原樣；
 * 那一筆不在了回傳 null，就收起來。語系、單位、數字格式改變時也會跟著換。
 */
export function useLiveTooltip<T extends object>(data: Ref<T | null>, visible: Ref<boolean>, content: () => Partial<T> | null, close: () => void): void {
  watch(
    () => (visible.value ? content() : undefined),
    (now) => {
      if (now === undefined || !data.value) return
      if (now) data.value = { ...data.value, ...now }
      else close()
    }
  )
}
