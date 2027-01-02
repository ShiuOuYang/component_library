import { type BackgroundJob, type JobCenter } from '../shared/useBackgroundJobs';
/**
 * ChptJobCenter（CHPT 主題） - 背景作業中心
 *
 * 頁首的按鈕：進行中時外圈顯示整體進度、徽章顯示數量；點開是作業清單。
 * 作業由 useBackgroundJobs().start() 建立（任何元件都可以），這裡只負責顯示與操作。
 *
 * - 每個作業顯示狀態、說明與進度條（進度不確定時是來回移動的一段）
 * - 執行中 / 排隊中可以取消；失敗 / 已取消可以重試；已結束可以移除，標頭有「清除已完成」
 * - 作業完成或失敗時禮貌報讀（面板關著也會報讀）
 * - 按鈕消失後焦點移到同一列或下一列，不會掉回頁面最上方
 * - actions 插槽可以放「下載」「查看」之類的連結（拿得到 job）
 */
interface ChptJobCenterProps {
    /** 作業中心；預設 useBackgroundJobs()（provide 的或全域共用的） */
    center?: JobCenter;
    /** 按鈕的無障礙名稱（預設「背景作業，N 個進行中」） */
    label?: string;
    /** 按鈕圖示（Material Symbols） */
    icon?: string;
    width?: string;
    /** 清單最大高度（超過捲動） */
    maxHeight?: string;
    placement?: 'bottom-end' | 'bottom-start' | 'bottom';
    /** v-model:open */
    open?: boolean;
    /** 作業完成 / 失敗時報讀 */
    announce?: boolean;
}
type __VLS_Slots = {
    /** 每個作業下方的自訂動作（例如完成後的下載連結） */
    actions?: (props: {
        job: BackgroundJob;
    }) => unknown;
    empty?: () => unknown;
};
declare const __VLS_base: import("vue").DefineComponent<ChptJobCenterProps, {
    open: () => void;
    close: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:open": (open: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptJobCenterProps> & Readonly<{
    "onUpdate:open"?: ((open: boolean) => any) | undefined;
}>, {
    label: string;
    open: boolean;
    center: JobCenter;
    width: string;
    icon: string;
    placement: "bottom-end" | "bottom-start" | "bottom";
    maxHeight: string;
    announce: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
