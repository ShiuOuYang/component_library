export interface MinimizedModalInfo {
    id: string;
    title: string;
    headerBgColor: string;
    restore: () => void;
    close: () => void;
}
/** 產生唯一 Modal ID */
export declare function generateModalId(): string;
export declare function useModalManager(): {
    minimizedList: import("vue").ComputedRef<{
        id: string;
        title: string;
        headerBgColor: string;
        restore: () => void;
        close: () => void;
    }[]>;
    minimizedCount: import("vue").ComputedRef<number>;
    registerMinimized: (info: MinimizedModalInfo) => void;
    unregisterMinimized: (id: string) => void;
    restoreModal: (id: string) => void;
    closeModal: (id: string) => void;
    restoreAll: () => void;
    closeAll: () => void;
    getZIndex: (id: string) => number;
    bringToFront: (id: string) => void;
    registerZIndex: (id: string) => void;
    unregisterZIndex: (id: string) => void;
};
