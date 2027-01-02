import { type MekkoCell, type MekkoInput } from './utils/marimekko';
/**
 * MarimekkoChart —— 馬賽克圖
 *
 * 兩個維度的組成：欄寬是各欄的總量（例如各產線的不良數），欄內高度是各類別的比例（例如不良類型）。
 * 寬的欄是「量大的」，同一種顏色在各欄高低不同就是「組成不同」。
 * mode="residual" 改用 Pearson 殘差上色：紅色 = 比預期多、藍色 = 比預期少，一眼找出特別的組合。
 */
export interface MarimekkoChartProps {
    data: MekkoInput[];
    mode?: 'share' | 'residual';
    sortColumns?: 'input' | 'total';
    sortSegments?: 'input' | 'total';
    /** 最多幾段，其餘併成「其他」 */
    maxSegments?: number;
    /** 標示的段（v-model:selected） */
    selected?: string | null;
    /** 殘差色階的上限（超過的顏色一樣深） */
    residualMax?: number;
    colors?: string[] | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((v: number) => string) | null;
    emptyText?: string;
    /** 選取的欄（v-model:columns；最多兩欄，選兩欄時比較組成） */
    columns?: string[] | null;
    /** 點欄名或按 C 可選取欄 */
    columnSelectable?: boolean;
    /** 殘差模式列出 |殘差| 最大的幾格（0 不顯示） */
    topResiduals?: number;
}
declare const __VLS_export: import("vue").DefineComponent<MarimekkoChartProps, {
    /** 欄、段、各格的值、比例與殘差 */
    result: () => import("./index.js").MekkoData;
    /** 用程式選取欄（最多兩欄，略過不存在的欄） */
    selectColumns: (keys: string[]) => void;
    /** 目前選取的欄（依選取順序） */
    columnSelection: () => import("./index.js").MekkoColumn[];
    /** 選兩欄時的組成比較（b 為後選） */
    columnComparison: () => import("./index.js").MekkoColumnComparison | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (segment: string | null) => any;
    "cell-click": (cell: MekkoCell) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:columns": (columns: string[]) => any;
}, string, import("vue").PublicProps, Readonly<MarimekkoChartProps> & Readonly<{
    "onUpdate:selected"?: ((segment: string | null) => any) | undefined;
    "onCell-click"?: ((cell: MekkoCell) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:columns"?: ((columns: string[]) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    columns: string[] | null;
    width: number;
    height: number;
    mode: "share" | "residual";
    emptyText: string;
    sortColumns: "input" | "total";
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((v: number) => string) | null;
    colors: string[] | null;
    sortSegments: "input" | "total";
    maxSegments: number;
    residualMax: number;
    columnSelectable: boolean;
    topResiduals: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
