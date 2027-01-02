import { type RouteBlockKind, type RouteCheck, type RoutePass, type RouteResult, type RouteStation } from '../shared/routeInterlock';
type __VLS_Props = {
    /** 過站紀錄（v-model；要包含掃描序號的歷史） */
    modelValue: RoutePass[];
    /** 途程：工站依序 */
    route: RouteStation[];
    /** 目前這一站的 id */
    station: string;
    /** 'ask'：檢查通過後選良品或不良；'pass'：掃描通過直接記良品 */
    resultMode?: 'ask' | 'pass';
    /** 允許同一站重複過站 */
    allowRepeat?: boolean;
    /** 統計起點（epoch ms，例如班別開始） */
    since?: number | null;
    /** 記錄的人 */
    operator?: string;
    /** 顯示本站最近紀錄 */
    showRecent?: boolean;
    /** 最近紀錄最多幾筆 */
    recentMax?: number;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
type Phase = 'idle' | 'result' | 'blocked' | 'recorded';
/** 掃描序號並檢查 */
declare function scan(raw: string): RouteCheck | null;
/** 記錄本站結果（檢查通過後） */
declare function record(result: RouteResult): RoutePass | null;
/** 取消這次掃描 */
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    record: typeof record;
    cancel: typeof cancel;
    serial: import("vue").Ref<string, string>;
    check: import("vue").ShallowRef<RouteCheck | null, RouteCheck | null>;
    phase: import("vue").Ref<Phase, Phase>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    record: (pass: RoutePass) => any;
    "update:modelValue": (passes: RoutePass[]) => any;
    block: (kind: RouteBlockKind, serial: string, check: RouteCheck) => any;
    check: (serial: string, check: RouteCheck) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRecord?: ((pass: RoutePass) => any) | undefined;
    "onUpdate:modelValue"?: ((passes: RoutePass[]) => any) | undefined;
    onBlock?: ((kind: RouteBlockKind, serial: string, check: RouteCheck) => any) | undefined;
    onCheck?: ((serial: string, check: RouteCheck) => any) | undefined;
}>, {
    disabled: boolean;
    operator: string;
    manual: boolean;
    recentMax: number;
    sound: boolean;
    since: number | null;
    listen: boolean;
    showRecent: boolean;
    resultMode: "ask" | "pass";
    allowRepeat: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
