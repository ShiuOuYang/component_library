import { type OrderStatus } from '../shared/productionRate';
/**
 * ChptOrderProgress（CHPT 主題） - 工單進度
 *
 * 產線看板、工站頁面上的「這張工單做到哪了、什麼時候做得完」。
 * - 良品 / 目標的大數字與進度條（不良另外一段紅色），良率、剩餘數量
 * - 速率：元件記下數量變化，算最近 `window-minutes` 分鐘的每小時產出（停機時會往下掉）；也可以由 `rate` 直接給
 * - 預計完成時間與剩餘時間；給 `due-at` 時判斷會不會超過交期，給 `plan-rate` 時判斷是否落後
 * - 給 `started-at` 與 `plan-rate` 時，進度條上標出「現在應該做到哪」
 * - 達到目標時報讀並送出 `complete`
 */
type TimeInput = number | string | Date | null;
interface ChptOrderProgressProps {
    /** 目標數量 */
    target: number;
    /** 良品數 */
    good: number;
    /** 不良數 */
    ng?: number;
    /** 標題（工單號） */
    title?: string;
    /** 副標（品名、機台） */
    subtitle?: string;
    /** 單位 */
    unit?: string;
    /** 每小時產出；不給時由數量變化自動計算 */
    rate?: number | null;
    /** 自動計算速率時看最近幾分鐘 */
    windowMinutes?: number;
    /** 計畫速率（每小時）：低於 90% 顯示落後 */
    planRate?: number | null;
    /** 開工時間：與 planRate 一起標出「現在應該做到哪」 */
    startedAt?: TimeInput;
    /** 交期：預計完成超過時顯示「將逾期」 */
    dueAt?: TimeInput;
    /** 顯示不良數與良率 */
    showNg?: boolean;
    size?: 'md' | 'lg';
    /** 達到目標時報讀 */
    announce?: boolean;
    /** 數字的語系格式（千分位）；不給用目前語系 */
    numberLocale?: string;
}
/** 清除速率紀錄（換工單、數量重設時） */
declare function resetRate(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptOrderProgressProps, {
    resetRate: typeof resetRate;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    status: (status: OrderStatus) => any;
    complete: () => any;
}, string, import("vue").PublicProps, Readonly<ChptOrderProgressProps> & Readonly<{
    onStatus?: ((status: OrderStatus) => any) | undefined;
    onComplete?: (() => any) | undefined;
}>, {
    title: string;
    unit: string;
    rate: number | null;
    size: "md" | "lg";
    subtitle: string;
    announce: boolean;
    startedAt: TimeInput;
    ng: number;
    dueAt: TimeInput;
    windowMinutes: number;
    planRate: number | null;
    showNg: boolean;
    numberLocale: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
