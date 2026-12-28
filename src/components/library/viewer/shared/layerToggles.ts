/**
 * 檢視器（Gerber、PCB）的圖層開關：使用者按過的，資料更新重建圖層時留著
 *
 * 用圖層名稱認。外面自己改了那一層的 visible 就照外面的；換了一塊板子（reset）全部重來。
 */
export interface LayerToggles {
  /** 重建圖層時：這一層要不要顯示；given 是外面給的 */
  shown: (key: string, given: boolean) => boolean
  /** 使用者按了 */
  choose: (key: string, visible: boolean) => void
  reset: () => void
}

export function createLayerToggles(): LayerToggles {
  const given = new Map<string, boolean>()
  const chosen = new Map<string, boolean>()
  return {
    shown: (key, now) => {
      if (given.get(key) !== now) chosen.delete(key)
      given.set(key, now)
      return chosen.get(key) ?? now
    },
    choose: (key, visible) => void chosen.set(key, visible),
    reset: () => {
      given.clear()
      chosen.clear()
    },
  }
}
