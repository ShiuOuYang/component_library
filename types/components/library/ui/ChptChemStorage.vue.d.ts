import { type ChemCabinet, type ChemClass, type Chemical, type ChemRejectKind, type ChemStock } from '../shared/chemStorage';
type __VLS_Props = {
    /** 存放紀錄（v-model；取出為負數） */
    modelValue: ChemStock[];
    /** 化學品清單 */
    catalog: Chemical[];
    /** 儲櫃 */
    cabinets: ChemCabinet[];
    /** 不可同櫃的類別組合 */
    incompatible?: [ChemClass, ChemClass][];
    /** 操作人 */
    operator?: string;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
type Mode = 'store' | 'take';
/** 掃化學品條碼 */
declare function scan(code: string): Chemical | null;
/** 確認放入或取出；可由程式帶入櫃子、數量與模式 */
declare function confirm(values?: {
    cabinet?: string;
    qty?: number;
    mode?: Mode;
}): ChemStock | null;
/** 取消目前的化學品 */
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    confirm: typeof confirm;
    cancel: typeof cancel;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    store: (entry: ChemStock) => any;
    "update:modelValue": (stock: ChemStock[]) => any;
    take: (entry: ChemStock) => any;
    reject: (kind: ChemRejectKind, code: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onStore?: ((entry: ChemStock) => any) | undefined;
    "onUpdate:modelValue"?: ((stock: ChemStock[]) => any) | undefined;
    onTake?: ((entry: ChemStock) => any) | undefined;
    onReject?: ((kind: ChemRejectKind, code: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    incompatible: [ChemClass, ChemClass][];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
