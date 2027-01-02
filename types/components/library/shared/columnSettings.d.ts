/**
 * 欄位設定（顯示 / 順序 / 固定）的狀態與套用
 *
 * ```ts
 * const settings = ref<ColumnSettingsState | null>(null)
 * const shownColumns = computed(() => applyColumnSettings(columns, settings.value))
 * // <ChptColumnSettings v-model="settings" :columns="columns.map((c) => ({ key: c.key, label: c.title }))" />
 * // <ChptTable :columns="shownColumns" … />
 * ```
 * - 狀態只記 key，存進 localStorage 或後端都很小；欄位定義改了（新增、刪除欄）時 normalize 會補齊與清掉
 * - 新增的欄放在它在預設順序裡的前一欄後面，不會全部堆到最後
 */
export type ColumnPin = 'start' | 'end';
export interface ColumnSettingsColumn {
    key: string;
    label: string;
    /** 一定顯示、不能拖曳（例如工單號） */
    locked?: boolean;
    /** 預設隱藏 */
    hidden?: boolean;
    /** 預設固定在哪一側 */
    fixed?: ColumnPin;
}
export interface ColumnSettingsState {
    /** 欄位順序（key） */
    order: string[];
    /** 隱藏的欄位（key） */
    hidden: string[];
    /** 固定的欄位；null 表示使用者取消固定（覆蓋表格欄位原本的 fixed） */
    fixed: Record<string, ColumnPin | null>;
}
/** 欄位的預設設定 */
export declare function defaultColumnSettings(columns: readonly ColumnSettingsColumn[]): ColumnSettingsState;
/**
 * 依目前的欄位定義整理設定：去掉不存在的欄、補上新欄、鎖定的欄不能隱藏、至少留 minVisible 欄顯示。
 * state 是 null（或讀不到的資料）時回傳預設值。
 */
export declare function normalizeColumnSettings(columns: readonly ColumnSettingsColumn[], state?: Partial<ColumnSettingsState> | null, minVisible?: number): ColumnSettingsState;
/** 兩份設定是否相同（順序不同的 hidden 視為相同） */
export declare function sameColumnSettings(a: ColumnSettingsState | null | undefined, b: ColumnSettingsState | null | undefined): boolean;
/** 依顯示順序排好的欄位 key：固定在左的在前、固定在右的在後，其餘照 order */
export declare function orderedColumnKeys(state: ColumnSettingsState): string[];
export interface ApplyColumnSettingsOptions<C> {
    /** 從欄位取 key；預設取 key，沒有時取 title */
    keyOf?: (column: C) => string;
}
/**
 * 把設定套到表格欄位：拿掉隱藏的、照順序排、套用固定（固定在左的排最前、右的排最後）。
 * 設定裡沒有的欄（例如操作欄）不會被隱藏，留在原本跟在哪一欄後面的位置。
 * 回傳新的陣列；有改到 fixed 的欄會複製一份，其餘是原本的物件。
 */
export declare function applyColumnSettings<C extends object>(columns: readonly C[], state: ColumnSettingsState | null | undefined, options?: ApplyColumnSettingsOptions<C>): C[];
