import type { CellPos } from '../formula/cellRef';
/** 從哪一格點到哪一格；點標題的是整欄、整列 */
export interface Pick {
    axis: 'cell' | 'row' | 'col';
    from: CellPos;
    to: CellPos;
}
interface Host {
    /** 正在打公式的輸入框；沒有在打的是 null */
    input: () => HTMLInputElement | null;
    /** 打的字 */
    text: () => string;
    /** 換成這樣 */
    retype: (text: string) => void;
    /** 點的那一塊在公式裡怎麼寫；before 是它前面的字 */
    write: (pick: Pick, before: string) => string;
}
/**
 * 打公式時點格子，把位址帶進公式。接著點別的就換掉那一段，打了別的字才算定下來。
 *
 * ⚠️ 原本一點別的格子，打到一半的 =SUM( 就收下來寫進格子：位址只能看著欄名、列號自己打
 */
export declare function usePointing({ input, text, retype, write }: Host): {
    /** 現在點格子會帶進公式 */
    ready: () => boolean;
    current: () => (Pick & {
        at: number;
        text: string;
    }) | null;
    /**
     * 點了一格（或標題）；傳回帶進公式的字，沒有地方放的是空的。
     * extend 是從上一次點的連到這裡，add 是上一次點的留著、再加一個
     */
    start(pick: Pick, { extend, add }?: {
        extend?: boolean | undefined;
        add?: boolean | undefined;
    }): string;
    /** 在放得下位址的地方放別的字（函式），接著打；傳回有沒有地方放 */
    insert(words: string): boolean;
    /** 拖到這一格 */
    drag(to: CellPos): void;
    /** F4：切換游標碰到的位址有沒有 $；剛點出來的整段一起換 */
    cycle(): void;
};
export {};
