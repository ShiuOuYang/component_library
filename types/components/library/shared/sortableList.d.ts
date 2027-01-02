/**
 * 拖曳排序清單（ChptSortableList）的樹狀資料操作：攤平、移動、拖曳時的放置位置推算、鍵盤移動。
 * 所有函式都不改原陣列，回傳新的樹。
 */
export interface SortItem {
    id: string;
    label: string;
    /** 次要說明 */
    description?: string;
    children?: SortItem[];
    /** 不能拖曳（例如固定的第一步） */
    locked?: boolean;
    /** 不能有子項 */
    leaf?: boolean;
    [key: string]: any;
}
export interface SortRow {
    item: SortItem;
    depth: number;
    parentId: string | null;
    /** 在父層中的位置 */
    index: number;
    /** 同一層有幾個 */
    siblings: number;
    hasChildren: boolean;
}
/** 放置位置：父項（null 為最上層）與在父項子清單中的位置 */
export interface SortTarget {
    parentId: string | null;
    index: number;
}
/** 攤平成畫面上的列；collapsed 裡的項目不展開子項，skip 的項目連同子項略過 */
export declare function flattenTree(items: readonly SortItem[], collapsed?: ReadonlySet<string>, skip?: string | null): SortRow[];
/** 找到項目：所在的子清單、位置、父項 id */
export declare function findItem(items: readonly SortItem[], id: string): {
    list: readonly SortItem[];
    index: number;
    parentId: string | null;
    item: SortItem;
} | null;
/** 是否為 ancestor 的子孫（含自己） */
export declare function isDescendant(items: readonly SortItem[], ancestorId: string, id: string): boolean;
/** 取出項目（連同子項），回傳新的樹與被取出的項目 */
export declare function removeItem(items: readonly SortItem[], id: string): {
    tree: SortItem[];
    item: SortItem | null;
};
/** 插入到 target；父項不存在時放最上層的最後 */
export declare function insertItem(items: readonly SortItem[], item: SortItem, target: SortTarget): SortItem[];
/**
 * 移動項目到 target（target.index 是「移出之後」的位置）。
 * 不能移進自己或自己的子孫、不能移進 leaf 項目；不合法時回傳原陣列。
 */
export declare function moveItem(items: SortItem[], id: string, target: SortTarget): SortItem[];
/** 兩棵樹的項目順序與結構是否相同（只看 id） */
export declare function sameStructure(a: readonly SortItem[], b: readonly SortItem[]): boolean;
/**
 * 拖曳時的放置位置：插在畫面上第 overIndex 列之前（rows 已排除被拖的項目與其子項），
 * 想要的深度 depth 會限制在前一列能接受的範圍內（前一列深度 + 1，leaf 不收子項；不小於下一列的深度）。
 */
export declare function projectDrop(rows: readonly SortRow[], overIndex: number, depth: number, maxDepth?: number): {
    target: SortTarget;
    depth: number;
};
/** 鍵盤移動：上 / 下（同層交換，到頭時跳到上一層的鄰居前後）、縮排（成為上一個兄弟的最後一個子項）、取消縮排（成為父項的下一個兄弟） */
export declare function keyboardMove(items: SortItem[], id: string, dir: 'up' | 'down' | 'indent' | 'outdent', maxDepth?: number): SortItem[];
/** 項目數（含子項） */
export declare function countItems(items: readonly SortItem[]): number;
