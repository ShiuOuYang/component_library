import type { MusterPerson } from '../../shared/musterRoll';
type __VLS_Props = {
    /** 區域名稱；空字串是沒有登記區域的 */
    area: string;
    people: readonly MusterPerson[];
    disabled: boolean;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    mark: (id: string, status: "safe" | "away") => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onMark?: ((id: string, status: "safe" | "away") => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
