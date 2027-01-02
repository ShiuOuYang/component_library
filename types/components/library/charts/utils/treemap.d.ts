/**
 * 矩形樹圖（TreemapChart）的版面、鑽取與配色
 *
 *   - 樹狀資料：葉節點給 value，群組的值是子節點加總（群組自己給的 value 會被忽略）
 *   - 一次只畫「目前所在節點」底下的一（或兩）層；點有子節點的方塊往下鑽，麵包屑回上層
 *   - 顏色：依分組（每個第一層節點一個類別色）或依指標（metric，例如不良率）的連續色階
 *     色階用 CSS color-mix 在主題色之間混色，亮色 / 暗色主題都不用另外算
 */
import * as d3 from 'd3';
export interface TreemapNode {
    /** 識別碼；不給時用 name（同一層的 name 要不重複） */
    id?: string;
    name: string;
    /** 葉節點的大小（面積）；群組自動加總 */
    value?: number;
    /** 上色用的指標（colorBy='metric'），例如不良率；群組不給時用子節點依 value 加權平均 */
    metric?: number;
    /** 指定顏色（任何 CSS 顏色） */
    color?: string;
    children?: TreemapNode[];
}
export declare const nodeKey: (n: TreemapNode) => string;
/** 建立 d3 階層：值加總、依值由大到小排序；負值與非有限值當 0 */
export declare function buildHierarchy(root: TreemapNode): d3.HierarchyNode<TreemapNode>;
/** 依路徑（每層的 key）找到節點；找不到的部分停在最深的那一層 */
export declare function findByPath(root: d3.HierarchyNode<TreemapNode>, path: string[]): d3.HierarchyNode<TreemapNode>;
/** 節點的路徑（不含根） */
export declare const pathOf: (n: d3.HierarchyNode<TreemapNode>) => string[];
/** 指標：自己有就用自己的；群組用葉節點依 value 加權平均（沒有任何葉節點有指標時為 null） */
export declare function metricOf(n: d3.HierarchyNode<TreemapNode>): number | null;
export interface TreemapTile {
    node: d3.HierarchyNode<TreemapNode>;
    key: string;
    /** 相對於目前節點的深度（1 = 直接子節點） */
    depth: number;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}
/**
 * 版面：focus 底下 levels 層。兩層時第一層留出 headerHeight 的標題列。
 * 回傳的方塊依「先畫第一層、再畫第二層」排序（第二層畫在上面）。
 */
export declare function layoutTreemap(focus: d3.HierarchyNode<TreemapNode>, width: number, height: number, opts?: {
    levels?: 1 | 2;
    padding?: number;
    headerHeight?: number;
}): TreemapTile[];
/** 指標換成 0–1：sequential 依 [min, max]；diverging 依 [min, center, max] 換成 −1–1 */
export declare function metricRatio(v: number, domain: [number, number], center: number | null): number;
/**
 * 依比例混色（CSS color-mix）：
 *   sequential：底色 → high（至少 12%，最低值也看得出不是空白）
 *   diverging：負的往 low、正的往 high，中間是底色
 */
export declare function metricColor(ratio: number, colors: {
    low: string;
    high: string;
    base: string;
}, diverging: boolean): string;
/** 方塊左上角寫的字 */
export interface TileText {
    /** 名稱：放不下時截短 */
    name: string;
    /** 數值：放不下時是空字串 */
    value: string;
}
/**
 * 每個方塊寫什麼（key → 文字）；太矮、連兩個字都放不下的不寫
 * 🔧 名稱放不下時截短，不是整個不寫；同一層的一起截，「SMT 一線、SMT 二線」才分得出來
 * @param levels 畫幾層；兩層時，第一層寫在標題列，名稱與數值在同一行
 */
export declare function tileTexts(tiles: readonly TreemapTile[], levels: number, valueText: (tile: TreemapTile) => string, fontSize?: number): Map<string, TileText>;
/** 搜尋結果的一筆（TreemapChart／SunburstChart） */
export interface TreemapMatch {
    /** 節點路徑（nodeKey；可直接給 v-model:path） */
    path: string[];
    /** 從最上層到這個節點的名稱 */
    names: string[];
    name: string;
    value: number;
    /** 佔整棵樹的比例 */
    share: number;
    /** 有沒有子節點 */
    hasChildren: boolean;
}
/**
 * 找出名稱包含關鍵字的節點（不分大小寫），依數值由大到小
 * @description 搜尋整棵樹，不限目前畫出來的層；根節點本身不算
 */
export declare function searchTreemap(root: d3.HierarchyNode<TreemapNode>, query: string): TreemapMatch[];
