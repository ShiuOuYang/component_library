import { type JsonPath } from '../shared/jsonViewer';
export interface ChptJsonViewerProps {
    /** 要顯示的資料（任何可 JSON 化的值） */
    data: unknown;
    /** 舊版資料；給了就顯示差異 */
    compare?: unknown;
    /** 一開始展開幾層（0 = 只有根） */
    expandDepth?: number;
    /** 複製路徑時的開頭，例如 'data' → data.items[0] */
    rootName?: string;
    /** 字串超過這個長度時截斷 */
    maxStringLength?: number;
    /** 陣列 / 物件一次顯示幾個子項 */
    pageSize?: number;
    toolbar?: boolean;
    searchable?: boolean;
    copyable?: boolean;
    title?: string;
    maxHeight?: number | null;
}
declare function reveal(path: JsonPath): void;
declare const __VLS_export: import("vue").DefineComponent<ChptJsonViewerProps, {
    expandAll: () => void;
    collapseAll: () => void;
    reveal: typeof reveal;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    copy: (detail: {
        text: string;
        kind: "value" | "path" | "all";
    }) => any;
    select: (detail: {
        path: JsonPath;
        pathText: string;
        value: unknown;
    }) => any;
}, string, import("vue").PublicProps, Readonly<ChptJsonViewerProps> & Readonly<{
    onCopy?: ((detail: {
        text: string;
        kind: "value" | "path" | "all";
    }) => any) | undefined;
    onSelect?: ((detail: {
        path: JsonPath;
        pathText: string;
        value: unknown;
    }) => any) | undefined;
}>, {
    title: string;
    toolbar: boolean;
    searchable: boolean;
    maxHeight: number | null;
    compare: undefined;
    pageSize: number;
    expandDepth: number;
    rootName: string;
    maxStringLength: number;
    copyable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
