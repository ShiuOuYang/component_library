# 架構：元件以外的部分

<!-- 副本：由 npm run inventory 從 .agents/skills/component-library/ 產生，要改請改那裡 -->

元件庫（`src/components/library/`）不認得這份寫的東西：登入、路由、API、store 都屬於文件站這個應用程式。元件要用到時由使用端用 props、事件傳進來，`npm run check:boundary` 會擋下直接 import。

## 進入點

`src/main.js` 依序做三件事：載入樣式（`src/styles/index.css`、`src/styles/icons.css`）、套用上次選的深淺色（`initDarkMode()`）、掛上 `router` 與 `pinia`。

- 圖示只有 Material Symbols，用 `ChptIcon` 顯示。
- 沒有全域元件、全域指令；要用的在各檔案 import。

## 設計令牌

`src/design/tokens.js` 是顏色、間距、字級、層級唯一要手動改的地方：

- `src/design/tokensPlugin.js` 把它變成 CSS 變數（`--t-*` 跟著深淺色換，`--color-*` 固定）和 `touch-target`、`no-hover:` 這些工具類別。
- `tailwind.config.js` 把它變成 class：`bg-surface-primary`、`text-accent`、`h-control-md`、`z-modal`。

命名規則：**有數字的固定，沒數字的跟著主題**。`bg-primary-600` 永遠是那個藍，`text-accent` 深色時會變亮。改了顏色要跑 `npm run check:contrast`，兩個主題的文字都要看得清楚。

應用程式端的 D3 需要真正的色碼時，從 `@/design` 拿 `viz`、`categoricalRange()`、`sequentialRange()`；元件庫裡的圖表用 `charts/chartTheme.ts`。

完整說明在 `docs/DESIGN_SYSTEM.md`。

## 文件站

- 路由在 `src/router/index.js`：文件頁都在 `/docs` 底下，用 `() => import(...)` 載入；`/` 會轉到 `/docs`。
- 外框 `src/layouts/DocLayout.vue`：`<main>` 是捲動的容器，側邊欄與搜尋（Ctrl / ⌘ + K）都來自 `navSections`。項目的 `anchors` 是頁面裡的段落，`id` 要跟 `<section id="…">` 一樣。
- `src/views/docs/components/` 底線開頭的是零件：`_ApiTable.vue`、`_DocLazy.vue`（捲到才載入）、`_*Demo.vue`（比較長的範例）。
- 外框已經放了 `<ChptToast />`，範例可以直接用 `useToast()`；`<ChptConfirmHost />` 沒有放，範例用 `useConfirm()` 要自己放一個。

## 給其他專案用

其他專案用 Git submodule 把這個 repo 放在 `src/shared-ui`，直接打包這裡的原始碼。引入、升級、發版的步驟在 `README.md`「給其他專案用」。

| 檔案 | 用途 | 檢查 |
|---|---|---|
| `src/index.ts`、`src/excel.ts`、`src/viewer.ts`、`src/date-picker.ts`、`src/rich-text.ts`、`src/qrcode.ts`、`src/camera.ts` | 入口：`@ui`、`@ui/excel`… | `check:entries`、`tests/build/entries.spec.js` |
| `src/entries.json` | 每個入口需要的 npm 套件 | 同上 |
| `vite.plugin.js` | `@ui` 別名、只載入用到的元件 | `tests/build/vite-plugin.spec.js`、`tests/build/windows.spec.js` |
| `tailwind.preset.js` | 元件要用的顏色、尺寸；不改 Tailwind 原有的值 | `tests/design/preset.spec.ts` |
| `src/styles/library.css`、`src/styles/icons.css` | 元件要用的全域樣式、圖示字型 | `tests/shared/keyboardRules.spec.ts`、`tests/build/icons.spec.js` |
| `scripts/shared-ui.mjs` | 其他專案換版本、檢查設定的指令 | `tests/build/shared-ui.spec.js` |
| `scripts/release.mjs` | 發版：版本號、CHANGELOG、型別檔（`types/`）、class 清單（`tailwind.classes.txt`） | `tests/build/release.spec.js`、`tests/build/versions.spec.js` |

- `types/` 和 `tailwind.classes.txt` 是發版時產生的，不要直接改，平常也不用更新。
- 組檔案路徑時 `\` 要換成 `/`：寫程式的人可能用 Windows，CI 跑的是 Linux，只有 `tests/build/windows.spec.js` 看得出來。
- 放在 `src/styles/library.css` 的規則會影響別人的整個專案：只放元件非有不可的，網頁本身的樣子放 `src/styles/base.css`。

## 登入與權限

- `src/stores/user.js`（Pinia）：登入狀態、使用者、權限。
- `src/composables/useAuth.js`：頁面用的 `useAuth()`；`src/composables/useRouteGuard.js`：路由守衛用的 `checkAuth()`。
- `src/router/index.js` 的 `beforeEach`：路由寫了 `meta.requiresAuth: false` 就直接放行，文件站整個都是；其餘先檢查登入。
- 開發模式會跳過登入檢查。

## API

- `src/api/index.js`：axios 實例，自動帶 `Authorization`，逾時 120 秒；`401` 會清掉 token。錯誤訊息在 `src/api/httpStatus.js`。
- `src/api/services.js`：依領域分的函式，目前只有 `authApi`。新的加在這裡，錯誤接住後回傳 `{ status, message }`，不要丟到畫面上。

## 環境變數

只有 `VITE_` 開頭的會進到程式。目前會讀的只有兩個，說明在 `.env.example`：

| 變數 | 用途 |
|---|---|
| `VITE_API_BASE_URL` | 後端位址 |
| `VITE_SKIP_AUTH` | 非開發模式也要跳過登入檢查時設 `true` |

實際位址寫在 `.env.local`、`.env.production.local`（不進版控）。這個 repo 是公開的，內部位址不要寫進程式或 `.env.*`。

## 建置與 CI

- `vite.config.js`：`@` 指到 `src`，開發伺服器 `4000`，輸出到 `dist/`。
- `package.json` 的 `sideEffects` 與 `vite.config.js` 的 `treeshake` 讓打包時只留用到的元件，不要拿掉（`tests/build/side-effects.spec.js`）。
- `.github/workflows/ci.yml`：每個 PR 跑跟 `npm run verify` 一樣的檢查；匯入 GitLab 時由 `.gitlab-ci.yml` 跑。沒有部署流程，`dist/` 由使用端自己放。

## TypeScript

- 元件庫全部是 TypeScript，`npm run lint` 會擋下沒寫 `lang="ts"` 的元件；文件頁、路由、store、API 多半是 JavaScript。
- `tsconfig.json` 開了 `strict`、`noUnusedLocals`、`noUnusedParameters`；`npm run typecheck` 用 `vue-tsc` 檢查，AI 用的模板由 `tsconfig.skill.json` 一起檢查。

## 沒有的東西

- 沒有 Storybook：文件站就是 `/docs`。
- 沒有舊名稱的元件：沒有 `Chpt` 開頭的 UI 元件與它們的別名檔都移除了，遇到舊程式時查 `README.md`「舊元件遷移對照表」。
