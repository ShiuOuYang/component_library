import { type LabelField, type LabelVerifyResult } from '../shared/labelVerify';
type __VLS_Props = {
    /** 要比對的欄位 */
    fields: LabelField[];
    /** 掃描槍用來代替 GS1 分隔字元 GS 的字元（例如 '~'） */
    separator?: string;
    /** PASS 後幾毫秒自動清空換下一張；0 不自動 */
    autoReset?: number;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃一個條碼；回傳填入的欄位 */
declare function scan(raw: string): string[];
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    reset: typeof reset;
    result: import("vue").ComputedRef<LabelVerifyResult>;
    values: import("vue").Ref<Record<string, string>, Record<string, string>>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    pass: (values: Record<string, string>, result: LabelVerifyResult) => any;
    fail: (result: LabelVerifyResult, values: Record<string, string>) => any;
    scan: (code: string, keys: string[]) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onPass?: ((values: Record<string, string>, result: LabelVerifyResult) => any) | undefined;
    onFail?: ((result: LabelVerifyResult, values: Record<string, string>) => any) | undefined;
    onScan?: ((code: string, keys: string[]) => any) | undefined;
}>, {
    disabled: boolean;
    manual: boolean;
    separator: string;
    sound: boolean;
    autoReset: number;
    listen: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
