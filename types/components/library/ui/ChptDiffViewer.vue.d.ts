import { type DiffRow, type ParamValue, type ToleranceMap } from '../shared/paramDiff';
/**
 * ChptDiffViewer（CHPT 主題） - 參數比對
 *
 * 用途：比對兩組巢狀參數 —— 配方 A / B、機台設定修改前後、兩條線同一台機的參數。
 *   - 巢狀物件、陣列攤平比對；狀態：變更、新增（右邊才有）、刪除（左邊才有）、容許內（數值差在容許範圍）、相同
 *   - 數值顯示差值與百分比；tolerance / tolerances 設定容許差（`oven.zones[*].temp: 2`）
 *   - 樹狀顯示，群組摺疊時也標出底下有幾處不同；預設只顯示差異
 *   - 上方各狀態數量也是篩選；搜尋比對路徑、顯示名稱與值
 */
interface ChptDiffViewerProps {
    /** 左邊（基準）的參數 */
    left: ParamValue;
    /** 右邊（比對）的參數 */
    right: ParamValue;
    leftLabel?: string;
    rightLabel?: string;
    /** 數值的容許差（絕對值）；差在範圍內算「容許內」 */
    tolerance?: number;
    /** 依路徑指定容許差：`{ 'oven.zones[*].temp': 2, 'speed.*': 0.5 }` */
    tolerances?: ToleranceMap;
    /** 依路徑指定單位（同樣可用 *） */
    units?: Record<string, string>;
    /** 路徑的顯示名稱（完整路徑 → 名稱） */
    labels?: Record<string, string>;
    /** v-model:only-diff：只顯示有差異的（變更、新增、刪除、容許內） */
    onlyDiff?: boolean;
    searchable?: boolean;
    /** 最大高度（px），超過時捲動；0 為不限 */
    maxHeight?: number;
    /** 預設展開幾層（Infinity 全部展開） */
    defaultExpandDepth?: number;
    label?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptDiffViewerProps, {
    expandAll: () => void;
    collapseAll: () => void;
    /** 比對結果（全部的列，含相同） */
    rows: import("vue").ComputedRef<DiffRow[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:onlyDiff": (value: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptDiffViewerProps> & Readonly<{
    "onUpdate:onlyDiff"?: ((value: boolean) => any) | undefined;
}>, {
    label: string;
    tolerance: number;
    labels: Record<string, string>;
    searchable: boolean;
    maxHeight: number;
    defaultExpandDepth: number;
    leftLabel: string;
    rightLabel: string;
    tolerances: ToleranceMap;
    units: Record<string, string>;
    onlyDiff: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
