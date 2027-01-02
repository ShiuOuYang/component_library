/**
 * ChptTransfer（CHPT 主題） - 穿梭框
 *
 * 從左邊的清單挑一批項目移到右邊（權限指派、報表欄位、要通知的人員）。
 * v-model 是右邊（已選）的 key 陣列。
 *
 * 做法刻意用原生 checkbox + 按鈕：勾選、全選、搜尋、移動都是一般表單操作，
 * 鍵盤與螢幕閱讀器不需要學新的互動方式。移動後以 live region 報讀「已移動 3 項」。
 *
 * - 全選只作用在「目前看得到（搜尋後）且未停用」的項目
 * - targetOrder="push"：新移過去的排在右邊最後面；預設照資料原本的順序
 */
export interface TransferItem {
    key: string | number;
    label: string;
    description?: string;
    disabled?: boolean;
    [extra: string]: any;
}
type Key = string | number;
interface ChptTransferProps {
    /** v-model：右邊（已選）的 key */
    modelValue?: Key[];
    data?: TransferItem[];
    /** 左右標題 */
    titles?: [string, string];
    /** 移動按鈕文字 */
    buttonTexts?: [string, string];
    /** 顯示搜尋框 */
    filterable?: boolean;
    filterPlaceholder?: string;
    /** 自訂搜尋 */
    filterMethod?: (query: string, item: TransferItem) => boolean;
    /** 右邊的排序：照原本資料順序 / 新加入的放最後 */
    targetOrder?: 'original' | 'push';
    /** 清單高度（CSS 值） */
    listHeight?: string;
    emptyText?: string;
    disabled?: boolean;
    /** 整個元件的名稱（放在 ChptFormItem 外單獨使用時建議設定） */
    ariaLabel?: string;
}
declare var __VLS_7: {
    item: TransferItem;
    side: "target" | "source";
}, __VLS_15: {
    side: "target" | "source";
};
type __VLS_Slots = {} & {
    item?: (props: typeof __VLS_7) => any;
} & {
    footer?: (props: typeof __VLS_15) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptTransferProps, {
    clearChecked: () => void;
    clearQuery: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: Key[], direction: "left" | "right", movedKeys: Key[]) => any;
    "update:modelValue": (value: Key[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptTransferProps> & Readonly<{
    onChange?: ((value: Key[], direction: "left" | "right", movedKeys: Key[]) => any) | undefined;
    "onUpdate:modelValue"?: ((value: Key[]) => any) | undefined;
}>, {
    disabled: boolean;
    data: TransferItem[];
    modelValue: Key[];
    ariaLabel: string;
    filterable: boolean;
    emptyText: string;
    titles: [string, string];
    buttonTexts: [string, string];
    filterPlaceholder: string;
    filterMethod: (query: string, item: TransferItem) => boolean;
    targetOrder: "original" | "push";
    listHeight: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
