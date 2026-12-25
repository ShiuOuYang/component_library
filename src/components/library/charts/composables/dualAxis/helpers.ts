/**
 * DualAxisComboChart 的純函式（不碰元件狀態）
 * @internal
 */
import * as d3 from 'd3'
import { isBandScale } from '../../types/chart.types'
import type { ChartDatum, ChartLayer, ChartLayerEvent, XAccessor, XDomain, XScale, XScaleType, YAccessor, YScale } from '../../types/chart.types'
import type { TriggerLine } from '../faceChart/useFacetLayout'
import { slideNames, slideTo, zoomNames, zoomSpan } from '../../utils/keyZoom'
import { axisSpace, layerData } from '../../utils/layerExtent'
import type { BoundDatum } from './types'

/**
 * 把 X domain 的兩個端點轉成可做算術的數值。
 *
 * X 軸的 domain 依比例尺種類可能是數值、日期或類別字串；
 * 拖曳平移／縮放一律在數值域上計算，時間軸換成時間戳後再轉回 Date。
 */
export function toNumericDomain(domain: XDomain, isTimeScale: boolean): [number, number] {
  const [a, b] = domain as [string | number | Date, string | number | Date];
  if (isTimeScale) {
    return [new Date(a).getTime(), new Date(b).getTime()];
  }
  return [Number(a), Number(b)];
}

/** 數值、時間軸的範圍換成畫面上等距的數值（由小到大），算完再換回來 */
function xSpan(domain: XDomain, type: XScaleType) {
  const { to, from } = axisSpace(type);
  const [a, b] = toNumericDomain(domain, type === 'time').map(to);
  return {
    span: (a <= b ? [a, b] : [b, a]) as [number, number],
    /** 換回軸上的範圍；原本是反過來的（大在左邊）就照樣反過來 */
    back: ([lo, hi]: [number, number]): XDomain => {
      const ends = (a <= b ? [lo, hi] : [hi, lo]).map(from) as [number, number];
      return type === 'time' ? [new Date(ends[0]), new Date(ends[1])] : ends;
    },
    at: (x: string | number) => to(Number(x)),
  };
}

/**
 * 用鍵盤縮放 X 軸：以 at 為中心（沒有給就用正中間），不超出 full
 * @returns 新的範圍；null 是看全部
 */
export function zoomXDomain(domain: XDomain, at: string | number | null, k: number, full: XDomain, type: XScaleType, maxScale = 10000): XDomain | null {
  if (type === 'band') return zoomNames(full as string[], domain as string[], at === null ? null : String(at), k, 2);
  const { span, back, at: place } = xSpan(domain, type);
  const bounds = xSpan(full, type).span;
  const next = zoomSpan(span, at === null ? (span[0] + span[1]) / 2 : place(at), k, bounds, (bounds[1] - bounds[0]) / Math.max(1, maxScale));
  return next && back(next);
}

/** 平移到剛好看得到 x，倍率不變；已經看得到就原樣傳回 */
export function slideXDomain(domain: XDomain, x: string | number, full: XDomain, type: XScaleType): XDomain {
  if (type === 'band') return slideNames(full as string[], domain as string[], String(x));
  const { span, back, at } = xSpan(domain, type);
  const next = slideTo(span, at(x), at(x), xSpan(full, type).span, (span[1] - span[0]) * 0.04);
  return next[0] === span[0] ? domain : back(next);
}

/** 兩段 X 範圍有沒有重疊；類別軸看有沒有共同的類別 */
export function domainsOverlap(a: XDomain, b: XDomain, band: boolean): boolean {
  if (band) {
    const names = new Set<unknown>(b);
    return (a as unknown[]).some((c) => names.has(c));
  }
  const [a0, a1] = toNumericDomain(a, false);
  const [b0, b1] = toNumericDomain(b, false);
  return Math.max(a0, a1) >= Math.min(b0, b1) && Math.min(a0, a1) <= Math.max(b0, b1);
}

/**
 * enter-update-exit 的 key 函式。
 * 圖層有自訂 keyFn 就用它（避免重繪時元素錯位），否則退回索引。
 */
export function makeKeyFn(layer: ChartLayer): (d: BoundDatum, i: number) => string {
  const custom = layer.keyFn;
  if (custom) return (d, i) => custom(d.rawData, i);
  return (_d, i) => String(i);
}

/** 連續型 X 軸上相鄰長條最小的間距，以軸的刻度計算（對數軸是取對數之後的） */
export function barSpacing(layers: readonly ChartLayer[], scaleType: string | undefined): number {
  const { to } = axisSpace(scaleType);
  return minPositiveGap(layers.flatMap((l) => (l.xValue ? layerData(l).map((d) => to(Number(l.xValue!(d)))) : [])));
}

/** 連續型 X 軸的刻度每一單位是幾個像素 */
export function pixelsPerUnit(xs: XScale, scaleType: string | undefined): number {
  const { to } = axisSpace(scaleType);
  const [a, b] = (xs.domain() as [number, number]).map((v) => to(Number(v)));
  const [r0, r1] = xs.range();
  return Math.abs((r1 - r0) / (b - a));
}

/**
 * 並排長條（type: 'bar'）的位置與寬度。
 * band 軸平分一個類別的寬度；連續 X 軸所有圖層共用同一個寬度，避免粗細不一。
 * @param gap 連續型 X 軸上相鄰長條最小的間距（像素）
 */
export function barSlots(xs: XScale, layers: readonly ChartLayer[], gap: number): {
  /** 一根長條的寬度 */
  width: number
  /** 第 index 個長條圖層在這個 X 的左緣；無法定位時為 undefined */
  left: (raw: string | number | Date, index: number) => number | undefined
} {
  const band = isBandScale(xs);
  const at = (raw: string | number | Date) => (xs as d3.ScaleContinuousNumeric<number, number>)(Number(raw));
  const full = band ? xs.bandwidth() : continuousBarWidth(gap);
  const slot = full / Math.max(1, layers.length);
  return {
    width: Math.max(1, slot - (layers.length > 1 ? 1 : 0)),
    left: (raw, index) => {
      const start = band ? xs(String(raw)) : at(raw) - full / 2;
      return start === undefined || !Number.isFinite(start) ? undefined : start + slot * index;
    },
  };
}

/** 長條與面積的基準線：0，或 Y 範圍裡離 0 最近的一端 */
export function baselineOf(ys: YScale): number {
  const [a, b] = ys.domain() as [number, number];
  return ys(Math.min(Math.max(0, Math.min(a, b)), Math.max(a, b)));
}

/**
 * 建立一組把資料列換算成像素座標的函式。
 *
 * band scale 與連續型 scale 的呼叫方式不同（前者吃類別字串、後者吃數值），
 * 原本這段 band 判斷在 renderLines / renderScatter 裡各自重複了四次，
 * 其中 .defined() 的三元運算兩個分支還完全相同（copy-paste 殘留），
 * 導致 band scale 下 defined 檢查用的是 band 起點、而 .x() 用的是 band 中心。
 */
export function makeAccessors(
  xs: XScale,
  ys: YScale,
  xValue: XAccessor,
  yValue: YAccessor
) {
  /** X 像素座標；band scale 取 band 中心。無法定位時回傳 undefined */
  const xPos = (d: ChartDatum): number | undefined => {
    const raw = xValue(d);
    if (isBandScale(xs)) {
      const start = xs(String(raw));
      return start === undefined ? undefined : start + xs.bandwidth() / 2;
    }
    return (xs as d3.ScaleContinuousNumeric<number, number>)(Number(raw));
  };

  /** Y 像素座標 */
  const yPos = (d: ChartDatum): number => ys(yValue(d));

  /** 這個資料點是否能畫出來（座標皆為有效數值） */
  const isDefined = (d: ChartDatum): boolean => {
    const x = xPos(d);
    const y = yPos(d);
    return x !== undefined && Number.isFinite(x) && Number.isFinite(y);
  };

  return { xPos, yPos, isDefined };
}

/** 鍵一律比對字串；Date 用 ISO 字串（同一時刻的兩個 Date 物件才會相等） */
export function normalizeKey(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  return String(value);
}

/**
 * 一筆資料的鍵：圖層有 keyFn 用 keyFn（與 enter-update-exit 的 key 同一個來源），
 * 否則用 X 值 —— 不寫 keyFn 也能「高亮某個月份／某個時間點」。
 * ⚠️ index 是目前顯示資料中的位置（縮放後會變），keyFn 應由資料欄位組出鍵。
 */
export function datumKey(layer: ChartLayer, d: ChartDatum, index: number): string {
  if (layer.keyFn) return String(layer.keyFn(d, index));
  return normalizeKey(layer.xValue?.(d)) ?? String(index);
}

/**
 * 連續型 X 軸上長條的寬度：取相鄰資料點最小間距（像素）的 70%，限制在 2~48px；只有一筆時 24px。
 * （band scale 直接用 bandwidth，不走這裡）
 */
export function continuousBarWidth(gap: number): number {
  if (!Number.isFinite(gap)) return 24;
  return Math.max(2, Math.min(48, gap * 0.7));
}

/**
 * 相鄰資料點的最小間距。
 * ✅ 資料已依 X 排序（時間序列幾乎都是）時一次掃過即可；否則才去重排序 —— 10 萬筆省下約 30ms／次重繪。
 */
export function minPositiveGap(positions: number[]): number {
  let gap = Infinity;
  let prev = NaN;
  let sorted = true;
  for (const p of positions) {
    if (!Number.isFinite(p)) continue;
    if (Number.isFinite(prev)) {
      if (p < prev) { sorted = false; break; }
      if (p > prev) gap = Math.min(gap, p - prev);
    }
    prev = p;
  }
  if (sorted) return gap;
  const xs = [...new Set(positions.filter(Number.isFinite))].sort((a, b) => a - b);
  gap = Infinity;
  for (let i = 1; i < xs.length; i++) gap = Math.min(gap, xs[i] - xs[i - 1]);
  return gap;
}

/**
 * 參考線的 hover / click 內容。
 * 參考線不是資料圖層，但沿用 layer-hover / layer-click 讓使用端能用同一組事件處理 —— 這是既有的對外行為。
 */
export function triggerLineBound(line: TriggerLine): BoundDatum {
  const { value, label, type = 'horizontal', yAxis = 'left' } = line;
  return { rawData: { value, label, type, yAxis }, layer: { ...line, type: 'trigger-line' } };
}

/** layer-click 的內容；滑鼠點圖形、點 Canvas 上的資料、鍵盤 Enter 都用同一份 */
export function clickPayload({ rawData, layer, seriesKey, key }: BoundDatum): ChartLayerEvent {
  const payload: ChartLayerEvent = { data: rawData, layer };
  // 舊版長條圖用 series 這個名稱，保留給既有的監聽端
  if (seriesKey !== undefined) Object.assign(payload, { seriesKey, series: seriesKey });
  if (key !== undefined) payload.key = key;
  return payload;
}

/**
 * 圖層的識別鍵（hiddenLayers 用）：優先用 name，其次圖例文字，都沒有時用在 layers 裡的位置
 */
export function dualAxisLayerKey(layer: { name?: string; legend?: { label?: string } }, index: number): string {
  return layer.name || layer.legend?.label || `layer-${index}`
}

/**
 * 依 hiddenLayers 過濾某一側的圖層。sideKeys 是這一側每個圖層（照順序）的識別鍵
 */
export function filterVisibleLayers<L>(layers: readonly L[], sideKeys: readonly string[], hidden: ReadonlySet<string>): L[] {
  if (!hidden.size) return layers as L[]
  return layers.filter((_l, i) => !hidden.has(sideKeys[i] ?? ''))
}
