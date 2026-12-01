<template>
  <div class="min-h-screen bg-surface-secondary">
    <!-- Hero Section -->
    <section class="py-16 px-8 bg-gradient-to-br from-accent-subtle via-surface-primary to-surface-secondary">
      <div class="max-w-5xl mx-auto text-center">
        <div class="inline-flex items-center justify-center w-20 h-20 mb-6 bg-gradient-to-br from-primary-500 to-secondary-500 rounded-2xl shadow-lg">
          <span class="text-4xl text-white">🧩</span>
        </div>

        <h1 class="text-5xl font-extrabold text-content-primary mb-6">
          Vue 3 企業級組件庫
        </h1>

        <p class="text-xl text-content-secondary mb-8 max-w-3xl mx-auto leading-relaxed">
          一套以<span class="font-semibold text-accent">設計 token</span>驅動的組件庫，
          涵蓋表單、資料、反饋、浮層、佈局、圖表、檢視器與 Excel，
          以及製造現場、品質、物料與生產計畫專用的元件。
          統一色票、圓角、動效，企業專案開箱即用。
        </p>

        <div class="flex flex-wrap justify-center gap-4 mb-12">
          <router-link
            to="/docs/components/form-atoms"
            class="px-8 py-3 bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 text-white font-semibold rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
          >
            🚀 開始探索
          </router-link>

          <router-link
            to="/docs/guide/getting-started"
            class="px-8 py-3 bg-surface-primary hover:bg-surface-secondary text-content-primary font-semibold rounded-lg shadow-md border-2 border-stroke-light transition-all duration-200"
          >
            📖 查看指南
          </router-link>
        </div>

        <!-- 技術棧標籤 -->
        <div class="flex flex-wrap justify-center gap-3">
          <span class="px-4 py-2 bg-accent-subtle text-accent-on-subtle rounded-full text-sm font-medium">Vue 3 + TypeScript</span>
          <span class="px-4 py-2 bg-success-subtle text-success-on-subtle rounded-full text-sm font-medium">Tailwind + 設計 Token</span>
          <span class="px-4 py-2 bg-surface-tertiary text-content-secondary rounded-full text-sm font-medium">統一設計系統</span>
          <span class="px-4 py-2 bg-warning-subtle text-warning-on-subtle rounded-full text-sm font-medium">企業級元件</span>
        </div>
      </div>
    </section>

    <!-- 分類速覽 -->
    <section class="py-14 px-4">
      <div class="w-full">
        <h2 class="text-3xl font-bold text-content-primary text-center mb-12">元件總覽</h2>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <router-link
            v-for="group in groups"
            :key="group.to"
            :to="group.to"
            class="block p-6 bg-surface-primary rounded-xl shadow-md hover:shadow-lg transition-shadow border border-stroke-light group"
          >
            <div class="flex items-start justify-between mb-3">
              <span class="text-4xl">{{ group.icon }}</span>
              <span class="px-2 py-1 text-xs font-semibold bg-accent-subtle text-accent-on-subtle rounded-full">
                {{ group.badge }}
              </span>
            </div>
            <h3 class="text-lg font-bold text-content-primary mb-2 group-hover:text-accent transition-colors">
              {{ group.title }}
            </h3>
            <p class="text-sm text-content-secondary">{{ group.description }}</p>
          </router-link>
        </div>
      </div>
    </section>

    <!-- 快速開始 -->
    <section class="py-14 px-8">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-3xl font-bold text-content-primary text-center mb-12">快速開始</h2>

        <div class="bg-surface-primary rounded-xl shadow-lg p-8 border border-stroke-light">
          <div class="mb-6">
            <h3 class="text-lg font-semibold text-content-primary mb-3 flex items-center">
              <span class="mr-2">1️⃣</span> 引入正式入口
            </h3>
            <ChptCodeBlock language="ts" :code="importCode" />
          </div>

          <div class="mb-6">
            <h3 class="text-lg font-semibold text-content-primary mb-3 flex items-center">
              <span class="mr-2">2️⃣</span> 圖表 / 檢視器 / Excel 分群引入
            </h3>
            <ChptCodeBlock language="ts" :code="groupImportCode" />
          </div>

          <div>
            <h3 class="text-lg font-semibold text-content-primary mb-3 flex items-center">
              <span class="mr-2">3️⃣</span> 使用元件
            </h3>
            <ChptCodeBlock language="vue" :code="usageCode" />
          </div>
        </div>
      </div>
    </section>

    <!-- 底部 CTA -->
    <section class="py-16 px-8 bg-gradient-to-r from-primary-600 to-secondary-600">
      <div class="max-w-4xl mx-auto text-center">
        <h2 class="text-3xl font-bold text-white mb-6">準備好開始了嗎？</h2>
        <p class="text-xl text-primary-100 mb-8">探索每一群元件文檔，快速建置你的企業應用</p>
        <!-- 實心品牌漸層上的按鈕：底色兩個主題都是品牌藍，所以按鈕固定用淺色（帶數字的色階） -->
        <router-link
          to="/docs/components/form-atoms"
          class="inline-block px-8 py-4 bg-primary-50 hover:bg-primary-100 text-primary-700 font-bold rounded-lg shadow-lg transition-all duration-200 transform hover:scale-105"
        >
          查看組件文檔 →
        </router-link>
      </div>
    </section>
  </div>
</template>

<script setup>
// 純展示頁面（資料驅動）
import { ChptCodeBlock } from '@/components/library'

// ⚠️ 程式碼範例一定要放在字串裡交給 ChptCodeBlock：原本直接寫在 <pre><code> 裡，
//    其中的 <template> 與 <ChptButton> 被 Vue 當成真的標籤 —— 畫面上出現的是一顆真的按鈕
//    與一張空表格，而不是程式碼
const importCode = `import { ChptButton, ChptInput, ChptTable } from '@/components/library'`
const groupImportCode = `import { DualAxisComboChart } from '@/components/library/charts'
import { GerberViewer } from '@/components/library/viewer'
import { ChptExcelEditor } from '@/components/library/excel'`
const usageCode = `<template>
  <ChptButton color="primary" label="儲存" />
  <ChptTable :columns="columns" :data="rows" />
</template>`
const groups = [
  { to: '/docs/components/form-atoms', icon: '🧩', title: '表單元件', badge: 'UI', description: 'Input / InputNumber / Select / Radio / Checkbox / Switch / Slider / Segmented / DatePicker / Textarea' },
  { to: '/docs/components/data-filter', icon: '📊', title: '資料與過濾', badge: 'UI', description: 'ChptTable / ChptFixedTable / ChptPagination / ChptFilter / ChptFilterBar' },
  { to: '/docs/components/pickers', icon: '🎯', title: '進階選擇元件', badge: 'UI', description: 'Autocomplete / Cascader / TreeSelect / Transfer / TimePicker / ColorPicker / Rate / Calendar / InputTag' },
  { to: '/docs/components/form', icon: '📝', title: '表單驗證與上傳', badge: 'UI', description: 'Form / FormItem（驗證）/ Upload（拖放、進度、取消）' },
  { to: '/docs/components/scan-input', icon: '📷', title: '條碼掃描輸入', badge: 'UI', description: 'ScanInput：分辨掃描槍與手打、擋重複、驗證格式、全頁接收、輸入法提示' },
  { to: '/docs/components/data-display', icon: '🗂️', title: '資料展示', badge: 'UI', description: 'Statistic（KPI）/ Descriptions / Timeline / Tree / Image（看圖）/ List / QRCode' },
  { to: '/docs/components/feedback', icon: '🛎️', title: '反饋元件', badge: 'UI', description: 'Alert / Badge / Tag / Toast / Notification / Progress / Spinner / Empty / Skeleton / Result' },
  { to: '/docs/components/interactive', icon: '🖱️', title: '互動元件', badge: 'UI', description: 'Button / Avatar / Tooltip / Icon / Tabs / Steps' },
  { to: '/docs/components/overlay', icon: '🗔', title: '浮層元件', badge: 'UI', description: 'Modal / Drawer / Popconfirm / Dropdown / Popover / useConfirm / ModalDock / Tour（導覽）' },
  { to: '/docs/components/utilities', icon: '🧰', title: '版面與實用元件', badge: 'UI', description: 'Splitter / VirtualList / Affix / Carousel / Space / CopyButton / Ellipsis / Countdown / Watermark' },
  { to: '/docs/components/facet-charts', icon: '🧮', title: '分面圖', badge: 'Charts', description: 'FacetedChart（同步十字線、共用圖例）/ GridFacetChart（scales: fixed / free）' },
  { to: '/docs/components/navigation', icon: '🧭', title: '導覽元件', badge: 'UI', description: 'Menu（側欄 / 頂部選單）/ Anchor（頁內目錄）/ BackTop' },
  { to: '/docs/components/layout-nav', icon: '🧱', title: '佈局與流程', badge: 'UI', description: 'Card / Collapse / Breadcrumb / Divider / TabNavigation' },
  { to: '/docs/components/layout-nav#chpt-andon-board', icon: '🏭', title: '現場看板與設備', badge: '製造', description: 'AndonBoard 安東看板 / HourlyBoard 逐時產出 / EquipmentWall 設備牆 / FloorPlan 廠區配置 / AlarmCenter 警報中心 / PmSchedule 保養計畫 / DowntimeLogger 停機登錄' },
  { to: '/docs/components/layout-nav#chpt-pick-list', icon: '📦', title: '物料與途程', badge: '製造', description: 'PickList 揀料 / FeederMap 上料防錯 / StorageMap 儲位 / RouteCard 途程卡 / LotTrace 批號追溯 / BomTree / LabelDesigner 標籤 / Barcode' },
  { to: '/docs/components/form#chpt-checklist', icon: '✅', title: '品質與改善', badge: '製造', description: 'Checklist 點檢 / MeasurementSheet 量測記錄 / AqlSampling 抽樣 / DefectAnnotator 缺陷標註 / FmeaTable / 8D 報告 / Fishbone 魚骨圖 / AuditTrail' },
  { to: '/docs/components/interactive#chpt-shift-roster', icon: '👥', title: '人員與協作', badge: '製造', description: 'ShiftRoster 排班 / ShiftHandover 交接班 / SkillMatrix 技能矩陣 / Scheduler 行事曆 / Kanban / ApprovalFlow 簽核 / Swimlane / CommentThread' },
  { to: '/docs/components/dual-axis-chart', icon: '📈', title: '基礎圖表', badge: 'Charts', description: '雙軸組合 / 柏拉圖 / 熱力圖 / 水平長條 / 圓餅 / KPI 卡片與小圖 / 子彈圖 / 良率漏斗 / 箱型圖 / 瀑布圖（D3）/ 晶圓圖 / 圖表外框與匯出' },
  { to: '/docs/components/spc-charts', icon: '📐', title: '品質統計圖表', badge: 'Charts', description: 'SPC 管制圖 / Cpk 與多特性能力總覽 / EWMA·CUSUM / 量測系統 GR&R / 屬性一致性 / 機率圖 / 多變異圖 / 實驗設計效果 / 回應曲面' },
  { to: '/docs/components/capacity-load-chart', icon: '🏗️', title: '生產與流程圖表', badge: 'Charts', description: '甘特圖 / 產能負荷 / 累積流量 / 線平衡 / OEE 損失瀑布 / 機台狀態時間軸 / 流向圖 / 動線圖' },
  { to: '/docs/components/scatter-chart', icon: '🔭', title: '探索分析圖表', badge: 'Charts', description: '散佈與迴歸 / 相關矩陣 / 平行座標 / 矩形樹圖 / 旭日圖 / 關係圖 / 集合交集 / 馬賽克 / 地平線 / 山脊 / 排名變化 / 啞鈴' },
  { to: '/docs/components/gerber-viewer', icon: '🔬', title: '檢視器 Viewer', badge: 'Viewer', description: 'Gerber / PCB / Schematic 領域檢視器' },
  { to: '/docs/components/excel-editor', icon: '📑', title: 'Excel', badge: 'Excel', description: '線上試算表編輯器（公式、日期、跨表參照）/ 匯出 / 匯入' },
  { to: '/docs/components/whiteboard', icon: '📝', title: 'Whiteboard', badge: 'Demo', description: '多頁白板、筆刷、幾何圖形、匯出 PNG/SVG' },
  { to: '/docs/guide/getting-started', icon: '🚀', title: '開發指南', badge: 'Guide', description: '快速開始、安裝與最佳實踐' },
];
</script>
