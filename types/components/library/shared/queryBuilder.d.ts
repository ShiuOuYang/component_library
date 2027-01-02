/**
 * 條件建構器（ChptQueryBuilder）的資料模型：欄位、運算子、巢狀 AND / OR 群組；驗證、評估（前端篩選）與結構操作。
 */
export type QbFieldType = 'text' | 'number' | 'date' | 'select' | 'boolean';
export type QbOperator = 'eq' | 'neq' | 'contains' | 'notContains' | 'startsWith' | 'endsWith' | 'gt' | 'gte' | 'lt' | 'lte' | 'between' | 'in' | 'notIn' | 'empty' | 'notEmpty';
export interface QbOption {
    label: string;
    value: string | number | boolean;
}
export interface QbField {
    key: string;
    label: string;
    type: QbFieldType;
    /** select 的選項 */
    options?: QbOption[];
    /** 限定可用的運算子；不給時依型別 */
    operators?: QbOperator[];
}
export interface QbRule {
    id: string;
    field: string;
    op: QbOperator;
    value?: unknown;
}
export interface QbGroup {
    id: string;
    combinator: 'and' | 'or';
    /** 整組取反 */
    not?: boolean;
    rules: QbNode[];
}
export type QbNode = QbRule | QbGroup;
export declare const isGroup: (n: QbNode) => n is QbGroup;
/** 欄位可用的運算子 */
export declare function operatorsFor(field: QbField): QbOperator[];
/** 這個運算子需要幾個值：0（empty）、1、2（between）、'list'（in） */
export declare function valueArity(op: QbOperator): 0 | 1 | 2 | 'list';
/** 運算子對應的預設值 */
export declare function defaultValue(field: QbField, op: QbOperator): unknown;
/** 產生 id（不需要全域唯一，同一棵樹內不重複即可） */
export declare const qbId: () => string;
export declare function createRule(field: QbField): QbRule;
export declare function createGroup(rules?: QbNode[], combinator?: 'and' | 'or'): QbGroup;
/** 改一個節點（規則或群組） */
export declare function updateNode(root: QbGroup, id: string, patch: Partial<QbRule> | Partial<QbGroup>): QbGroup;
/** 移除節點（根群組不能移除） */
export declare function removeNode(root: QbGroup, id: string): QbGroup;
/** 在某個群組最後加一個節點 */
export declare function appendNode(root: QbGroup, groupId: string, node: QbNode): QbGroup;
export declare function findNode(root: QbGroup, id: string): QbNode | null;
/** 移動節點到某個群組的第 index 個位置；不能把群組移到自己裡面 */
export declare function moveNode(root: QbGroup, id: string, toGroupId: string, index: number): QbGroup;
/** 群組的深度（根 = 1） */
export declare function depthOf(root: QbGroup, id: string): number;
export declare function countRules(root: QbGroup): number;
export type QbError = 'field' | 'value' | 'range' | 'emptyGroup';
/** 驗證：回傳節點 id → 錯誤（沒有錯誤時是空的 Map） */
export declare function validateQuery(root: QbGroup, fields: readonly QbField[]): Map<string, QbError>;
/** 某一列是否符合條件；空群組視為符合，未知欄位的規則略過 */
export declare function evaluateQuery(root: QbGroup, row: Record<string, any>, fields: readonly QbField[]): boolean;
export interface QbTextLabels {
    and: string;
    or: string;
    not: string;
    ops: Record<QbOperator, string>;
    between: (lo: string, hi: string) => string;
    list: (items: string[]) => string;
    yes: string;
    no: string;
    empty: string;
}
/** 可讀的條件文字（巢狀群組加括號） */
export declare function describeQuery(root: QbGroup, fields: readonly QbField[], l: QbTextLabels): string;
