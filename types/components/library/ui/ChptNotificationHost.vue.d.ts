/**
 * ChptNotificationHost（CHPT 主題） - useNotification() 的顯示端
 *
 * 在 App 最外層放一次：
 * ```vue
 * <ChptNotificationHost placement="top-right" />
 * ```
 * 倒數由這裡管理：滑鼠停留或焦點在通知裡時暫停，離開後從剩餘時間繼續。
 */
interface ChptNotificationHostProps {
    placement?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
    /** 同時最多顯示幾則（最舊的先收掉） */
    max?: number;
    ariaLabel?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptNotificationHostProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptNotificationHostProps> & Readonly<{}>, {
    max: number;
    ariaLabel: string;
    placement: "top-right" | "top-left" | "bottom-right" | "bottom-left";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
