/**
 * useMediaQuery / useBreakpoints — 在 script 裡判斷螢幕寬度與使用者偏好
 *
 * 樣式能用 Tailwind 的 `md:` 就用 `md:`；這裡是給「邏輯」用的：窄螢幕換成抽屜、表格改卡片、
 * 圖表少畫幾個刻度、使用者要求減少動態效果時不跑動畫。
 *
 * - 同一個 query 全站共用一個 MediaQueryList（引用計數），元件卸載時自動解除監聽
 * - query 可以是 ref / getter，換 query 會自動重新訂閱
 * - SSR / 沒有 matchMedia 的環境：回傳 ssrValue（預設 false）；給 ssrWidth 時依寬度判斷 min-width / max-width
 *
 * 用法：
 * ```ts
 * const reduced = usePrefersReducedMotion()
 * const bp = useBreakpoints()           // Tailwind 預設斷點
 * const isMobile = bp.smaller('md')     // < 768px
 * bp.current.value                      // '' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
 * ```
 */
import { type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue';
export interface UseMediaQueryOptions {
    /** SSR / 沒有 matchMedia 時的值（預設 false） */
    ssrValue?: boolean;
    /** SSR 時假設的視窗寬度：給了就用它判斷 min-width / max-width 的 query */
    ssrWidth?: number;
}
/** 依假設寬度判斷只含 min-width / max-width（px）的 query；判斷不了回傳 undefined */
export declare function evaluateWidthQuery(query: string, width: number): boolean | undefined;
/** 目前有幾個 query 在監聽（測試用） */
export declare function activeMediaQueryCount(): number;
/** 媒體查詢是否成立；query 可以是字串、ref 或 getter */
export declare function useMediaQuery(query: MaybeRefOrGetter<string>, options?: UseMediaQueryOptions): Readonly<Ref<boolean>>;
/** 使用者在系統設定「減少動態效果」 */
export declare function usePrefersReducedMotion(options?: UseMediaQueryOptions): Readonly<Ref<boolean>>;
/** 作業系統偏好深色（不是組件庫目前的主題；主題請用 useDarkMode） */
export declare function usePrefersDark(options?: UseMediaQueryOptions): Readonly<Ref<boolean>>;
/** Tailwind 預設斷點（px，min-width） */
export declare const TAILWIND_BREAKPOINTS: {
    readonly sm: 640;
    readonly md: 768;
    readonly lg: 1024;
    readonly xl: 1280;
    readonly '2xl': 1536;
};
export type BreakpointMap = Record<string, number>;
export type UseBreakpointsReturn<K extends string> = {
    /** 寬度 ≥ 這個斷點（同 Tailwind 的 `md:`） */
    greater: (name: K) => ComputedRef<boolean>;
    /** 寬度 < 這個斷點 */
    smaller: (name: K) => ComputedRef<boolean>;
    /** a ≤ 寬度 < b */
    between: (a: K, b: K) => ComputedRef<boolean>;
    /** 目前成立的最大斷點名稱；比最小的還窄時是 '' */
    current: ComputedRef<K | ''>;
} & {
    readonly [P in K]: ComputedRef<boolean>;
};
/**
 * 依斷點表回傳一組響應式判斷；語意與 Tailwind 一致：`md` 代表寬度 ≥ 768px。
 * smaller 用 max-width: (斷點 - 0.02)px，避免剛好在斷點上時兩邊都成立。
 */
export declare function useBreakpoints<K extends string = keyof typeof TAILWIND_BREAKPOINTS>(breakpoints?: Record<K, number>, options?: UseMediaQueryOptions): UseBreakpointsReturn<K>;
