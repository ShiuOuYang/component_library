import { type MaybeRefOrGetter, type Ref } from 'vue';
/** 目前全螢幕的元素（沒有時 null） */
export declare function getFullscreenElement(): Element | null;
/** 這個瀏覽器能不能讓元素全螢幕 */
export declare function isFullscreenSupported(): boolean;
export interface UseWakeLockReturn {
    /** 瀏覽器支援 Screen Wake Lock（需要 https） */
    isSupported: boolean;
    /** 目前持有（螢幕不會自動關閉） */
    active: Readonly<Ref<boolean>>;
    /** 想要常亮（切回分頁時會自動再要一次） */
    wanted: Readonly<Ref<boolean>>;
    /** 最近一次要求失敗的原因（例如省電模式、權限政策） */
    error: Readonly<Ref<unknown>>;
    /** 要求常亮；成功回傳 true */
    request: () => Promise<boolean>;
    /** 不再需要常亮 */
    release: () => Promise<void>;
}
export declare function useWakeLock(): UseWakeLockReturn;
export interface UseFullscreenOptions {
    /** 全螢幕期間保持螢幕常亮（Screen Wake Lock），預設 false */
    keepAwake?: MaybeRefOrGetter<boolean>;
    /** 行動版瀏覽器的導覽列，預設 'hide' */
    navigationUI?: FullscreenNavigationUI;
}
export interface UseFullscreenReturn {
    isSupported: boolean;
    /** target（或整頁）目前是全螢幕 */
    isFullscreen: Readonly<Ref<boolean>>;
    /** keepAwake 時：螢幕常亮中 */
    awake: Readonly<Ref<boolean>>;
    /** 最近一次進入 / 離開失敗的原因 */
    error: Readonly<Ref<unknown>>;
    /** 進入全螢幕；需要在使用者操作（點擊、按鍵）當下呼叫。成功回傳 true */
    enter: () => Promise<boolean>;
    /** 離開全螢幕 */
    exit: () => Promise<boolean>;
    toggle: () => Promise<boolean>;
}
/**
 * @param target 要全螢幕的元素（ref、getter 或元素）；不給或為 null 時是整頁
 */
export declare function useFullscreen(target?: MaybeRefOrGetter<HTMLElement | null | undefined>, options?: UseFullscreenOptions): UseFullscreenReturn;
