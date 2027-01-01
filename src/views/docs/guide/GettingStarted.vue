<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">🚀</span>
        <h1 class="text-4xl font-bold text-content-primary">快速開始</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        安裝、引入、以及使用端需要提供的前置條件。
      </p>
    </div>

    <!-- ============ 安裝 ============ -->
    <section id="install" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-4">安裝與啟動</h2>

      <ChptCodeBlock language="bash" :code="installCode" />

      <p class="text-sm text-content-secondary mt-4">
        請用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">npm ci</code> 而不是
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">npm install</code>：後者會忽略
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">package-lock.json</code> 的鎖定版本並可能改寫它，
        讓建置不可重現。
      </p>

      <ChptAlert type="info" class="mt-4">
        品質檢查一次跑完：<code>npm run verify</code>
        （typecheck → 組件庫邊界 → 文件檢查 → lint → 測試 → build），CI 跑的就是這串。
      </ChptAlert>
    </section>

    <!-- ============ 引入元件 ============ -->
    <section id="import" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">引入元件</h2>
      <p class="text-sm text-content-secondary mb-4">
        一律由 <code class="bg-surface-tertiary px-1 py-0.5 rounded">@/components/library</code> 引入。
        舊的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">@/components/common</code> 入口與非 Chpt 的舊元件（CommonTable、FilterBar…）已移除，
        對應的元件見 README 的「舊元件遷移對照表」。
      </p>

      <ChptCodeBlock language="vue" :code="importCode" />

      <p class="text-sm text-content-secondary mt-4">
        圖表、檢視器、Excel 元件較重，可依群別引入以利 code splitting：
      </p>
      <ChptCodeBlock language="ts" :code="groupImportCode" />

      <p class="text-sm text-content-secondary mt-4">
        Props 的資料形狀與事件 payload 的型別也從同一個入口取得（<code class="bg-surface-tertiary px-1 py-0.5 rounded">import type</code>），
        不要 import 元件內部檔案 —— 內部路徑可能隨重構改變。元件完整的 Props 型別用
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">InstanceType&lt;typeof 元件&gt;['$props']</code> 取得。
      </p>
      <ChptCodeBlock language="ts" :code="typeImportCode" />
    </section>

    <!-- ============ 在其他專案使用 ============ -->
    <section id="other-projects" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">在其他專案使用</h2>
      <p class="text-sm text-content-secondary mb-4">
        其他專案用 Git submodule 引用這個組件庫，要不要升級各自決定。要改哪些設定、怎麼升級與退版，步驟在 README 的「給其他專案用」。
      </p>

      <ChptCodeBlock language="bash" :code="otherProjectCode" />

      <p class="text-sm text-content-secondary mt-4">
        之後從 <code class="bg-surface-tertiary px-1 py-0.5 rounded">@ui</code> 引入。這個網站的範例寫
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">@/components/library</code> 的，換成下表的入口；套件有用到那個入口才要裝：
      </p>
      <ApiTable of="-" title="入口" type-title="專案要裝的套件" :rows="entryRows" />
    </section>

    <!-- ============ 前置條件 ============ -->
    <section id="prerequisites" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">使用端要提供什麼</h2>
      <p class="text-sm text-content-secondary mb-4">
        組件庫刻意不在自己內部處理這些事，因為它們屬於應用程式層的設定。
      </p>

      <ApiTable of="-" title="前置條件" :rows="prerequisites" />

      <p class="text-sm text-content-secondary mt-5 mb-2">
        <strong>應用程式進入點的最小設定：</strong>
      </p>
      <ChptCodeBlock language="js" :code="mainCode" />

      <p class="text-sm text-content-secondary mt-4 mb-2">
        <strong>根元件需要掛載的全域容器：</strong>
      </p>
      <ChptCodeBlock language="vue" :code="appCode" />
    </section>

    <!-- ============ 第一個範例 ============ -->
    <section id="first-example" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">第一個範例</h2>
      <p class="text-sm text-content-secondary mb-4">
        以下是一個可以直接跑的表單 + 提示範例。
      </p>

      <div class="bg-surface-secondary rounded-lg p-6 border border-stroke-light mb-4">
        <div class="flex flex-wrap items-end gap-3">
          <ChptInput v-model="demoName" label="名稱" placeholder="請輸入名稱" />
          <ChptSelect v-model="demoRole" label="角色" :options="roleOptions" />
          <ChptButton color="primary" label="儲存" @click="handleSave" />
        </div>
        <p class="text-xs text-content-tertiary mt-3">
          目前值：{{ demoName || '（空）' }} / {{ demoRole || '（未選）' }}
        </p>
      </div>

      <ChptCodeBlock language="vue" :code="firstExampleCode" />
    </section>

    <!-- ============ 下一步 ============ -->
    <section id="next-steps" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-4">下一步</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <RouterLink
          v-for="link in nextSteps"
          :key="link.to"
          :to="link.to"
          class="block p-5 rounded-lg border border-stroke-light hover:border-primary-400 hover:bg-accent-subtle transition-colors"
        >
          <p class="font-semibold text-content-primary mb-1">{{ link.icon }} {{ link.title }}</p>
          <p class="text-xs text-content-secondary">{{ link.description }}</p>
        </RouterLink>
      </div>
    </section>
  </div>
</template>

<script setup>
/* eslint-disable no-useless-escape -- 範例字串裡的結束標籤必須跳脫，否則 SFC 解析器會把 script 區塊提前收尾 */
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ChptAlert, ChptButton, ChptCodeBlock, ChptInput, ChptSelect, useToast } from '@/components/library'
import entries from '@/entries.json'
import ApiTable from '../components/_ApiTable.vue'

const toast = useToast()

const demoName = ref('')
const demoRole = ref('')
const roleOptions = [
  { label: '檢視者', value: 'viewer' },
  { label: '編輯者', value: 'editor' },
  { label: '管理員', value: 'admin' },
]

function handleSave() {
  if (!demoName.value) {
    toast.warning('請先輸入名稱')
    return
  }
  toast.success(`已儲存：${demoName.value}`)
}

const installCode = `npm ci          # 依 lockfile 安裝（不要用 npm install）
npm run dev     # 開發 / 文件站
npm run verify  # typecheck → 邊界 → 文件檢查 → lint → 測試 → build`

const otherProjectCode = `git submodule add ../ui.git src/shared-ui                 # 引入，再換到要用的那一版
node src/shared-ui/scripts/shared-ui.mjs v0.1.0
node src/shared-ui/scripts/shared-ui.mjs check            # 專案的設定少了什麼，會寫出要加哪一行
node src/shared-ui/scripts/shared-ui.mjs                  # 之後：出了哪些新版本、改了什麼`

const entryRows = Object.entries(entries).map(([name, { about, packages }]) => ({
  name: name === 'index' ? '@ui' : `@ui/${name}`,
  type: packages.join('、'),
  desc: about,
}))

const importCode = `<script setup>
import { ChptButton, ChptInput, ChptTable } from '@/components/library'
<\/script>

<template>
  <ChptInput v-model="name" label="名稱" />
  <ChptTable :columns="columns" :data="rows" />
  <ChptButton color="primary" label="儲存" @click="save" />
</template>`

const groupImportCode = `import { DualAxisComboChart, EnterprisePareto } from '@/components/library/charts'
import { GerberViewer, PcbLayout } from '@/components/library/viewer'
import { ChptExcelEditor } from '@/components/library/excel'`

const typeImportCode = `import type { ChartLayer, TableColumn, TableChangeEvent, ComponentSize } from '@/components/library'
import { ChptTable } from '@/components/library'

const columns: TableColumn[] = [{ key: 'name', title: '工單', sortable: true }]
const layers: ChartLayer[] = [
  {
    type: 'line',
    name: '良率',
    data: rows,
    xValue: (d) => d.date as string,
    yValue: (d) => d.yield as number,
  },
]

function onChange(e: TableChangeEvent) {
  fetchPage(e.page, e.pageSize, e.sortColumns, e.query)
}

// 元件完整的 Props 型別
type TableProps = InstanceType<typeof ChptTable>['$props']`

const mainCode = `import { createApp } from 'vue'
import '@/styles/index.css'
import '@/styles/icons.css'
import { initDarkMode } from '@/components/library'
import App from './App.vue'

// 在掛載前套用使用者上次選擇的主題，避免畫面先閃一下亮色
initDarkMode()

createApp(App).mount('#app')`

const appCode = `<template>
  <RouterView />

  <!-- useToast() 的提示要有地方顯示 -->
  <ChptToast />

  <!-- useConfirm() 的確認視窗要有地方顯示 -->
  <ChptConfirmHost />

  <!-- 使用 ChptModal mode="window" 的最小化功能時需要 -->
  <ChptModalDock />
</template>`

const firstExampleCode = `<script setup>
import { ref } from 'vue'
import { ChptButton, ChptInput, ChptSelect, useToast } from '@/components/library'

const toast = useToast()
const name = ref('')
const role = ref('')
const roleOptions = [
  { label: '檢視者', value: 'viewer' },
  { label: '編輯者', value: 'editor' },
  { label: '管理員', value: 'admin' },
]

function save() {
  if (!name.value) {
    toast.warning('請先輸入名稱')
    return
  }
  toast.success(\\\`已儲存：\\\${name.value}\\\`)
}
<\/script>

<template>
  <div class="flex items-end gap-3">
    <ChptInput v-model="name" label="名稱" placeholder="請輸入名稱" />
    <ChptSelect v-model="role" label="角色" :options="roleOptions" />
    <ChptButton color="primary" label="儲存" @click="save" />
  </div>
</template>`

const prerequisites = [
  {
    name: 'vue ^3.5',
    type: 'peer dependency',
    desc: '必要。元件使用 useId() / useTemplateRef() 等 3.5 的 API',
  },
  {
    name: 'vue-router ^4',
    type: 'peer dependency（選用）',
    desc: '選單、分頁籤、麵包屑、指令面板換頁時會用到；沒有安裝時改用事件通知使用端',
  },
  {
    name: '圖示字型',
    type: "import '@/styles/icons.css'",
    desc: '用到 ChptIcon（以及任何內含圖示的元件）時必要',
  },
  {
    name: '<ChptToast />',
    type: '根元件掛載一次',
    desc: 'useToast() 的提示需要一個渲染容器；忘記掛載時呼叫 toast 不會有任何畫面',
  },
  {
    name: '<ChptConfirmHost />',
    type: '根元件掛載一次',
    desc: 'useConfirm() 的確認視窗顯示在這裡；忘記掛載時不會跳出視窗，程式會一直等不到回答',
  },
  {
    name: '<ChptModalDock />',
    type: '根元件掛載一次',
    desc: '使用 ChptModal mode="window" 的最小化到口袋功能時必要',
  },
  {
    name: 'initDarkMode()',
    type: '進入點呼叫一次',
    desc: '套用使用者上次選擇的主題。未呼叫時第一個用到 useDarkMode() 的元件會自動補上，但畫面可能先閃一下亮色',
  },
  {
    name: 'Tailwind + postcss-import',
    type: '建置設定',
    desc: '設計令牌經 tailwind.config.js 的 tokensPlugin 注入；其他專案用 tailwind.preset.js。future.hoverOnlyWhenSupported 設為 true，手指點過的按鈕才不會卡在滑過的顏色',
  },
]

const nextSteps = [
  { to: '/docs/guide/best-practices', icon: '✨', title: '最佳實踐', description: '設計令牌、深色模式、無障礙與組件庫邊界的使用準則' },
  { to: '/docs/components/form-atoms', icon: '🧩', title: '表單元件', description: 'Input / Select / Radio / Checkbox / Switch / DatePicker' },
  { to: '/docs/components/data-filter', icon: '📊', title: '資料與過濾', description: 'ChptTable / ChptFixedTable / ChptPagination / ChptFilter' },
  { to: '/docs/components/dual-axis-chart', icon: '📈', title: '圖表 Charts', description: '雙軸組合 / 柏拉圖 / 熱力圖（D3、可縮放）' },
]
</script>
