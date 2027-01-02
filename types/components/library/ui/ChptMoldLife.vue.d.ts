import { type Mold, type MoldRejectKind } from '../shared/moldLife';
type __VLS_Props = {
    /** 模具清單與打數（v-model） */
    modelValue: Mold[];
    /** 目前上機的模具代碼（v-model:mounted） */
    mounted?: string;
    /** 提早提醒的比例 */
    warn?: number;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 上機（換模時原本的模具自動下機） */
declare function mount(id: string): Mold | null;
/** 下機 */
declare function unmount(): Mold | null;
/** 上機中的模具加打數 */
declare function count(n?: number): Mold | null;
/** 完成保養 */
declare function completePm(id: string): Mold | null;
/** 掃描模具代碼：上機 */
declare function scan(raw: string): Mold | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    mount: typeof mount;
    unmount: typeof unmount;
    count: typeof count;
    completePm: typeof completePm;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    shots: (mold: Mold, n: number) => any;
    "update:modelValue": (molds: Mold[]) => any;
    reject: (kind: MoldRejectKind, code: string) => any;
    "update:mounted": (id: string) => any;
    mount: (mold: Mold) => any;
    unmount: (mold: Mold) => any;
    "pm-due": (mold: Mold) => any;
    "end-of-life": (mold: Mold) => any;
    pm: (mold: Mold) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onShots?: ((mold: Mold, n: number) => any) | undefined;
    "onUpdate:modelValue"?: ((molds: Mold[]) => any) | undefined;
    onReject?: ((kind: MoldRejectKind, code: string) => any) | undefined;
    "onUpdate:mounted"?: ((id: string) => any) | undefined;
    onMount?: ((mold: Mold) => any) | undefined;
    onUnmount?: ((mold: Mold) => any) | undefined;
    "onPm-due"?: ((mold: Mold) => any) | undefined;
    "onEnd-of-life"?: ((mold: Mold) => any) | undefined;
    onPm?: ((mold: Mold) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    mounted: string;
    manual: boolean;
    warn: number;
    sound: boolean;
    listen: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
