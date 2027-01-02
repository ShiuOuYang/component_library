/**
 * 組織圖（ChptOrgChart）的資料整理、版面與導覽
 *
 * 版面：每個節點固定大小；子樹的寬度 = 子節點子樹寬度的總和（加間距），父節點置中在子節點上方。
 * 收合的節點當成葉節點。vertical 由上往下、horizontal 由左往右（同一套計算，最後交換座標軸）。
 */
export interface OrgNode {
    id: string | number;
    /** 名稱（姓名、部門） */
    label: string;
    /** 職稱 / 說明 */
    title?: string;
    /** 頭像網址 */
    avatar?: string;
    /** 節點頂端的色條 */
    color?: string;
    children?: OrgNode[];
    [key: string]: any;
}
export interface OrgEntry {
    node: OrgNode;
    id: string;
    parentId: string | null;
    depth: number;
    /** 在兄弟中的位置 */
    index: number;
    childIds: string[];
    /** 所有後代的數量 */
    descendants: number;
}
export type OrgIndex = Map<string, OrgEntry>;
export declare const orgKey: (id: string | number) => string;
/** 平面清單（含 parentId）轉成樹；找不到上層的當成根節點 */
export declare function orgFromFlat<T extends Record<string, any>>(rows: readonly T[], o?: {
    id?: keyof T;
    parent?: keyof T;
    label?: keyof T;
    title?: keyof T;
}): OrgNode[];
/** 建立 id → 節點資訊的索引（深度優先順序） */
export declare function indexOrg(roots: readonly OrgNode[]): OrgIndex;
export declare const orgRoots: (index: OrgIndex) => string[];
/** 預設展開到第幾層（0 = 只有根節點，Infinity = 全部） */
export declare function expandedToDepth(index: OrgIndex, depth: number): Set<string>;
export declare function ancestorsOf(index: OrgIndex, id: string): string[];
/** 目前看得到的節點（上層都展開了） */
export declare function isVisible(index: OrgIndex, expanded: ReadonlySet<string>, id: string): boolean;
export interface OrgLayoutOptions {
    nodeWidth: number;
    nodeHeight: number;
    /** 兄弟之間的距離 */
    gapX: number;
    /** 上下層之間的距離 */
    gapY: number;
    orientation: 'vertical' | 'horizontal';
}
export interface OrgLaidNode {
    id: string;
    entry: OrgEntry;
    /** 節點左上角 */
    x: number;
    y: number;
    expanded: boolean;
}
export interface OrgLink {
    from: string;
    to: string;
    path: string;
}
export interface OrgLayout {
    nodes: OrgLaidNode[];
    links: OrgLink[];
    width: number;
    height: number;
    byId: Map<string, OrgLaidNode>;
}
export declare function layoutOrg(index: OrgIndex, expanded: ReadonlySet<string>, o: OrgLayoutOptions): OrgLayout;
/** 直角連線：從父節點底邊（或右邊）中點，到子節點頂邊（或左邊）中點 */
export declare function orgLinkPath(p: {
    x: number;
    y: number;
}, c: {
    x: number;
    y: number;
}, o: Pick<OrgLayoutOptions, 'nodeWidth' | 'nodeHeight' | 'orientation'>): string;
/** 搜尋：名稱、職稱與指定欄位包含關鍵字（不分大小寫）；依深度優先順序 */
export declare function searchOrg(index: OrgIndex, query: string, fields?: readonly string[]): string[];
export type OrgDirection = 'parent' | 'child' | 'prev' | 'next' | 'first' | 'last';
/** 鍵盤導覽：上一層 / 第一個下層（已展開時）/ 上一個、下一個兄弟 / 第一個、最後一個看得到的 */
export declare function orgNeighbor(index: OrgIndex, expanded: ReadonlySet<string>, id: string, dir: OrgDirection): string | null;
/** 名字的縮寫（頭像）：中文取最後兩個字，英文取前兩個字首 */
export declare function orgInitials(label: string): string;
