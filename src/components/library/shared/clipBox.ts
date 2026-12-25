/**
 * 看得到的範圍：外面每一層會切掉內容的框，在視窗裡露出哪一塊
 *
 * 浮出的面板（`v-stay-in-view`）與圖表的提示框共用。只看視窗不夠：捲動的內容區、對話框、表格、
 * `overflow-hidden` 的卡片都會把超出去的部分切掉。
 * @internal
 */

/** 跟 `getBoundingClientRect()` 同一個座標 */
export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

/** 內容區（不含框線、捲軸）在視窗裡的位置 */
export function innerBox(el: HTMLElement): Box {
  const r = el.getBoundingClientRect()
  const k = el.offsetWidth ? r.width / el.offsetWidth : 1
  const left = r.left + el.clientLeft * k
  const top = r.top + el.clientTop * k
  return { left, top, right: left + el.clientWidth * k, bottom: top + el.clientHeight * k }
}

/** 兩塊重疊的部分 */
export const cross = (a: Box, b: Box): Box => ({
  left: Math.max(a.left, b.left),
  top: Math.max(a.top, b.top),
  right: Math.min(a.right, b.right),
  bottom: Math.min(a.bottom, b.bottom),
})

const clipsContent = ({ overflowX, overflowY }: CSSStyleDeclaration): boolean => overflowX !== 'visible' || overflowY !== 'visible'

/** 有這些樣式的外層會把 position: fixed 關在裡面，包著它的框照樣會切掉它 */
const holdsFixed = (s: CSSStyleDeclaration): boolean =>
  [s.transform, s.translate, s.scale, s.rotate, s.perspective, s.filter, s.backdropFilter].some((v) => v && v !== 'none') ||
  /transform|perspective|filter/.test(s.willChange) ||
  /paint|layout|strict|content/.test(s.contain) ||
  !!(s.containerType && s.containerType !== 'normal')

/** `position: fixed` 會被外面的 transform、filter 關住：座標不再是整個視窗，也照樣被切掉 */
export function isHeld(from: HTMLElement): boolean {
  for (let node: HTMLElement | null = from; node && node !== document.documentElement; node = node.parentElement) {
    if (holdsFixed(getComputedStyle(node))) return true
  }
  return false
}

/**
 * 會切掉內容的外層，由內往外
 *
 * - `position: absolute` 的：`from` 給它的定位祖先（`offsetParent`）
 * - `position: fixed` 的：`from` 給 `parentElement`，`fixed` 給 `true`——只有關得住它的外層才切得到
 *
 * 外層自己是 `fixed`、`absolute` 時也只認自己的定位祖先，中間那幾層切不到它。
 */
export function clipsFrom(from: Element | null, fixed = false): HTMLElement[] {
  const found: HTMLElement[] = []
  let node = from as HTMLElement | null
  while (node && node !== document.body && node !== document.documentElement) {
    const style = getComputedStyle(node)
    if (fixed && holdsFixed(style)) fixed = false
    if (!fixed && clipsContent(style)) found.push(node)
    // 瀏覽器畫在最上層的：外面的框切不到它
    if (node === document.fullscreenElement || node.hasAttribute('data-top-layer')) break
    if (!fixed && style.position === 'fixed') fixed = true
    node = (!fixed && style.position === 'absolute' ? node.offsetParent : node.parentElement) as HTMLElement | null
  }
  return found
}
