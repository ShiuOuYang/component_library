import { type LabelSheetLayout, type LabelSheetPreset } from '../shared/labelSheet';
/**
 * ChptLabelSheet（CHPT 主題） - 標籤排版列印
 *
 * 料號標籤、箱貼、資產標籤、樣品標籤用一般印表機印在整張標籤紙上（A4 3 x 8、2 x 7…）。
 * - 依標籤紙規格（mm）排版，畫面上等比例縮小預覽，列印時以實際尺寸輸出（@page 為紙張大小、邊界 0）
 * - 每張標籤的內容由預設插槽決定（可放 ChptBarcode / ChptQRCode），`copies` 每筆印幾份
 * - 用過一部分的標籤紙：點選第一頁的格子改從那一格開始印（`v-model:start-at`）
 * - 印表機有偏移時用 `offset-x` / `offset-y`（mm）校正；`print-outline` 印出格線方便對位
 * - 版面超出紙張時顯示警告
 */
interface ChptLabelSheetProps {
    /** 要印的資料（每筆一張，copies 決定份數） */
    items?: unknown[];
    /** 標籤紙規格：預設名稱或自訂 mm 數值 */
    layout?: LabelSheetLayout | LabelSheetPreset;
    /** 第一頁從第幾格開始（1 起；v-model:start-at） */
    startAt?: number;
    /** 每筆印幾份 */
    copies?: number;
    /** 點選第一頁的格子設定起始格 */
    pickStart?: boolean;
    /** 畫面上顯示每張標籤的外框 */
    outline?: boolean;
    /** 列印時也印出外框（對位測試用） */
    printOutline?: boolean;
    /** 印表機偏移校正（mm，正值往右 / 往下） */
    offsetX?: number;
    offsetY?: number;
    /** 標籤內距（mm） */
    padding?: number;
    /** 顯示上方的摘要與列印鈕 */
    toolbar?: boolean;
    /** 列印時的文件標題（另存 PDF 的檔名） */
    title?: string;
    /** 區塊名稱（報讀用） */
    label?: string;
}
type __VLS_Slots = {
    /** 一張標籤的內容 */
    default(props: {
        item: unknown;
        index: number;
        copy: number;
    }): unknown;
};
/** 列印（以紙張實際尺寸、邊界 0） */
declare function print(): Promise<boolean>;
declare const __VLS_base: import("vue").DefineComponent<ChptLabelSheetProps, {
    print: typeof print;
    pages: import("vue").ComputedRef<import("../core.js").LabelSheetPage<unknown>[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    print: () => any;
    "update:startAt": (value: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptLabelSheetProps> & Readonly<{
    onPrint?: (() => any) | undefined;
    "onUpdate:startAt"?: ((value: number) => any) | undefined;
}>, {
    label: string;
    title: string;
    items: unknown[];
    toolbar: boolean;
    outline: boolean;
    layout: LabelSheetLayout | LabelSheetPreset;
    copies: number;
    padding: number;
    offsetX: number;
    offsetY: number;
    startAt: number;
    pickStart: boolean;
    printOutline: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
