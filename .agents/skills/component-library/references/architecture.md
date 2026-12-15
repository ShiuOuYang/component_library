# 架構參考

## 目錄

```
src/components/library/   組件庫，必須能整包複製到其他專案
src/examples/             業務流程畫面的範例，複製後修改，不從組件庫匯出
src/design/               設計令牌，tokens.js 是唯一手動維護的來源
src/styles/               全域樣式，進入點是 index.css
src/layouts/DocLayout.vue 文件站外框與側欄
src/views/docs/           文件頁
src/router/index.js       路由與登入守衛
src/api/                  axios 實例（index.js）與各領域 API（services.js）
src/composables/          useAuth、useRouteGuard（只給應用程式用）
src/stores/user.js        登入狀態（Pinia）
tests/                    Vitest 測試
scripts/                  check:* 檢查腳本
```

`src/components/D3Learning/`、`src/d3-learning/` 是教學範例，不要當成寫法參考。

## 設計令牌

`src/design/tokens.js` 經由 `tokensPlugin.js` 產生 CSS 變數，並由 `tailwind.config.js` 產生 class。
改設計值只改 `tokens.js`，改完要重啟 dev server。

- 有數字的色階固定不變：`bg-primary-600`。
- 沒有數字的角色會跟著深淺主題切換：`text-accent`、`bg-surface-primary`。
- 深色模式在 `<html>` 掛 `.dark`，由 `useDarkMode()` 管理。

## 路由與登入

- `/docs` 的父路由是 `requiresAuth: false`，子頁會繼承。
- 其他路由沒有寫 `requiresAuth: false` 時，會經過 `useRouteGuard` 的登入檢查。

## API

- 位址由 `VITE_API_BASE_URL` 提供，本機覆寫寫在 `.env.local`，不要提交。
- `api/index.js` 的攔截器會帶上 token，並處理回應狀態。
- 登入相關 API 用 `AUTH_BASE_URL`，它是去掉 `/router` 的位址。
- 新增環境變數時，同步更新 `.env.example`。

## 全域掛載

- `useToast()` 需要應用根部有一個 `<ChptToast />`。
- Modal 最小化需要 `<ChptModalDock />`。
- 圖示需要 `material-symbols/outlined.css`，已在 `main.js` 引入。

## 版本限制

- Node 22.19 以上。
- Vite 是 5.x，Vitest 必須留在 2.x；要升 Vitest 得先升 Vite。
- 覆蓋率門檻在 `vitest.config.js`，不要調低。
