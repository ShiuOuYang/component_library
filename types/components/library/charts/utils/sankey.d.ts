/**
 * 流向圖（SankeyChart）的版面計算
 *
 * 不引入 d3-sankey（多一個相依只為了一個圖）：自己算，步驟與 d3-sankey 相同 ——
 *   1. 欄：從「沒有流入的節點」開始的最長路徑（justify 時沒有流出的節點推到最後一欄）
 *   2. 節點高度：max(流入總量, 流出總量) × 比例；比例取「最擠的那一欄剛好放得下」
 *   3. 垂直位置：先依資料順序堆疊，再來回幾輪「往相連節點的加權中心靠」，每輪後解開重疊
 *   4. 連線：在節點上依對面節點的高低排列，從上往下分配起點 / 終點
 *
 * 有循環的連線（A → B → A）無法畫成由左往右的流向，會被略過（cycles 回傳被略過的連線）。
 */
export interface SankeyNodeInput {
    id: string;
    label?: string;
    color?: string;
}
export interface SankeyLinkInput {
    source: string;
    target: string;
    value: number;
}
export interface SankeyNode {
    id: string;
    label: string;
    color?: string;
    index: number;
    column: number;
    value: number;
    x0: number;
    x1: number;
    y0: number;
    y1: number;
    /** 流入 / 流出的連線（已排好上下順序） */
    incoming: SankeyLink[];
    outgoing: SankeyLink[];
}
export interface SankeyLink {
    source: SankeyNode;
    target: SankeyNode;
    value: number;
    /** 線寬（px） */
    width: number;
    /** 在來源節點右側、目標節點左側的中心 y */
    y0: number;
    y1: number;
    index: number;
}
export interface SankeyLayout {
    nodes: SankeyNode[];
    links: SankeyLink[];
    columns: number;
    /** 因為形成循環而略過的連線 */
    cycles: SankeyLinkInput[];
}
export interface SankeyOptions {
    width: number;
    height: number;
    nodeWidth?: number;
    nodePadding?: number;
    /** justify：沒有流出的節點放最後一欄；left：每個節點放在最早的欄 */
    align?: 'justify' | 'left';
    iterations?: number;
}
export declare function sankeyLayout(nodesIn: SankeyNodeInput[], linksIn: SankeyLinkInput[], opts: SankeyOptions): SankeyLayout;
/** 連線的路徑（中心線，搭配 stroke-width = link.width 畫成帶狀） */
export declare function sankeyLinkPath(l: SankeyLink): string;
export interface SankeyLabel {
    text: string;
    /** 名稱後面有沒有寫數量 */
    withValue: boolean;
    x: number;
    /** 文字的中線 */
    y: number;
    anchor: 'start' | 'middle' | 'end';
    /** 直著寫（由下往上） */
    vertical: boolean;
}
export interface SankeyLabelOptions {
    /** 繪圖區寬度 */
    width: number;
    /** 幾欄：最後一欄的名稱先試左側 */
    columns: number;
    /** 名稱後面要接的數量；不接時不給 */
    value?: (n: SankeyNode) => string;
    fontSize?: number;
}
/**
 * 節點名稱寫在哪裡、怎麼寫（流量大的先挑，不壓到別的節點與名稱）
 * 1. 節點旁邊放得下整個名稱：右側，不行換左側
 * 2. 放不下但節點夠高：直著寫
 * 3. 截短；連兩個字都放不下就不寫，完整名稱在提示框與 aria-label
 */
export declare function sankeyLabels(nodes: readonly SankeyNode[], { width, columns, value, fontSize }: SankeyLabelOptions): Map<string, SankeyLabel>;
