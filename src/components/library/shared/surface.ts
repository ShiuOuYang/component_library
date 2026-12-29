/**
 * 元素背後實際看到的底色：半透明的疊起來算成一個顏色（固定在旁邊的欄位要蓋住捲過去的內容）
 */

/** 顏色的不透明度（0～1）。看得懂 rgba(r, g, b, a)、rgb(r g b / a)；其他寫法都當成不透明 */
function alphaOf(color: string): number {
  if (!color || color === 'transparent') return 0
  const alpha = (/^rgba\((?:[^,]+,){3}\s*([\d.]+%?)\s*\)$/.exec(color) ?? /\/\s*([\d.]+%?)\s*\)$/.exec(color))?.[1]
  if (!alpha) return 1
  return parseFloat(alpha) / (alpha.endsWith('%') ? 100 : 1)
}

/**
 * 完全透明的顏色（不用畫）。只看 alpha：rgba(r, g, b, 0)、rgb(r g b / 0)。
 * ⚠️ 第一版用「最後一個數字是 0」判斷，把 rgb(234, 179, 0) 這種藍色分量為 0 的黃色也當成透明，圖例色塊不見了
 */
export const isTransparent = (color: string): boolean => alphaOf(color) === 0

/** rgb(…)、rgba(…) 的三個分量；瀏覽器用其他色彩空間回報時（oklch 等）為 null */
function rgbOf(color: string): number[] | null {
  return /^rgba?\(/.test(color) ? (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) : null
}

/**
 * 元素背後實際看到的底色（一個不透明的顏色）：往外找到第一個不透明的，路上半透明的疊上去
 * @description 固定在左邊的欄位要蓋住捲過去的內容，又不能看起來像另外貼一塊 —— 卡片不一定是預設的底色，也可能是半透明的
 */
export function surfaceBehind(el: Element, fallback = 'rgb(var(--t-surface-primary))'): string {
  const veils: string[] = []
  for (let node: Element | null = el; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor
    const alpha = alphaOf(color)
    if (alpha > 0 && alpha < 1) veils.push(color)
    if (alpha < 1) continue
    let base = rgbOf(color)
    if (!base || !veils.length) return color
    for (const veil of veils.reverse()) {
      const [top, a] = [rgbOf(veil), alphaOf(veil)]
      if (top) base = base.map((v, i) => Math.round(top[i] * a + v * (1 - a)))
    }
    return `rgb(${base.join(', ')})`
  }
  return fallback
}
