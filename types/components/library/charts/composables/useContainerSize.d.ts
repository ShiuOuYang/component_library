import { type Ref } from 'vue';
export interface ContainerSize {
    width: number;
    height: number;
}
export interface ContainerSizeOptions {
    /** 要不要跟著容器；改變時馬上開始或停止 */
    enabled: () => boolean;
    /** 拖動視窗時，停下來多久才更新（毫秒） */
    delay: () => number;
    /** 量到內容區的大小（可能有小數）。掛載時在圖表畫之前就會呼叫一次 */
    onMeasure: (size: ContainerSize) => void;
    /** 容器大小改變、已經更新完（掛載後也會有一次）：用來發 chart-resize */
    onResize?: (size: ContainerSize) => void;
}
/**
 * 量容器的大小，之後跟著它變
 *
 * - 掛載時馬上量一次：第一個畫面就是容器的大小，不會先看到預設大小（800）再縮回來
 * - 之後的改變由 ResizeObserver 通知，防抖後才更新；正在圖上拖曳時等放開（見 dragHold）
 * - 藏起來（切到別的分頁）時寬度是 0：不理它，切回來時圖還在，不用重畫
 * - 容器被換掉（載入中、沒有資料時顯示別的）或 enabled 改變：重新監看
 *
 * @returns measure：馬上再量一次，不必等容器通知
 */
export declare function useContainerSize(target: Readonly<Ref<HTMLElement | null>>, { enabled, delay, onMeasure, onResize }: ContainerSizeOptions): {
    measure: () => void;
};
