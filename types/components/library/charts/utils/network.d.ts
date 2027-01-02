/**
 * 關係圖（NetworkGraph）的資料整理與力導向版面。
 *
 * - buildNetwork：整理節點與連線（重複的連線合併權重、端點不存在或自己連自己的略過並回報），算出度數與鄰居
 * - createNetworkSimulation：d3-force 模擬（連線拉近、節點互斥、群組聚集、不重疊）；初始位置用向日葵排列，
 *   不用亂數 —— 同樣的資料每次排出來都一樣
 * - shortestPath：兩個節點之間最少跳數的路徑（不看方向）
 */
import * as d3 from 'd3';
export interface NetworkNodeInput {
    id: string;
    label?: string;
    /** 群組（同群組同色、會聚在一起） */
    group?: string;
    /** 數值（決定節點大小） */
    value?: number;
    color?: string;
}
export interface NetworkLinkInput {
    source: string;
    target: string;
    /** 權重（決定線寬、越大拉得越近）；預設 1 */
    value?: number;
}
export interface NetworkNode extends d3.SimulationNodeDatum {
    id: string;
    label: string;
    group: string | null;
    value: number;
    color?: string;
    index: number;
    degree: number;
    /** 連線權重總和 */
    strength: number;
    x: number;
    y: number;
}
export interface NetworkLink extends d3.SimulationLinkDatum<NetworkNode> {
    source: NetworkNode;
    target: NetworkNode;
    value: number;
    index: number;
}
export interface NetworkGraphData {
    nodes: NetworkNode[];
    links: NetworkLink[];
    byId: Map<string, NetworkNode>;
    /** 每個節點的鄰居 id */
    neighbors: Map<string, Set<string>>;
    /** 每個節點連到的連線 */
    incident: Map<string, NetworkLink[]>;
    groups: string[];
    /** 端點不存在、自己連自己而略過的連線 */
    dropped: NetworkLinkInput[];
}
export declare function buildNetwork(nodes: readonly NetworkNodeInput[], links: readonly NetworkLinkInput[], directed?: boolean): NetworkGraphData;
export interface NetworkLayoutOptions {
    width: number;
    height: number;
    /** 節點半徑 */
    radius: (n: NetworkNode) => number;
    /** 連線基本長度 */
    linkDistance?: number;
    /** 互斥力（負值，預設 -180） */
    charge?: number;
    /** 同群組聚集的力道（0 不聚集） */
    groupPull?: number;
}
/** 群組的聚集中心：沿著一個圓排開 */
export declare function groupCenters(groups: readonly string[], width: number, height: number): Map<string, {
    x: number;
    y: number;
}>;
/**
 * 建立（停住的）力導向模擬並放好初始位置；呼叫端用 sim.tick(n) 同步跑完，拖曳時再小量 tick。
 */
export declare function createNetworkSimulation(data: NetworkGraphData, o: NetworkLayoutOptions): d3.Simulation<NetworkNode, NetworkLink>;
/** 所有節點的外框（含半徑；half 是左右各要留多寬，名稱比節點寬時用） */
export declare function networkBounds(nodes: readonly NetworkNode[], radius: (n: NetworkNode) => number, half?: (n: NetworkNode) => number): {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
} | null;
/**
 * 節點的名稱怎麼寫才不相疊：排前面的優先，寫在節點下面；壓到別的名稱就改寫在上面（上面也不能有節點），再不行就寫短一點，都不行就不寫。
 * x、y、r 是節點的中心與半徑，texts 是由長到短的幾種寫法與寬（沒有要寫的給空陣列），line 是一行多高，都是畫面上的 px。
 */
export declare function placeLabels(nodes: readonly {
    id: string;
    x: number;
    y: number;
    r: number;
    texts: readonly {
        text: string;
        w: number;
    }[];
}[], line: number): Map<string, {
    text: string;
    above: boolean;
}>;
/** 讓外框剛好放進 width × height（留 padding）的縮放與位移；最多放大到 maxScale */
export declare function fitTransform(b: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
} | null, width: number, height: number, padding?: number, maxScale?: number): {
    k: number;
    x: number;
    y: number;
};
/** 兩點之間最少跳數的路徑（節點 id 陣列，含頭尾）；不連通回傳 null */
export declare function shortestPath(data: NetworkGraphData, from: string, to: string): string[] | null;
/** 從 (x1,y1) 指向 (x2,y2) 的線段，兩端各縮短 r1 / r2（畫箭頭不要被節點蓋住） */
export declare function trimSegment(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number): [number, number, number, number];
/**
 * 依名稱（或 id）搜尋節點：不分大小寫的部分比對，依連線數多到少、再依名稱排序
 * @returns 符合的節點；空白關鍵字回傳空陣列
 */
export declare function searchNetwork(nodes: readonly NetworkNode[], query: string): NetworkNode[];
