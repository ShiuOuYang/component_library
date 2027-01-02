/**
 * 化學品洩漏應變：依危害類別與洩漏量判斷規模，給出隔離距離、防護等級、吸附材與應變步驟。
 * 數值為現場第一線的保守預設，實際以廠內緊急應變計畫與安全資料表（SDS）為準。
 */
import type { ChemClass } from './chemStorage';
export type SpillSize = 'small' | 'large';
export type SpillPpe = 'basic' | 'chemical' | 'scba';
export type SpillKit = 'universal' | 'acid' | 'base' | 'solvent' | 'dry';
export type SpillStepKey = 'alert' | 'evacuate' | 'isolate' | 'ignition' | 'notify' | 'ppe' | 'contain' | 'neutralize' | 'absorb' | 'collect' | 'decon' | 'handover' | 'report';
/** 各類別可由現場人員自行處理的最大洩漏量（公升）；取所含類別中最小者 */
export declare const SPILL_SMALL_LIMITS: Readonly<Record<ChemClass, number>>;
export interface SpillInput {
    classes: readonly ChemClass[];
    /** 洩漏量（公升） */
    volume: number;
    /** 是否在室內 */
    indoor?: boolean;
}
export interface SpillPlan {
    size: SpillSize;
    /** 自行處理上限（公升） */
    limit: number;
    /** 建議隔離半徑（公尺） */
    isolation: number;
    ppe: SpillPpe;
    kit: SpillKit;
    /** 禁止用水 */
    noWater: boolean;
    /** 需要撤離區域 */
    evacuate: boolean;
    steps: SpillStepKey[];
}
/** 依類別與洩漏量算出應變計畫 */
export declare function spillPlan(input: SpillInput, limits?: Readonly<Record<ChemClass, number>>): SpillPlan;
export interface SpillRecord {
    id: string;
    /** 化學品 id */
    chemical: string;
    name: string;
    classes: ChemClass[];
    volume: number;
    indoor: boolean;
    size: SpillSize;
    /** 開始應變時間 ms */
    startedAt: number;
    /** 已完成步驟與時間 */
    steps: {
        key: SpillStepKey;
        at: number;
    }[];
    doneAt?: number;
    by?: string;
}
/** 下一個應變編號 SP-YYMMDD-NNN */
export declare function nextSpillId(records: readonly {
    id: string;
}[], now?: number): string;
export type SpillRejectKind = 'noChemical' | 'badVolume' | 'notStarted' | 'order';
