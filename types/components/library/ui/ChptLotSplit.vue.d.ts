import { type LotSplitCheck, type LotSplitMode } from '../shared/lotSplit';
/**
 * ChptLotSplit（CHPT 主題） - 拆批數量
 *
 * 一批（棧板、一卷料、一張工單）要拆成幾個子批時用：
 * - 依包裝量拆（餘數放最後 / 放第一批 / 每批平均），或平均分成幾批
 * - 每批數量可以手動改；新增一批時帶入還沒分配的數量，「剩餘補到最後一批」一鍵補齊
 * - 合計與總量對不上、數量不是正數、超過單批上限（`maxQty`）時標示，`check.ok` 為 false
 * - 子批號依 `idPattern` 自動編（{parent}-{nn} → L2412-001-01），刪掉中間一批會重新編號
 * - 有小數的物料（kg、m）用 `decimals`，計算不會有浮點誤差
 */
export interface LotSplitRow {
    /** 列的唯一鍵（元件產生） */
    key: string;
    /** 數量；空白時 null */
    qty: number | null;
    /** 子批號（依順序自動編） */
    lotId: string;
}
export interface LotSplitChange extends LotSplitCheck {
    rows: LotSplitRow[];
}
interface ChptLotSplitProps {
    /** 子批（v-model） */
    modelValue?: LotSplitRow[];
    /** 母批總量 */
    total: number;
    /** 母批號 */
    parentLot?: string;
    /** 子批號格式：{parent} 母批號、{n} {nn} {nnn} 序號、{a} 字母 */
    idPattern?: string;
    /** 單位 */
    unit?: string;
    /** 小數位數 */
    decimals?: number;
    /** 預設包裝量（快速拆批欄位的初始值） */
    packSize?: number | null;
    /** 餘數放哪裡 */
    mode?: LotSplitMode;
    /** 單批上限（例如箱子、料架容量） */
    maxQty?: number | null;
    /** 最多幾批 */
    maxLots?: number;
    /** 允許只拆一部分（合計可小於總量，剩下留在母批） */
    allowPartial?: boolean;
    /** 標題 */
    label?: string;
    /** 停用（只顯示） */
    disabled?: boolean;
}
/** 依包裝量拆（不給時用欄位的值） */
declare function byPack(size?: number | null, mode?: LotSplitMode): boolean;
/** 平均分成 count 批 */
declare function byCount(count?: number | null): boolean;
/** 新增一批（帶入還沒分配的數量，沒有時空白） */
declare function addLot(qty?: number | null): void;
/** 把還沒分配（或分超過）的數量加到最後一批 */
declare function fillRemaining(): boolean;
declare function clear(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptLotSplitProps, {
    check: import("vue").ComputedRef<LotSplitCheck>;
    byPack: typeof byPack;
    byCount: typeof byCount;
    addLot: typeof addLot;
    fillRemaining: typeof fillRemaining;
    clear: typeof clear;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: LotSplitChange) => any;
    "update:modelValue": (rows: LotSplitRow[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptLotSplitProps> & Readonly<{
    onChange?: ((value: LotSplitChange) => any) | undefined;
    "onUpdate:modelValue"?: ((rows: LotSplitRow[]) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    unit: string;
    mode: LotSplitMode;
    modelValue: LotSplitRow[];
    decimals: number;
    allowPartial: boolean;
    maxQty: number | null;
    maxLots: number;
    idPattern: string;
    parentLot: string;
    packSize: number | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
