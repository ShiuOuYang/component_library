/**
 * ChptIdleTimeout（CHPT 主題） - 閒置自動登出提醒
 *
 * 使用者閒置太久時先跳出倒數對話框「系統將在 60 秒後自動登出」，按「繼續使用」延長；
 * 倒數到 0 送 timeout，由父層登出。放在 App 最外層一次即可。
 *
 * - 跨分頁同步（useIdle）：任何一個分頁有操作，其他分頁都不會登出；
 *   在某個分頁按了「繼續使用」，其他分頁的對話框也會一起關掉
 * - 對話框開著時，滑鼠晃過去不會自動延長（要明確按「繼續使用」或 Esc），避免人不在時被桌面上的動靜延長
 * - 無障礙（WCAG 2.2.1 計時可調整）：role="alertdialog"、焦點在「繼續使用」、Esc 等於繼續使用；
 *   倒數不每秒報讀，只在剩 30 秒、10 秒與登出時插話
 * - 倒數到 0 或按「立即登出」後停止偵測，父層登出後若留在同頁，呼叫 reset() 重新開始
 */
interface ChptIdleTimeoutProps {
    /** 閒置多久自動登出（毫秒，預設 15 分鐘） */
    timeout?: number;
    /** 登出前多久跳出提醒（毫秒，預設 60 秒；WCAG 2.2.1 要求至少 20 秒） */
    warning?: number;
    /** 跨分頁同步的名稱；false 不同步 */
    sync?: string | false;
    /** 停用（例如尚未登入） */
    disabled?: boolean;
    /** 標題（預設取語系） */
    title?: string;
    /** 「繼續使用」按鈕文字 */
    continueText?: string;
    /** 「立即登出」按鈕文字 */
    logoutText?: string;
}
/** 重新開始偵測（登出後留在同頁、或重新登入時） */
declare function reset(): void;
declare var __VLS_19: {
    remaining: number;
    time: string;
};
type __VLS_Slots = {} & {
    message?: (props: typeof __VLS_19) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptIdleTimeoutProps, {
    reset: typeof reset;
    remaining: import("vue").ComputedRef<number>;
    open: import("vue").Ref<boolean, boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    warn: () => any;
    timeout: (reason: "manual" | "idle") => any;
    continue: () => any;
}, string, import("vue").PublicProps, Readonly<ChptIdleTimeoutProps> & Readonly<{
    onWarn?: (() => any) | undefined;
    onTimeout?: ((reason: "manual" | "idle") => any) | undefined;
    onContinue?: (() => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    warning: number;
    sync: string | false;
    timeout: number;
    continueText: string;
    logoutText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
