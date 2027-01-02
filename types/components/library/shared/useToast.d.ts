/**
 * useToast（CHPT 主題） - 全域輕提示 composable
 *
 * 在 <script setup> 中呼叫 useToast() 取得 success/info/warning/danger 方法，
 * 即可在任何頁面觸發頂部的浮動提示。需在全域掛載 <ChptToast />。
 *
 * 用法：
 * ```ts
 * import { useToast } from '@/components/library/shared/useToast'
 * import { ChptToast } from '@/components/library'
 *
 * const toast = useToast()
 * toast.success('儲存成功')
 * toast.error('發生錯誤')
 * ```
 */
export interface ChptToastItem {
    id: number;
    type: 'success' | 'info' | 'warning' | 'danger';
    content: string;
}
declare function show(type: ChptToastItem['type'], content: string, duration?: number): void;
declare function remove(id: number): void;
declare function success(content: string, duration?: number): void;
declare function info(content: string, duration?: number): void;
declare function warning(content: string, duration?: number): void;
declare function error(content: string, duration?: number): void;
/** 每次拿到的都是同一個物件，測試可以直接換掉其中一個：vi.spyOn(useToast(), 'success') */
export declare function useToast(): {
    toasts: import("vue").Reactive<ChptToastItem[]>;
    show: typeof show;
    remove: typeof remove;
    success: typeof success;
    info: typeof info;
    warning: typeof warning;
    error: typeof error;
};
export {};
