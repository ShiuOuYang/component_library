/**
 * JSON 檢視器（ChptJsonViewer）：攤平成列、路徑字串、搜尋、全部展開、差異比對。
 */
export type JsonType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null' | 'undefined' | 'other';
export type JsonPath = (string | number)[];
export declare function jsonType(v: unknown): JsonType;
/** 子項（物件依鍵的原順序、陣列依索引） */
export declare function childrenOf(v: unknown): [string | number, unknown][];
/** 路徑 → 可貼回程式的字串：data.items[3]["a-b"] */
export declare function pathString(path: JsonPath, root?: string): string;
/** 路徑的唯一鍵（內部用；與 pathString 不同，不會有歧義） */
export declare const pathKey: (path: JsonPath) => string;
export interface JsonRow {
    path: JsonPath;
    key: string;
    /** 鍵（根為 null） */
    name: string | number | null;
    depth: number;
    type: JsonType;
    value: unknown;
    /** 物件 / 陣列的子項數 */
    size: number;
    expanded: boolean;
    /** 「還有 N 項」的列（陣列很長時） */
    more?: {
        remaining: number;
        parentKey: string;
    };
}
/**
 * 依展開狀態攤平。pageSize：每個容器最多先顯示幾個子項（其餘收成「還有 N 項」，shown 記錄已經多顯示到哪）。
 */
export declare function flattenJson(value: unknown, expanded: ReadonlySet<string>, opts?: {
    pageSize?: number;
    shown?: ReadonlyMap<string, number>;
}): JsonRow[];
/**
 * 要列出來的一列
 * @internal
 */
export interface ShownRow extends JsonRow {
    /** 舊版有、新版沒有的 */
    removed?: true;
}
/** 刪除的項目接在它的容器最後；容器收著的不列 */
export declare function withRemoved(rows: readonly JsonRow[], removed: JsonDiff['removed']): ShownRow[];
/** 每一列在它那一層是第幾個、那一層總共幾個；「還有 N 項」的那些也算 */
export declare function placesOf(rows: readonly ShownRow[]): {
    at: number;
    group: {
        size: number;
    };
}[];
/** 這條路徑上的每一個容器要列到第幾個，才看得到它：[容器的鍵, 幾個] */
export declare function neededBy(value: unknown, path: JsonPath): [key: string, count: number][];
/** 全部容器的鍵（展開全部用）；maxDepth 限制深度（根 = 0） */
export declare function containerKeys(value: unknown, maxDepth?: number): string[];
/** 搜尋鍵名或基本型別的值（不分大小寫）→ 符合的路徑 */
export declare function searchJson(value: unknown, query: string): JsonPath[];
/** 某條路徑的所有上層鍵（展開到看得到用） */
export declare function ancestorPathKeys(path: JsonPath): string[];
export type JsonChange = 'added' | 'removed' | 'changed';
export interface JsonDiff {
    /** 新版的路徑鍵 → 變更（changed 也標在上層容器上） */
    changes: Map<string, JsonChange>;
    /** 舊版有、新版沒有的項目（掛在新版的哪個容器下） */
    removed: {
        parentKey: string;
        path: JsonPath;
        name: string | number;
        value: unknown;
    }[];
    count: {
        added: number;
        removed: number;
        changed: number;
    };
}
/** 比對兩份 JSON（物件依鍵、陣列依索引） */
export declare function diffJson(before: unknown, after: unknown): JsonDiff;
/** 值的簡短預覽（給收合的容器與長字串） */
export declare function previewValue(v: unknown, maxLength: number): {
    text: string;
    truncated: boolean;
};
