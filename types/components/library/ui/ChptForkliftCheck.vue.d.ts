import { type Forklift, type ForkliftAnswer, type ForkliftCheckItem, type ForkliftInspection, type ForkliftRejectKind } from '../shared/forkliftCheck';
type __VLS_Props = {
    /** 點檢紀錄（v-model） */
    modelValue: ForkliftInspection[];
    /** 堆高機清單（v-model:fleet，停用／放行與小時表會更新） */
    fleet: Forklift[];
    /** 點檢項目 */
    items: ForkliftCheckItem[];
    /** 點檢人 */
    operator?: string;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃車號開始點檢 */
declare function scan(raw: string): Forklift | null;
/** 回答一個項目 */
declare function answer(itemId: string, value: ForkliftAnswer): void;
/** 全部項目設為合格 */
declare function allOk(): void;
/** 送出點檢；hours / note 可由程式帶入 */
declare function submit(hours?: number, note?: string): ForkliftInspection | null;
/** 取消目前的點檢 */
declare function cancel(): void;
/** 維修後放行停用中的車 */
declare function release(id: string): Forklift | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    answer: typeof answer;
    allOk: typeof allOk;
    submit: typeof submit;
    cancel: typeof cancel;
    release: typeof release;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    lockout: (forklift: Forklift, inspection: ForkliftInspection) => any;
    "update:modelValue": (log: ForkliftInspection[]) => any;
    release: (forklift: Forklift) => any;
    reject: (kind: ForkliftRejectKind, code: string) => any;
    inspect: (inspection: ForkliftInspection) => any;
    "update:fleet": (fleet: Forklift[]) => any;
    "service-due": (forklift: Forklift, hours: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onLockout?: ((forklift: Forklift, inspection: ForkliftInspection) => any) | undefined;
    "onUpdate:modelValue"?: ((log: ForkliftInspection[]) => any) | undefined;
    onRelease?: ((forklift: Forklift) => any) | undefined;
    onReject?: ((kind: ForkliftRejectKind, code: string) => any) | undefined;
    onInspect?: ((inspection: ForkliftInspection) => any) | undefined;
    "onUpdate:fleet"?: ((fleet: Forklift[]) => any) | undefined;
    "onService-due"?: ((forklift: Forklift, hours: number) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
