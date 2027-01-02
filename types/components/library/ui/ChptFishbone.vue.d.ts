import { type FishCause, type FishboneData } from '../shared/fishbone';
/**
 * ChptFishbone - 魚骨圖（特性要因圖）
 *
 * 品質異常分析（8D 的 D4 根本原因）：右邊魚頭是問題，大骨是分類（預設 5M1E：人、機、料、法、環、測），
 * 原因接在大骨上，最多 3 層。原因可標記已驗證、主要原因、已排除。
 * editable 時可以直接在圖上新增、修改（雙擊或 Enter）、刪除；鍵盤沿著樹移動。v-model 為結構化資料。
 */
export interface ChptFishboneProps {
    /** v-model；沒給時以 5M1E 空白分類開始 */
    modelValue?: FishboneData;
    editable?: boolean;
    /** 外框最大高度（超過時捲動） */
    maxHeight?: number;
    rowHeight?: number;
    /** 第一層原因線的長度 */
    branchWidth?: number;
    /** 魚骨圖名稱（螢幕閱讀器） */
    label?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptFishboneProps, {
    /** 目前的資料 */
    value: () => {
        problem: string;
        categories: {
            id: string;
            label: string;
            causes: {
                id: string;
                text: string;
                verified?: boolean | undefined;
                primary?: boolean | undefined;
                ruledOut?: boolean | undefined;
                note?: string | undefined;
                children?: /*elided*/ any[] | undefined;
            }[];
        }[];
    };
    /** 文字大綱（貼到 8D 報告） */
    outline: () => string;
    addCause: (parentId: string, text: string) => string | null;
    removeCause: (id: string) => void;
    updateCause: (id: string, patch: Partial<Omit<FishCause, "id" | "children">>) => void;
    select: (id: string | null) => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (id: string | null) => any;
    "update:modelValue": (value: FishboneData) => any;
}, string, import("vue").PublicProps, Readonly<ChptFishboneProps> & Readonly<{
    onSelect?: ((id: string | null) => any) | undefined;
    "onUpdate:modelValue"?: ((value: FishboneData) => any) | undefined;
}>, {
    label: string;
    modelValue: FishboneData;
    rowHeight: number;
    maxHeight: number;
    editable: boolean;
    branchWidth: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
