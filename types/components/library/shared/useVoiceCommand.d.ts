import { type MaybeRefOrGetter, type Ref } from 'vue';
/**
 * useVoiceCommand — 語音指令（Web Speech API 的 SpeechRecognition）
 *
 * 戴手套、手上拿著零件時，用說的操作：「開始」「暫停」「完成十二件」「下一個」。
 * - 每個指令可以有多種說法（phrases）；比對前去掉空白、標點，全形半形一致（NFKC），大小寫不分
 * - 完全相同優先，其次是「以這個說法開頭」，再其次是「句子裡有這個說法」；同等級時較長的說法優先
 * - `args: 'number'` 抓說法後面的數字，中文數字也可以（十二、兩百零五、三點五、一二三）
 * - `continuous`：瀏覽器在安靜一陣子後會自己停，這裡會自動重新開始，直到呼叫 `stop()`
 * - 瀏覽器會給幾個候選結果，第一個對得上指令的就算
 * - `handle(text)`：打字或其他來源也走同一套比對（不支援語音的裝置可以用）
 *
 * Chrome（含 Android）、Edge、Safari 支援；Firefox 不支援。Chrome 會把聲音送到雲端辨識，工廠網路要能連外。
 * 沒有麥克風時用 `createSimulatedSpeechRecognition()` 開發、測試、展示。
 */
export interface VoiceCommand {
    id: string;
    /** 各種說法，例如 ['完成', '做好了'] */
    phrases: string[];
    /** 抓說法後面的參數：number 數字（含中文數字）、text 其餘文字 */
    args?: 'number' | 'text';
    /** 顯示用名稱 */
    label?: string;
}
export interface VoiceMatch {
    id: string;
    command: VoiceCommand;
    /** 對上的說法 */
    phrase: string;
    /** 辨識出的整句 */
    transcript: string;
    /** args 抓到的值 */
    value?: number | string;
    /** exact 完全相同、prefix 開頭、contains 句子裡有 */
    kind: 'exact' | 'prefix' | 'contains';
    /** 瀏覽器給的信心值 0–1（打字為 1） */
    confidence: number;
}
/** 比對用：NFKC、小寫、去掉空白與標點 */
export declare function normalizeSpeech(text: string): string;
/**
 * 從開頭讀一個數字：12、12.5、十二、兩百零五、三點五、一二三（逐字念的編號）、負三。
 * 後面的字（件、個…）忽略；開頭不是數字時回傳 null。
 */
export declare function parseSpokenNumber(text: string): number | null;
/** 找出最符合的指令；都對不上時 null */
export declare function matchVoiceCommand(transcript: string, commands: readonly VoiceCommand[], confidence?: number): VoiceMatch | null;
export interface SpeechAlternativeLike {
    transcript: string;
    confidence: number;
}
export interface SpeechResultLike {
    readonly isFinal: boolean;
    readonly length: number;
    readonly [index: number]: SpeechAlternativeLike;
}
export interface SpeechResultEventLike {
    resultIndex: number;
    results: {
        readonly length: number;
        readonly [index: number]: SpeechResultLike;
    };
}
export interface SpeechRecognitionLike {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    start(): void;
    stop(): void;
    abort(): void;
    onresult: ((event: SpeechResultEventLike) => void) | null;
    onerror: ((event: {
        error: string;
    }) => void) | null;
    onend: (() => void) | null;
    onstart: (() => void) | null;
}
/** unsupported 不支援、denied 沒有麥克風權限、no-microphone 找不到麥克風、network 連不到辨識服務、failed 其他 */
export type VoiceErrorKind = 'unsupported' | 'denied' | 'no-microphone' | 'network' | 'failed';
/** 這個瀏覽器能不能語音辨識 */
export declare function isVoiceSupported(): boolean;
export interface UseVoiceCommandOptions {
    commands: MaybeRefOrGetter<readonly VoiceCommand[]>;
    /** 辨識語言，預設 zh-TW */
    lang?: MaybeRefOrGetter<string>;
    /** 一直聽（安靜後自動重新開始），預設 true；false 時聽到一句就停 */
    continuous?: boolean;
    /** 對上指令 */
    onCommand?: (match: VoiceMatch) => void;
    /** 聽到但對不上任何指令 */
    onNoMatch?: (transcript: string) => void;
    onError?: (kind: VoiceErrorKind, detail: string) => void;
    /** 瀏覽器給幾個候選，預設 3 */
    maxAlternatives?: number;
    /** 替代 SpeechRecognition（測試、模擬）；getter 每次 start 時重新取得，回傳 undefined 用瀏覽器的 */
    recognition?: SpeechRecognitionLike | (() => SpeechRecognitionLike | undefined);
    /** 自動重新開始前等多久（ms），預設 300 */
    restartDelay?: number;
}
export interface UseVoiceCommandReturn {
    isSupported: boolean;
    /** 麥克風正在收音 */
    listening: Readonly<Ref<boolean>>;
    /** 使用者要聽（stop 之前為 true，包含自動重新開始的空檔） */
    enabled: Readonly<Ref<boolean>>;
    /** 最近一句（完整） */
    transcript: Readonly<Ref<string>>;
    /** 正在說的（還沒說完） */
    interim: Readonly<Ref<string>>;
    /** 最近一次對上的指令 */
    last: Readonly<Ref<VoiceMatch | null>>;
    error: Readonly<Ref<VoiceErrorKind | null>>;
    start: () => boolean;
    stop: () => void;
    toggle: () => boolean;
    /** 用一段文字跑比對（打字、其他來源）；回傳對上的指令 */
    handle: (text: string, confidence?: number) => VoiceMatch | null;
}
export declare function useVoiceCommand(options: UseVoiceCommandOptions): UseVoiceCommandReturn;
export interface SimulatedSpeechRecognition extends SpeechRecognitionLike {
    /** 模擬說一句；alternatives 是其他候選（例如同音字） */
    say: (text: string, options?: {
        alternatives?: string[];
        confidence?: number;
    }) => void;
    /** 模擬說到一半（還沒說完的字） */
    partial: (text: string) => void;
    /** 模擬瀏覽器在安靜後自己停止 */
    silence: () => void;
    /** 模擬錯誤（'not-allowed'、'network'、'no-speech'…） */
    error: (code: string) => void;
    readonly running: boolean;
    /** start() 被呼叫幾次 */
    readonly starts: number;
}
/**
 * 沒有麥克風時開發、測試、展示用：
 * const sim = createSimulatedSpeechRecognition()
 * useVoiceCommand({ commands, recognition: sim })
 * sim.say('完成十二件')
 */
export declare function createSimulatedSpeechRecognition(options?: {
    deny?: boolean;
}): SimulatedSpeechRecognition;
