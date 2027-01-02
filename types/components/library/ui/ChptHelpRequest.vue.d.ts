/**
 * ChptHelpRequest（CHPT 主題） - 呼叫支援（工站端）
 *
 * 作業員遇到問題按一下：維修、品質、物料、班長。每一類一塊大按鈕，按下後變成呼叫卡：
 * - 等待中顯示已等多久，超過 `escalate-after`（分鐘，可多級）變紅並送出 `escalate`
 * - 後端（或主管端）回應後把呼叫的 status 改成 'acknowledged'、帶上 responder：卡片顯示誰正在前往
 * - 作業員可以取消（還沒人回應時）或按「已處理完成」結束
 * - `v-model` 是進行中的呼叫清單（可由後端推送更新），結束 / 取消的呼叫會從清單移除並送出事件
 * - `confirm`：要按兩下才送出，避免誤觸
 */
export type HelpTone = 'danger' | 'warning' | 'info' | 'accent' | 'success';
export interface HelpCategory {
    value: string;
    label: string;
    /** Material Symbols 圖示名稱 */
    icon?: string;
    tone?: HelpTone;
    /** 按鈕上的說明 */
    description?: string;
    disabled?: boolean;
}
export type HelpCallStatus = 'waiting' | 'acknowledged';
export interface HelpCall {
    id: string;
    category: string;
    status: HelpCallStatus;
    /** 呼叫時間（epoch 毫秒） */
    createdAt: number;
    /** 回應時間 */
    acknowledgedAt?: number | null;
    /** 回應的人 */
    responder?: string;
    /** 工站 */
    station?: string;
}
export interface HelpCallResult extends HelpCall {
    /** 結束時間 */
    closedAt: number;
    /** 從呼叫到回應（毫秒）；沒有回應時 null */
    responseMs: number | null;
    /** 從呼叫到結束（毫秒） */
    totalMs: number;
}
interface ChptHelpRequestProps {
    /** 可以呼叫的類別 */
    categories: HelpCategory[];
    /** 進行中的呼叫 */
    modelValue?: HelpCall[];
    /** 標題；不給用「呼叫支援」 */
    title?: string;
    /** 工站（顯示在標題旁，並帶進呼叫） */
    station?: string;
    /** 等待多久升級（分鐘），每個數字一級 */
    escalateAfter?: number[];
    /** 要按兩下才送出 */
    confirm?: boolean;
    /** 還沒回應時可以取消 */
    allowCancel?: boolean;
    /** 顯示「已處理完成」 */
    allowResolve?: boolean;
    /** 呼叫與升級時發出聲音 */
    sound?: boolean;
    size?: 'md' | 'lg';
    /** 按鈕最小寬度（px） */
    tileWidth?: number;
    disabled?: boolean;
}
/** 送出呼叫（同一類已在呼叫中時回傳那一筆） */
declare function call(category: string): HelpCall | null;
/** 標記回應（給沒有後端的單機情境或示範；有後端時直接更新 v-model 即可） */
declare function acknowledge(id: string, responder?: string): void;
declare const __VLS_export: import("vue").DefineComponent<ChptHelpRequestProps, {
    call: typeof call;
    acknowledge: typeof acknowledge;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    cancel: (call: HelpCallResult) => any;
    call: (call: HelpCall) => any;
    "update:modelValue": (calls: HelpCall[]) => any;
    resolve: (call: HelpCallResult) => any;
    escalate: (call: HelpCall, level: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptHelpRequestProps> & Readonly<{
    onCancel?: ((call: HelpCallResult) => any) | undefined;
    onCall?: ((call: HelpCall) => any) | undefined;
    "onUpdate:modelValue"?: ((calls: HelpCall[]) => any) | undefined;
    onResolve?: ((call: HelpCallResult) => any) | undefined;
    onEscalate?: ((call: HelpCall, level: number) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    confirm: boolean;
    size: "md" | "lg";
    modelValue: HelpCall[];
    sound: boolean;
    station: string;
    tileWidth: number;
    escalateAfter: number[];
    allowCancel: boolean;
    allowResolve: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
