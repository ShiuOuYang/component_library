/** 還不知道實際大小時的估計值，只用來判斷要不要翻邊 */
const BOX_W = 200
const BOX_H = 90

/**
 * 提示框位置：放在游標（或標記）右下；靠近右緣或下緣時翻到另一側；兩側都放不下時靠容器右側對齊。
 *
 * 這裡還不知道提示框多大，只能先估。畫到畫面上後，v-tip（useTooltipFit）照 --tip-* 與實際大小重新放。
 * @param x, y 相對容器的座標
 * @param width, height 容器大小
 * @param mark 標記的大小（以 x、y 為中心）：提示框會放在它外面。不給就是一個點
 */
export function tooltipPlacement(
  x: number,
  y: number,
  width = Infinity,
  height = Infinity,
  mark?: { w?: number; h?: number }
): Record<string, string | undefined> {
  const flipX = x > width - BOX_W
  const flipY = y > height - BOX_H
  // 🔧 窄容器：右邊放不下、翻到左邊也會超出容器左緣時，改成靠容器內對齊（不跑出畫面）
  const squeezed = flipX && x - 12 < BOX_W
  return {
    left: squeezed ? `${Math.max(0, width - BOX_W)}px` : flipX ? undefined : `${x + 12}px`,
    right: flipX && !squeezed ? `${width - x + 12}px` : undefined,
    top: flipY ? undefined : `${y + 12}px`,
    bottom: flipY ? `${height - y + 12}px` : undefined,
    '--tip-x': `${x}px`,
    '--tip-y': `${y}px`,
    '--tip-w': mark?.w ? `${mark.w}px` : undefined,
    '--tip-h': mark?.h ? `${mark.h}px` : undefined,
  }
}
