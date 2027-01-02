import { type Ref } from 'vue';
import type { XDomain } from '../types/chart.types';
/**
 * 多張 DualAxisComboChart 同步：縮放、十字線、高亮
 *
 * 同一個時間軸的好幾張圖（溫度、壓力、良率…）上下排在一起時，
 * 在任一張縮放（框選、滾輪、拖曳軸），其他張跟著縮到同一段；滑鼠移到任一張，
 * 每一張都在同一個 X 畫十字線；滑到某個點，其他張的同一筆資料（同一個 key）一起標出來。
 *
 * ```vue
 * const sync = useChartSync({ zoom: true, crosshair: true, highlight: true })
 *
 * <DualAxisComboChart v-bind="sync.bind()" :layers="tempLayers" x-scale-type="time" />
 * <DualAxisComboChart v-bind="sync.bind()" :layers="pressureLayers" x-scale-type="time" />
 * ```
 *
 * bind() 回傳要套到圖表上的 props 與事件（xDomain、crosshair、crosshairValue、highlightKey 與對應的監聽）。
 * 在模板裡呼叫，才會跟著同步狀態更新。你自己另外綁的同名事件照樣會觸發（Vue 會合併監聽）。
 *
 * 整組的「重設縮放」：各圖自己的重設鈕會收起來，請放一個按鈕呼叫 sync.reset()（sync.xDomain.value 不是 null 時顯示）。
 *
 * ⚠️ 上下對齊：每張圖的左右 margin 要一樣，X 軸才會對齊（Y 軸刻度寬度不同時特別明顯）。
 */
export interface ChartSyncOptions {
    /** 同步 X 軸縮放（框選、滾輪、拖曳 X 軸、重設） */
    zoom?: boolean;
    /** 同步十字線 */
    crosshair?: boolean;
    /** 同步高亮：滑到一個點時，其他圖標出同一個 key 的資料 */
    highlight?: boolean;
    /** 一開始的 X 範圍（null 為全覽） */
    xDomain?: XDomain | null;
}
export type CrosshairValue = number | string | Date;
export interface ChartSync {
    /** 目前同步的 X 範圍（null 為全覽）；可以自己改，例如外部的時間區間選擇器 */
    xDomain: Ref<XDomain | null>;
    /** 目前十字線的 X 值 */
    crosshairValue: Ref<CrosshairValue | null>;
    /** 目前高亮的資料鍵 */
    highlightKey: Ref<string | null>;
    /** 要套到每張圖上的 props 與事件：v-bind="sync.bind()" */
    bind: () => Record<string, any>;
    /** 回到全覽並清掉十字線與高亮 */
    reset: () => void;
}
export declare function useChartSync(options?: ChartSyncOptions): ChartSync;
