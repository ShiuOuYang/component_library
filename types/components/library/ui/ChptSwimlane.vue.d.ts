import { type SwimEdge, type SwimLane, type SwimNode } from '../shared/swimlane';
export interface ChptSwimlaneProps {
    lanes: SwimLane[];
    nodes: SwimNode[];
    edges?: SwimEdge[];
    /** 選取的節點 id（v-model:selected） */
    selected?: string | null;
    /** 標示最長路徑（v-model:highlight-longest） */
    highlightLongest?: boolean;
    title?: string;
    /** 顯示匯出 PNG 按鈕 */
    exportable?: boolean;
    /** 匯出檔名（不含副檔名） */
    exportName?: string;
}
declare function focusNode(id: string): void;
declare function exportPng(): Promise<Blob | null>;
declare const __VLS_export: import("vue").DefineComponent<ChptSwimlaneProps, {
    /** 匯出 PNG（整張圖，不受捲動影響） */
    exportPng: typeof exportPng;
    /** 版面（每個節點的欄、泳道） */
    layout: () => import("../core.js").SwimLayout;
    /** 最長路徑 */
    longestPath: () => {
        minutes: number;
        path: string[];
    };
    /** 把鍵盤焦點移到節點 */
    focusNode: typeof focusNode;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    select: (node: SwimNode) => any;
    "update:selected": (id: string | null) => any;
    "update:highlightLongest": (value: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptSwimlaneProps> & Readonly<{
    onSelect?: ((node: SwimNode) => any) | undefined;
    "onUpdate:selected"?: ((id: string | null) => any) | undefined;
    "onUpdate:highlightLongest"?: ((value: boolean) => any) | undefined;
}>, {
    title: string;
    selected: string | null;
    exportable: boolean;
    exportName: string;
    edges: SwimEdge[];
    highlightLongest: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
