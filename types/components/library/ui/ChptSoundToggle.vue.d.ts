import { type BeepPreset } from '../shared/useBeep';
/**
 * ChptSoundToggle（CHPT 主題） - 提示音開關
 *
 * 放在頁首或工具列：一鍵把全站的提示音（useBeep、ChptScanInput 的 sound）靜音。
 * 設定會記住；打開時會「嗶」一聲讓人確認有聲音（這一下同時解鎖瀏覽器的音效）。
 * showVolume 時旁邊多一條音量，放開時試播一聲。瀏覽器不支援 Web Audio 時不顯示。
 */
interface ChptSoundToggleProps {
    /** 顯示文字「提示音」；預設只有圖示 */
    label?: boolean;
    /** 顯示音量滑桿 */
    showVolume?: boolean;
    /** 打開或調整音量時試播哪一種，none 不試播；預設 ok */
    previewSound?: BeepPreset | 'none';
    disabled?: boolean;
}
declare function toggle(): Promise<void>;
declare const __VLS_export: import("vue").DefineComponent<ChptSoundToggleProps, {
    muted: import("vue").Ref<boolean, boolean>;
    volume: import("vue").Ref<number, number>;
    toggle: typeof toggle;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (muted: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptSoundToggleProps> & Readonly<{
    onChange?: ((muted: boolean) => any) | undefined;
}>, {
    disabled: boolean;
    label: boolean;
    showVolume: boolean;
    previewSound: BeepPreset | "none";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
