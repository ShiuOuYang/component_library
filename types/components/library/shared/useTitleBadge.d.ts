import { type MaybeRefOrGetter, type Ref } from 'vue';
/**
 * useTitleBadge — 分頁標題與網站圖示上的未讀數
 *
 * 系統開在背景分頁時，使用者看不到右上角的通知鈴：
 * - 標題前面加上數字「(3) 工單管理｜MES」，超過 max 顯示「99+」；0 時拿掉
 * - favicon：在網站圖示右上角畫紅點（可帶數字）；0 時還原
 * - attention：分頁在背景而且有未讀時，標題每隔一段時間和這段文字交替（「⚠ 新警報」），切回分頁就停
 *
 * 其他程式（路由、ChptPageHeader 的 document-title）改了標題時會自動接上前綴；結束時還原成「目前的」標題（不含前綴）。
 */
export interface TitleBadgeFaviconOptions {
    /** 紅點顏色，預設 '#dc2626' */
    color?: string;
    /** 點上顯示數字（大於 9 顯示「9+」），預設 false */
    showCount?: boolean;
}
export interface UseTitleBadgeOptions {
    /** 超過時顯示「max+」，預設 99 */
    max?: number;
    /** 標題前綴，預設 `(${label}) `；label 已套用 max */
    prefix?: (label: string, count: number) => string;
    /** 在 favicon 上畫紅點；預設 false */
    favicon?: boolean | TitleBadgeFaviconOptions;
    /** 分頁在背景且有未讀時，標題與這段文字交替 */
    attention?: MaybeRefOrGetter<string | undefined>;
    /** 交替間隔（ms），預設 1500 */
    attentionInterval?: number;
}
export interface UseTitleBadgeReturn {
    /** 不含前綴的標題（其他程式改標題時會跟著更新） */
    baseTitle: Readonly<Ref<string>>;
    /** 目前套用的標題 */
    title: Readonly<Ref<string>>;
    /** 停止並還原標題與 favicon */
    stop: () => void;
}
/** 數字 → 顯示文字：0 → ''、120 → '99+' */
export declare function badgeLabel(count: number, max?: number): string;
/** 把原本的圖示畫上紅點；畫不出來（跨網域、沒有 canvas）時回傳 null */
export declare function drawFaviconBadge(base: HTMLImageElement | null, label: string, options?: TitleBadgeFaviconOptions): Promise<string | null>;
export declare function useTitleBadge(count: MaybeRefOrGetter<number>, options?: UseTitleBadgeOptions): UseTitleBadgeReturn;
