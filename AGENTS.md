# AI 開發規則

Vue 3 + TypeScript + Tailwind CSS 3 + D3 的組件庫，同時是文件站（`/docs`）。
回覆、註解、文件與 commit 訊息用繁體中文。

## 開始前

1. 確認任務是哪一種：
   - **做頁面**：用現有元件組成，**不要修改 `src/components/library/`**。
   - **改組件庫**：先讀 `.agents/skills/component-library/SKILL.md`。
2. 在 `.agents/skills/component-library/references/component-inventory.md` 搜尋關鍵字，確認有沒有現成元件。
3. 列出要改的檔案和要沿用的元件，等使用者確認後再動手。

## 大檔案：先搜尋，只讀需要的段落

以下檔案很大，不要整份讀取，也不要整檔重寫：

- `src/components/library/shared/locale.ts`、`shared/locales/enUS.ts`
- `src/components/library/index.ts`
- `src/components/library/ui/ChptTable.vue`、`excel/ChptExcelEditor.vue`
- `src/layouts/DocLayout.vue`
- `src/views/docs/components/*Docs.vue`
- `CHANGELOG.md`、`package-lock.json`

## 指令

```bash
npm ci                                        # 安裝；不要用 npm install，會改寫 lockfile
npm run dev                                   # http://localhost:4000
npx vitest run tests/ui/ChptButton.spec.ts    # 開發中：只跑相關測試
npm run typecheck                             # 開發中：型別檢查
npm run verify                                # 完成前：完整檢查，與 CI 相同
```

`verify` 要花幾分鐘，開發中先跑相關測試和 `typecheck`。沒有實際跑過的檢查，不要說已通過。

## 做頁面

- 頁面放 `src/views/<領域>/`，路由加在 `src/router/index.js`，用動態 `import()`。
- `/docs` 以外的路由預設需要登入；不需要登入時寫 `meta: { requiresAuth: false }`。
- 元件從 `@/components/library` 引入。props 和事件以元件原始碼的 `defineProps`、`defineEmits` 為準，不要猜。
- API 加在 `src/api/`，共用 `src/api/index.js` 的 axios 實例；後端位址用環境變數，不要寫死。
- 提示訊息用 `useToast()`，確認視窗用 `useConfirm()`，不要用 `alert` / `confirm`。

## 樣式

- 顏色用會跟著深淺主題切換的角色：`text-content-primary`、`bg-surface-primary`、`border-stroke-light`、`bg-accent-solid`、`text-danger`。
- 不要寫色碼，也不要用 `bg-white`、`text-gray-700` 這類固定色。
- Tailwind class 要寫完整字串，不要用變數拼接（`` `bg-${color}-500` `` 在 build 後會失效）。
- 細節在 `docs/DESIGN_SYSTEM.md`，搜尋需要的章節即可。

## 界線

- 只改任務需要的檔案，不順手重構。
- 不為了通過檢查而刪除測試、降低覆蓋率門檻或關閉規則。
- 新增或升級 npm 套件前先問使用者。
- 同一個問題修兩次還沒過，就停下來說明原因和已試過的做法。
- 這個專案在 GitHub 上是公開的：不要寫入密碼、token、內部網址或公司資料。
