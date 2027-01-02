import { type TreeNode } from './ChptTree.vue';
/**
 * ChptTreeSelect（CHPT 主題） - 樹狀下拉選擇
 *
 * 選項有階層、又想收在一個欄位裡時用（部門、廠區 / 產線、料號分類）。
 * 裡面就是 ChptTree，所以鍵盤操作、搜尋高亮、父子三態勾選都一樣。
 *
 * - 單選：v-model 是節點 key；選到就關閉
 * - multiple：v-model 是勾選的 key 陣列（與 ChptTree 的 checked 相同：完整勾選的節點，含父節點）
 *   欄位上顯示的標籤由 displayStrategy 決定：
 *     parent（預設）整組都勾了就只顯示父節點；child 只顯示葉節點；all 全部顯示
 * - showPath：單選時顯示整條路徑（FAB-A / SMT / Line 1）
 *
 * 觸發鈕名稱 = 標籤 + 目前的值；面板是非模態 dialog，Escape 關閉並歸還焦點，
 * 搜尋框按 ↓ 進到樹裡。
 *
 * 懶載入（load）：與 ChptTree 相同。載入結果存在這一層、併回資料，
 * 所以關掉面板再打開不會重新載入；面板關著時才回來的結果也會留著。
 * 已選的值若在還沒載入的節點裡，欄位上沒有文字可顯示 —— 用 cacheData 先提供這些節點（至少 key / label）。
 */
type Key = string | number;
interface ChptTreeSelectProps {
    data: TreeNode[];
    modelValue?: Key | Key[] | null;
    multiple?: boolean;
    displayStrategy?: 'parent' | 'child' | 'all';
    /** 多選時欄位上最多顯示幾個標籤 */
    maxTagCount?: number;
    showPath?: boolean;
    separator?: string;
    filterable?: boolean;
    filterPlaceholder?: string;
    defaultExpandAll?: boolean;
    panelHeight?: string;
    label?: string;
    placeholder?: string;
    clearable?: boolean;
    disabled?: boolean;
    fullWidth?: boolean;
    errorText?: string;
    /** 懶載入：展開還沒有 children 的節點時取得子節點（同 ChptTree） */
    load?: (node: TreeNode) => Promise<TreeNode[]>;
    /** 已選值所在、但還沒載入的節點（只用來顯示欄位文字；showPath 時一併給祖先） */
    cacheData?: TreeNode[];
}
declare function open(): Promise<void>;
declare const __VLS_export: import("vue").DefineComponent<ChptTreeSelectProps, {
    open: typeof open;
    close: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: Key | Key[] | null) => any;
    load: (node: TreeNode, children: TreeNode[]) => any;
    "update:modelValue": (value: Key | Key[] | null) => any;
    "load-error": (node: TreeNode, error: unknown) => any;
}, string, import("vue").PublicProps, Readonly<ChptTreeSelectProps> & Readonly<{
    onChange?: ((value: Key | Key[] | null) => any) | undefined;
    onLoad?: ((node: TreeNode, children: TreeNode[]) => any) | undefined;
    "onUpdate:modelValue"?: ((value: Key | Key[] | null) => any) | undefined;
    "onLoad-error"?: ((node: TreeNode, error: unknown) => any) | undefined;
}>, {
    load: (node: TreeNode) => Promise<TreeNode[]>;
    disabled: boolean;
    label: string;
    fullWidth: boolean;
    modelValue: Key | Key[] | null;
    placeholder: string;
    clearable: boolean;
    errorText: string;
    multiple: boolean;
    filterable: boolean;
    maxTagCount: number;
    separator: string;
    defaultExpandAll: boolean;
    filterPlaceholder: string;
    displayStrategy: "parent" | "child" | "all";
    showPath: boolean;
    panelHeight: string;
    cacheData: TreeNode[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
