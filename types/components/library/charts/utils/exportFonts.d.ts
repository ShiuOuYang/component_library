/** 用同一種字寫的字 */
interface Use {
    families: string[];
    weight: number;
    style: string;
    codes: Set<number>;
}
/** 圖上用到哪些字型、各寫了哪些字 */
export declare function fontUses(svg: SVGSVGElement): Use[];
/**
 * 圖上用到的網頁字型，寫成可以放進 SVG 的 @font-face；沒有用到、或拿不到時是空字串（用電腦裡的字型畫）
 * @param limit 最多等多久（毫秒）：連不上字型主機時不能讓人一直等
 */
export declare function fontFaces(uses: Use[], limit?: number): Promise<string>;
export {};
