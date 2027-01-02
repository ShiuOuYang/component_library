/**
 * ChptTree（CHPT 主題） - 樹狀清單
 *
 * 用途：有階層的資料 —— 組織 / 廠區 / 產線、料號 BOM、權限設定。
 * 支援單選（v-model）與多選勾選（v-model:checked，父子三態連動）、篩選並高亮。
 *
 * 行為照 WAI-ARIA 的 tree：
 *   - 整棵樹只有一個 Tab 停駐點；↑ ↓ 在看得到的節點間移動
 *   - → 展開，已展開時移到第一個子節點；← 收合，已收合時移到父節點
 *   - Home / End 到頭尾；Enter 選取；Space 勾選（checkable）或選取；* 展開同層所有節點
 *   - 打字跳到該字開頭的節點
 *
 * 勾選規則：勾父節點 = 勾所有未停用的子孫；子節點部分勾選時父節點是「部分」（aria-checked="mixed"）。
 * v-model:checked 回傳所有「完整勾選」的節點 key（含父節點），與 Element Plus 的 getCheckedKeys 相同。
 *
 * 懶載入（load）：沒有 children、也沒標 isLeaf 的節點視為「還沒載入」，第一次展開時呼叫 load(node) 取得子節點。
 *   - 載入中箭頭換成轉圈、treeitem 加 aria-busy；失敗時該列顯示「重試」（或按 →），不會自動重打
 *   - 回傳空陣列就變成葉節點；載過的結果會留著，要重抓用 reload(key)
 *   - 已勾選的父節點載入子節點時，子節點跟著勾選
 *   - 篩選、expandAll 只看已載入的節點（不會為了篩選或全部展開把整棵樹載下來）
 */
export interface TreeNode {
    key: string | number;
    label: string;
    children?: TreeNode[];
    disabled?: boolean;
    /** Material Symbols 圖示 */
    icon?: string;
    /** 懶載入時標記為葉節點（不會出現展開箭頭、不會呼叫 load） */
    isLeaf?: boolean;
    [extra: string]: any;
}
type Key = string | number;
interface ChptTreeProps {
    data: TreeNode[];
    /** v-model：單選的節點 key */
    modelValue?: Key | null;
    /** 可以點選（單選）節點 */
    selectable?: boolean;
    /** 顯示勾選框（多選） */
    checkable?: boolean;
    /** v-model:checked：勾選的 key */
    checked?: Key[];
    /** v-model:expanded：展開的 key；不給時元件自己管理 */
    expanded?: Key[];
    /** 預設全部展開 */
    defaultExpandAll?: boolean;
    /** 篩選文字：顯示符合的節點與其祖先，並自動展開、高亮 */
    filterText?: string;
    /** 每一層縮排（px） */
    indent?: number;
    /** 列高 */
    size?: 'sm' | 'md';
    /** 樹的名稱（給螢幕閱讀器） */
    ariaLabel?: string;
    /** 沒有資料時的文字 */
    emptyText?: string;
    /** 懶載入：展開還沒有 children 的節點時呼叫，回傳子節點 */
    load?: (node: TreeNode) => Promise<TreeNode[]>;
}
/** 丟掉節點的載入結果；展開中就重新載入 */
declare function reload(key: Key): void;
declare var __VLS_25: {
    node: TreeNode;
    level: number;
}, __VLS_33: {
    node: TreeNode;
    level: number;
};
type __VLS_Slots = {} & {
    label?: (props: typeof __VLS_25) => any;
} & {
    extra?: (props: typeof __VLS_33) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptTreeProps, {
    expandAll: () => void;
    collapseAll: () => void;
    /** 所有完整勾選的節點（含父節點） */
    getCheckedNodes: () => TreeNode[];
    /** 部分勾選的父節點 key（例如送出「有權限的模組」時需要一起帶上） */
    getHalfCheckedKeys: () => Key[];
    focus: () => void;
    /** 懶載入：丟掉某個節點已載入的子節點，展開中就重新載入 */
    reload: typeof reload;
    /** 依 key 找節點（含懶載入回來的） */
    getNode: (key: Key) => TreeNode | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    load: (node: TreeNode, children: TreeNode[]) => any;
    select: (node: TreeNode) => any;
    "update:modelValue": (key: Key) => any;
    expand: (node: TreeNode, expanded: boolean) => any;
    check: (node: TreeNode, checked: boolean, keys: Key[]) => any;
    "update:checked": (keys: Key[]) => any;
    "update:expanded": (keys: Key[]) => any;
    "load-error": (node: TreeNode, error: unknown) => any;
}, string, import("vue").PublicProps, Readonly<ChptTreeProps> & Readonly<{
    onLoad?: ((node: TreeNode, children: TreeNode[]) => any) | undefined;
    onSelect?: ((node: TreeNode) => any) | undefined;
    "onUpdate:modelValue"?: ((key: Key) => any) | undefined;
    onExpand?: ((node: TreeNode, expanded: boolean) => any) | undefined;
    onCheck?: ((node: TreeNode, checked: boolean, keys: Key[]) => any) | undefined;
    "onUpdate:checked"?: ((keys: Key[]) => any) | undefined;
    "onUpdate:expanded"?: ((keys: Key[]) => any) | undefined;
    "onLoad-error"?: ((node: TreeNode, error: unknown) => any) | undefined;
}>, {
    load: (node: TreeNode) => Promise<TreeNode[]>;
    checked: Key[];
    size: "sm" | "md";
    modelValue: Key | null;
    ariaLabel: string;
    emptyText: string;
    expanded: Key[];
    indent: number;
    selectable: boolean;
    defaultExpandAll: boolean;
    checkable: boolean;
    filterText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
