import { type ContainerMove, type ContainerMoveKind, type ContainerPartner, type ContainerType } from '../shared/containerLedger';
type __VLS_Props = {
    /** 收發紀錄（v-model） */
    modelValue: ContainerMove[];
    /** 容器種類 */
    types: ContainerType[];
    /** 往來對象 */
    partners: ContainerPartner[];
    /** 目前的往來對象 id（v-model:partner） */
    partner?: string;
    /** 收回可以超過對方手上的結餘 */
    allowOverReturn?: boolean;
    /** 經手人 */
    operator?: string;
    /** 標題 */
    title?: string;
    listen?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 加減某種容器的數量 */
declare function add(code: string, n?: number): number | null;
/** 掃一個容器條碼：數量 +1 */
declare function scan(raw: string): number | null;
/** 確認發出或收回 */
declare function post(): ContainerMove[] | null;
/** 清除這次的數量 */
declare function clear(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    add: typeof add;
    post: typeof post;
    clear: typeof clear;
    kind: import("vue").Ref<ContainerMoveKind, ContainerMoveKind>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (moves: ContainerMove[]) => any;
    post: (moves: ContainerMove[]) => any;
    reject: (kind: "over" | "unknown" | "partner", code: string) => any;
    "update:partner": (partner: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((moves: ContainerMove[]) => any) | undefined;
    onPost?: ((moves: ContainerMove[]) => any) | undefined;
    onReject?: ((kind: "over" | "unknown" | "partner", code: string) => any) | undefined;
    "onUpdate:partner"?: ((partner: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    sound: boolean;
    listen: boolean;
    partner: string;
    allowOverReturn: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
