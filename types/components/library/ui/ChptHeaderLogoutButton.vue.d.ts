/**
 * ChptHeaderLogoutButton（CHPT 主題） - 登出按鈕
 *
 * 純展示元件：只負責「確認 → 顯示載入中 → 回報結果」，
 * 實際的登出流程由使用端透過 onLogout 注入。
 *
 * 之前這裡直接 import 應用程式的 useAuth（它又相依 Pinia store 與 vue-router），
 * 等於把某一個應用的登入實作綁死在通用組件庫裡 —— 換一個專案就無法使用。
 *
 * ```vue
 * <script setup>
 * import { useAuth } from '@/composables/useAuth'
 * const { logout } = useAuth()
 * <\/script>
 *
 * <template>
 *   <ChptHeaderLogoutButton :on-logout="logout" @error="notify" />
 * </template>
 * ```
 */
type LogoutButtonSize = 'sm' | 'md';
type LogoutButtonVariant = 'soft-red' | 'solid-red' | 'outline-gray' | 'ghost' | 'primary';
interface ChptHeaderLogoutButtonProps {
    /** 尺寸 */
    size?: LogoutButtonSize;
    /** 樣式變體 */
    variant?: LogoutButtonVariant;
    /** 按鈕文字 */
    label?: string;
    /** 載入中的文字 */
    loadingLabel?: string;
    /** 按鈕的無障礙標題 */
    title?: string;
    /** 自訂 class */
    customClass?: string;
    /**
     * 實際的登出流程。可回傳 Promise，元件會在等待期間顯示載入狀態。
     * 未提供時只會發出 logout 事件。
     */
    onLogout?: () => void | Promise<void>;
    /** 點擊後是否先跳出確認視窗 */
    confirm?: boolean;
    /** 確認視窗的訊息 */
    confirmMessage?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptHeaderLogoutButtonProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (error: unknown) => any;
    logout: () => any;
}, string, import("vue").PublicProps, Readonly<ChptHeaderLogoutButtonProps> & Readonly<{
    onError?: ((error: unknown) => any) | undefined;
    onLogout?: (() => any) | undefined;
}>, {
    label: string;
    title: string;
    confirm: boolean;
    size: LogoutButtonSize;
    variant: LogoutButtonVariant;
    customClass: string;
    loadingLabel: string;
    onLogout: () => void | Promise<void>;
    confirmMessage: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
