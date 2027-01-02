import { type ComputedRef, type MaybeRefOrGetter } from 'vue';
/**
 * usePermission - 權限控制
 *
 * 在 App 最外層（或登入後的版面）提供目前使用者的權限，底下的元件用 can() 判斷：
 * ```ts
 * // App.vue / Layout.vue
 * providePermission({ permissions: () => user.value?.permissions, roles: () => user.value?.roles, rolePermissions: { admin: ['*'] } })
 *
 * // 任一子元件
 * const { can } = usePermission()
 * can('order:edit')                       // 有這個權限
 * can(['order:edit', 'order:approve'])    // 有其中一個
 * can(['order:edit', 'order:approve'], 'all')  // 全部都要有
 * ```
 * - 萬用字元：擁有 `order:*` 等於有 `order:edit`、`order:edit:price`；擁有 `*` 等於全部權限
 * - roles + rolePermissions：角色展開成權限，和 permissions 合併
 * - 權限可以是 ref / getter（登入、切換身分時即時更新）
 * - 沒有 providePermission 時一律「沒有權限」（安全預設），開發模式會提醒一次
 * - 路由守衛等元件外的地方：用 createPermission() 建一個 checker，再交給 providePermission(checker) 共用
 *
 * ⚠️ 前端權限只是「不顯示做不到的事」，真正的檢查一定要在後端做。
 */
/** 權限需求：一個權限、多個權限，或自訂判斷 */
export type PermissionRequirement = string | readonly string[] | ((checker: PermissionChecker) => boolean);
/** any：有其中一個即可；all：全部都要有 */
export type PermissionMode = 'any' | 'all';
export interface PermissionOptions {
    /** 目前使用者擁有的權限 */
    permissions?: MaybeRefOrGetter<Iterable<string> | null | undefined>;
    /** 目前使用者的角色 */
    roles?: MaybeRefOrGetter<Iterable<string> | null | undefined>;
    /** 角色 → 權限 */
    rolePermissions?: MaybeRefOrGetter<Record<string, readonly string[]> | null | undefined>;
    /** 權限階層分隔字元，預設 ':' */
    separator?: string;
}
export interface PermissionChecker {
    /** 展開後擁有的全部權限（包含角色帶來的） */
    granted: ComputedRef<ReadonlySet<string>>;
    /** 擁有的角色 */
    roles: ComputedRef<ReadonlySet<string>>;
    /** 是否符合權限需求；空字串 / 空陣列視為不需要權限 */
    can: (required: PermissionRequirement, mode?: PermissionMode) => boolean;
    /** 是否有這個角色（陣列：有其中一個） */
    hasRole: (role: string | readonly string[]) => boolean;
}
/**
 * 單一權限比對（含萬用字元）
 * granted 有 `*`、本身、或任一層的 `前綴:*` 都算有權限
 */
export declare function matchPermission(granted: ReadonlySet<string>, required: string, separator?: string): boolean;
/** 建立一個權限 checker（不需要在元件裡；路由守衛也能用） */
export declare function createPermission(options?: PermissionOptions): PermissionChecker;
/** 提供權限給底下的元件（ChptCan、v-can、usePermission）；回傳 checker */
export declare function providePermission(source: PermissionOptions | PermissionChecker): PermissionChecker;
/** 取得上層 providePermission 提供的 checker */
export declare function usePermission(): PermissionChecker;
/**
 * 給 v-can 用：從元件實例找 provider（指令裡不能呼叫 inject）
 * @internal
 */
export declare function resolvePermission(provides: Record<string | symbol, unknown> | null | undefined): PermissionChecker;
