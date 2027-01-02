import type { ChartDatum, ChartLayer, ChartLayerEvent, XAccessor, XDomain, XScale, XScaleType, YAccessor, YScale } from '../../types/chart.types';
import type { TriggerLine } from '../faceChart/useFacetLayout';
import type { BoundDatum } from './types';
/**
 * 把 X domain 的兩個端點轉成可做算術的數值。
 *
 * X 軸的 domain 依比例尺種類可能是數值、日期或類別字串；
 * 拖曳平移／縮放一律在數值域上計算，時間軸換成時間戳後再轉回 Date。
 */
export declare function toNumericDomain(domain: XDomain, isTimeScale: boolean): [number, number];
/**
 * 用鍵盤縮放 X 軸：以 at 為中心（沒有給就用正中間），不超出 full
 * @returns 新的範圍；null 是看全部
 */
export declare function zoomXDomain(domain: XDomain, at: string | number | null, k: number, full: XDomain, type: XScaleType, maxScale?: number): XDomain | null;
/** 平移到剛好看得到 x，倍率不變；已經看得到就原樣傳回 */
export declare function slideXDomain(domain: XDomain, x: string | number, full: XDomain, type: XScaleType): XDomain;
/** 兩段 X 範圍有沒有重疊；類別軸看有沒有共同的類別 */
export declare function domainsOverlap(a: XDomain, b: XDomain, band: boolean): boolean;
/**
 * enter-update-exit 的 key 函式。
 * 圖層有自訂 keyFn 就用它（避免重繪時元素錯位），否則退回索引。
 */
export declare function makeKeyFn(layer: ChartLayer): (d: BoundDatum, i: number) => string;
/** 連續型 X 軸上相鄰長條最小的間距，以軸的刻度計算（對數軸是取對數之後的） */
export declare function barSpacing(layers: readonly ChartLayer[], scaleType: string | undefined): number;
/** 連續型 X 軸的刻度每一單位是幾個像素 */
export declare function pixelsPerUnit(xs: XScale, scaleType: string | undefined): number;
/**
 * 並排長條（type: 'bar'）的位置與寬度。
 * band 軸平分一個類別的寬度；連續 X 軸所有圖層共用同一個寬度，避免粗細不一。
 * @param gap 連續型 X 軸上相鄰長條最小的間距（像素）
 */
export declare function barSlots(xs: XScale, layers: readonly ChartLayer[], gap: number): {
    /** 一根長條的寬度 */
    width: number;
    /** 第 index 個長條圖層在這個 X 的左緣；無法定位時為 undefined */
    left: (raw: string | number | Date, index: number) => number | undefined;
};
/** 長條與面積的基準線：0，或 Y 範圍裡離 0 最近的一端 */
export declare function baselineOf(ys: YScale): number;
/**
 * 建立一組把資料列換算成像素座標的函式。
 *
 * band scale 與連續型 scale 的呼叫方式不同（前者吃類別字串、後者吃數值），
 * 原本這段 band 判斷在 renderLines / renderScatter 裡各自重複了四次，
 * 其中 .defined() 的三元運算兩個分支還完全相同（copy-paste 殘留），
 * 導致 band scale 下 defined 檢查用的是 band 起點、而 .x() 用的是 band 中心。
 */
export declare function makeAccessors(xs: XScale, ys: YScale, xValue: XAccessor, yValue: YAccessor): {
    xPos: (d: ChartDatum) => number | undefined;
    yPos: (d: ChartDatum) => number;
    isDefined: (d: ChartDatum) => boolean;
};
/** 鍵一律比對字串；Date 用 ISO 字串（同一時刻的兩個 Date 物件才會相等） */
export declare function normalizeKey(value: unknown): string | null;
/**
 * 一筆資料的鍵：圖層有 keyFn 用 keyFn（與 enter-update-exit 的 key 同一個來源），
 * 否則用 X 值 —— 不寫 keyFn 也能「高亮某個月份／某個時間點」。
 * ⚠️ index 是目前顯示資料中的位置（縮放後會變），keyFn 應由資料欄位組出鍵。
 */
export declare function datumKey(layer: ChartLayer, d: ChartDatum, index: number): string;
/**
 * 連續型 X 軸上長條的寬度：取相鄰資料點最小間距（像素）的 70%，限制在 2~48px；只有一筆時 24px。
 * （band scale 直接用 bandwidth，不走這裡）
 */
export declare function continuousBarWidth(gap: number): number;
/**
 * 相鄰資料點的最小間距。
 * ✅ 資料已依 X 排序（時間序列幾乎都是）時一次掃過即可；否則才去重排序 —— 10 萬筆省下約 30ms／次重繪。
 */
export declare function minPositiveGap(positions: number[]): number;
/**
 * 參考線的 hover / click 內容。
 * 參考線不是資料圖層，但沿用 layer-hover / layer-click 讓使用端能用同一組事件處理 —— 這是既有的對外行為。
 */
export declare function triggerLineBound(line: TriggerLine): BoundDatum;
/** layer-click 的內容；滑鼠點圖形、點 Canvas 上的資料、鍵盤 Enter 都用同一份 */
export declare function clickPayload({ rawData, layer, seriesKey, key }: BoundDatum): ChartLayerEvent;
/**
 * 圖層的識別鍵（hiddenLayers 用）：優先用 name，其次圖例文字，都沒有時用在 layers 裡的位置
 */
export declare function dualAxisLayerKey(layer: {
    name?: string;
    legend?: {
        label?: string;
    };
}, index: number): string;
/**
 * 依 hiddenLayers 過濾某一側的圖層。sideKeys 是這一側每個圖層（照順序）的識別鍵
 */
export declare function filterVisibleLayers<L>(layers: readonly L[], sideKeys: readonly string[], hidden: ReadonlySet<string>): L[];
