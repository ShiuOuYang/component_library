/**
 * 測試環境共用設定
 *
 * jsdom 缺少幾個元件會用到的瀏覽器 API，在這裡補上最小實作。
 */
import { beforeEach, vi } from 'vitest'
import {
  installSvgGeometryPolyfill,
  installSvgPathPolyfill,
  installSvgTransformPolyfill,
} from './svg-polyfills.js'

// jsdom 缺的 SVG 幾何 API：d3-transition 插值 transform、d3-brush 推算
// 預設範圍、畫線動畫量測路徑長度時都會讀，缺了會直接拋錯
installSvgTransformPolyfill()
installSvgGeometryPolyfill()
installSvgPathPolyfill()

// matchMedia：useDarkMode 用它判斷系統偏好
if (!window.matchMedia) {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

// URL.revokeObjectURL：jsdom 沒有。downloadBlob 會在下載後一秒才釋放網址，
// 測試結束、個別測試的 stub 被拿掉之後計時器才觸發，沒有這個就會變成未處理的例外
if (typeof URL.revokeObjectURL !== 'function') {
  URL.revokeObjectURL = () => {}
}

// Element.scrollBy：jsdom 沒有（window 的有）。拖曳時停在邊緣附近、超過一格畫面的時間就會自己捲，
// 跑得慢的機器才碰得到，沒有這個就會變成未處理的例外
if (typeof Element.prototype.scrollBy !== 'function') {
  Element.prototype.scrollBy = () => {}
}

// :focus-visible：jsdom 用猜的，同一個動作有時算、有時不算。照瀏覽器的規則：
// 最後一個動作是按下滑鼠或手指時不算，其他（Tab、方向鍵、程式移過去）都算
let pressed = false
const setPressed = (value) => () => (pressed = value)
for (const type of ['mousedown', 'pointerdown']) window.addEventListener(type, setPressed(true), true)
window.addEventListener('keydown', setPressed(false), true)
beforeEach(setPressed(false))
const nativeMatches = Element.prototype.matches
Element.prototype.matches = function matches(selector) {
  return selector === ':focus-visible' ? !pressed : nativeMatches.call(this, selector)
}

// ResizeObserver：圖表與表格元件會用到
if (!window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

beforeEach(() => {
  // 每個測試從乾淨的 DOM 與 localStorage 開始，
  // 否則 useDarkMode / useOverlay 這類 module-scoped 狀態會互相污染
  document.documentElement.className = ''
  document.documentElement.removeAttribute('data-theme')
  document.body.className = ''
  document.body.removeAttribute('data-dark-mode')
  document.body.style.overflow = ''
  document.body.style.paddingRight = ''
  localStorage.clear()
})
