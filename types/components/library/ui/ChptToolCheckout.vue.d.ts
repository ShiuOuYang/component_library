import type { Operator } from '../shared/useOperator';
import { type ToolItem, type ToolLoan } from '../shared/toolCheckout';
type __VLS_Props = {
    /** 借還紀錄（v-model） */
    modelValue: ToolLoan[];
    /** 工具清單 */
    tools: ToolItem[];
    /** 識別證查人員；回傳 null 為查無此人。沒給時不是工具的條碼就當作工號 */
    lookup?: (badge: string) => Operator | null | undefined | Promise<Operator | null | undefined>;
    /** 預設借用期限（毫秒） */
    loanMs?: number;
    /** 每人最多同時借幾件；0 不限 */
    maxPerPerson?: number;
    /** 標題 */
    title?: string;
    /** 經手人（工具室管理員，記在紀錄裡） */
    operator?: string;
    /** 借用人刷卡後多久沒動作就結束（毫秒）；0 不自動 */
    resetAfter?: number;
    /** 顯示借出中清單 */
    showList?: boolean;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 歸還工具 */
declare function giveBack(toolId: string, condition?: 'ok' | 'damaged'): ToolLoan | null;
/** 掃描：工具條碼 → 借出或歸還；其他條碼 → 借用人識別證 */
declare function scan(raw: string): Promise<void>;
declare function done(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    giveBack: typeof giveBack;
    done: typeof done;
    outstanding: import("vue").ComputedRef<ToolLoan[]>;
    summary: import("vue").ComputedRef<import("../core.js").ToolSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    overdue: (loan: ToolLoan) => any;
    unknown: (code: string) => any;
    "update:modelValue": (loans: ToolLoan[]) => any;
    return: (loan: ToolLoan, tool: ToolItem | null) => any;
    blocked: (reason: "limit", tool: ToolItem, borrower: Operator) => any;
    checkout: (loan: ToolLoan, tool: ToolItem) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onOverdue?: ((loan: ToolLoan) => any) | undefined;
    onUnknown?: ((code: string) => any) | undefined;
    "onUpdate:modelValue"?: ((loans: ToolLoan[]) => any) | undefined;
    onReturn?: ((loan: ToolLoan, tool: ToolItem | null) => any) | undefined;
    onBlocked?: ((reason: "limit", tool: ToolItem, borrower: Operator) => any) | undefined;
    onCheckout?: ((loan: ToolLoan, tool: ToolItem) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    lookup: (badge: string) => Operator | null | undefined | Promise<Operator | null | undefined>;
    sound: boolean;
    resetAfter: number;
    listen: boolean;
    showList: boolean;
    loanMs: number;
    maxPerPerson: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
