import { type CellPos, type CellRange } from '../formula/cellRef';
import { type MergeRange } from '../sheetOps';
import { type CellData, type SheetData, type useSheets } from './sheets';
/**
 * Excel 編輯器的複製、剪下、貼上：一塊格子，連格式、合併、整欄的寬度一起。
 *
 * 剪下的貼上是搬過去（Excel 也是）：貼上之前原本的還在；搬走的公式不變，指向它們的公式跟著過去。
 *
 * ⚠️ 原本剪下就清掉，貼上當成複製：B1 的 =A1*2 剪下貼到 C5 變成 =B5*2，指向 B1 的公式還指著空的 B1，算出來是 0。
 *    合併的也沒有管：貼到合併的格子上，第二個數字在它底下，畫面上看不到，加總卻算進去
 */
/** 複製、剪下的一塊 */
export interface Block {
    /** 從哪裡來的。整欄的 re、整列的 ce 是 Infinity：之後多了幾列也算 */
    sheet: SheetData;
    range: CellRange;
    cells: (CellData | undefined)[][];
    /** 算好的結果，沒有公式，給「只貼上值」用：複製之後別格改了也不影響 */
    values: CellData[][];
    /** 裡面合併的 */
    merges: MergeRange[];
    /** 整欄的：每一欄多寬。沒有調過的是 undefined */
    widths?: (number | undefined)[];
    /** 整列的：每一列多高 */
    heights?: (number | undefined)[];
}
/**
 * @param book 工作表
 * @param sizeOf 一張工作表總共幾列、幾欄
 */
export declare function useBlocks(book: ReturnType<typeof useSheets>, sizeOf: (sheet: SheetData) => {
    rows: number;
    cols: number;
}): {
    copy: (sheet: SheetData, { rs, re, cs, ce }: CellRange) => Block;
    paste: (block: Block, sheet: SheetData, area: CellRange, only?: boolean) => CellRange;
    pasteText: (rows: string[][], sheet: SheetData, { r, c }: CellPos) => CellRange;
    move: (from: SheetData, source: CellRange, to: SheetData, at: CellPos, only?: boolean) => CellRange;
    insert: (block: Block, source: CellRange | null, sheet: SheetData, at: number) => {
        to: number;
        block: Block;
    };
};
