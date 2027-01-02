import { type MaybeRefOrGetter, type Ref } from 'vue';
/**
 * useSpeech — 語音播報（Web Speech API 的 speechSynthesis）
 *
 * 安東呼叫、設備警報、揀料指示：現場的人不一定盯著螢幕，用唸的比較快。
 *
 * - speak(text)：排進佇列，一句唸完才唸下一句；回傳 Promise（唸完 true，被取消或失敗 false）
 * - interrupt：緊急的直接插隊（取消目前與排隊中的）
 * - repeat：同一句唸幾次（呼叫通常唸兩次）；dedupeMs：同一句話短時間內不重複排隊
 * - 依 lang 自動挑語音（zh-TW → zh-HK → zh-*），也可以指定 voice
 * - muted：現場可以一鍵靜音；不支援時 speak 直接回傳 false，不會丟錯
 *
 * ⚠️ Chrome / Safari 要求頁面先有一次使用者操作（點擊、按鍵）才允許發聲，
 *    看板頁面請放一個「啟用語音」按鈕，按下時先唸一句（例如「語音已啟用」）。
 */
export interface SpeakOptions {
    /** 語言（BCP 47），預設 useSpeech 的 lang */
    lang?: string;
    /** 語音名稱或 voiceURI；找不到時依 lang 挑 */
    voice?: string;
    /** 0.1–10，預設 1 */
    rate?: number;
    /** 0–2，預設 1 */
    pitch?: number;
    /** 0–1，預設 1 */
    volume?: number;
    /** 唸幾次，預設 1 */
    repeat?: number;
    /** 取消目前與排隊中的，立刻唸這句 */
    interrupt?: boolean;
}
export interface UseSpeechOptions extends Omit<SpeakOptions, 'interrupt' | 'lang' | 'voice' | 'rate' | 'pitch' | 'volume'> {
    /** 預設語言；不給時用 <html lang>，再沒有用瀏覽器語言 */
    lang?: MaybeRefOrGetter<string | undefined>;
    voice?: MaybeRefOrGetter<string | undefined>;
    rate?: MaybeRefOrGetter<number | undefined>;
    pitch?: MaybeRefOrGetter<number | undefined>;
    volume?: MaybeRefOrGetter<number | undefined>;
    /** 同一句話在這段時間（ms）內已經在佇列或剛唸過時不再排隊，預設 0（不檢查） */
    dedupeMs?: number;
    /** 一句話之間的間隔（ms），預設 300 */
    gap?: number;
    /** 靜音 */
    muted?: MaybeRefOrGetter<boolean | undefined>;
}
export interface UseSpeechReturn {
    isSupported: boolean;
    /** 正在唸 */
    speaking: Readonly<Ref<boolean>>;
    /** 正在唸的那句 */
    current: Readonly<Ref<string | null>>;
    /** 排隊中的句子（不含正在唸的） */
    queue: Readonly<Ref<readonly string[]>>;
    /** 可用的語音（瀏覽器非同步載入，一開始可能是空的） */
    voices: Readonly<Ref<readonly SpeechSynthesisVoice[]>>;
    /** 最近一次失敗的原因（例如 'not-allowed'：還沒有使用者操作） */
    error: Readonly<Ref<string | null>>;
    speak: (text: string, options?: SpeakOptions) => Promise<boolean>;
    /** 停止並清空佇列 */
    cancel: () => void;
    pause: () => void;
    resume: () => void;
}
/**
 * 挑語音：先找名稱 / voiceURI 符合 preferred 的；再找語言完全相同的（本機語音優先）；
 * 再找同語系（zh-TW 找不到時 zh-HK、zh-CN）。都沒有時 null（交給瀏覽器預設）。
 */
export declare function pickVoice(voices: readonly SpeechSynthesisVoice[], lang: string | undefined, preferred?: string): SpeechSynthesisVoice | null;
export declare function useSpeech(options?: UseSpeechOptions): UseSpeechReturn;
