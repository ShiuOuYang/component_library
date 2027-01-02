/**
 * 簽名板（ChptSignaturePad）的筆跡資料、粗細計算與輸出
 *
 * 筆跡存成點（CSS px，相對於簽名區左上角）＋每一點的線寬，而不是只存畫好的像素：
 *   - 可以復原上一筆、改變大小時重畫不會糊
 *   - 可以輸出 SVG（向量，列印、放大都清楚），也可以只裁出有簽名的範圍
 *
 * 線條平滑：相鄰兩點的中點當端點、點本身當控制點畫二次貝茲曲線，轉彎處不會有折角。
 * 線條粗細：筆（有壓力值）照壓力；滑鼠與手指照速度 —— 寫得快的地方細、慢的地方粗，像真的簽名。
 */
export interface SignaturePoint {
    x: number;
    y: number;
    /** 這一點的線寬（px） */
    w: number;
}
export interface SignatureStroke {
    color: string;
    points: SignaturePoint[];
}
export interface SignatureWidthOptions {
    /** 最細（px） */
    minWidth: number;
    /** 最粗（px） */
    maxWidth: number;
    /** 速度平滑係數 0–1：越大越跟著瞬間速度變（預設 0.7） */
    velocityFilter?: number;
}
/** 一個輸入點：座標、時間（ms）、壓力（0–1）、輸入裝置 */
export interface SignatureInput {
    x: number;
    y: number;
    t: number;
    pressure?: number;
    pointerType?: string;
}
/**
 * 建立一筆的線寬計算器（每一筆重新建立）。
 * 筆且有壓力值時照壓力；否則照速度：w = max(minWidth, maxWidth / (速度 + 1))，速度單位 px/ms。
 */
export declare function createWidthTracker(options: SignatureWidthOptions): (input: SignatureInput) => number;
/**
 * 第 i 段（i ≥ 1）：起點、控制點、終點、線寬。
 * final = true 時最後一段畫到最後一點；畫到一半（還在寫）時只畫到中點，下一點來了再接上。
 */
export declare function strokeSegment(points: SignaturePoint[], i: number, final?: boolean): {
    start: {
        x: number;
        y: number;
    };
    control: SignaturePoint;
    end: {
        x: number;
        y: number;
    };
    width: number;
};
/** 最小的 2D context 介面：畫面上的 canvas 與輸出用的離屏 canvas 共用 */
type Ctx = Pick<CanvasRenderingContext2D, 'beginPath' | 'moveTo' | 'quadraticCurveTo' | 'stroke' | 'arc' | 'fill' | 'lineCap' | 'lineJoin' | 'lineWidth' | 'strokeStyle' | 'fillStyle'>;
/** 畫一段（畫面上邊寫邊畫用） */
export declare function drawSegment(ctx: Ctx, stroke: SignatureStroke, i: number, final?: boolean): void;
/** 畫一整筆；只有一個點時畫一個圓點 */
export declare function drawStroke(ctx: Ctx, stroke: SignatureStroke): void;
export interface SignatureBounds {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}
/** 所有筆跡的範圍（含線寬）；沒有筆跡時為 null */
export declare function signatureBounds(strokes: SignatureStroke[]): SignatureBounds | null;
/** 輸出範圍：trim 時只取有筆跡的範圍（四周留 padding），否則整個簽名區 */
export declare function exportRect(strokes: SignatureStroke[], size: {
    width: number;
    height: number;
}, trim?: boolean, padding?: number): {
    x: number;
    y: number;
    width: number;
    height: number;
};
export interface SignatureSvgOptions {
    width: number;
    height: number;
    /** 只取有筆跡的範圍 */
    trim?: boolean;
    /** trim 時四周留白（px） */
    padding?: number;
    /** 背景色；不給為透明 */
    background?: string | null;
}
/** 筆跡 → SVG 原始碼（向量，列印與放大都清楚） */
export declare function signatureToSVG(strokes: SignatureStroke[], options: SignatureSvgOptions): string;
export {};
