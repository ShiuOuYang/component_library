import { type MtbfEvent, type MtbfRejectKind } from '../shared/mtbf';
export interface MtbfAsset {
    id: string;
    name: string;
}
type __VLS_Props = {
    /** 設備清單 */
    assets?: MtbfAsset[];
    /** 故障停機紀錄（v-model） */
    modelValue?: MtbfEvent[];
    /** 預設統計期間（天）：7、30 或 90 */
    days?: number;
    /** 可用率目標 0–1 */
    availabilityTarget?: number;
    /** 常見故障原因快速選擇 */
    causes?: string[];
    /** 登錄人員，寫入紀錄 by */
    operator?: string;
    /** 停機時間更新間隔 ms */
    tick?: number;
    title?: string;
    disabled?: boolean;
};
/** 登錄一台設備故障停機 */
declare function down(asset: string, why: string): MtbfEvent | null;
/** 復機：結束一筆停機 */
declare function up(id: string): MtbfEvent | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    down: typeof down;
    up: typeof up;
    stats: import("vue").ComputedRef<import("../core.js").MtbfStats>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    down: (event: MtbfEvent) => any;
    up: (event: MtbfEvent) => any;
    "update:modelValue": (events: MtbfEvent[]) => any;
    reject: (kind: MtbfRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onDown?: ((event: MtbfEvent) => any) | undefined;
    onUp?: ((event: MtbfEvent) => any) | undefined;
    "onUpdate:modelValue"?: ((events: MtbfEvent[]) => any) | undefined;
    onReject?: ((kind: MtbfRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    days: number;
    causes: string[];
    operator: string;
    modelValue: MtbfEvent[];
    tick: number;
    assets: MtbfAsset[];
    availabilityTarget: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
