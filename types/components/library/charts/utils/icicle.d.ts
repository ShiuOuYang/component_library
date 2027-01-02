/**
 * icicle —— 冰柱圖（IcicleChart）的版面
 *
 * 階層資料每一層是一欄，由左到右：第一欄是全部，往右逐層拆開；每個矩形的高度和數值成正比。
 * 和旭日圖（Sunburst）表達的東西一樣，但用直角座標，長方形的長度比扇形的角度好比較，名稱也放得下。
 *
 * 位置都用單位座標：v0～v1 是在數值軸上的範圍（0～1），depth 是第幾欄。畫的時候再依視窗換算成像素。
 */
export interface IcicleDatum {
    name: string;
    /** 葉子的數值；有 children 時忽略（由子節點加總） */
    value?: number;
    children?: IcicleDatum[];
}
export interface IcicleNode {
    /** 路徑組成的唯一識別 */
    id: string;
    /** 從第一層到自己的名稱（不含根） */
    path: string[];
    name: string;
    depth: number;
    value: number;
    /** 在數值軸上的範圍（0～1） */
    v0: number;
    v1: number;
    parentId: string | null;
    /** 子節點 id（依數值由大到小，也就是由上到下） */
    childIds: string[];
    /** 底下還有幾層（葉子為 0） */
    height: number;
    /** 第一層祖先的名稱（決定顏色）；根為 '' */
    top: string;
    /** 佔父節點的比例；根為 1 */
    share: number;
    /** 佔全部的比例 */
    rootShare: number;
}
/** 路徑 → id（名稱裡有斜線也不會混淆） */
export declare function icicleNodeId(path: readonly string[]): string;
/** 計算版面；回傳所有數值大於 0 的節點，先根後子（同層依數值由大到小） */
export declare function icicleLayout(data: IcicleDatum | null | undefined): IcicleNode[];
/** 依路徑找節點；找不到時退回最近的祖先（資料更新後原本的焦點不見了） */
export declare function findIcicleNode(nodes: readonly IcicleNode[], path: readonly string[]): IcicleNode | undefined;
export interface IcicleView {
    /** 數值軸上看得到的範圍 */
    v0: number;
    v1: number;
    /** 最左欄是第幾層 */
    d0: number;
    /** 畫面上有幾欄 */
    cols: number;
}
/** 以某個節點為焦點的視窗：它佔滿整個高度、放在最左欄，往右最多顯示 levels 欄 */
export declare function icicleView(node: Pick<IcicleNode, 'v0' | 'v1' | 'depth' | 'height'>, levels: number): IcicleView;
/** 兩個視窗之間的線性內插（動畫用） */
export declare function lerpView(a: IcicleView, b: IcicleView, p: number): IcicleView;
export type IcicleMove = 'parent' | 'child' | 'prev' | 'next';
/**
 * 鍵盤移動：parent 往左一欄、child 往右到最大的子節點、prev / next 同一欄的上一個 / 下一個（可跨父節點）
 * @param within 只在這個節點底下移動（焦點）；超出時停在原地
 */
export declare function icicleStep(nodes: readonly IcicleNode[], cur: IcicleNode, move: IcicleMove, within?: IcicleNode): IcicleNode;
/** 搜尋節點：名稱包含關鍵字（不分大小寫，不含根），依數值由大到小 */
export declare function searchIcicle(nodes: readonly IcicleNode[], query: string): IcicleNode[];
