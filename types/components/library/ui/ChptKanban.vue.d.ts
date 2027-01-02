/**
 * ChptKanban（CHPT 主題） - 看板
 *
 * 工單、異常單、改善提案這類「有狀態流程」的清單：每一欄是一個狀態，卡片拖到下一欄就是推進流程。
 *
 * - 卡片是一個扁平陣列（v-model），每張卡片的 columnField 記錄它在哪一欄；同一欄的順序就是陣列順序
 * - 滑鼠：拖曳卡片換欄、調整順序；目標位置即時預覽
 * - 手指：按住卡片一下再拖；直接滑是捲動頁面或左右看其他欄。拖到邊緣會自己捲（滑鼠也會）
 * - 鍵盤：空白鍵拿起卡片 → 方向鍵（左右換欄、上下換位置）→ 空白鍵放下；Escape 取消；每一步以 aria-live 念出
 * - 欄的 limit 是在製上限（WIP）：超過時欄框與數字變紅；enforceLimit 時不能放進已滿的欄
 * - canMove(card, from, to) 自訂規則（例如不能跳過品檢直接結案）；不允許的欄拖過去時顯示禁止
 * - 拖到一半資料更新了：照新的資料放下去；拿著的那一張被結案、鎖住了就取消
 */
export interface KanbanColumn {
    id: string;
    title: string;
    /** 在製上限（WIP） */
    limit?: number;
    /** 標題前的小色點 */
    color?: string;
}
export interface KanbanMoveEvent<T> {
    card: T;
    from: string;
    to: string;
    /** 在目標欄的位置（0 起） */
    index: number;
}
export interface ChptKanbanProps<T> {
    modelValue: T[];
    columns: KanbanColumn[];
    /** 卡片唯一鍵的欄位 */
    keyField?: string;
    /** 卡片所在欄的欄位 */
    columnField?: string;
    /** 預設卡片內容用的標題欄位（有 #card 插槽時不用） */
    titleField?: string;
    /** 自訂移動規則；回傳 false 表示不能從 from 移到 to */
    canMove?: ((card: T, from: string, to: string) => boolean) | null;
    /** 不能放進已達在製上限的欄 */
    enforceLimit?: boolean;
    /** 不能拖曳的卡片 */
    isLocked?: ((card: T) => boolean) | null;
    disabled?: boolean;
    columnWidth?: number;
    /** 每一欄卡片區的最大高度（px；超過時捲動） */
    maxHeight?: number;
    emptyText?: string;
    ariaLabel?: string;
}
declare const __VLS_export: <T extends Record<string, any>>(__VLS_props: NonNullable<Awaited<typeof __VLS_setup>>["props"], __VLS_ctx?: __VLS_PrettifyLocal<Pick<NonNullable<Awaited<typeof __VLS_setup>>, "attrs" | "emit" | "slots">>, __VLS_exposed?: NonNullable<Awaited<typeof __VLS_setup>>["expose"], __VLS_setup?: Promise<{
    props: import("vue").PublicProps & __VLS_PrettifyLocal<ChptKanbanProps<T> & {
        "onUpdate:modelValue"?: ((cards: T[]) => any) | undefined;
        onMove?: ((payload: KanbanMoveEvent<T>) => any) | undefined;
        "onCard-click"?: ((card: T) => any) | undefined;
    }> & (typeof globalThis extends {
        __VLS_PROPS_FALLBACK: infer P;
    } ? P : {});
    expose: (exposed: {}) => void;
    attrs: any;
    slots: {
        'column-header'?: (props: {
            column: KanbanColumn;
            cards: T[];
        }) => any;
    } & {
        card?: (props: {
            card: T;
            column: KanbanColumn;
        }) => any;
    } & {
        empty?: (props: {
            column: KanbanColumn;
        }) => any;
    } & {
        'column-footer'?: (props: {
            column: KanbanColumn;
            cards: T[];
        }) => any;
    } & {
        card?: (props: {
            card: T;
            column: KanbanColumn;
        }) => any;
    };
    emit: {
        (e: "update:modelValue", cards: T[]): void;
        (e: "move", payload: KanbanMoveEvent<T>): void;
        (e: "card-click", card: T): void;
    };
}>) => import("vue").VNode & {
    __ctx?: Awaited<typeof __VLS_setup>;
};
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_PrettifyLocal<T> = (T extends any ? {
    [K in keyof T]: T[K];
} : {
    [K in keyof T as K]: T[K];
}) & {};
