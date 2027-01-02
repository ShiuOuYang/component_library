/**
 * 公式參照改寫
 *
 * Excel 在三種情況下會改寫公式裡的參照，而原本的編輯器一種都沒做：
 *
 *   1. 複製貼上 / 填充控點 —— 相對參照跟著位移
 *        B1 的 =A1*2 往下拉到 B2 → =A2*2
 *        $A$1 是絕對參照，不動；$A1 / A$1 只固定有 $ 的那一邊
 *
 *   2. 插入列欄 —— 插入點之後的參照（含絕對參照）往後推
 *        在第 1 列上方插入一列，A3 的 =A1+A2 → A4 的 =A2+A3
 *        ⚠️ 原本只搬動儲存格的 key、公式字串原封不動，於是
 *           =A1+A2 從 30 默默變成 10（已在真實瀏覽器重現）
 *
 *   3. 刪除列欄 —— 指向被刪除位置的參照變成 #REF!，之後的往前拉，
 *      範圍則是收縮：刪掉 SUM(A1:A10) 中間的第 3 列 → SUM(A1:A9)
 *
 * 實作採「掃描器」而不是一條大正規式直接 replace：
 *   - 字串常值裡的 "A1" 不能被改寫
 *   - LOG10( / ATAN2( 這種「字母+數字+左括號」是函式名，不是參照
 *   - Sheet2!A1 是別張表的參照，插入本表的列不該動到它
 *
 * 跨工作表（第七批補上）：
 *   - 在 Sheet1 插入 / 刪除列欄時，**別張表**裡指向 Sheet1 的參照（=Sheet1!A5）也要跟著動
 *     —— 原本只改寫本表，別張表的彙總公式默默指到錯的格子
 *   - 工作表改名：所有 =舊名!A1 改成 =新名!A1（原本改名後全部變成找不到工作表）
 *   - 刪除工作表：指向它的參照變成 #REF!
 *
 * 剪下、貼上是搬過去：搬走的公式不變，指向那幾格的跟著過去（見 moveInFormula）。
 * ⚠️ 原本當成複製：B1 的 =A1*2 剪下貼到 C5 變成 =B5*2；別的公式還指著已經空掉的 B1，結果是 0
 *
 * 整欄 A:C、整列 1:3 也是參照。
 * ⚠️ 原本只認得有欄也有列的：=SUM(A:A) 往右填滿還是加 A 欄、在前面插入一欄就加到別的欄；
 *    =SUM(一月!A:A) 在工作表改名之後變成 #REF!
 */
import { type CellRange } from './cellRef';
/** 參照的一個端點。整欄（A:C）沒有列、整列（1:3）沒有欄，是 null */
export interface RefPoint {
    r: number | null;
    c: number | null;
    /** 欄是否為絕對（$A） */
    cAbs: boolean;
    /** 列是否為絕對（A$1） */
    rAbs: boolean;
}
/** 一個參照：單格或範圍（整欄、整列一定是範圍） */
export interface ParsedRef {
    start: RefPoint;
    end?: RefPoint;
    /** 前面有 `Sheet!`，指向別張工作表 */
    external: boolean;
    /** 工作表前綴的名稱（去掉引號）；沒有前綴時為 null */
    sheet: string | null;
}
/** 工作表前綴也換掉：sheet 是名稱（不含引號），null 是不用寫前綴；ref 沒有給的照原樣 */
interface Rewritten {
    sheet: string | null;
    ref?: string;
}
/**
 * 回傳字串 = 取代成該字串（只取代參照本身，工作表前綴照原樣）；回傳 null = 維持原樣。
 * 回傳 '#REF!' 時連同工作表前綴一起換掉（Sheet2!#REF! 不是合法的公式）。
 * at 是參照本身（不含工作表前綴）在公式的第幾個字，length 是幾個字。
 */
type RefMapper = (ref: ParsedRef, at: number, length: number) => string | null | Rewritten;
/** 工作表名稱寫進公式時的樣子：需要時加引號，單引號寫成兩個 */
export declare function quoteSheetName(name: string): string;
/** Excel 的工作表名稱不分大小寫 */
export declare function sameSheet(a: string, b: string): boolean;
/** 把一個端點寫回文字；座標超出範圍時回傳 null */
export declare function formatPoint({ r, c, rAbs, cAbs }: RefPoint): string | null;
/** 把一個參照寫回文字；任一端點無效時回傳 '#REF!' */
export declare function formatRef(ref: ParsedRef): string;
/**
 * 掃描公式中的每一個參照，交給 mapper 決定要不要改寫。
 * 字串常值（"..."，含 "" 跳脫）原樣保留。
 */
export declare function mapRefs(formula: string, mapper: RefMapper): string;
/**
 * 複製貼上 / 填充：相對參照依位移量平移，絕對參照不動。
 * 平移後超出工作表（例如 A1 往上移）的參照變成 #REF!，與 Excel 相同。
 */
export declare function shiftFormula(formula: string, dr: number, dc: number): string;
/** 插入 / 刪除列欄的描述 */
export interface StructuralChange {
    axis: 'row' | 'col';
    /** 1-based 起點 */
    at: number;
    /** 正數 = 在 at 之前插入幾列（欄）；負數 = 從 at 開始刪除幾列（欄） */
    count: number;
}
/** 單一座標在結構變動後的新位置；被刪掉時回傳 null */
export declare function adjustIndex(idx: number, change: StructuralChange): number | null;
/** 一段（第 lo 到第 hi 列、欄）在結構變動後的新位置：插在中間的撐大，刪掉一部分的收縮；整段被刪掉時回傳 null */
export declare function adjustSpan(lo: number, hi: number, change: StructuralChange): [number, number] | null;
/** 一塊範圍在結構變動後的新位置；整塊被刪掉時回傳 null。整欄的 re、整列的 ce 是 Infinity，之後還是整欄、整列 */
export declare function adjustRange(range: CellRange, change: StructuralChange): CellRange | null;
/**
 * 插入 / 刪除列欄後改寫公式。
 *
 * 與複製貼上不同，這裡**絕對參照也要跟著動** —— $A$5 指的是「那一格」，
 * 那一格被推到第 6 列，參照就該變 $A$6（Excel 行為）。
 *
 * 範圍的處理：
 *   - 插入在範圍中間 → 範圍撐大（A1:A10 在第 5 列插入 → A1:A11）
 *   - 刪除範圍的一部分 → 範圍收縮（A1:A10 刪第 3 列 → A1:A9）
 *   - 刪除整個範圍 → #REF!
 */
/**
 * 公式所在的表與發生插入 / 刪除的表。
 * 不給時視為「同一張表」：沒有前綴的參照受影響、有前綴的不受影響（原本的行為）。
 */
export interface ChangeScope {
    /** 發生插入 / 刪除的工作表名稱 */
    changedSheet: string;
    /** 這條公式所在的工作表名稱 */
    formulaSheet: string;
}
export declare function adjustFormulaForChange(formula: string, change: StructuralChange, scope?: ChangeScope): string;
/** 剪下、貼上：一塊格子搬到別的地方 */
export interface Move {
    /** 原本在哪一張工作表、搬到哪一張 */
    from: string;
    to: string;
    /** 搬的是哪一塊。整欄的 re、整列的 ce 是 Infinity */
    range: CellRange;
    /** 往下幾列、往右幾欄 */
    dr: number;
    dc: number;
    /** 原本那張工作表的這一塊是空的；一起搬走的也算空的 */
    free: (range: CellRange) => boolean;
}
/**
 * 剪下、貼上之後改寫公式：指向搬走那幾格的跟著過去（絕對參照也是），其他的不變。
 *
 * 範圍只有一部分搬走時，搬走的包含頭或尾、還在同一欄（列）的，範圍跟著撐開；其他的不變。Excel 也是，除了：
 *   - Excel 也會縮小：=SUM(A2:D2) 的 A2 搬到 C2 變成 =SUM(B2:D2)，之後在 A2 打的就沒有加進去。這裡不縮小
 *   - 中間有別的資料時，這裡不撐開：=SUM(A1:A10) 寫在 A11，A10 搬到 A20 的話會把自己也加進去
 *
 * @param was 這條公式原本在哪一張工作表
 * @param now 現在在哪一張。跟著搬到別張的，指向原本那張的要寫上名稱
 */
export declare function moveInFormula(formula: string, move: Move, was: string, now?: string): string;
/** 工作表改名：把指向 oldName 的前綴改成 newName（不分大小寫；必要時加引號） */
export declare function renameSheetInFormula(formula: string, oldName: string, newName: string): string;
/** 刪除工作表：指向它的參照變成 #REF!（與 Excel 相同） */
export declare function removeSheetFromFormula(formula: string, removedName: string): string;
export {};
