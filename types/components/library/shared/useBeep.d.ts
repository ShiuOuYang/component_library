import { type MaybeRefOrGetter, type Ref } from 'vue';
/**
 * useBeep — 提示音（Web Audio，不需要音檔）
 *
 * 掃描成功「嗶」、錯誤「嘟嘟」、警告、作業完成：現場的人眼睛在工件上，聽聲音就知道結果。
 *
 * - 內建 ok / ng / warn / done / tap 五種，也可以自己給音（頻率、長度、間隔、波形）
 * - 全站共用一個 AudioContext；第一次點擊或按鍵時自動解鎖（瀏覽器規定要有使用者操作才能出聲）
 * - 還沒有使用者操作前的提示音直接略過，不會累積到解鎖時一次響出來
 * - 靜音與音量是全站共用的設定，存在 localStorage（換頁、重新整理都還在）；ChptSoundToggle 就是改這個
 * - muted 選項是這個呼叫者自己的靜音（例如元件的 sound=false），和全站靜音是「或」的關係
 */
export type BeepPreset = 'ok' | 'ng' | 'warn' | 'done' | 'tap';
export interface BeepTone {
    /** 頻率（Hz） */
    frequency: number;
    /** 長度（ms） */
    duration: number;
    /** 相對於第一個音的延遲（ms），預設 0 */
    delay?: number;
    /** 波形，預設 sine */
    type?: OscillatorType;
    /** 這個音的音量倍率 0–1，預設 1 */
    gain?: number;
}
/** 內建提示音 */
export declare const BEEP_PRESETS: Readonly<Record<BeepPreset, readonly BeepTone[]>>;
export interface UseBeepOptions {
    /** 這個呼叫者自己的靜音（和全站靜音是「或」） */
    muted?: MaybeRefOrGetter<boolean | undefined>;
    /** 這個呼叫者的音量倍率 0–1，預設 1（再乘上全站音量） */
    volume?: MaybeRefOrGetter<number | undefined>;
}
export interface UseBeepReturn {
    /** 瀏覽器支援 Web Audio */
    isSupported: boolean;
    /** 全站靜音（可寫，會記住） */
    muted: Ref<boolean>;
    /** 全站音量 0–1（可寫，會記住） */
    volume: Ref<number>;
    /** 已解鎖（有過使用者操作、可以出聲） */
    unlocked: Readonly<Ref<boolean>>;
    /** 播放；回傳是否真的出聲（靜音、不支援、尚未解鎖時 false） */
    play: (sound: BeepPreset | readonly BeepTone[]) => boolean;
    /** 在使用者操作的事件處理裡呼叫，立刻解鎖 */
    unlock: () => Promise<boolean>;
    /** 切換全站靜音，回傳切換後是否靜音 */
    toggleMute: () => boolean;
}
/** 全站設定存在這個 key */
export declare const BEEP_STORAGE_KEY = "chpt-sound";
export declare function useBeep(options?: UseBeepOptions): UseBeepReturn;
