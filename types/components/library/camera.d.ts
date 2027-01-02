/**
 * 用相機掃 QR Code、條碼（需要 jsqr）。拍照存證 ChptPhotoCapture 不需要套件，在 core.ts
 */
export { default as ChptCameraScanner } from './ui/ChptCameraScanner.vue';
export { createDetector } from './shared/codeDetector';
export type { ScanFormat, DetectedCode, CodeDetector, ScanFrame } from './shared/codeDetector';
