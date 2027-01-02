/**
 * 英文語系（en-US）。
 *
 * 和 zhTW 分開放：文件站與大多數使用端只用中文，英文只在 `<ChptConfigProvider :locale="enUS">`
 * 的地方才需要。放在獨立、沒有副作用的模組裡，沒用到時打包工具就不會把它放進主程式
 * （原本和 zhTW 同一個檔案，文件站首頁一打開就多下載一整份英文字串）。
 *
 * 匯入路徑不變：`@/components/library`、`shared/config`、`shared/locale` 都會轉出 enUS。
 */
import type { ChptLocale } from '../locale';
export declare const enUS: ChptLocale;
