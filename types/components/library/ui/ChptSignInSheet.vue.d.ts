import { type Attendee, type SignInRecord, type SignInRejectKind } from '../shared/signInSheet';
type __VLS_Props = {
    /** 簽到紀錄（v-model） */
    modelValue: SignInRecord[];
    /** 應到名單 */
    roster: Attendee[];
    /** 開始時間（epoch 毫秒） */
    startAt: number;
    /** 寬限分鐘，超過算遲到 */
    graceMinutes?: number;
    /** 名單外的人也可以簽到 */
    allowWalkIn?: boolean;
    /** 名單外的人的姓名；沒給時顯示工號 */
    resolveName?: (id: string) => string | null | undefined;
    /** 可以點未到的人代簽 */
    allowManualSign?: boolean;
    /** 標題 */
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 簽到；manual 為主持人代簽 */
declare function signIn(raw: string, manual?: boolean): SignInRecord | null;
/** 掃一張卡 */
declare function scan(code: string): SignInRecord | null;
/** 取消一人的簽到 */
declare function remove(id: string): SignInRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    signIn: typeof signIn;
    remove: typeof remove;
    status: import("vue").ComputedRef<import("../core.js").SignInStatus>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (records: SignInRecord[]) => any;
    remove: (record: SignInRecord) => any;
    reject: (kind: SignInRejectKind, code: string) => any;
    "sign-in": (record: SignInRecord) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((records: SignInRecord[]) => any) | undefined;
    onRemove?: ((record: SignInRecord) => any) | undefined;
    onReject?: ((kind: SignInRejectKind, code: string) => any) | undefined;
    "onSign-in"?: ((record: SignInRecord) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    graceMinutes: number;
    allowWalkIn: boolean;
    resolveName: (id: string) => string | null | undefined;
    allowManualSign: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
