import { type ComputedRef, type Ref } from 'vue';
/**
 * useDarkMode（CHPT 主題） - 深色模式的唯一真實來源
 *
 * 在此之前專案有四套互不相通的機制：tailwind.config 沒設 darkMode（落回 media）、
 * 切換鈕往 <body> 加 .dark-mode、元件寫 Tailwind 的 dark: 前綴、舊的
 * src/style.css（已移除）用 prefers-color-scheme。
 * 結果按下切換鈕時 dark: 一個都不會生效。
 *
 * 現在統一為 class 策略：
 *   1. tailwind.config.js 設 darkMode: 'class'
 *   2. 本 composable 在 <html> 掛 / 卸 `.dark` → Tailwind 的 dark: 生效
 *   3. tokensPlugin.js 在 `.dark` 下覆寫 CSS 變數 → scoped CSS 自動翻轉
 *   4. 同時保留 <body> 的 .dark-mode / data-dark-mode，舊有樣式零改動
 *
 * 用法：
 * ```ts
 * import { useDarkMode } from '@/components/library/shared/useDarkMode'
 *
 * const { isDark, mode, toggle, setMode } = useDarkMode()
 * toggle()            // light ⇄ dark
 * setMode('system')   // 跟隨作業系統
 * ```
 *
 * 應用程式進入點請呼叫一次 `initDarkMode()`（main.js 已接），
 * 以便在首次渲染前套用使用者上次的選擇。
 */
/** 主題模式：明確指定亮/暗，或跟隨作業系統 */
export type ChptThemeMode = 'light' | 'dark' | 'system';
/** localStorage 鍵名 */
export declare const THEME_STORAGE_KEY = "chpt-theme";
/** 設定主題模式 */
declare function setMode(next: ChptThemeMode): void;
/** 明暗互切；目前為 system 時，切到與現況相反的明確模式 */
declare function toggle(): void;
/**
 * 列印期間暫時切回淺色（不寫入偏好）；回傳解除函式，可重複呼叫但只會解除一次。
 * usePrint 會自動呼叫；自己處理列印流程時也可以用。
 */
export declare function holdLightForPrint(): () => void;
/**
 * 初始化：套用已儲存的偏好並開始監聽作業系統變化。
 * 可重複呼叫，只有第一次會真正執行。
 */
export declare function initDarkMode(): void;
export declare function useDarkMode(): {
    /** 目前是否為深色（唯讀） */
    isDark: ComputedRef<boolean>;
    /** 目前模式：light / dark / system（唯讀，請用 setMode 變更） */
    mode: Readonly<Ref<ChptThemeMode, ChptThemeMode>>;
    /** 作業系統是否偏好深色（唯讀） */
    systemDark: Readonly<Ref<boolean, boolean>>;
    setMode: typeof setMode;
    toggle: typeof toggle;
};
export default useDarkMode;
