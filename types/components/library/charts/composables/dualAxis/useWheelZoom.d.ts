import type { DualAxisContext } from './context';
export declare function useWheelZoom(ctx: DualAxisContext): {
    onWheel: (event: WheelEvent) => void;
    onPanMouseDown: (event: MouseEvent) => void;
    isPanning: import("vue").Ref<boolean, boolean>;
    zoomByKey: (k: number, x: string | number | null) => boolean | "whole";
    revealX: (x: string | number) => void;
    disposeWheelZoom: () => void;
};
