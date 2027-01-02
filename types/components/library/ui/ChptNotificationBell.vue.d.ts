import type { TimeInput } from '../shared/relativeTime';
/**
 * ChptNotificationBell（CHPT 主題） - 通知中心
 *
 * 頁首的鈴鐺：徽章顯示未讀數，點開是通知清單（全部 / 未讀）。
 * 元件不保存已讀狀態：標示已讀時送 read / read-all，由父層更新 items（通常同時呼叫 API）。
 *
 * - 點通知送 select（未讀的同時送 read）；每則未讀有「標示為已讀」，標頭有「全部標示為已讀」
 * - 鈴鐺的名稱含未讀數（「通知，3 則未讀」），徽章本身對報讀器隱藏
 * - 新通知進來時禮貌報讀（「新通知：…」或「3 則新通知」）；載入時的既有通知不報讀
 * - 標示已讀後按鈕消失，焦點移到同一則（或下一則）通知，不會掉回頁面最上方
 */
export interface NotificationBellItem {
    id: string | number;
    title: string;
    body?: string;
    /** 時間（Date、毫秒或 ISO 字串），顯示成相對時間 */
    time?: TimeInput;
    read?: boolean;
    /** 語氣：決定圖示與顏色 */
    tone?: 'info' | 'success' | 'warning' | 'danger';
    /** 自訂圖示（Material Symbols） */
    icon?: string;
}
interface ChptNotificationBellProps {
    items: NotificationBellItem[];
    /** 鈴鐺的無障礙名稱（預設「通知，N 則未讀」） */
    label?: string;
    /** 徽章上限，超過顯示「99+」 */
    max?: number;
    /** 面板寬度 */
    width?: string;
    /** 清單最大高度（超過捲動） */
    maxHeight?: string;
    placement?: 'bottom-end' | 'bottom-start' | 'bottom';
    /** v-model:open */
    open?: boolean;
    /** v-model:tab */
    tab?: 'all' | 'unread';
    /** 點未讀通知時同時送 read */
    markReadOnSelect?: boolean;
    /** 新通知進來時報讀 */
    announce?: boolean;
    /** 相對時間的「現在」（測試或伺服器時間校正用） */
    now?: TimeInput | null;
}
declare function close(): void;
declare var __VLS_28: {
    item: NotificationBellItem;
}, __VLS_41: {
    tab: "all" | "unread";
}, __VLS_43: {
    close: typeof close;
};
type __VLS_Slots = {} & {
    item?: (props: typeof __VLS_28) => any;
} & {
    empty?: (props: typeof __VLS_41) => any;
} & {
    footer?: (props: typeof __VLS_43) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptNotificationBellProps, {
    open: () => void;
    close: typeof close;
    unreadCount: import("vue").ComputedRef<number>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (item: NotificationBellItem) => any;
    read: (ids: (string | number)[]) => any;
    "update:open": (open: boolean) => any;
    "read-all": (ids: (string | number)[]) => any;
    "update:tab": (tab: "all" | "unread") => any;
}, string, import("vue").PublicProps, Readonly<ChptNotificationBellProps> & Readonly<{
    onSelect?: ((item: NotificationBellItem) => any) | undefined;
    onRead?: ((ids: (string | number)[]) => any) | undefined;
    "onUpdate:open"?: ((open: boolean) => any) | undefined;
    "onRead-all"?: ((ids: (string | number)[]) => any) | undefined;
    "onUpdate:tab"?: ((tab: "all" | "unread") => any) | undefined;
}>, {
    tab: "all" | "unread";
    label: string;
    max: number;
    open: boolean;
    width: string;
    now: TimeInput | null;
    placement: "bottom-end" | "bottom-start" | "bottom";
    maxHeight: string;
    announce: boolean;
    markReadOnSelect: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
