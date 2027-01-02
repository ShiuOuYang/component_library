import type { DualAxisContext } from './context';
export declare function useCrosshair(ctx: DualAxisContext): {
    onCrosshairMove: (event: MouseEvent) => void;
    onCrosshairLeave: () => void;
    setCrosshair: (value: (string | number | Date) | null) => void;
    crosshairView: import("vue").ComputedRef<{
        x: number;
        label: string;
    } | null>;
};
