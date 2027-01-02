# Vue 3 企業級組件庫（CHPT Theme）

一套以**設計 token 單一真實來源**驅動的 Vue 3 + TypeScript 組件庫，
涵蓋表單、資料表格、反饋、浮層、導覽、圖表（D3）、領域檢視器與 Excel 元件，
以及製造現場、品質分析用的元件與圖表（約 280 個 UI 元件、80 多個圖表）。
綁定特定業務流程的完整畫面（8D、FMEA、MRP、看板…）不在組件庫裡，放在 `src/examples` 當作範例，見下方「範例元件」。

- 品牌主色：`primary` ＝ 藍（600 `#2563EB`）
- 語意色：`success`＝綠、`danger`＝紅、`warning`＝黃、`info`＝青
- 中性：`neutral`（等同 Tailwind 內建 neutral）
- 本倉庫同時是**組件庫＋展示文檔站**（`npm run dev` → `/docs`）
- 其他前端專案用 Git submodule 引用這裡，各自決定用哪一版，見下方「給其他專案用」
- 對外行為的變更（特別是破壞性變更）記在 [CHANGELOG.md](./CHANGELOG.md)；改到 props / events / 型別的 PR 要一併更新

---

## 快速開始

```bash
npm ci             # 使用 lockfile 安裝（不要用 npm install，會改寫 lockfile）
npm run dev        # 開發 / 文件站
```

遇到 `net::ERR_ABORTED 504 (Outdated Optimize Dep)`（常見於新增／升級依賴、或 `npm ci` 之後
還開著舊分頁，例如 `qrcode-generator.js?v=...`）：

```bash
npm run dev:clean  # 刪掉 node_modules/.vite 並以 --force 重新預打包依賴
```

然後對瀏覽器做一次硬重新整理（`Ctrl + Shift + R`）。原因是 Vite 的依賴預打包快取與頁面上的
`?v=` 雜湊失去同步，舊分頁會去要一個已經不存在的 dep 檔。若一個依賴只在延遲載入的頁面才被
發現，請一併加進 [`vite.config.js`](vite.config.js) 的 `optimizeDeps.include`，讓它冷啟動就預打包。

品質檢查：

```bash
npm run typecheck        # vue-tsc，型別必須零錯誤
npm run check:boundary   # 組件庫邊界檢查（見下方「組件庫邊界」）
npm run check:entries    # 給其他專案用的入口，用到的套件跟 src/entries.json 寫的一樣
npm run check:docs       # 文件站路由不得有佔位頁、斷掉的引用或孤兒文件頁
npm run check:doc-api    # 文件 API 表（<ApiTable of="元件">）與元件實際的 props / events / 插槽 / 方法雙向一致
npm run test             # Vitest 單元測試
npm run test:watch       # 監看模式
npm run test:coverage    # 覆蓋率報告（含門檻檢查）
npm run lint             # ESLint，errors 必須為 0
npm run format           # Prettier 排版
npm run verify           # 以上全部 + build，CI 跑的就是這串
```

匯入 GitLab 時由 `.gitlab-ci.yml` 跑同一套檢查。Runner 連不到外網的話，要設定的兩個變數（Node 映像、npm 來源）寫在檔案最上面。

元件正式入口為 **`@/components/library`**：

```vue
<script setup>
import { ChptButton, ChptInput, ChptTable } from '@/components/library'
import { useToast } from '@/components/library/shared/useToast'
</script>

<template>
  <ChptButton color="primary" label="儲存" />
  <ChptInput v-model="name" label="名稱" />
  <ChptTable :columns="columns" :data="rows" />
</template>
```

圖表／檢視器／Excel 可依群別引入：

```ts
import { DualAxisComboChart, EnterprisePareto } from '@/components/library/charts'
import { GerberViewer, PcbLayout } from '@/components/library/viewer'
import { ChptExcelEditor } from '@/components/library/excel'
```

---

## 給其他專案用

其他前端專案用 **Git submodule** 引用這裡，直接打包這裡的原始碼，不發佈成 npm 套件：

- 每個專案記著自己用哪一版。這裡發了新版，別的專案不會跟著變，要不要升級各自決定
- 元件只在這裡改、在這裡發版；專案裡的 `src/shared-ui` 只換版本，不改內容

專案要有 Vue 3.5 以上、Vite、Tailwind CSS 3.4、d3 7。Vite 只試過 5；Tailwind 4 的設定方式不一樣，還不能用。

### 引入

**1. 加進專案。** 兩邊在同一台 GitLab 時用相對網址（同一個群組是 `../ui.git`，別的群組是 `../../群組/ui.git`），CI 才能用自己的權限去抓：

```bash
git submodule add ../ui.git src/shared-ui
git -C src/shared-ui checkout v0.1.0
```

不要在 `src/shared-ui` 裡執行 `npm install`，套件只裝在專案裡。

**2. 改專案的設定。**

```js
// vite.config.js（vitest.config.js 自己寫一份、沒有合併這一份時，那邊也要加）
import ui from './src/shared-ui/vite.plugin.js'

export default defineConfig({ plugins: [vue(), ui()] })
```

```js
// tailwind.config.js（用 module.exports 的寫 require('./src/shared-ui/tailwind.preset.js').default）
import ui from './src/shared-ui/tailwind.preset.js'

export default {
  presets: [ui],
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}', ...ui.content],
  // 專案有自己的 safelist 時才要寫：safelist: ['專案自己的', ...ui.safelist]
}
```

```css
/* 有 @tailwind 的那個樣式檔，放在最前面 */
@import '@ui/styles/library.css';
@tailwind base;
@tailwind components;
@tailwind utilities;
```

```js
// main.js：圖示字型。專案有深色模式的再加後面兩行
import '@ui/styles/icons.css'
import { initDarkMode } from '@ui'
initDarkMode()
```

```vue
<!-- App.vue：用到 useToast()、useConfirm()、視窗最小化時，各放一個 -->
<ChptToast />
<ChptConfirmHost />
<ChptModalDock />
```

```jsonc
// tsconfig.app.json（或 tsconfig.json）
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"],
      "@ui": ["./src/shared-ui/types/index.d.ts"],
      "@ui/*": ["./src/shared-ui/types/*"]
    }
  },
  "exclude": ["src/shared-ui"]
}
```

```yaml
# .gitlab-ci.yml
variables:
  GIT_SUBMODULE_STRATEGY: recursive
```

ESLint 加 `{ ignores: ['src/shared-ui/**'] }`，`.prettierignore` 加一行 `src/shared-ui`。

**3. 檢查有沒有漏。** 少了什麼會寫出要加哪一行；CI 也可以跑，有錯會失敗：

```bash
node src/shared-ui/scripts/shared-ui.mjs check
```

**4. 提交** `.gitmodules`、`src/shared-ui` 和改過的設定。

### 用元件

```js
import { ChptButton, ChptTable, SparklineChart, useToast } from '@ui'
import { ChptExcelEditor } from '@ui/excel'
```

文件站的範例寫 `@/components/library`，在別的專案換成下表的入口。只有用到的元件會打包進去；套件也是，有用到那個入口才要裝：

| 入口 | 內容 | 專案要裝的套件 |
|---|---|---|
| `@ui` | 通用 UI、製造現場的元件、圖表、共用函式 | `d3` |
| `@ui/excel` | Excel 編輯器、匯入、匯出選單 | `xlsx`、`xlsx-js-style` |
| `@ui/viewer` | Gerber、PCB 檢視器 | `@tracespace/parser`、`@tracespace/plotter`、`d3` |
| `@ui/date-picker` | 日期選擇器、表單產生器 | `@vuepic/vue-datepicker` |
| `@ui/rich-text` | 富文字編輯器 | `@tiptap/vue-3`、`@tiptap/starter-kit`、`@tiptap/extension-placeholder` |
| `@ui/qrcode` | QR Code | `qrcode-generator` |
| `@ui/camera` | 用相機掃條碼 | `jsqr` |

版本範圍寫在 CHANGELOG 每一版的「需要的套件」。`vue-router` 有裝就會用（選單、分頁籤、麵包屑、指令面板換頁），沒裝時改用事件通知專案。

用 TypeScript 時，表格、圖表這些收任意資料的元件，插槽與事件給的那一列沒有型別，轉成專案自己的：`@row-click="(row) => open(row as Order)"`。

寫測試時，直接換掉要換的那一個函式：

```js
vi.spyOn(useToast(), 'success')
vi.spyOn(useConfirm(), 'confirm').mockResolvedValue(true)
```

不要用 `vi.mock('@ui', …)` 換：有一個測試檔這樣寫，每個測試檔都會改成載入整個組件庫，各多等好幾秒。

### 換掉專案原本的組件

元件的 props、事件和範例在文件站查（在這個專案執行 `npm run dev`）。兩種換法：

- **頁面直接改用共用的**：`<BaseButton danger>刪除</BaseButton>` 改成 `<ChptButton color="danger">刪除</ChptButton>`。權限、API 留在頁面，用 `:disabled`、`@click` 接
- **留著原本的名稱和 props，只換裡面**：用到它的頁面都不用改，權限這類專案自己的規則也留在這一層

```vue
<!-- src/components/BaseTable.vue -->
<template>
  <ChptTable :columns="shared" :data="rows" :searchable="false" :paginated="false" :sortable="false">
    <template #cell="{ item, column, value }">
      <slot :name="column.key" :row="item">{{ value }}</slot>
    </template>
  </ChptTable>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ChptTable } from '@ui'

const props = defineProps<{ columns: { key: string; title: string }[]; rows: Record<string, unknown>[] }>()
const shared = computed(() => props.columns.map((column) => ({ ...column, align: 'start' as const })))
</script>
```

`ChptTable` 本來就有搜尋框、分頁、點標題排序，欄位置中；上面這樣寫就只列出資料、靠左。原本的檔案先留著，`git grep -l BaseTable -- src` 找不到用到它的頁面了再刪。

### 升級、退版

```bash
node src/shared-ui/scripts/shared-ui.mjs            # 現在是哪一版、後來出了哪些版本、改了什麼
node src/shared-ui/scripts/shared-ui.mjs v0.2.0     # 換到這一版；要退回舊版也是這樣寫
```

- 換之前會先比對：那一版要用的套件專案沒裝，就先不換，並列出要裝哪些
- 換好之後跑專案自己的檢查、看過有用到的頁面，再 `git add src/shared-ui` 提交。在提交以前，別人和正式環境都不受影響
- 可以在專案的 `package.json` 加 `"ui": "node src/shared-ui/scripts/shared-ui.mjs"`，之後寫 `npm run ui`、`npm run ui -- v0.2.0`

### 每個人要設定一次的

```bash
git clone --recurse-submodules <專案網址>           # 第一次抓專案；已經抓下來、src/shared-ui 是空的：git submodule update --init
git config submodule.recurse true                   # 之後 git pull、切換分支會自動換到專案記錄的那一版
```

沒有第二行的話，同事升級之後你 `git pull`，`src/shared-ui` 還是舊的；這時 `git add .` 再提交，會把版本改回去。

### 發版

在這個專案執行：

```bash
npm run release -- 0.2.0
```

會改版本號、把 CHANGELOG 的「未發布」改成這一版並列出需要的套件、產生給別的專案用的型別檔（`types/`）和 class 清單（`tailwind.classes.txt`），一分鐘左右。
最後印出 commit、打 tag、push 的指令：先看過內容，再自己執行。**commit 和 tag 都推上去之後，別的專案才換得到。**

| 改了什麼 | 1.0 以前 | 1.0 以後 |
|---|---|---|
| 要改程式才能升級：拿掉或改名、改預設值、入口多要一個套件（寫在 CHANGELOG「⚠️ 破壞性變更」） | 0.1.3 → 0.2.0 | 1.4.2 → 2.0.0 |
| 新的元件、功能 | 0.1.3 → 0.1.4 | 1.4.2 → 1.5.0 |
| 只有修正 | 0.1.3 → 0.1.4 | 1.4.2 → 1.4.3 |

還沒發版的內容想先在某個專案試：在那個專案執行 `git -C src/shared-ui fetch` 和 `git -C src/shared-ui checkout origin/分支名稱`，不要提交。型別檔是上一版的，新加的 prop 會被型別檢查擋下，畫面照常。

### GitLab 要設定的

| 位置 | 設定 |
|---|---|
| 組件庫 → Settings → CI/CD → Job token permissions | 把用到它的專案（或整個群組）加進允許清單，那些專案的 CI 才抓得到 |
| 組件庫 → Manage → Members | 會觸發那些 CI 的人，至少要有 Reporter |
| 組件庫 → Settings → Repository → Protected tags | 加 `v*`，只有負責發版的人能打 |

### 從 GitHub 放到 GitLab

先在 GitLab 建一個空的專案。只帶 `main` 和 tag：別的分支也帶過去的話，每個專案抓組件庫都會跟著下載（`vendor/node-modules-win32` 就有 230 MB，`main` 的全部歷史是 22 MB）。

```bash
git clone --single-branch <GitHub 網址> ui
cd ui
git remote add gitlab <組件庫的 GitLab 網址>
git push gitlab main --tags
```

之後每發一版，在同一個資料夾執行：

```bash
git pull
git push gitlab main --tags
```

公司電腦連不到 GitHub 的話，用檔案帶：

```bash
git bundle create ui.bundle HEAD main --tags        # 在連得到 GitHub 的電腦打包，把 ui.bundle 帶進公司
git clone ui.bundle ui                              # 公司電腦第一次：還原，再照上面加 gitlab、推過去
git pull <路徑>/ui.bundle main --tags                # 之後每次：在還原的那份裡更新，再推到 GitLab
```

只在一邊改、推到另一邊：專案記的是 commit 編號，兩邊各改各的就會對不起來。

### 對專案原本畫面的影響

Tailwind 原有的 class 一個值都不變（`tests/design/preset.spec.ts` 檢查），不帶過去的還有字型、`darkMode`。會多出來的：

- 鍵盤走到的地方有藍色焦點框（專案自己寫過 `outline` 的，照專案的）
- iPhone 上輸入框的字至少 16px，點進去頁面才不會被放大
- `<html>` 有 `.dark` 時，捲軸與原生控制項跟著變深色。元件也是看這個 class：沒有深色模式的專案一直是淺色，整個專案都是深色的直接寫 `<html class="dark">`
- CSS 多 175 KB（壓縮後 27 KB）

專案原本就有 `primary`、`success` 這些同名的顏色時，照專案的：專案的畫面不變，用到的元件會變成專案的顏色，`check` 會列出來。
手機、平板上點過的按鈕會停在滑過的顏色；專案的 `tailwind.config.js` 加 `future: { hoverOnlyWhenSupported: true }` 就不會，但專案自己的 `hover:` 也會一起改，所以由專案決定。

### 換成專案自己的主色

按鈕、連結、選到的項目預設是藍色。要換的話，寫在 `@tailwind base` 後面，例如藍綠色：

```css
@layer base {
  :root {
    --t-accent: 15 118 110; /* 連結、選到的項目的字 */
    --t-accent-strong: 17 94 89;
    --t-accent-solid: 15 118 110; /* 主要按鈕的底色，上面是白字，要夠深 */
    --t-accent-solid-hover: 17 94 89;
    --t-accent-subtle: 240 253 250; /* 選到的項目的淡底色，和它的滑過、框線、字 */
    --t-accent-subtle-hover: 204 251 241;
    --t-accent-subtle-border: 153 246 228;
    --t-accent-on-subtle: 17 94 89;
    --t-stroke-focus: 13 148 136; /* 焦點框 */
  }
  .dark {
    --t-accent: 45 212 191;
    --t-accent-strong: 94 234 212;
    --t-accent-solid: 15 118 110;
    --t-accent-solid-hover: 17 94 89;
    --t-accent-subtle: 19 78 74;
    --t-accent-subtle-hover: 17 94 89;
    --t-accent-subtle-border: 15 118 110;
    --t-accent-on-subtle: 204 251 241;
    --t-stroke-focus: 45 212 191;
  }
}
```

有深色模式的專案兩份都要寫：只寫 `:root` 的話，深色模式也用同一組，字會看不清楚。標籤的外框、左側換頁面板這幾個地方用的是 `primary` 色階，在 `tailwind.config.js` 的 `theme.extend.colors` 加 `primary: colors.teal`（`import colors from 'tailwindcss/colors'`）。
圖表的顏色不跟著變：八個系列色是一起挑的，彼此分得開。

### 讓 AI 用現成的元件

放進專案的 `AGENTS.md`（或 `CLAUDE.md`）：

```md
## 共用元件

- 元件、圖表從 `@ui` 引入；Excel、日期選擇器等另外的入口見 `src/shared-ui/README.md`「用元件」。
- 做頁面前先在 `src/shared-ui/.agents/skills/component-library/references/component-inventory.md` 搜尋有沒有現成的，沒有才自己寫。
- props、事件不要猜：在 `src/shared-ui/src/views/docs` 搜尋 `of="元件名"`，同一頁有範例；範例的 `@/components/library` 換成 `@ui`。
- 不要改 `src/shared-ui/` 裡的檔案，也不要在裡面執行 npm install。元件要改的，先說明，由使用者到組件庫改。
```

### 出問題時

| 看到什麼 | 怎麼做 |
|---|---|
| `src/shared-ui` 是空的，找不到 `vite.plugin.js` | `git submodule update --init` |
| 元件沒有顏色、版面亂掉、圖示變成英文字 | `node src/shared-ui/scripts/shared-ui.mjs check`；改過設定要重啟開發伺服器 |
| `useConfirm()` 按了沒反應、訊息不出現 | `App.vue` 放 `<ChptConfirmHost />`、`<ChptToast />` |
| CI 抓 submodule 時 `403`、`could not read Username` | 上面「GitLab 要設定的」前兩項，並確認 `.gitmodules` 是相對網址 |
| 打包時找不到某個套件 | 用到的入口需要它，見「用元件」的表 |
| 切到還沒引用組件庫的舊分支，說 `unable to rmdir 'src/shared-ui'` | 沒有做「每個人要設定一次的」第二行。設定好、切回來就正常，這段時間不要 `git add .` |
| 推到 GitLab 時說 `shallow update not allowed` | 那一份只抓了最近幾次提交，先 `git fetch --unshallow` |
| `git status` 一直顯示 `src/shared-ui (new commits)` | 資料夾裡的版本跟專案記錄的不同：剛換版本就提交；不是你換的執行 `git submodule update` |

---

## 目錄結構

```
src/components/library/          正式組件庫入口
  ui/index.ts        通用 UI（Chpt*：表單/資料/反饋/浮層/導覽）與製造現場元件
  charts/index.ts    D3 圖表（雙軸/柏拉圖/SPC/產能/流程/探索分析…）
  charts/utils/      圖表的純計算函式（Cpk、GR&R、產能平準化…），可單獨匯入測試
  charts/composables/  圖表專用的 composable（拖曳、提示框、跟著容器大小、左右捲動…）
  viewer/index.ts    領域檢視器（Gerber / PCB）
  excel/index.ts     Excel 編輯/匯出/匯入
  shared/            跨群共用：語系（locale.ts）、設定（config.ts）、composables，
                     以及 UI 元件的純計算模組（揀料、途程、AQL、FMEA…）
  core.ts            只需要 vue、d3 的：ui/、charts/ 全部，加上共用函式
  date-picker.ts …   需要其他套件的元件，一種一個檔（rich-text、qrcode、camera）
  index.ts           正式公開 API（上面全部；這個專案的頁面從這裡引入）

src/index.ts、excel.ts、viewer.ts…  給其他專案用的入口（@ui、@ui/excel…），需要的套件列在 entries.json
vite.plugin.js、tailwind.preset.js   給其他專案用的設定
types/、tailwind.classes.txt         給其他專案用的型別檔、class 清單，發版時產生，不要直接改
src/examples/        範例元件：從組件庫降級的業務流程畫面與其計算函式（utils/），複製到專案後修改
src/design/          設計系統（tokens.js 唯一手動來源 → tokensPlugin / Tailwind）
src/styles/          全域樣式：library.css（元件要用的，其他專案也引入）、icons.css（圖示字型）、base、charts、components
src/views/docs/      組件文檔站（/docs 子頁）
AGENTS.md            給 AI 工具的專案規則
.agents/skills/      給 AI 用的步驟、模板、元件清單（見「用 AI 開發」）；skill/ 是產生的副本
```

---

## 尚未實作的元件

| 元件 | 群別 | 備註 |
|---|---|---|
| Legend 圖例 | charts | 目前各圖表各自畫圖例，尚未抽成共用元件 |

圓餅圖、儀表板（Gauge）、甘特圖原本列在這裡，現在都已實作（`PieChart`、`GaugeChart`、`GanttChart`）。
曾經指向「開發中」佔位頁的路由已全部移除 —— **元件真的做出來之後再加路由**（`npm run check:docs` 會擋下佔位頁復活）。

新增元件時請一併補上：實作（`library/ui/` 或 `library/charts/`，計算邏輯放 `shared/` 或 `charts/utils/`）、
匯出（`ui/index.ts` 或 `charts/index.ts`；需要別的套件的放到自己的入口檔）、語系（`shared/locale.ts` 的型別與中英文）、文件頁或文件段落、`router/index.js` 的路由、
`DocLayout.vue` 的側欄項目、測試、`npm run inventory`（更新給 AI 查的清單），以及 CHANGELOG。

### 用 AI 開發

規則跟程式放在一起維護，打開專案就能用：

| 位置 | 內容 | 誰會讀 |
|---|---|---|
| `AGENTS.md` | 專案規則：先找現成的、做頁面的寫法、大檔案怎麼讀、不能動的地方 | ZooCode、Claude Code（2.1.277 以後，專案裡沒有 `CLAUDE.md` 時）自動讀；其他工具請它先讀這一份 |
| `.agents/skills/component-library/` | 新增、修改元件的步驟、寫法、模板、清單 | ZooCode 自動載入；其他工具由 `AGENTS.md` 帶過去 |
| `skill/` | 上面那個資料夾的副本，說明都在同一層 | 只能貼檔案的工具。由 `npm run inventory` 產生，不要直接改 |

`.agents/skills/component-library/` 裡面：

| 檔案 | 內容 |
|---|---|
| `SKILL.md` | 流程、每一條寫法與擋下它的檢查、檢查失敗時怎麼處理 |
| `assets/*.template.vue` | 元件、圖表、文件頁的模板：複製之後改名稱就能用 |
| `references/component-inventory.md`、`references/shared-inventory.md` | 有哪些元件與函式（`npm run inventory` 產生） |
| `references/chart-patterns.md`、`references/architecture.md` | 圖表的拖曳、縮放、大量資料；登入、路由、API |

模板不會再跟規範脫節：它們跟正式元件跑同一套檢查與測試（`check:*`、ESLint、`vue-tsc`、`tests/shared/` 的規則、跨圖表的測試），
說明裡寫到的檔案、指令、元件由 `tests/skill/` 核對，清單過期由 `npm run check:inventory` 擋下。**改了規範就要改模板，不然 CI 不會過。**

### 範例元件（`src/examples`）

8D 報告、FMEA、控制計畫、MRP、平準化、安東看板、儲位圖、排班、作業指導書、用電負載圖等 39 個元件，
是綁定特定公司流程的**完整業務畫面**：欄位、判定規則、簽核方式、電價時段每間工廠都不同，
放在組件庫裡只會一直加 props 去遷就，使用端最後還是要複製後大改。因此它們從組件庫降級成範例：

- 程式在 `src/examples/*.vue`，計算函式在 `src/examples/utils/`，不在 `@/components/library` 的匯出內
- 文件站照樣展示（側欄標「（範例）」，段落上方有說明），用法是**複製到專案後依實際需求修改**
- 介面文字只有繁體中文（`src/examples/locale.ts`），沿用組件庫的 `code` 等共用語系
- 測試在 `tests/examples/`，CI 照樣執行；它們不計入組件庫的覆蓋率門檻
- 通用的標準計算仍留在組件庫：AQL 抽樣表（`aql*`）、MRP 淨需求（`mrpExplode`）、FMEA 的 RPN / AP（`fmea*`）

**新增元件的準則**：先問「有沒有真實頁面現在要用？至少兩個地方會用到嗎？」。
通用的互動元件與分析圖表（資料格式單純、定義是業界標準）才放進組件庫；
某個專案專屬的流程畫面，先在專案裡做，真的有第二個地方要用、介面也穩定了，再考慮抽出來。

### 不屬於組件庫的整頁應用

`SchematicViewer`、`whiteboard/*` 位於
`src/components/` 而非 `src/components/library/`，它們是自帶版面的整頁應用
或 app 專屬元件，刻意**不**列入 `@/components/library` 的公開 API。
文件站保留展示頁，但不代表它們可以被當成組件庫元件引用。

---

## 無障礙（Accessibility）

### 浮層

`ChptModal` / `ChptDrawer` / `ChptPopconfirm` 等浮層共用
`library/shared/useOverlay.ts`，統一處理四件事：

| 行為 | 說明 |
|---|---|
| Escape 一次只關一層 | 巢狀時只關最上層；裡面展開的選單、編輯中的格子、圖表的選取先收，沒有東西可收才關浮層。控制項用 `preventDefault()` 表示用掉了 |
| 焦點陷阱 | Tab / Shift+Tab 只在浮層內循環 |
| 焦點歸還 | 關閉後把焦點還給開啟前的元素 |
| 背景捲動鎖 | 以引用計數處理巢狀浮層，並補上捲軸寬度避免版面跳動 |

`mode="window"` 不鎖捲動；遮罩為 0（`backdropOpacity: 0`）時是非模態、背景仍可操作，也不困住焦點，
同時開多個時 Escape 關的是焦點所在的那一個。`ChptPopconfirm` 不鎖捲動，焦點仍困在確認框裡。

沒有 `title` 時務必給 `aria-label` —— `role="dialog"` 一定要有可及名稱，
否則螢幕閱讀器只會念「對話方塊」。

### 表單

`ChptInput` / `ChptTextarea` / `ChptSelect` 的 `errorText` 會自動以
`aria-describedby` 關聯到輸入元素，並加上 `aria-invalid` 與 `role="alert"`。
元件 id 一律由 Vue 3.5 的 `useId()` 產生（SSR 安全）。

### 資料與狀態

- `ChptTable` 可排序的表頭有 `aria-sort`，並支援 Enter / Space 鍵排序
  （原本只有 `@click`，鍵盤完全無法排序）
- `ChptProgress` 有 `role="progressbar"` 與 `aria-valuenow/min/max`
- `ChptToast` 是 live region；`danger` 用 `assertive`，其餘用 `polite`
- `ChptCollapse` 有 `aria-expanded` / `aria-controls`，內容區為 `role="region"`
- `ChptSteps` 以 `aria-current="step"` 標示目前步驟，並補上僅供輔助技術的狀態文字

### 焦點可見性

元件不得只寫 `focus:outline-none` —— 那會蓋掉 `library.css` 的全域
`:focus-visible` 外框。必須同時提供 `focus-visible:ring-*` 之類的替代樣式。

### 焦點不會不見

按了之後自己不見或停用的控制項，瀏覽器會把焦點丟掉，鍵盤使用者得從頁首重新走一次。元件一律：

- 會停用的 `<button>`、`<input>`… 用 `v-disabled`，不用 `:disabled`；樣式 `disabled:x` 與 `aria-disabled:x` 都寫，
  自己的 CSS 是 `:is(:disabled, [aria-disabled='true'])`
- 有按鈕會不見的（`v-if`、`v-for`、`v-show`）在 `<script setup>` 呼叫 `useKeepFocus()`

`tests/shared/focusRules.spec.ts` 會檢查。

### 資料更新時，正在做的事不被打斷

看板每隔幾秒換一份新的資料，那一刻可能有人正在選、正在填、正在拖。元件一律：

- 內容一樣（物件是新的）時什麼都不變：「換了就重來」的先用 `sameContent()` 比過
- 記的是哪一筆，不是第幾筆：`v-for` 的 `:key` 用編號或 `useRowKeys()`，方向鍵停在哪一項用 `useActiveItem()`，展開了哪些用 `useOpenKeys()`
- 吃清單的新元件，在 `tests/ui/liveSamples.ts` 加一份假資料

完整的對照表在 [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) 的「資料更新時」。`tests/shared/refreshRules.spec.ts`、`tests/ui/liveData.spec.ts` 會檢查。

### 打字不會被打斷

用注音、拼音打字時，選好之前的每一步也會觸發 `@input`，選字按的 Enter、Esc、方向鍵也會觸發 `@keydown`；
畫面一更新，`:value` 會把打到一半的字改回去。元件一律：

- 打字的 `<input>`、`<textarea>` 用 `v-value`，不用 `:value`；離開才收的（`@change`）用 `v-value.lazy`；用 `v-model` 的加 `v-live`
- 輸入框上的按鍵處理先問 `isImeKey(event)`，不用 `@keyup.enter`
- 掛在外層的按鍵處理（清單、樹、卡片），裡面有插槽時先問 `isInnerKey(event)`

`tests/shared/typingRules.spec.ts` 會檢查。

### 不寫 v-model 也能用，外面沒收下就回到原本的

沒寫 `v-model` 時元件自己記著目前的值；寫了就照外面的值顯示，外面問過再決定、不收下時停在原本的。元件一律：

- 可以不寫的 `v-model` 用 `useOwnValue()`（`shared/useOwnValue.ts`），畫面讀它，不直接讀 `props`。外面有綁的時候，寫進去之後要等外面收下才讀得到新的值：事件要送的、要唸出來的先算好再寫
- 原生的勾選框、單選、下拉、滑桿綁 `:checked`、`:value` 時加 `v-controlled`（`shared/controlled.ts`）：按下去瀏覽器會先切過去，外面沒收下時要切回來
- 新元件在 `tests/ui/ownValueSamples.ts` 加一筆參數（圖表在 `tests/charts/samples.ts`）：同樣的操作，寫和不寫 `v-model` 的畫面要一樣

`tests/shared/controlledRules.spec.ts`、`tests/ui/ownValue.spec.ts`、`tests/charts/ownValue.spec.ts` 會檢查。

### 用手指也拖得動、滑得過去

手機上手指一動，瀏覽器就決定這是捲動還是拖曳；整塊都攔下來的話，頁面會卡在元件上滑不動。會拖的元件一律：

- 聽 `pointerdown`、`pointermove`、`pointerup`，不用滑鼠事件；`pointercancel` 是被中斷，放回原位
- 小小的把手設 `touch-none`，手指放上去就能拖；整張卡片、整格能拖的用 `useTouchHold`（`shared/touchDrag.ts`），直接滑是捲動、按住一下再拖
- 拖到邊緣自己捲用 `useEdgeScroll`，長按用 `useLongPress`；能平移、縮放的用 `useViewGestures`（`shared/viewGestures.ts`）

`tests/shared/touchRules.spec.ts` 會檢查；圖表另外由 `tests/charts/touchAction.spec.ts` 檢查。

### 沒有滑鼠也看得到、點得到

手機、平板、機台旁的觸控螢幕沒有「滑過去」，手指也比游標粗。元件一律：

- 矮的小按鈕加 `touch-target`、`touch-target-sm`：看起來一樣大，手指能按的範圍往外多一圈
- 滑過才出現的加 `no-hover:opacity-100` 與 `focus-visible:opacity-100`；`<style>` 裡的 `:hover` 放進 `@media (hover: hover) and (pointer: fine)`
- 裡面有 `sr-only` 的那一層加 `sr-only-parent`，不然藏起來的 checkbox 一得到焦點，整頁會被捲走
- 只寫了 `md:grid-cols-2` 的 `grid` 補上 `grid-cols-1`

原因與用法見 [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) 的「手機、平板與觸控螢幕」；`tests/shared/noMouseRules.spec.ts` 會檢查。

### 浮出的面板不被切掉

選單放在表格最後一列、對話框、有圓角的卡片裡，會被外面的框切掉，只看得到第一項。元件一律：

- 跟著按鈕、欄位的面板加 `v-stay-in-view`：放不下換到另一邊、縮矮；外面的框會切掉時，由瀏覽器畫在最上層，跟著按鈕走
- `<Teleport>` 到 `<body>` 的對話框、訊息、提示加 `v-top-layer`：從這種選單打開時，才不會被選單蓋住
- `<Teleport>` 的 `to` 用 `useOverlayTarget()`，不寫死 `body`：看板全螢幕時，瀏覽器只畫看板裡面的東西
- 面板裡有自己捲的清單時，面板用 `flex flex-col`、清單加 `min-h-0`（`ChptPopover` 的內容加 `data-fill`），不會有兩條捲軸

寫法見 [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) 的「浮出的面板」；`tests/shared/floatingRules.spec.ts` 會檢查。

### 在手機上打字、連點

手機的鍵盤蓋住下半個畫面，還會自動改字、少了要用的鍵；戴著手套，常常多點了一下。元件一律：

- 打編號、代碼、搜尋字的 `<input>` 用 `v-bind="AS_TYPED"`（`ChptInput` 加 `code`）；自己處理 Enter 的寫上 `enterkeyhint`；可能是負的數字用 `useNumberKeyboard()`
- 蓋滿畫面、裡面有輸入框的浮層加 `v-above-keyboard`，遮罩寫 `fixed`；自己算位置的用 `visibleArea()`，不用 `window.innerHeight`（`shared/visibleArea.ts`）
- 輸入框的字級寫成 class（`text-sm`、`text-xs`，或不寫），不寫在 `<style>` 裡：iPhone 上小於 16px 的輸入框一點進去，整頁會被放大，`library.css` 只放大得到寫成 class 的
- 傳送到別處的浮層（`Teleport`）、按了會換成別的按鈕的，加 `v-tap-guard`（呼叫 `useKeepFocus()` 的元件已經有了），連點兩下時第二下才不會按到剛換上來的

`tests/shared/keyboardRules.spec.ts`、`tests/shared/tapRules.spec.ts` 會檢查。

### 只用鍵盤也做得完，看得到焦點在哪裡

不方便用滑鼠的人、接了鍵盤或掃描槍的工作站，都靠焦點框知道自己停在哪裡。元件一律：

- 能點的是 `<button>`；整張卡片、整列都能點的，裡面放一顆 `sr-only` 的按鈕。圖上一樣一樣的東西，整張圖只佔一個 Tab 停靠點，方向鍵逐一看，Enter 等同點擊
- 拖曳做得到的，鍵盤也做得到：方向鍵移動、加 Shift 一次多一點、Alt + 方向鍵改大小
- 寫了 `outline-none` 就要自己畫焦點框（`focus-visible:ring-2 focus-visible:ring-stroke-focus`）；會捲的框用 `.focus-cover`，才不會被裡面的東西蓋住；實心底色的選中按鈕用 `SOLID_SELECTED`（`shared/toggleClasses.ts`）
- 有固定住的表頭、頁首、按鈕列，加 `v-uncover-focus`，焦點走到它們底下時會捲開
- 自己記「鍵盤停在哪一個」的，`blur` 時要清掉，不然會同時看到兩個焦點框

寫法見 [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) 的「鍵盤與焦點」；`tests/shared/keyOnlyRules.spec.ts` 會檢查。

### 瀏覽器的快捷鍵照常能用

只看 `event.key` 的話，全選（Ctrl + A）會被當成 a、上一頁（Alt + ←）會被當成 ←：不只瀏覽器的功能沒有反應，還會改到資料。元件一律：

- 用方向鍵、字母、數字、＋－ 操作的，按鍵處理最前面先寫 `if (isShortcut(event)) return`；樣板裡寫 `@keydown.left` 這類的加 `.exact`
- 圖表能縮放的，鍵盤一律 ＋－ 縮放、0 看全部（`charts/utils/keyZoom.ts`）；能框選的是 Shift + 方向鍵（`charts/utils/keyBox.ts`），而且要在畫面上或 `aria-label` 裡寫出來

`tests/shared/shortcutRules.spec.ts` 會檢查；圖表另外由 `tests/charts/shortcuts.spec.ts` 把常用的快捷鍵在每一張圖上按一遍。

---

## 測試

```bash
npm run test            # 一次跑完
npm run test:watch      # 開發時監看
npm run test:coverage   # 覆蓋率 + 門檻檢查
```

Vitest + @vue/test-utils + jsdom。測試檔在 `tests/`：

| 目錄 | 內容 |
|---|---|
| `tests/regression/` | **每個 case 對應一個實際存在過的 bug** |
| `tests/shared/` | composables 與 UI 元件的純計算模組 |
| `tests/ui/` | UI 元件 |
| `tests/charts/` | 圖表元件與 `charts/utils/` 的計算函式 |
| `tests/excel/`、`tests/viewer/` | Excel（含公式引擎）與檢視器 |
| `tests/design/` | 設計令牌、tokensPlugin 產出的 CSS 變數、元件用的 class、給其他專案用的 Tailwind 設定 |
| `tests/build/` | 公開 API 的匯出清單與型別、無副作用匯入、樣式來源；給其他專案用的入口、Vite 外掛、換版本與發版的指令 |
| `tests/skill/` | 給 AI 用的模板與說明（`AGENTS.md`、`.agents/skills/`） |
| `tests/examples/` | 範例元件（`src/examples`） |
| `tests/api/` | app 端的 API 設定（不屬於組件庫） |

> ⚠️ 本專案的 Vite 是 5.x，所以 Vitest 必須留在 **2.x**
> （Vitest 3+ 起 peer 要求 Vite 6+）。升 Vitest 前要先升 Vite。

### 覆蓋率現況

2026-12 的數字（`npm run test:coverage`，約 900 個測試檔、13,000 個測試）：

| 範圍 | 敘述 | 分支 |
|---|---|---|
| 整體 | 99.1% | 92.8% |
| `library/ui/` | 99.0% | 91.6% |
| `library/charts/` | 99.5% | 92.1% |
| `library/charts/utils/`（純計算） | 99.6% | 95.5% |
| `library/shared/` | 98.9% | 95.3% |
| `library/excel/formula/`（公式引擎） | 99.1% | 94.9% |
| `src/design/`（設計令牌） | 96.1% | 90.3% |

`vitest.config.js` 的門檻設在「目前水準減兩三點」而不是理想值：目的是讓覆蓋率只能往上，
又不會因為一次小重構就讓 CI 變紅。`shared/`、`design/`、公式引擎等已測透的部分另外掛獨立門檻，
避免整體平均掩護局部退步。覆蓋率明顯上升後，記得把門檻跟著往上調。

### 為什麼優先寫回歸測試

這輪審視修掉的 bug，幾乎每一個都是「一個單元測試就能抓到」的類型，卻在
沒有任何測試的情況下存活到人工審視才被發現：

- `ChptToast` 從未渲染 `toast.content` —— 提示只有圖示和關閉鈕，沒有訊息文字
- `ChptTable` 的排序表頭沒有 `tabindex` 也沒有鍵盤事件 —— 鍵盤完全無法排序
- 每個 Modal 各自綁 `document` keydown —— 按一次 Escape 關掉所有開啟的浮層
- `ChptTabs` 的 `disabledTab` prop 根本沒宣告 —— 停用功能形同不存在
- `ChptProgress` 宣告 `update:modelValue` 卻從未 emit

`tests/regression/fixed-bugs.spec.js` 把它們全部鎖住了。

---

## 組件庫邊界

別的專案直接打包 `src/components/library/` 的原始碼，不會修改它。
因此它只允許相依：

- npm 套件（`vue` / `d3`；`xlsx`、`@tiptap/vue-3` 這類只有某幾個元件在用的，元件要放在自己的入口，見「給其他專案用」）
- library 內部，**只能用相對路徑**（`'../shared/config'`）

**不得**出現任何 `@/` 別名，包括 `@/components/library/…` 自己：在使用端的專案裡 `@` 指向的是對方的 `src`，別名會整批解析失敗。
`@/composables`、`@/stores`、`@/api`、`@/utils`、`@/router`、`@/views` 更不行，那會把組件庫綁死在這個應用上。
`npm run check:boundary` 會擋下違規，CI 也會跑。

深色也一樣，元件看 `<html>` 上有沒有 `.dark`，不用 Tailwind 的 `dark:`（它跟著各專案的 `darkMode` 設定）。
使用端要準備的東西見「給其他專案用」的「引入」。

### 需要應用邏輯的元件

這類元件一律以 props / emit 注入，組件庫不直接 import 應用程式的模組：

```vue
<script setup>
import { useAuth } from '@/composables/useAuth'
const { logout } = useAuth()
</script>

<template>
  <!-- 登出流程由使用端注入，元件只負責確認 → loading → 回報 -->
  <ChptHeaderLogoutButton :on-logout="logout" @error="toast.error('登出失敗')" />

  <!-- 沒有 router 時傳 active-path + 監聽 select 即可 -->
  <ChptTabNavigation :tabs="tabs" :active-path="current" @select="current = $event.path" />
</template>
```

---

---

## 舊元件遷移對照表

舊的非 Chpt 元件與 `@/components/common` 入口**已移除**。它們原本都只是把 props / emits / slots
轉發給下表的 Chpt 元件的薄包裝（開發模式下會印棄用警告），換成右欄的元件即可，用法相同或只差下表註明的 prop。

| 已移除 | 改用 | 備註 |
|---|---|---|
| `CodeBlock` | `ChptCodeBlock` | props 完全相同 |
| `CommonTable` | `ChptTable` | |
| `CommonTooltip` | `ChptDataTooltip` | 改名，不是另一份實作，見下方說明 |
| `DraggableModal` | `ChptModal mode="window"` | `zIndex` prop 原本就無作用 |
| `FilterBar` | `ChptFilterBar` | |
| `FilterDropdown` | `ChptFilter type="dropdown"` | |
| `FilterSelect` | `ChptFilter type="select"` | |
| `TagFilterDropdown` | `ChptFilter type="tag"` | `isUnselectAll` → `show-clear-all` |
| `HeaderLogoutButton` | `ChptHeaderLogoutButton` | |
| `ModalDock` | `ChptModalDock` | |
| `PageSwitcher` | `ChptPageSwitcher` | |
| `Pagination` | `ChptPagination variant="full"` | |
| `PaginationControls` | `ChptPagination variant="compact"` | `pageSize` → `items-per-page`、`total` → `total-items`；`totalPages` 改為自動推算 |
| `SimpleDarkModeToggle` | `ChptDarkModeToggle variant="simple"` | |
| `TabNavigation` | `ChptTabNavigation` | |
| `FixedTable` | `ChptFixedTable` | 別名 |
| `ExcelEditor` / `ExcelExporter` / `ExcelUploader` | `ChptExcelEditor` / `ChptExcelExporter` / `ChptExcelUploader` | 別名 |
| `import … from '@/components/common'` | `import … from '@/components/library'` | 匯出名相同（Chpt* 與圖表、檢視器、composables） |

### `ChptTooltip` 與 `ChptDataTooltip` 的分工

`CommonTooltip`（已移除）**不是** `ChptTooltip` 的舊版，
兩者用途不同 —— `ChptFixedTable` 正在使用它，設計令牌也把它當成正式的
z-index 層級。因此改名為 `ChptDataTooltip`。

| | `ChptTooltip` | `ChptDataTooltip` |
|---|---|---|
| 觸發 | 包住 slot，hover / focus 自動顯示 | 由外部 `visible` 控制 |
| 定位 | 相對觸發元素自動計算 | 由外部給游標座標 `position` |
| 內容 | 一段文字 | 結構化的 `{ title, items[], extra }` |
| 用途 | 一般 UI 提示 | D3 圖表、資料表格的游標跟隨提示 |

---

**遷移指引**：舊的 `@/components/common` 入口已移除，一律改用 `@/components/library`。

---

## 深色模式

採 **class 策略**：`useDarkMode()` 在 `<html>` 掛 `.dark`，Tailwind 的 `dark:`
與 `tokensPlugin` 注入的 `.dark` CSS 變數同時生效。

```vue
<script setup>
import { useDarkMode, ChptDarkModeToggle } from '@/components/library'

const { isDark, mode, setMode, toggle } = useDarkMode()
</script>

<template>
  <ChptDarkModeToggle variant="simple" />
</template>
```

- 使用者選擇存在 `localStorage['chpt-theme']`，可為 `light` / `dark` / `system`
- 應用進入點需呼叫一次 `initDarkMode()`（`src/main.js` 已接）
- `index.html` 有一段前置腳本在首次繪製前套用主題，避免畫面閃爍
- 元件用會自動翻轉的主題角色（`bg-surface-primary`、`text-accent`；CSS 裡是 `rgb(var(--t-surface-primary))`），
  沒有對應角色的顏色才寫 `on-dark:`（元件裡不用 Tailwind 的 `dark:`，它跟著各專案的 `darkMode` 設定）

細節見 [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md#深色模式dark-mode)。

---

## 設計系統（Theme）

所有顏色／尺寸／圓角／動效皆由 **`src/design/tokens.js`** 定義，
改任何設計值只需改它，CSS 變數（`:root`）與 Tailwind utility 自動同步：

- Tailwind class：`bg-surface-primary`、`text-content-secondary`、`bg-accent-solid`…（跟著主題）；`bg-primary-600`（有數字的，固定）
- Scoped CSS / SVG：`rgb(var(--t-accent))`、`var(--viz-axis-line)`…
- D3：`import { viz, categoricalRange } from '@/design'`（應用程式端；組件庫內部不能用 `@/` 別名，圖表改用 `charts/chartTheme` 的 `chartPalette` / `chartTheme`，或讀 CSS 變數）

| token | 用途 | 主值 |
|---|---|---|
| `primary` | 品牌／主操作（CTA、啟用、focus） | 600 = `#2563EB`（藍） |
| `secondary` | 次要色（深青，深色面板等） | 500 = `#1F4E5C` |
| `success` | 成功狀態 | 600 = `#16A34A`（綠） |
| `danger` / `warning` / `info` | 錯誤 / 警示 / 資訊 | Tailwind red/yellow/sky 系 |
| `neutral` | 文字、邊框、底色 | Tailwind 內建 neutral |

詳細規則見 [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md)。

---

## 常用範例

```vue
<!-- 反饋 -->
<script setup>
import { useToast } from '@/components/library'
const toast = useToast()
</script>
<template>
  <ChptButton color="success" @click="toast.success('已儲存')">儲存</ChptButton>
</template>

<!-- 浮層（多視窗 + 口袋） -->
<template>
  <ChptModal v-model="open" mode="window" title="報表" :width="520" :height="360" />
  <ChptModalDock />
</template>
```

## 備註

- 需在 `index.html` 載入字型（Noto Sans TC / IBM Plex Mono），或改用 `@fontsource/*`。
- Tailwind 需啟用 `postcss-import`（見 `postcss.config.js`）。
- 文件站 `/docs` 各元件頁亦為最完整的「活文件」範例。
