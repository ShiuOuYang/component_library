/**
 * 旭日圖（SunburstChart）的版面：從目前節點往外畫幾圈，角度依數值分配。資料格式與 TreemapChart 相同。
 */
import type * as d3 from 'd3';
import { searchTreemap, type TreemapMatch, type TreemapNode } from './treemap';
export interface SunburstArc {
    node: d3.HierarchyNode<TreemapNode>;
    /** 路徑字串（唯一） */
    key: string;
    /** 相對於目前節點的深度（1 = 最內圈） */
    depth: number;
    a0: number;
    a1: number;
    r0: number;
    r1: number;
    /** 最內圈祖先（決定顏色） */
    top: d3.HierarchyNode<TreemapNode>;
}
/**
 * 從 focus 往外畫 levels 圈。
 * innerRatio：中心圓佔半徑的比例；中心圓放目前節點的名稱與合計。
 */
export declare function layoutSunburst(focus: d3.HierarchyNode<TreemapNode>, radius: number, levels: number, innerRatio?: number): {
    arcs: SunburstArc[];
    inner: number;
    ring: number;
};
/** 弧中心點（角度 0 在正上方、順時針） */
export declare function arcCentroid(a: Pick<SunburstArc, 'a0' | 'a1' | 'r0' | 'r1'>): [number, number];
/**
 * 弧上的文字：沿半徑方向擺放（左半邊翻轉，字不會倒過來）。
 * 放不下（徑向長度不夠、或弧太窄放不下一行字）時回傳 null。
 */
export declare function arcLabel(a: Pick<SunburstArc, 'a0' | 'a1' | 'r0' | 'r1'>, textWidth: number, fontSize?: number): {
    x: number;
    y: number;
    rotate: number;
} | null;
/** 依角度找同一圈的上一個 / 下一個弧（循環） */
export declare function siblingArc(arcs: readonly SunburstArc[], cur: SunburstArc, dir: 1 | -1): SunburstArc;
/** 搜尋結果的一筆（與 TreemapChart 共用 searchTreemap） */
export type SunburstMatch = TreemapMatch;
/**
 * 找出名稱包含關鍵字的節點（不分大小寫），依數值由大到小
 * @description 搜尋整棵樹，不限目前畫出來的幾圈；根節點本身不算（同 searchTreemap）
 */
export declare const searchSunburst: typeof searchTreemap;
