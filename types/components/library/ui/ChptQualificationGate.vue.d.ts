import { type OperatorSkills, type QualificationRequirement, type QualificationResult } from '../shared/qualification';
export interface ChptQualificationGateProps {
    /** 目前作業員（例如 useOperator 的 operator）；null 時顯示請刷卡 */
    operator?: {
        id: string;
        name: string;
    } | null;
    /** 作業員的技能：技能代碼 → { level, expiresAt? } 或直接寫等級 */
    skills?: OperatorSkills;
    /** 工站要求 */
    requirements: QualificationRequirement[];
    /** 工站名稱 */
    station?: string;
    /** 幾天內到期提醒（預設 30） */
    warnDays?: number;
    /** 要求沒寫等級時要幾級（預設 3） */
    defaultLevel?: number;
    /** 等級最高幾級（顯示用，預設 4） */
    maxLevel?: number;
    /** 現在時間（測試或回放用）；null 用系統時間 */
    now?: number | Date | null;
    /** 顯示「開始作業」按鈕 */
    confirmable?: boolean;
    /** 不合格時顯示「主管放行」按鈕（送出 override，由你接 ChptAuthorize） */
    allowOverride?: boolean;
    sound?: boolean;
    disabled?: boolean;
}
declare function confirm(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptQualificationGateProps, {
    result: import("vue").ComputedRef<QualificationResult>;
    confirm: typeof confirm;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (result: QualificationResult) => any;
    confirm: (result: QualificationResult) => any;
    override: (result: QualificationResult) => any;
}, string, import("vue").PublicProps, Readonly<ChptQualificationGateProps> & Readonly<{
    onChange?: ((result: QualificationResult) => any) | undefined;
    onConfirm?: ((result: QualificationResult) => any) | undefined;
    onOverride?: ((result: QualificationResult) => any) | undefined;
}>, {
    disabled: boolean;
    operator: {
        id: string;
        name: string;
    } | null;
    now: number | Date | null;
    sound: boolean;
    station: string;
    warnDays: number;
    skills: OperatorSkills;
    defaultLevel: number;
    maxLevel: number;
    confirmable: boolean;
    allowOverride: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
