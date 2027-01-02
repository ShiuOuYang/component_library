import type { ScaleReading } from '../shared/useSerialPort';
/**
 * ChptCountingScale（CHPT 主題） - 點數秤
 *
 * 螺絲、墊片、小零件用重量算數量：
 * - 先放 `sample-size` 個樣品按「取樣」得到單重（v-model:unit-weight，可存起來下次直接用）
 * - 之後數量 = 淨重 ÷ 單重，大字顯示；有 `target` 時顯示還差幾個 / 多幾個，剛好時提示並送出 `reach`
 * - 單重修正：數量還不多時自動用更多個數重算單重，越點越準（`enhance`）
 * - 樣品太輕（相對秤的刻度）、讀值落在兩個整數中間（可能混料、單重不準）時警示
 * - 扣重（容器）、確認數量（`confirm` 事件帶數量、淨重、單重）
 */
export interface CountingRecord {
    count: number;
    net: number;
    unitWeight: number;
    at: number;
}
interface ChptCountingScaleProps {
    /** 秤的讀值（parseScaleReading 的結果或數字） */
    reading?: ScaleReading | number | null;
    /** 單重（v-model:unit-weight） */
    unitWeight?: number | null;
    /** 扣重（v-model:tare） */
    tare?: number;
    /** 樣品數（v-model:sample-size） */
    sampleSize?: number;
    /** 樣品數選項 */
    sampleSizes?: number[];
    /** 重量單位；預設用讀值的 */
    unit?: string;
    /** 數量單位（顯示用） */
    pieceUnit?: string;
    /** 重量小數位數 */
    decimals?: number;
    /** 秤的最小刻度；預設 10^-decimals（判斷樣品是否太輕） */
    resolution?: number | null;
    /** 目標數量 */
    target?: number | null;
    /** 單重修正 */
    enhance?: boolean;
    /** 讀值離整數超過多少時警示（0–0.5） */
    offsetWarn?: number;
    /** 穩定判斷：多久沒變（毫秒） */
    stableMs?: number;
    /** 穩定判斷：容許變動；預設 2 個刻度 */
    stableDelta?: number | null;
    /** 顯示確認按鈕 */
    confirmable?: boolean;
    /** 數字位數 */
    digits?: number;
    /** 標題 */
    label?: string;
    size?: 'md' | 'lg';
    /** 提示音 */
    sound?: boolean;
    disabled?: boolean;
}
declare function takeSample(pieces?: number): boolean;
declare function tareNow(): void;
declare function clearUnitWeight(): void;
declare function confirm(): CountingRecord | null;
declare const __VLS_export: import("vue").DefineComponent<ChptCountingScaleProps, {
    takeSample: typeof takeSample;
    tareNow: typeof tareNow;
    clearUnitWeight: typeof clearUnitWeight;
    confirm: typeof confirm;
    count: import("vue").ComputedRef<import("../core.js").PieceCount | null>;
    stable: import("vue").ComputedRef<boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    confirm: (record: CountingRecord) => any;
    "update:unitWeight": (value: number | null) => any;
    "update:tare": (value: number) => any;
    "update:sampleSize": (value: number) => any;
    sample: (unitWeight: number, pieces: number) => any;
    reach: (count: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptCountingScaleProps> & Readonly<{
    onConfirm?: ((record: CountingRecord) => any) | undefined;
    "onUpdate:unitWeight"?: ((value: number | null) => any) | undefined;
    "onUpdate:tare"?: ((value: number) => any) | undefined;
    "onUpdate:sampleSize"?: ((value: number) => any) | undefined;
    onSample?: ((unitWeight: number, pieces: number) => any) | undefined;
    onReach?: ((count: number) => any) | undefined;
}>, {
    disabled: boolean;
    target: number | null;
    label: string;
    digits: number;
    unit: string;
    size: "md" | "lg";
    decimals: number;
    reading: ScaleReading | number | null;
    sound: boolean;
    resolution: number | null;
    tare: number;
    stableMs: number;
    stableDelta: number | null;
    sampleSize: number;
    confirmable: boolean;
    unitWeight: number | null;
    sampleSizes: number[];
    pieceUnit: string;
    enhance: boolean;
    offsetWarn: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
