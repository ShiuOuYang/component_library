/**
 * 儀表板格線的版面計算（ChptDashboardGrid 用）：碰撞、推開、往上靠攏、限制範圍
 *
 * 全部是純函式：傳入版面、回傳新的版面（不改動原本的陣列與物件）。
 * 座標以「格」為單位：x 是第幾欄（0 起）、y 是第幾列，w / h 是佔幾欄幾列。
 */
export interface GridItem {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    minW?: number;
    minH?: number;
    maxW?: number;
    maxH?: number;
    /** 固定不動：不能拖、不能調整大小，也不會被推開 */
    static?: boolean;
}
export type GridCompact = 'vertical' | 'none';
/** 兩個方塊是否重疊（同一個 id 不算） */
export declare function collides(a: GridItem, b: GridItem): boolean;
/** 版面最下緣（列數） */
export declare function bottom(layout: GridItem[]): number;
/** 依 y、再依 x 排序（由上到下、由左到右） */
export declare function sortLayout(layout: GridItem[]): GridItem[];
/** 把大小與位置限制在欄數、minW / maxW 之內 */
export declare function clampItem<T extends GridItem>(item: T, cols: number): T;
/**
 * 往上靠攏：每個方塊盡量往上移，直到碰到別的方塊或頂端。
 * static 的方塊不動，其他方塊會繞過它。
 */
export declare function compact<T extends GridItem>(layout: T[], mode?: GridCompact): T[];
/**
 * 把一個方塊移到 (x, y)（或改成 w × h），擋到的方塊往下推（連鎖推開），最後依 compact 靠攏。
 * 被拖的方塊優先：它停在指定的位置，其他方塊讓開。
 * static 的方塊不會被推；要移進 static 方塊的位置時，被拖的方塊放到它下面。
 */
export declare function moveItem<T extends GridItem>(layout: T[], id: string, to: Partial<Pick<GridItem, 'x' | 'y' | 'w' | 'h'>>, cols: number, mode?: GridCompact): T[];
/** 找第一個放得下 w × h 的位置（由上到下、由左到右）；新增方塊時用 */
export declare function findSpace(layout: GridItem[], w: number, h: number, cols: number): {
    x: number;
    y: number;
};
/** 版面是否相同（位置與大小） */
export declare function sameLayout(a: GridItem[], b: GridItem[]): boolean;
