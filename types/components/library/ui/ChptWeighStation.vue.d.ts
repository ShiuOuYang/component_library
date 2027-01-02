import { type SpecLimits, type SpecStatus } from '../shared/spec';
import type { ScaleReading } from '../shared/useSerialPort';
/**
 * ChptWeighStation（CHPT 主題） - 秤重站
 *
 * 秤重包裝、配料、出貨檢重：電子秤的讀值（useSerialPort + parseScaleReading，或任何來源）傳進 `reading`。
 * - 七段顯示器大字顯示重量；穩定 / 晃動中指示（秤有送 ST / US 就用秤的，沒有時看最近 `stable-ms` 內的變動）
 * - 扣重（軟體扣重，`v-model:tare`）；歸零送出 `zero` 事件，由父層把指令寫給電子秤
 * - `spec`（lsl / usl / target）判定過輕 / 合格 / 過重，數字變色
 * - 穩定時按「記錄」（或 `auto-capture` 穩定就自動記錄，拿走物品後才記下一筆），紀錄在 `v-model`
 */
export interface WeighRecord {
    id: string;
    /** 淨重 */
    net: number;
    /** 毛重 */
    gross: number;
    /** 扣重 */
    tare: number;
    unit: string;
    /** 判定（沒有規格時 'none'） */
    status: SpecStatus;
    /** 記錄時間（epoch 毫秒） */
    at: number;
    /** auto 自動、manual 按鈕 */
    source: 'auto' | 'manual';
}
interface ChptWeighStationProps {
    /** 電子秤讀值：parseScaleReading 的結果，或直接給數字；null 表示沒有讀值（過載、斷線） */
    reading?: ScaleReading | number | null;
    /** 已記錄的重量 */
    modelValue?: WeighRecord[];
    /** 扣重（v-model:tare） */
    tare?: number;
    /** 單位；不給用讀值帶的單位 */
    unit?: string;
    /** 小數位數 */
    decimals?: number;
    /** 顯示位數 */
    digits?: number;
    /** 規格：過輕 / 合格 / 過重 */
    spec?: SpecLimits | null;
    /** 淨重大於這個值才算有放東西 */
    minWeight?: number;
    /** 穩定就自動記錄 */
    autoCapture?: boolean;
    /** 沒有秤的穩定旗標時：要穩定多久（毫秒） */
    stableMs?: number;
    /** 沒有秤的穩定旗標時：容許的變動；不給時為最小位數的 2 倍 */
    stableDelta?: number | null;
    /** 不合格也可以記錄 */
    allowNg?: boolean;
    /** 紀錄可刪除 */
    removable?: boolean;
    /** 顯示幾筆紀錄 */
    maxRecords?: number;
    sound?: boolean;
    size?: 'md' | 'lg';
    label?: string;
    disabled?: boolean;
}
/** 扣重：把目前毛重當容器重量 */
declare function tareNow(): void;
declare function clearTare(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptWeighStationProps, {
    capture: () => WeighRecord | null;
    tareNow: typeof tareNow;
    clearTare: typeof clearTare;
    stable: import("vue").ComputedRef<boolean>;
    net: import("vue").ComputedRef<number | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    capture: (record: WeighRecord) => any;
    "update:modelValue": (records: WeighRecord[]) => any;
    reject: (net: number, status: SpecStatus) => any;
    zero: () => any;
    "update:tare": (tare: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptWeighStationProps> & Readonly<{
    onCapture?: ((record: WeighRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: WeighRecord[]) => any) | undefined;
    onReject?: ((net: number, status: SpecStatus) => any) | undefined;
    onZero?: (() => any) | undefined;
    "onUpdate:tare"?: ((tare: number) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    digits: number;
    unit: string;
    size: "md" | "lg";
    modelValue: WeighRecord[];
    decimals: number;
    reading: ScaleReading | number | null;
    sound: boolean;
    spec: SpecLimits | null;
    tare: number;
    stableMs: number;
    stableDelta: number | null;
    removable: boolean;
    minWeight: number;
    autoCapture: boolean;
    allowNg: boolean;
    maxRecords: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
