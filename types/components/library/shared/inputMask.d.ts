/**
 * 格式化輸入（ChptMaskedInput）的格式解析與套用：序號、MAC、IP、電話、日期碼……
 *
 * 格式字串：
 * - `#` 數字、`A` 英文字母、`X` 英數字、`H` 十六進位、`*` 任意非空白字元（可用 tokens 自訂 / 覆寫）
 * - 字元後面加 `?` 表示可省略（例如 IP 的 `##?#?`：1～3 位數）
 * - `\` 跳脫：`\#` 是固定的 `#`
 * - 其他字元都是固定字元（分隔符號），使用者不用自己打，打了也會被接受
 *
 * 固定字元是「延遲」加上的：要等到它後面的字元被填入才出現（刪除時不會卡在分隔符號上）。
 */
export interface MaskTokenDef {
    /** 單一字元要符合的規則 */
    pattern: RegExp;
    /** 填入前轉換（大寫 / 小寫 / 自訂） */
    transform?: 'upper' | 'lower' | ((c: string) => string);
    /** 拒絕時的說明種類（語系用）：digit / letter / alnum / hex / any，或自訂文字 */
    kind?: string;
}
export declare const DEFAULT_MASK_TOKENS: Readonly<Record<string, MaskTokenDef>>;
/** 常用格式 */
export declare const MASK_PRESETS: Readonly<{
    /** IPv4：每段 1～3 位數（數值範圍用 validIPv4 檢查） */
    ipv4: "##?#?.##?#?.##?#?.##?#?";
    /** MAC 位址（搭配 uppercase） */
    mac: "HH:HH:HH:HH:HH:HH";
    date: "####-##-##";
    time: "##:##";
    /** 台灣手機 */
    twMobile: "09##-###-###";
    /** 台灣身分證字號（搭配 uppercase） */
    twId: "A#########";
}>;
export type MaskItem = {
    type: 'slot';
    token: string;
    def: MaskTokenDef;
    optional: boolean;
} | {
    type: 'literal';
    char: string;
};
export declare function parseMask(mask: string, tokens?: Readonly<Record<string, MaskTokenDef>>): MaskItem[];
export interface MaskResult {
    /** 格式化後的字串 */
    value: string;
    /** 只有使用者填入的字元（不含固定字元） */
    raw: string;
    /** value 每個字元是不是填入的字元（false = 固定字元），游標換算用 */
    slots: boolean[];
    /** 必填的位置都填了 */
    complete: boolean;
    /** 第一個還沒輸出的格式項目（提示底線從這裡開始） */
    next: number;
    /** 被拒絕的字元（不是分隔符號、也不是空白） */
    rejected: {
        char: string;
        kind?: string;
    }[];
}
export interface ApplyMaskOptions {
    /** 輸入只有填入字元（v-model 是 raw 時），不會拿來比對固定字元 */
    fromRaw?: boolean;
    /** 英文字母一律轉大寫 */
    uppercase?: boolean;
}
/** 把輸入（使用者打的、貼上的、或編輯後的整串）套上格式 */
export declare function applyMask(input: string, items: readonly MaskItem[], o?: ApplyMaskOptions): MaskResult;
/** 多個格式（例如市話 / 手機）：選能放進最多字元的那個；一樣多時選已完成的，再一樣選前面的 */
export declare function pickMask(input: string, masks: readonly (readonly MaskItem[])[], o?: ApplyMaskOptions): {
    index: number;
    result: MaskResult;
};
/** 位置 pos 之前有幾個填入的字元 */
export declare function rawIndexAt(slots: readonly boolean[], pos: number): number;
/** 第 n 個填入字元之後的位置（n = 0：第一個填入位置之前） */
export declare function caretForRaw(slots: readonly boolean[], n: number): number;
/**
 * 刪除（Backspace / Delete）：游標沒選取時跳過分隔符號、刪掉最近的填入字元。
 * 回傳刪除後的字串（再交給 applyMask）與刪除後游標前應有的填入字元數；沒東西可刪時回傳 null。
 */
export declare function deleteRange(value: string, slots: readonly boolean[], start: number, end: number, dir: 'back' | 'forward'): {
    text: string;
    caretRaw: number;
} | null;
/** 提示用的樣板：填入位置換成 placeholderChar */
export declare function maskTemplate(items: readonly MaskItem[], placeholderChar?: string): string;
/** 填入位置是不是都只收數字（手機跳數字鍵盤） */
export declare function isNumericMask(items: readonly MaskItem[]): boolean;
/** 一次完成：字串格式（或多個格式）套到值上 */
export declare function formatMask(value: string, mask: string | readonly string[], o?: ApplyMaskOptions & {
    tokens?: Readonly<Record<string, MaskTokenDef>>;
}): MaskResult & {
    maskIndex: number;
};
/** IPv4 每段 0～255、沒有多餘的前導 0 */
export declare function validIPv4(s: string): boolean;
