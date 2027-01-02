/**
 * 無塵室著裝：依序完成每個步驟，有最短時間的步驟（例如風淋、洗手）要滿時間才算完成。
 */
export interface GownStep {
    id: string;
    label: string;
    /** 最短秒數；有設定時要先開始計時，滿時間才能完成 */
    minSeconds?: number;
    icon?: string;
}
export interface GownPerson {
    id: string;
    name: string;
    /** 受過著裝訓練（預設 true） */
    trained?: boolean;
}
export interface GownStepDone {
    step: string;
    at: number;
}
export interface GownRecord {
    id: string;
    person: string;
    startedAt: number;
    at: number;
    /** 全程秒數 */
    seconds: number;
    steps: GownStepDone[];
    by?: string;
}
export type GownRejectKind = 'unknownPerson' | 'notTrained' | 'outOfOrder' | 'tooShort' | 'notStarted';
export declare function findGownPerson(people: readonly GownPerson[], code: string): GownPerson | null;
/** 下一個要做的步驟；全部完成時為 null */
export declare function nextGownStep(steps: readonly GownStep[], done: readonly GownStepDone[]): GownStep | null;
/**
 * 完成一個步驟前的檢查。timerStartedAt 為這個步驟開始計時的時間（計時步驟才需要）。
 */
export declare function checkGownStep(steps: readonly GownStep[], done: readonly GownStepDone[], stepId: string, timerStartedAt: number | null, now?: number): GownRejectKind | null;
/** 計時步驟還要幾秒 */
export declare function gownSecondsLeft(step: GownStep, timerStartedAt: number | null, now?: number): number;
/** 平均著裝秒數 */
export declare function gownAverageSeconds(records: readonly GownRecord[]): number | null;
/** 下一個紀錄編號：GW-年月日-流水號 */
export declare function nextGownId(records: readonly GownRecord[], at?: number): string;
/** 預設步驟的 id、最短秒數與圖示（名稱來自語系 gowningCheck.defaultSteps） */
export declare const DEFAULT_GOWN_STEPS: readonly [{
    readonly id: "shoes";
    readonly icon: "steps";
}, {
    readonly id: "wash";
    readonly minSeconds: 20;
    readonly icon: "wash";
}, {
    readonly id: "hairnet";
    readonly icon: "face";
}, {
    readonly id: "mask";
    readonly icon: "masks";
}, {
    readonly id: "hood";
    readonly icon: "person";
}, {
    readonly id: "coverall";
    readonly icon: "checkroom";
}, {
    readonly id: "boots";
    readonly icon: "footprint";
}, {
    readonly id: "gloves";
    readonly icon: "back_hand";
}, {
    readonly id: "mirror";
    readonly icon: "visibility";
}, {
    readonly id: "airShower";
    readonly minSeconds: 15;
    readonly icon: "air";
}];
export type DefaultGownStepId = (typeof DEFAULT_GOWN_STEPS)[number]['id'];
