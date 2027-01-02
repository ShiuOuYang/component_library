/**
 * PCB 圖形類型配色
 *
 * 依「圖形類型」上色：板框、走線、焊盤、過孔要能一眼分辨。
 */
import type { PcbElementType } from './pcb.types';
export declare const TYPE_COLORS: Record<PcbElementType, string>;
/** 繁中名稱；元件裡依語系取 locale.viewer.pcbTypes，這裡保留給既有的 import（isKnownType 也靠它判斷） */
export declare const TYPE_LABELS: Record<PcbElementType, string>;
export declare function defaultLayerColor(index: number): string;
/** 圖形類型的渲染順序：先鋪底、再疊細節，最後是文字 */
export declare const RENDER_ORDER: PcbElementType[];
/** 是否為已知的圖形類型（圖例只列得出名字的） */
export declare function isKnownType(type: string): type is PcbElementType;
