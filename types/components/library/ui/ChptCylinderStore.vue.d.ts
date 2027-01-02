import { type CylinderIssue, type CylinderRejectKind, type CylinderStatus, type GasClass, type GasCylinder, type GasType, type GasZone } from '../shared/gasCylinder';
type __VLS_Props = {
    /** 氣瓶清單（v-model） */
    modelValue?: GasCylinder[];
    /** 存放區 */
    zones?: GasZone[];
    /** 可入庫的氣體 */
    gases?: GasType[];
    /** 不可同區存放的類別組合 */
    incompatible?: [GasClass, GasClass][];
    /** 空瓶超過幾天未退要提醒 */
    returnDays?: number;
    title?: string;
    disabled?: boolean;
};
/** 入庫一支滿瓶（預設已固定、已戴保護蓋） */
declare function receive(input: {
    id: string;
    gas: string;
    zone: string;
}): GasCylinder | null;
/** 變更狀態；改成空瓶時記錄時間 */
declare function setStatus(id: string, status: CylinderStatus): GasCylinder | null;
declare function setSecured(id: string, on: boolean): GasCylinder | null;
declare function setCap(id: string, on: boolean): GasCylinder | null;
/** 空瓶退回供應商，從清單移除 */
declare function returnCylinder(id: string): GasCylinder | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    receive: typeof receive;
    setStatus: typeof setStatus;
    setSecured: typeof setSecured;
    setCap: typeof setCap;
    returnCylinder: typeof returnCylinder;
    issues: import("vue").ComputedRef<CylinderIssue[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (cylinder: GasCylinder) => any;
    "update:modelValue": (cylinders: GasCylinder[]) => any;
    return: (cylinder: GasCylinder) => any;
    reject: (kind: CylinderRejectKind) => any;
    receive: (cylinder: GasCylinder) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onChange?: ((cylinder: GasCylinder) => any) | undefined;
    "onUpdate:modelValue"?: ((cylinders: GasCylinder[]) => any) | undefined;
    onReturn?: ((cylinder: GasCylinder) => any) | undefined;
    onReject?: ((kind: CylinderRejectKind) => any) | undefined;
    onReceive?: ((cylinder: GasCylinder) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    modelValue: GasCylinder[];
    zones: GasZone[];
    gases: GasType[];
    incompatible: [GasClass, GasClass][];
    returnDays: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
