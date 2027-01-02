import { type FloorLifeAction, type FloorLifeItem } from '../shared/floorLife';
/**
 * ChptFloorLife（CHPT 主題） - 暴露時間管理
 *
 * 濕度敏感元件（MSL）料盤、錫膏、膠水開封後只能放一段時間：
 * - 每一盤 / 罐一張卡：開封中或存放中、剩多久、累計暴露 / 上限、照現在放著何時到期
 * - 取出（open）開始累計，收回乾燥櫃（store）暫停，烘烤（reset）歸零；事件記在 `v-model` 的 `events`
 * - 用掉 `warn-ratio`（預設 80%）變黃並送出 `warn`；到期變紅、警示音、assertive 報讀並送出 `expire`
 * - 預設依急迫程度排序（到期 → 快到期 → 開封中剩最少的在前）
 * - `block-expired`：到期的不能再取出，要先烘烤
 */
interface ChptFloorLifeProps {
    /** 料盤 / 罐（v-model） */
    modelValue?: FloorLifeItem[];
    /** 用掉多少比例算快到期 */
    warnRatio?: number;
    /** 操作人員（記在事件的 by） */
    operator?: string;
    /** 依急迫程度排序；false 照原本順序 */
    sortByUrgency?: boolean;
    /** 顯示烘烤（歸零）按鈕，要按兩下確認 */
    resettable?: boolean;
    /** 到期的不能取出 */
    blockExpired?: boolean;
    /** 顯示移除按鈕 */
    removable?: boolean;
    /** 多久更新一次畫面（毫秒） */
    tickMs?: number;
    /** 提示音 */
    sound?: boolean;
    /** 停用（只顯示） */
    disabled?: boolean;
}
/** 取出、收回或烘烤；不能做時回傳 false */
declare function act(id: string, action: FloorLifeAction): boolean;
declare function remove(id: string): void;
declare const __VLS_export: import("vue").DefineComponent<ChptFloorLifeProps, {
    act: typeof act;
    remove: typeof remove;
    refresh: () => number;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    action: (item: FloorLifeItem, action: FloorLifeAction) => any;
    "update:modelValue": (items: FloorLifeItem[]) => any;
    remove: (item: FloorLifeItem) => any;
    warn: (item: FloorLifeItem) => any;
    expire: (item: FloorLifeItem) => any;
}, string, import("vue").PublicProps, Readonly<ChptFloorLifeProps> & Readonly<{
    onAction?: ((item: FloorLifeItem, action: FloorLifeAction) => any) | undefined;
    "onUpdate:modelValue"?: ((items: FloorLifeItem[]) => any) | undefined;
    onRemove?: ((item: FloorLifeItem) => any) | undefined;
    onWarn?: ((item: FloorLifeItem) => any) | undefined;
    onExpire?: ((item: FloorLifeItem) => any) | undefined;
}>, {
    disabled: boolean;
    operator: string;
    modelValue: FloorLifeItem[];
    sound: boolean;
    warnRatio: number;
    sortByUrgency: boolean;
    resettable: boolean;
    blockExpired: boolean;
    removable: boolean;
    tickMs: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
