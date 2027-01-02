import { type EnergyPoint, type LockoutEntry, type LockoutLock, type LockoutRejectKind, type LockoutVerify } from '../shared/lockout';
type __VLS_Props = {
    /** 上鎖紀錄（v-model） */
    modelValue: LockoutEntry[];
    /** 能源點 */
    points: EnergyPoint[];
    /** 目前操作的人（例如 ChptBadgeLogin 刷卡的人）；沒有時只能看 */
    person?: string;
    /** 每個人都要鎖住每個能源點（false 時每個點至少一把鎖） */
    perPerson?: boolean;
    /** 上鎖時要掃鎖具編號（false 時以人名當鎖具編號） */
    requireLockId?: boolean;
    /** 標題，例如設備名稱 */
    title?: string;
    listen?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 目前的人在能源點上鎖；requireLockId 時要給鎖具編號 */
declare function lock(point: string, lockId?: string): LockoutLock | null;
/** 目前的人解開自己在能源點的鎖 */
declare function unlock(point: string): LockoutLock | null;
/** 全部上鎖後確認零能量（試啟動不動作） */
declare function verify(): LockoutVerify | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    lock: typeof lock;
    unlock: typeof unlock;
    verify: typeof verify;
    state: import("vue").ComputedRef<import("../core.js").LockoutState>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    lock: (entry: LockoutLock) => any;
    "update:modelValue": (entries: LockoutEntry[]) => any;
    released: () => any;
    reject: (kind: LockoutRejectKind, point: string) => any;
    unlock: (entry: LockoutLock) => any;
    verify: (entry: LockoutVerify) => any;
    safe: () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onLock?: ((entry: LockoutLock) => any) | undefined;
    "onUpdate:modelValue"?: ((entries: LockoutEntry[]) => any) | undefined;
    onReleased?: (() => any) | undefined;
    onReject?: ((kind: LockoutRejectKind, point: string) => any) | undefined;
    onUnlock?: ((entry: LockoutLock) => any) | undefined;
    onVerify?: ((entry: LockoutVerify) => any) | undefined;
    onSafe?: (() => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    sound: boolean;
    listen: boolean;
    person: string;
    perPerson: boolean;
    requireLockId: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
