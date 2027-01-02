import { type FifoLot, type FifoResult, type FifoRule } from '../shared/fifo';
/**
 * ChptFifoCheck（CHPT 主題） - 先進先出檢查
 *
 * 發料、上料、出貨時掃描批號，檢查是不是該先用的那一批：
 * - `rule="fifo"` 依入庫日期、`"fefo"` 依有效期限（先到期先出）；`tolerance-days` 天內算同一梯
 * - 上方顯示建議先用的批與儲位，下方列出可用批的順序
 * - 掃到較新的批：警示並列出應先用的批；`allow-override` 時填原因可強制使用（送出 `override`，留下紀錄）
 * - 過期、品質凍結、沒有數量、不在清單的批直接擋下
 * - 整頁監聽掃描槍（`listen`），也可以手動輸入（`manual`）
 */
interface ChptFifoCheckProps {
    /** 這個料號的庫存批 */
    lots: FifoLot[];
    /** fifo 依日期、fefo 依有效期限 */
    rule?: FifoRule;
    /** 和最早那批相差幾天內都算同一梯 */
    toleranceDays?: number;
    /** 跳批時可以填原因強制使用 */
    allowOverride?: boolean;
    /** 強制使用的原因選項；空陣列為自由輸入 */
    overrideReasons?: string[];
    /** 顯示可用批的順序 */
    showQueue?: boolean;
    /** 順序最多顯示幾批 */
    maxQueue?: number;
    /** 整頁監聽掃描槍 */
    listen?: boolean;
    /** 顯示手動輸入 */
    manual?: boolean;
    /** 提示音 */
    sound?: boolean;
    disabled?: boolean;
}
/** 檢查一個批號（掃描、手動或程式呼叫） */
declare function check(code: string): FifoResult | null;
/** 清掉結果 */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptFifoCheckProps, {
    check: typeof check;
    reset: typeof reset;
    queue: import("vue").ComputedRef<FifoLot[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    skip: (lot: FifoLot, result: FifoResult) => any;
    accept: (lot: FifoLot, result: FifoResult) => any;
    reject: (code: string, result: FifoResult) => any;
    override: (lot: FifoLot, reason: string, result: FifoResult) => any;
}, string, import("vue").PublicProps, Readonly<ChptFifoCheckProps> & Readonly<{
    onSkip?: ((lot: FifoLot, result: FifoResult) => any) | undefined;
    onAccept?: ((lot: FifoLot, result: FifoResult) => any) | undefined;
    onReject?: ((code: string, result: FifoResult) => any) | undefined;
    onOverride?: ((lot: FifoLot, reason: string, result: FifoResult) => any) | undefined;
}>, {
    disabled: boolean;
    manual: boolean;
    rule: FifoRule;
    sound: boolean;
    listen: boolean;
    allowOverride: boolean;
    toleranceDays: number;
    overrideReasons: string[];
    showQueue: boolean;
    maxQueue: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
