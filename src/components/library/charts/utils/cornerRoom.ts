/**
 * 右上角的「重設縮放」放不放得下：容器窄的時候，置中的標題與圖例會伸到按鈕底下，
 * 放大之後看不到標題，手機上連圖例都點不到。放不下時由各圖改放到別的地方。
 */
import { estimateTextWidth } from './chartText'

/** 按鈕離上緣 8、高 26：比這個低的標題、圖例不會被蓋住 */
const CORNER_HEIGHT = 36

/** 右上角要留多寬：文字、左右內距與框線（22）、離右邊的 8，再加一點間隔 */
export const cornerWidth = (text: string): number => Math.ceil(estimateTextWidth(text, 12)) + 36

/**
 * 標題或圖例有沒有伸到按鈕底下（量畫面上實際的位置）
 * @param root 整張圖
 * @param heads 圖上方的標題、圖例、統計
 */
export function cornerTaken(root: HTMLElement | null, heads: (HTMLElement | null)[], text: string): boolean {
  if (!root) return false
  const box = root.getBoundingClientRect()
  const from = box.right - cornerWidth(text)
  return heads.some((head) => [...(head?.querySelectorAll('p, button, span') ?? [])].some((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.top - box.top < CORNER_HEIGHT && r.right > from
  }))
}
