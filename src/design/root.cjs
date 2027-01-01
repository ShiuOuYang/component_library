/**
 * 組件庫的根目錄（給 libraryClasses.js 找元件的原始碼）
 *
 * 單獨一個 .cjs：Tailwind 會把設定檔轉成 CommonJS 執行，import.meta 要它特別處理才認得（3.4.19 有）；
 * 別的專案裝的不一定是這一版，.cjs 裡的 __dirname 不管哪一版都有。
 */
module.exports = require('node:path').resolve(__dirname, '../..')
