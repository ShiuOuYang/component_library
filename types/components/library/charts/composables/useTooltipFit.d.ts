import { type ObjectDirective } from 'vue';
/**
 * 提示框照實際大小放：掛在提示框的元素上（v-tip），樣式要有 --tip-x、--tip-y（tooltipPlacement 會給）
 *
 * 畫出來之後、瀏覽器顯示之前，量提示框多大、看得到的範圍在哪（視窗、左右捲動的框、會切掉內容的卡片）、
 * 游標在哪，再決定放哪一邊。所以不必估計大小，也不會跑出畫面、被切掉或蓋住正在看的地方。
 * 圖放在左右捲動的框或小卡片裡、裡面放不下時，改成 position: fixed 跳到框外。
 *
 * v-tip.left：先試左邊（右邊有別的標示）
 * v-tip.outside：一整列、整張迷你圖都要讓開，放在它的上方；--tip-x 可以寫 %
 *
 * @example
 * const vTip = useTooltipFit()
 * <div v-if="tip" v-tip :style="tooltipStyle" role="tooltip">
 */
export declare function useTooltipFit(): ObjectDirective<HTMLElement, void, 'left' | 'outside'>;
