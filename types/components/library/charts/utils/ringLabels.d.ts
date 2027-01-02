export interface RingLabel {
    /** 第幾個 */
    i: number;
    /** 名稱的中心，相對圓心 */
    x: number;
    y: number;
    text: string;
    /** 截短了才有：完整的名稱 */
    full: string | null;
}
export interface RingLabelOptions {
    /** 第 i 個的角度（弧度，0 在正上方、順時針） */
    angle: (i: number) => number;
    /** 圓的半徑：名稱不壓到圓 */
    radius: number;
    /** 名稱的中心離圓多遠；兩側的長名稱往外推，不壓到圓 */
    offset: number;
    /** 圓心離圖的左右邊緣多遠 */
    half: number;
    fontSize: number;
    /** 隔幾個標一個 */
    every?: number;
    /** 一定要標的那一個（滑到的）：壓到的其他名稱讓開 */
    front?: number | null;
}
/** 圓的左右兩側要留多寬給名稱：照最長的，至少 min，最多佔圖寬的 22%（再多圓就太小了） */
export declare function ringSide(names: readonly string[], fontSize: number, { min, beside, width }: {
    min: number;
    beside: number;
    width: number;
}): number;
/** 圓外面要標哪幾個名稱、寫什麼：放不下就截短，互相壓到的不標 */
export declare function ringLabels(names: readonly string[], { angle, radius, offset, half, fontSize, every, front }: RingLabelOptions): RingLabel[];
