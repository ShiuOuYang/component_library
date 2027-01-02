export type TextAnchor = 'start' | 'middle' | 'end';
/** 文字放哪裡：y 是基線 */
export interface TextSpot {
    x: number;
    y: number;
    anchor: TextAnchor;
}
export interface Box {
    left: number;
    right: number;
    top: number;
    bottom: number;
}
export interface LabelRequest {
    text: string;
    /** 可以放的位置，前面的優先 */
    spots: readonly TextSpot[];
    /** 這一行上面還寫了別的行：多占多高 */
    lead?: number;
}
export interface PlaceOptions {
    fontSize: number;
    /** 文字不能超出這個範圍；置中的文字會往內移 */
    within?: Pick<Box, 'left' | 'right'> & Partial<Box>;
    /** 已經有字的地方 */
    taken?: readonly Box[];
    /** 圓點、長條：能讓就讓，讓不開時還是可以壓上去 */
    marks?: readonly Box[];
    /** 左右相鄰的文字至少隔幾 px */
    gap?: number;
}
/** 一段文字占的範圍 */
export declare function textBox(text: string, { x, y, anchor }: TextSpot, fontSize: number): Box;
/** 置中的文字超出左右邊界時往內移；比整個範圍還寬就照原樣 */
export declare function slideInside(x: number, width: number, left: number, right: number): number;
/**
 * 依序替每段文字找一個不壓到別的文字的位置
 * @returns 每段文字放哪裡；都放不下時是 null（不寫，內容留給提示框）
 */
export declare function placeLabels(labels: readonly LabelRequest[], { fontSize, within, taken, marks, gap }: PlaceOptions): (TextSpot | null)[];
/** 置中的軸標題：靠邊時往內移，比整張圖還寬就截短（full 是完整的文字，給 <title>） */
export declare function centeredLabel(text: string, center: number, width: number, fontSize: number): {
    text: string;
    full: string | null;
    x: number;
};
