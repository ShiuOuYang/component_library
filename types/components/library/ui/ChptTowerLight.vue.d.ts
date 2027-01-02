import { type TowerLightColor, type TowerLightState } from '../shared/towerLight';
/**
 * ChptTowerLight（CHPT 主題） - 三色燈號（塔燈 / 安東燈）
 *
 * 設備牆、產線看板、清單裡的機台狀態：照現場塔燈的樣子顯示紅黃綠（可加藍、白），每一盞可亮、閃爍、快閃。
 * - 燈的顏色照實體硬體（不跟主題變），熄滅的燈仍看得到外框；深色模式一樣清楚
 * - 全頁的閃爍同步（動畫對齊文件時間軸），一面牆幾十台不會亂閃；快閃 2.5 Hz，低於 WCAG 每秒三次的上限
 * - 減少動態效果時不閃，改用虛線外框表示「閃爍」
 * - 整個元件是一張圖（role="img"），名稱是狀態的文字：「SMT-1：紅燈閃爍（異常停機）、蜂鳴器響」
 * - meanings 定義每盞燈的意義，legend 顯示圖例；towerLightPreset('alarm') 取得常用狀態
 */
interface ChptTowerLightProps {
    /** 各燈狀態：{ red: 'blink', green: true } */
    state?: TowerLightState;
    /** 由上而下有哪些燈 */
    lamps?: TowerLightColor[];
    /** 每盞燈代表什麼（圖例與報讀用） */
    meanings?: Partial<Record<TowerLightColor, string>>;
    /** 蜂鳴器響 */
    buzzer?: boolean;
    /** 圖例：none 不顯示、active 只列亮著的、all 全部 */
    legend?: 'none' | 'active' | 'all';
    size?: 'sm' | 'md' | 'lg';
    /** vertical 塔燈；horizontal 一排圓點（放表格、清單） */
    orientation?: 'vertical' | 'horizontal';
    /** 設備名稱（放進無障礙名稱） */
    label?: string;
    /** 狀態改變時報讀（整面牆很多台時請只開重要的） */
    announce?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptTowerLightProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptTowerLightProps> & Readonly<{}>, {
    label: string;
    legend: "none" | "active" | "all";
    size: "sm" | "md" | "lg";
    state: TowerLightState;
    orientation: "vertical" | "horizontal";
    announce: boolean;
    lamps: TowerLightColor[];
    meanings: Partial<Record<TowerLightColor, string>>;
    buzzer: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
