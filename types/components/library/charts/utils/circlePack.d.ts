/**
 * circlePack —— 圓堆積（CirclePackChart 用）
 *
 * 階層資料（廠 → 線 → 站、部門 → 課 → 人）每個節點畫成一個圓，子節點裝在父節點裡，
 * 葉子圓的面積和數值成正比。和 Treemap 比起來空間利用率低一點，但層級一眼看得出來，
 * 很適合「點進去看細節」的互動。
 */
export interface CirclePackDatum {
    name: string;
    /** 葉子的數值；有 children 時忽略（由子節點加總） */
    value?: number;
    children?: CirclePackDatum[];
}
export interface PackNode {
    /** 路徑組成的唯一識別 */
    id: string;
    /** 從第一層到自己的名稱（不含根） */
    path: string[];
    name: string;
    depth: number;
    value: number;
    x: number;
    y: number;
    r: number;
    parentId: string | null;
    /** 子節點 id（依數值由大到小） */
    childIds: string[];
    /** 第一層祖先的名稱（決定顏色）；根為 '' */
    top: string;
    /** 佔父節點的比例；根為 1 */
    share: number;
    /** 佔全部的比例 */
    rootShare: number;
}
/** 路徑 → id（名稱裡有斜線也不會混淆） */
export declare function packNodeId(path: readonly string[]): string;
/**
 * 計算圓堆積的位置
 * @param size 正方形邊長（px）
 * @param padding 父圓與子圓之間的間隔（px）
 * @returns 所有數值大於 0 的節點，先根後子（同層依數值由大到小）
 */
export declare function packLayout(data: CirclePackDatum | null | undefined, size: number, padding?: number): PackNode[];
/** 以某節點為焦點時的視窗 [中心 x, 中心 y, 直徑] */
export declare function packView(node: Pick<PackNode, 'x' | 'y' | 'r'>): [number, number, number];
/**
 * 依路徑找節點；路徑不存在時退回最近的存在祖先（資料更新後焦點不會失效）
 */
export declare function findPackNode(nodes: readonly PackNode[], path: readonly string[]): PackNode | undefined;
/** 每個圓裡寫什麼：放不下就截短，太小的不寫 */
export declare function packLabels(circles: readonly {
    name: string;
    r: number;
}[], fontSize?: number): string[];
/** 一個圓裡寫得下的名稱；放不下時截短，太小時是空字串 */
export declare const packLabelFit: (text: string, radius: number, fontSize?: number) => string;
/** 搜尋節點：名稱包含關鍵字（不分大小寫，不含根），依數值由大到小 */
export declare function searchPack(nodes: readonly PackNode[], query: string): PackNode[];
