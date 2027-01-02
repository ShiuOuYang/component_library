import type { ScaleReading } from '../shared/useSerialPort';
import { type BatchIngredient, type BatchLine, type BatchMode } from '../shared/batchWeighing';
type __VLS_Props = {
    /** 這一批已秤的原料（v-model）；換下一批時清空 */
    modelValue: BatchLine[];
    /** 配方原料（依順序） */
    ingredients: BatchIngredient[];
    /** 電子秤讀值：parseScaleReading 的結果或數字；null 為沒有讀值 */
    reading?: ScaleReading | number | null;
    /** cumulative 累加（同一容器）、tare 每種各自扣重 */
    mode?: BatchMode;
    /** 秤之前要先掃原料條碼 */
    requireLot?: boolean;
    /** 料號比對；預設條碼以原料的 code 開頭 */
    matchMaterial?: (code: string, ingredient: BatchIngredient) => boolean;
    unit?: string;
    decimals?: number;
    /** 沒有秤的穩定旗標時：要穩定多久（毫秒） */
    stableMs?: number;
    /** 沒有秤的穩定旗標時：容許的變動 */
    stableDelta?: number;
    /** 監聽掃描槍 */
    listen?: boolean;
    /** 顯示手動輸入條碼 */
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
declare function scan(raw: string): boolean;
/** 記錄目前這一種原料；force 為 true 時不檢查穩定（例如手動確認） */
declare function capture(force?: boolean): BatchLine | null;
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    capture: typeof capture;
    reset: typeof reset;
    progress: import("vue").ComputedRef<import("../core.js").BatchProgress>;
    net: import("vue").ComputedRef<number | null>;
    status: import("vue").ComputedRef<import("../core.js").BatchWeightStatus>;
    stable: import("vue").ComputedRef<boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    reset: () => any;
    capture: (line: BatchLine, ingredient: BatchIngredient) => any;
    scan: (code: string, ingredient: BatchIngredient) => any;
    "update:modelValue": (lines: BatchLine[]) => any;
    complete: (lines: BatchLine[]) => any;
    "wrong-material": (code: string, expected: BatchIngredient) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onReset?: (() => any) | undefined;
    onCapture?: ((line: BatchLine, ingredient: BatchIngredient) => any) | undefined;
    onScan?: ((code: string, ingredient: BatchIngredient) => any) | undefined;
    "onUpdate:modelValue"?: ((lines: BatchLine[]) => any) | undefined;
    onComplete?: ((lines: BatchLine[]) => any) | undefined;
    "onWrong-material"?: ((code: string, expected: BatchIngredient) => any) | undefined;
}>, {
    disabled: boolean;
    unit: string;
    mode: BatchMode;
    manual: boolean;
    decimals: number;
    reading: ScaleReading | number | null;
    sound: boolean;
    listen: boolean;
    requireLot: boolean;
    matchMaterial: (code: string, ingredient: BatchIngredient) => boolean;
    stableMs: number;
    stableDelta: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
