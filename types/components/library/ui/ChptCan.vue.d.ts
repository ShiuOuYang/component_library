import { type PermissionRequirement } from '../shared/usePermission';
type __VLS_Props = {
    /** 需要的權限：一個、多個，或自訂判斷函式 */
    permission?: PermissionRequirement;
    /** 多個權限時全部都要有 */
    all?: boolean;
    /** 需要的角色（陣列：有其中一個） */
    role?: string | string[];
    /** 反過來：不符合時才顯示 */
    not?: boolean;
};
type __VLS_Slots = {
    default?: () => unknown;
    fallback?: () => unknown;
};
declare const __VLS_base: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    all: boolean;
    role: string | string[];
    not: boolean;
    permission: PermissionRequirement;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
