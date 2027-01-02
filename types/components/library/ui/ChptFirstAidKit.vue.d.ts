import { type FirstAidItem, type FirstAidKit, type FirstAidLog, type FirstAidRejectKind } from '../shared/firstAidKit';
type __VLS_Props = {
    /** 急救箱（v-model） */
    modelValue: FirstAidKit;
    /** 檢查與補充紀錄（v-model:logs） */
    logs?: FirstAidLog[];
    /** 幾天內到期算「即將到期」 */
    soonDays?: number;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 調整數量（正數補充、負數取用），儲存前可復原 */
declare function adjust(id: string, n: number): boolean;
/** 換新：補到應備數量並依保存天數重算效期 */
declare function renew(id: string): boolean;
/** 把缺少的補到應備數量，過期且有保存天數的換新 */
declare function fillAll(): void;
declare function reset(): void;
/** 儲存本次檢查 */
declare function save(text?: string): FirstAidLog | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    adjust: typeof adjust;
    renew: typeof renew;
    fillAll: typeof fillAll;
    reset: typeof reset;
    save: typeof save;
    summary: import("vue").ComputedRef<import("../core.js").FirstAidSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    alert: (shopping: {
        item: FirstAidItem;
        qty: number;
    }[]) => any;
    "update:modelValue": (kit: FirstAidKit) => any;
    reject: (kind: FirstAidRejectKind) => any;
    save: (log: FirstAidLog, kit: FirstAidKit) => any;
    "update:logs": (logs: FirstAidLog[]) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onAlert?: ((shopping: {
        item: FirstAidItem;
        qty: number;
    }[]) => any) | undefined;
    "onUpdate:modelValue"?: ((kit: FirstAidKit) => any) | undefined;
    onReject?: ((kind: FirstAidRejectKind) => any) | undefined;
    onSave?: ((log: FirstAidLog, kit: FirstAidKit) => any) | undefined;
    "onUpdate:logs"?: ((logs: FirstAidLog[]) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    recentCount: number;
    soonDays: number;
    logs: FirstAidLog[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
