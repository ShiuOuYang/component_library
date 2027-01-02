/**
 * useHotkey — 註冊鍵盤快捷鍵
 *
 * - 快捷鍵字串與 ChptCommandPalette 相同：'mod+s'（Mac ⌘S、其他平台 Ctrl+S）、'shift+?'、'esc'、'g'
 * - 注音 / 中文輸入法選字中（isComposing）不觸發
 * - 預設：有 Ctrl / ⌘ / Alt 的組合鍵在輸入框裡也會觸發（Ctrl+S 存檔），單鍵（/、j、?）在輸入框裡不觸發，免得打字時被攔截
 * - 元件卸載（或 effect scope 結束）時自動移除
 * - 給 description 的快捷鍵會登記到 useHotkeyList()，可以拿來做「快捷鍵說明」面板
 */
import { type ComputedRef, type MaybeRefOrGetter } from 'vue';
export interface UseHotkeyOptions {
    /** 是否啟用（可給 ref / getter，例如對話框開著時才啟用） */
    enabled?: MaybeRefOrGetter<boolean>;
    /** 監聽的對象；預設 window。給元素時只有焦點在元素裡才觸發 */
    target?: MaybeRefOrGetter<EventTarget | null | undefined>;
    /** 監聽 keydown（預設）或 keyup */
    event?: 'keydown' | 'keyup';
    /** 觸發時呼叫 preventDefault（預設 true，例如攔下瀏覽器的 Ctrl+S） */
    preventDefault?: boolean;
    /** 觸發時呼叫 stopPropagation（預設 false） */
    stopPropagation?: boolean;
    /** 焦點在輸入框時是否觸發；預設依快捷鍵而定：有 Ctrl / ⌘ / Alt 才觸發 */
    inInputs?: boolean;
    /** 長按時重複觸發（預設 false） */
    repeat?: boolean;
    /** 說明文字；有給才會登記到 useHotkeyList() */
    description?: string;
    /** 分組（說明面板用，例如「編輯」「導覽」） */
    group?: string;
}
export interface HotkeyEntry {
    id: number;
    hotkeys: string[];
    description: string;
    group: string;
    enabled: boolean;
}
export interface UseHotkeyReturn {
    /** 移除監聽（也會從說明清單移除） */
    stop: () => void;
}
/** 焦點是否在可輸入文字的地方（input / textarea / select / contenteditable） */
export declare function isEditableTarget(el: EventTarget | null | undefined): boolean;
/**
 * 註冊快捷鍵。
 *
 * @example
 * useHotkey('mod+s', () => save(), { description: '儲存' })
 * useHotkey(['/', 'mod+k'], () => searchInput.value?.focus(), { description: '搜尋' })
 */
export declare function useHotkey(hotkey: MaybeRefOrGetter<string | string[]>, handler: (event: KeyboardEvent, hotkey: string) => void, options?: UseHotkeyOptions): UseHotkeyReturn;
/**
 * 目前登記的快捷鍵（有 description 的 useHotkey），依註冊順序；
 * enabled 反映當下是否啟用。拿來做「按 ? 顯示快捷鍵」的說明面板。
 */
export declare function useHotkeyList(): ComputedRef<HotkeyEntry[]>;
