import { type KioskBlock } from '../shared/useKioskMode';
/**
 * ChptKioskMode（CHPT 主題） - 現場平板模式
 *
 * 工站平板、報工機進入「鎖定」狀態：全螢幕、螢幕常亮，擋掉上一頁、長按選單、縮放、重新整理。
 * - `v-model` 開關；從按鈕進入時建議直接呼叫 ref 的 `enter()`（瀏覽器只允許在點擊當下全螢幕）
 * - 離開：長按畫面角落（`corner`，預設右上）`hold-ms` 毫秒，輸入 PIN 碼
 * - `pin` 給字串直接比對；給函式由父層驗證（例如打 API），回傳 true / false
 * - 連續錯 `max-attempts` 次鎖定 `lockout` 毫秒
 * - 使用者按 Esc 離開全螢幕時蓋上「回到全螢幕」，點一下回去
 * - 被擋下時（上一頁、重新整理）在下方短暫提示怎麼離開
 *
 * 瀏覽器擋不掉 Home 鍵、切換 App；要完全鎖住請搭配 iPad「引導式存取」、Android「螢幕固定」或 Chrome kiosk 參數。
 */
type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
interface ChptKioskModeProps {
    /** 平板模式開著 */
    modelValue?: boolean;
    /** 離開用的 PIN 碼；或驗證函式 */
    pin: string | ((pin: string) => boolean | Promise<boolean>);
    /** PIN 碼長度（pin 是函式時使用；字串時取字串長度） */
    pinLength?: number;
    /** 長按哪個角落離開 */
    corner?: Corner;
    /** 要按住多久（毫秒） */
    holdMs?: number;
    /** 角落感應區大小（px） */
    cornerSize?: number;
    /** 全螢幕 */
    fullscreen?: boolean;
    /** 螢幕常亮 */
    keepAwake?: boolean;
    /** 擋上一頁 */
    blockBack?: boolean;
    /** 擋長按 / 右鍵選單 */
    blockContextMenu?: boolean;
    /** 擋縮放 */
    blockZoom?: boolean;
    /** 擋重新整理，關閉分頁時確認 */
    blockReload?: boolean;
    /** 不能長按選取文字 */
    blockSelection?: boolean;
    /** 被擋下時顯示怎麼離開 */
    showHint?: boolean;
    /** 連續錯幾次鎖定（0 不鎖） */
    maxAttempts?: number;
    /** 鎖定多久（毫秒） */
    lockout?: number;
}
/** 進入平板模式（在點擊當下呼叫才能全螢幕） */
declare function enter(): Promise<boolean>;
/** 不用 PIN 直接離開（例如後台遠端解除） */
declare function exit(): Promise<void>;
/** 打開輸入 PIN 的視窗 */
declare function openExit(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptKioskModeProps, {
    enter: typeof enter;
    exit: typeof exit;
    openExit: typeof openExit;
    resumeFullscreen: () => Promise<boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (kind: "locked" | "pin") => any;
    enter: () => any;
    "update:modelValue": (value: boolean) => any;
    exit: () => any;
    blocked: (kind: KioskBlock) => any;
}, string, import("vue").PublicProps, Readonly<ChptKioskModeProps> & Readonly<{
    onError?: ((kind: "locked" | "pin") => any) | undefined;
    onEnter?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((value: boolean) => any) | undefined;
    onExit?: (() => any) | undefined;
    onBlocked?: ((kind: KioskBlock) => any) | undefined;
}>, {
    fullscreen: boolean;
    lockout: number;
    modelValue: boolean;
    showHint: boolean;
    keepAwake: boolean;
    maxAttempts: number;
    pinLength: number;
    corner: Corner;
    holdMs: number;
    cornerSize: number;
    blockBack: boolean;
    blockContextMenu: boolean;
    blockZoom: boolean;
    blockReload: boolean;
    blockSelection: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
