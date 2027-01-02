import { type ComputedRef, type Ref } from 'vue';
/** 圖表最窄畫到多寬：手機上扣掉頁面與卡片的留白，大約剩 220～290 */
export declare const MIN_CHART_WIDTH = 200;
/**
 * 圖表的 autoResize：跟著容器大小，防抖後更新尺寸並通知呼叫端。
 *
 * - autoResize 關閉時直接用 props 的 width / height
 * - 第一個畫面就是容器的大小；容器藏起來時保留原本的大小（見 useContainerSize）
 * - 容器沒有固定高度時，高度就是 props.height，之後改 height 也跟著變
 *
 * 沒有 height prop 的圖表（高度由列數或內容決定）也可以直接把 props 傳進來：
 * height 是可選的，effectiveHeight 的型別跟著 props.height 走（有 height prop 時就是 number）。
 */
export declare function useAutoResize<P extends {
    width: number;
    height?: number;
    autoResize: boolean;
    debounceDelay: number;
}>(containerRef: Readonly<Ref<HTMLElement | null>>, props: P, onResize?: (size: {
    width: number;
    height: number;
}) => void): {
    effectiveWidth: ComputedRef<number>;
    effectiveHeight: ComputedRef<number | P['height']>;
};
