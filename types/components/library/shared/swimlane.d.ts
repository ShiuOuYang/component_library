/**
 * 泳道流程圖（ChptSwimlane）的版面計算與時間統計。
 *
 * - 每個節點屬於一條泳道（部門 / 角色），欄位（col）由流程先後決定：
 *   從起點做深度優先找出回頭的連線（重工、退回），其餘連線構成 DAG，欄位 = 最長路徑的層數；
 *   也可以用 node.col 指定最小欄位。同一泳道同一欄重疊時往後推，並讓後續節點跟著後移。
 * - 時間：每個節點可以有作業時間（分鐘），統計總時間、各泳道時間與最長路徑（關鍵路徑）。
 */
export type SwimNodeType = 'start' | 'step' | 'decision' | 'document' | 'end';
export interface SwimLane {
    id: string;
    label: string;
}
export interface SwimNode {
    id: string;
    /** 所屬泳道 id */
    lane: string;
    label: string;
    /** 預設 'step' */
    type?: SwimNodeType;
    /** 負責人 */
    owner?: string;
    /** 作業時間（分鐘） */
    minutes?: number;
    /** 最小欄位（從 0 起算）；用來對齊或留空 */
    col?: number;
    description?: string;
}
export interface SwimEdge {
    from: string;
    to: string;
    /** 連線文字（例如判斷的「是 / 否」） */
    label?: string;
}
export interface SwimPlaced {
    node: SwimNode;
    col: number;
    /** 泳道索引 */
    row: number;
}
export interface SwimLayout {
    placed: Map<string, SwimPlaced>;
    /** 欄數 */
    cols: number;
    /** 有效的連線（兩端都存在），back 表示回頭的連線（重工、退回） */
    edges: {
        edge: SwimEdge;
        index: number;
        back: boolean;
    }[];
    /** 泳道不存在而略過的節點 id */
    orphans: string[];
}
export declare function layoutSwimlane(lanes: SwimLane[], nodes: SwimNode[], edges: SwimEdge[]): SwimLayout;
/** 總時間與各泳道時間（分鐘） */
export declare function swimTotals(lanes: SwimLane[], nodes: SwimNode[]): {
    total: number;
    byLane: Record<string, number>;
};
/** 最長路徑（關鍵路徑）：不含回頭連線，作業時間加總最大的一條 */
export declare function swimLongestPath(layout: SwimLayout): {
    minutes: number;
    path: string[];
};
