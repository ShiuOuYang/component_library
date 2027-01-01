# AI 開發規則

Vue 3 + TypeScript + Tailwind CSS 3 + D3 的組件庫，同時是文件站（`/docs`）。其他專案用 Git submodule 引用它，各自決定用哪一版。
回覆、註解、文件與 commit 訊息用繁體中文。

## 開始前

1. 確認任務是哪一種：
   - **做頁面**：用現有元件組成，**不要修改 `src/components/library/`**。
   - **改組件庫**：先讀 `.agents/skills/component-library/SKILL.md`，照裡面的步驟與模板做。
2. 在 `.agents/skills/component-library/references/component-inventory.md` 搜尋關鍵字，確認有沒有現成元件；計算函式與 composable 在旁邊的 `shared-inventory.md`。
3. 列出要改的檔案和要沿用的元件，等使用者確認後再動手。使用者已經說直接做，或要你自己一直做下去時，列出來就好，不用等。

## 大檔案：先搜尋，只讀需要的段落

以下檔案很大，不要整份讀取，也不要整檔重寫：

- `src/components/library/shared/locale.ts`、`shared/locales/enUS.ts`
- `src/components/library/core.ts`、`ui/index.ts`、`charts/index.ts`
- `src/components/library/ui/ChptTable.vue`、`excel/ChptExcelEditor.vue`、`charts/GanttChart.vue`
- `src/layouts/DocLayout.vue`
- `src/views/docs/components/` 底下的頁面
- `CHANGELOG.md`、`package-lock.json`

## 指令

```bash
npm ci                                        # 安裝；不要用 npm install，會改寫 lockfile
npm run dev                                   # http://localhost:4000
npx vitest run tests/ui/ChptInput.spec.ts     # 開發中：只跑相關測試
npm run typecheck                             # 開發中：型別檢查
npm run verify                                # 完成前：完整檢查，與 CI 相同
npm run release -- 0.2.0                      # 發版：只在使用者要求時執行，見 README.md「給其他專案用」
```

`verify` 要十幾分鐘，開發中先跑相關測試和 `typecheck`。沒有實際跑過的檢查，不要說已通過。

## 做頁面

- 頁面放 `src/views/<領域>/`，路由加在 `src/router/index.js`，用動態 `import()`。
- `/docs` 以外的路由預設需要登入；不需要登入時寫 `meta: { requiresAuth: false }`。
- 元件從 `@/components/library` 引入。props 和事件不要猜：在 `src/views/docs` 搜尋 `of="元件名"`，是跟元件自動對過的 API 表，同一頁也有範例。
- API 加在 `src/api/services.js`，共用 `src/api/index.js` 的 axios 實例；後端位址用環境變數 `VITE_API_BASE_URL`，不要寫死。
- 提示訊息用 `useToast()`，確認視窗用 `useConfirm()`，不要用 `alert` / `confirm`。`/docs` 以外的版面要自己各放一個 `<ChptToast />`、`<ChptConfirmHost />`：沒放的話訊息不會出現，`useConfirm()` 會一直等不到回應。

## 樣式

- 顏色用會跟著深淺主題切換的角色：`text-content-primary`、`bg-surface-primary`、`border-stroke-light`、`bg-accent-solid`、`text-danger`。
- 不要寫色碼，也不要用 `bg-white`、`text-gray-700`、`bg-blue-500` 這類固定色，`npm run check:theme` 會擋下。
- Tailwind class 要寫完整字串，不要用變數拼接（`` `bg-${color}-500` `` 在 build 後會失效）。
- 細節在 `docs/DESIGN_SYSTEM.md`，搜尋需要的章節即可。

## 界線

- 只改任務需要的檔案，不順手重構。
- 不為了通過檢查而刪除測試、降低覆蓋率門檻或關閉規則。
- 新增或升級 npm 套件前先問使用者。
- 同一個問題修兩次還沒過，就停下來說明原因和已試過的做法。
- 這個專案在 GitHub 上是公開的：不要寫入密碼、token、內部網址或公司資料。
