/**
 * 提示框位置：放在游標（或標記）右下；靠近右緣或下緣時翻到另一側；兩側都放不下時靠容器右側對齊。
 *
 * 這裡還不知道提示框多大，只能先估。畫到畫面上後，v-tip（useTooltipFit）照 --tip-* 與實際大小重新放。
 * @param x, y 相對容器的座標
 * @param width, height 容器大小
 * @param mark 標記的大小（以 x、y 為中心）：提示框會放在它外面。不給就是一個點
 */
export declare function tooltipPlacement(x: number, y: number, width?: number, height?: number, mark?: {
    w?: number;
    h?: number;
}): Record<string, string | undefined>;
