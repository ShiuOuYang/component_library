/**
 * 魚骨圖（特性要因圖，ChptFishbone）的資料操作與版面
 *
 * 資料：問題（魚頭）+ 分類（大骨，預設 5M1E）+ 原因（最多 3 層：原因 → 次要原因 → 再次要原因）。
 * 原因可以標記：已驗證（verified）、主要原因（primary）、已排除（ruledOut）。
 * 所有操作都回傳新的物件（不改動傳入的資料），可以直接配合 v-model。
 */
export interface FishCause {
    id: string;
    text: string;
    verified?: boolean;
    primary?: boolean;
    ruledOut?: boolean;
    /** 備註（例如驗證方式、負責人） */
    note?: string;
    children?: FishCause[];
}
export interface FishCategory {
    id: string;
    label: string;
    causes: FishCause[];
}
export interface FishboneData {
    problem: string;
    categories: FishCategory[];
}
/** 5M1E：人、機、料、法、環、測 */
export declare const FISHBONE_5M1E: readonly ["man", "machine", "material", "method", "environment", "measurement"];
export type Fishbone5M1E = (typeof FISHBONE_5M1E)[number];
/** 最多幾層原因 */
export declare const FISHBONE_MAX_DEPTH = 3;
export declare function fishId(prefix?: string): string;
export declare function createFishbone(problem: string, categories: {
    id: string;
    label: string;
}[]): FishboneData;
export interface FishLocation {
    cause: FishCause;
    category: FishCategory;
    /** 0 = 直接接在大骨上的原因 */
    depth: number;
    parentId: string | null;
    /** 在兄弟中的位置 */
    index: number;
}
export declare function findCause(data: FishboneData, id: string): FishLocation | null;
/** 依閱讀順序（分類 → 原因深度優先）列出所有原因 */
export declare function flattenCauses(data: FishboneData): FishLocation[];
/**
 * 新增原因：parentId 為分類 id（接在大骨上）或原因 id（次要原因，超過最大層數時回傳 null）。
 * 回傳新資料與新原因的 id。
 */
export declare function addCause(data: FishboneData, parentId: string, text: string, id?: string): {
    data: FishboneData;
    id: string;
} | null;
export declare function updateCause(data: FishboneData, id: string, patch: Partial<Omit<FishCause, 'id' | 'children'>>): FishboneData;
/** 刪除原因（連同底下的次要原因） */
export declare function removeCause(data: FishboneData, id: string): FishboneData;
export declare function updateCategory(data: FishboneData, id: string, label: string): FishboneData;
export interface FishStats {
    categories: number;
    causes: number;
    primary: number;
    verified: number;
    ruledOut: number;
}
export declare function fishStats(data: FishboneData): FishStats;
/** 匯出成縮排的文字大綱（貼到 8D 報告） */
export declare function fishboneOutline(data: FishboneData, marks?: {
    primary: string;
    verified: string;
    ruledOut: string;
}): string;
export interface FishLayoutOptions {
    /** 每一列原因的高度 */
    rowH?: number;
    /** 第一層原因線的長度 */
    branchW?: number;
    /** 每深一層往左縮排 */
    indent?: number;
    /** 分類標籤的大小 */
    labelW?: number;
    labelH?: number;
    /** 魚頭的大小 */
    headW?: number;
    headH?: number;
    /** 每個大骨至少保留幾列（新增按鈕的位置） */
    minRows?: number;
}
export interface FishBone {
    category: FishCategory;
    side: 'top' | 'bottom';
    /** 大骨：從脊椎上的點（x1, y1）到標籤端（x2, y2） */
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    label: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    /** 下一個新原因的位置（新增按鈕） */
    addAt: {
        x: number;
        y: number;
    };
}
export interface FishRow {
    location: FishLocation;
    /** 原因線 */
    x1: number;
    x2: number;
    y: number;
    /** 次要原因連到上一層的垂直線（第一層為 null） */
    link: {
        x: number;
        y1: number;
        y2: number;
    } | null;
}
export interface FishLayout {
    width: number;
    height: number;
    spineY: number;
    spineX1: number;
    spineX2: number;
    head: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    bones: FishBone[];
    rows: FishRow[];
}
export declare function layoutFishbone(data: FishboneData, o?: FishLayoutOptions): FishLayout;
/** 依可用寬度（px）截斷文字 */
export declare function fitText(text: string, px: number, size?: number): string;
