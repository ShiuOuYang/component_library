import { type CompareMode } from '../shared/imageCompare';
interface ChptImageCompareProps {
    /** 基準影像（左邊 / 底層） */
    before: string;
    /** 比對影像（右邊 / 上層） */
    after: string;
    beforeLabel?: string;
    afterLabel?: string;
    /** v-model:mode */
    mode?: CompareMode;
    /** v-model:position：滑桿分隔線位置（0–100） */
    position?: number;
    /** v-model:opacity：疊圖時上層的不透明度（0–100） */
    opacity?: number;
    /** v-model:difference：疊圖時用差異混合 */
    difference?: boolean;
    /** 最大高度（px）；影像較扁時框會矮一點 */
    height?: number;
    /** 最大放大倍數（相對於整張） */
    maxZoom?: number;
    showToolbar?: boolean;
    label?: string;
}
declare function fit(): void;
declare function zoomTo(r: number): void;
declare const __VLS_export: import("vue").DefineComponent<ChptImageCompareProps, {
    /** 回到整張 */
    fit: typeof fit;
    /** 縮放到相對於整張的 r 倍（以畫面中心） */
    zoomTo: typeof zoomTo;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:mode": (value: CompareMode) => any;
    "update:position": (value: number) => any;
    "update:opacity": (value: number) => any;
    "update:difference": (value: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptImageCompareProps> & Readonly<{
    "onUpdate:mode"?: ((value: CompareMode) => any) | undefined;
    "onUpdate:position"?: ((value: number) => any) | undefined;
    "onUpdate:opacity"?: ((value: number) => any) | undefined;
    "onUpdate:difference"?: ((value: boolean) => any) | undefined;
}>, {
    label: string;
    position: number;
    opacity: number;
    height: number;
    mode: CompareMode;
    difference: boolean;
    showToolbar: boolean;
    maxZoom: number;
    beforeLabel: string;
    afterLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
