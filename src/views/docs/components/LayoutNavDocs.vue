<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">🧱</span>
        <h1 class="text-4xl font-bold text-content-primary">佈局與流程元件</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        ChptCard（卡片）、ChptCollapse（摺疊面板）、ChptBreadcrumb（麵包屑）、
        ChptSteps（步驟條）、ChptDivider（分隔線）。每個元件都附「Props / Events / Slots」與注意事項。
      </p>
    </div>

    <!-- ============ ChptCard ============ -->
    <section id="chpt-card" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCard 卡片</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>將同主題的內容／操作收進一個區塊容器；可帶標題列、右上角額外區（如狀態標籤）與底部列。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptCard } from '@/components/library'</code>
      </p>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ChptCard title="基本卡片" icon="inbox">
          <p class="text-sm text-content-secondary">透過 <code>title</code> / <code>icon</code> 與 <code>#extra</code> 插槽自訂標題列。</p>
          <template #extra>
            <ChptTag label="啟用" color="success" />
          </template>
        </ChptCard>

        <ChptCard title="含底部＋hover" icon="touch_app" hoverable @click="onCardClick">
          <p class="text-sm text-content-secondary">設定 <code>hoverable</code> 後滑入有 hover 效果；點擊會觸發 click 事件，鍵盤停到卡片上按 Enter 也一樣。</p>
          <template #footer>
            <p class="text-xs text-content-tertiary">footer 插槽內容</p>
          </template>
        </ChptCard>
      </div>

      <div class="mt-6">
        <ChptCodeBlock :code="cardSample" />
      </div>

      <ApiTable of="ChptCard" title="Props" :rows="cardProps" />
      <ApiTable of="ChptCard" title="Events" :rows="cardEvents" />
      <ApiTable of="ChptCard" title="Slots" :rows="cardSlots" />

      <p class="text-sm text-content-secondary mt-4">
        <strong>注意：</strong><code>padding</code> 控制內容留白（none/sm/md/lg）；帶 <code>#footer</code> 時底部會自動加邊框分隔。
      </p>
    </section>

    <!-- ============ ChptCollapse ============ -->
    <section id="chpt-collapse" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCollapse 摺疊面板</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>把 FAQ、群組設定等內容垂直摺疊；一次只開一個（預設）或多個同時展開（multiple）。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptCollapse } from '@/components/library'</code>
        </p>

        <ChptCollapse v-model="openPanels" :items="collapses" :multiple="true" />

        <div class="mt-6">
          <ChptCodeBlock :code="collapseSample" />
        </div>

        <ApiTable of="ChptCollapse" title="Props" :rows="collapseProps" />
        <ApiTable of="ChptCollapse" title="Events" :rows="collapseEvents" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>展開狀態可用 <code>v-model</code> 綁定為 index 陣列；內容想自訂時以
          <code>#content-{index}</code> 插槽覆寫。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptBreadcrumb ============ -->
    <section id="chpt-breadcrumb" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptBreadcrumb 麵包屑</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>顯示目前頁面的階層路徑；每項可為純文字或 <code>to</code>（RouterLink），並支援點擊事件與自訂分隔符。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptBreadcrumb } from '@/components/library'</code>
        </p>

        <ChptBreadcrumb :items="crumbs" />

        <div class="mt-6">
          <ChptCodeBlock :code="breadcrumbSample" />
        </div>

        <ApiTable of="ChptBreadcrumb" title="Props" :rows="breadcrumbProps" />
        <ApiTable of="ChptBreadcrumb" title="Events" :rows="breadcrumbEvents" />
        <ApiTable of="ChptBreadcrumb" title="Slots" :rows="breadcrumbSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>最後一項通常為目前頁面（不可點）；每項文字可用 <code>#item-{index}</code> 插槽自訂。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptPageHeader ============ -->
    <section id="chpt-page-header" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPageHeader 頁首</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>每一頁最上面的標題列：麵包屑、返回鈕、標題與狀態標籤、副標題、右側操作按鈕排成一致的版面。
          操作按鈕用 ChptToolbar，窄螢幕放不下時自動收進「更多」；<code>sticky</code> 時捲動後黏在頂端並縮小。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPageHeader } from '@/components/library'</code>
        </p>

        <div class="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <label class="inline-flex items-center gap-2">
            <ChptSwitch v-model="headerSticky" aria-label="黏在頂端" />
            黏在頂端（往下捲看縮小）
          </label>
        </div>
        <div class="h-80 overflow-auto rounded-lg border border-stroke-default bg-surface-secondary" data-page-header-demo>
          <ChptPageHeader
            title="WO-2412-0031 主機板 A 版（SMT-1 線）"
            :level="3"
            subtitle="計畫 1,200 pcs · 已完成 860 pcs · 交期 12/18"
            :breadcrumb="headerCrumbs"
            back
            :actions="headerActions"
            :sticky="headerSticky"
            @back="onHeaderBack"
            @action="(item) => toast.info(`按了「${item.label}」`)"
          >
            <template #extra>
              <ChptTag color="success" size="sm">生產中</ChptTag>
            </template>
          </ChptPageHeader>
          <div class="space-y-3 p-4 sm:p-6">
            <div v-for="n in 12" :key="n" class="rounded-md border border-stroke-light bg-surface-primary p-3 text-sm text-content-secondary">
              第 {{ n }} 站：投入 {{ 100 * n }} pcs，良率 {{ (99.6 - n * 0.1).toFixed(1) }}%
            </div>
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="pageHeaderSample" />
        </div>

        <ApiTable of="ChptPageHeader" title="Props" :rows="pageHeaderProps" />
        <ApiTable of="ChptPageHeader" title="Events" :rows="pageHeaderEvents" />
        <ApiTable of="ChptPageHeader" title="Slots" :rows="pageHeaderSlots" />
        <ApiTable of="ChptPageHeader" title="方法（ref）" :rows="pageHeaderMethods" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>一頁只放一個 <code>level=1</code> 的頁首。單頁應用換頁時加 <code>focus-title</code>，
          焦點會移到標題，螢幕閱讀器使用者才知道到了新頁面；<code>document-title</code> 會同步瀏覽器分頁標題。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptSteps ============ -->
    <section id="chpt-steps" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSteps 步驟條</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>引導多步驟流程（表單分頁、申請流程）；以狀態區分 done / process / pending。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSteps } from '@/components/library'</code>
        </p>

        <ChptSteps :steps="steps" />

        <div class="mt-6 flex gap-4 items-center">
          <ChptButton size="sm" is-outline @click="stepBack">上一步</ChptButton>
          <ChptButton size="sm" @click="stepNext">下一步</ChptButton>
          <span class="text-xs text-content-tertiary">目前進度：第 {{ currentStep + 1 }} / {{ steps.length }} 步</span>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="stepsSample" />
        </div>

        <ApiTable of="ChptSteps" title="Props" :rows="stepsProps" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong><code>steps</code> 每項為 <code>{ title, status }</code>；<code>status</code>
          為 pending / process / done，由呼叫端更新狀態（如上例切換按鈕）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptDivider ============ -->
    <section id="chpt-divider" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDivider 分隔線</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>水平／垂直分隔區塊；水平時中間可放文字（如「或」），例如登入頁切換登入方式的隔線。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDivider } from '@/components/library'</code>
        </p>

        <div class="flex items-center gap-6 my-2">
          <p class="text-sm text-content-secondary whitespace-nowrap">水平分隔線：</p>
          <div class="flex-1"><ChptDivider text="或" /></div>
        </div>
        <div class="h-16 flex items-center gap-6">
          <p class="text-sm text-content-secondary whitespace-nowrap">垂直分隔線：</p>
          <ChptDivider direction="vertical" class="h-10" />
          <ChptDivider direction="vertical" color="accent" class="h-10" />
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="dividerSample" />
        </div>

        <ApiTable of="ChptDivider" title="Props" :rows="dividerProps" />
        <ApiTable of="ChptDivider" title="Slots" :rows="dividerSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>垂直分隔線需自訂高度（如 <code>h-10</code>）才有可見長度；<code>color</code>
          傳的是 Tailwind 色名（如 accent、stroke-default），不需加 border- 前綴；class 是組出來的，主題色名一定有產生（tailwind.config.js 的 safelist），帶數字的色階（像 primary-300）不保證，線可能看不見。
        </p>
      </DocLazy>
    </section>

    <section id="chpt-dashboard-grid" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDashboardGrid 儀表板格線</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>戰情室、產線看板這類「每個人想看的東西不一樣」的頁面。打開編輯模式後，
          拖標題列左側的把手移動、拖右下角調整大小（手指也可以），其他區塊會被推開、放開後往上靠攏；拖到畫面邊緣會自己捲。
          鍵盤使用者 Tab 到把手，方向鍵移動、Shift + 方向鍵調整大小。版面用 v-model 存到後端，或用 <code>persist-key</code> 記在瀏覽器。
          寬度小於 640px 時改成一欄（手機）。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDashboardGrid } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-3">
            <ChptSwitch v-model="dashEditable" label="編輯版面" />
            <ChptButton size="xs" is-outline @click="resetDashboard">還原預設版面</ChptButton>
          </div>
          <ChptDashboardGrid ref="dashRef" v-model="dashLayout" :cols="12" :row-height="64" :editable="dashEditable" persist-key="docs-dashboard">
            <template #oee>
              <p class="text-3xl font-semibold tabular-nums text-content-primary">87.4<span class="text-base text-content-tertiary">%</span></p>
              <p class="text-xs text-content-tertiary">目標 85%</p>
            </template>
            <template #output>
              <p class="text-3xl font-semibold tabular-nums text-content-primary">12,480</p>
              <p class="text-xs text-content-tertiary">今日產量（pcs）</p>
            </template>
            <template #yield>
              <p class="text-3xl font-semibold tabular-nums text-content-primary">98.6<span class="text-base text-content-tertiary">%</span></p>
              <p class="text-xs text-content-tertiary">FPY</p>
            </template>
            <template #alarm>
              <ul class="space-y-1 text-sm text-content-secondary">
                <li><span class="mr-3 tabular-nums text-content-tertiary">10:32</span>SMT-3 吸嘴堵塞（已排除）</li>
                <li><span class="mr-3 tabular-nums text-content-tertiary">11:05</span>AOI-1 誤判率偏高</li>
                <li><span class="mr-3 tabular-nums text-content-tertiary">13:47</span>回焊爐 A-03 溫度偏高</li>
              </ul>
            </template>
            <template #shift>
              <p class="text-sm text-content-secondary">早班：王小明（線長）</p>
              <p class="text-sm text-content-secondary">夜班：陳大文（線長）</p>
            </template>
            <template #actions="{ item }">
              <ChptTag v-if="item.static" size="sm">固定</ChptTag>
            </template>
          </ChptDashboardGrid>
        </div>
        <div class="mt-6">
          <ChptCodeBlock :code="dashboardSample" />
        </div>
        <ApiTable of="ChptDashboardGrid" title="Props" :rows="dashboardProps" />
        <ApiTable of="-" title="DashboardItem（版面的每一筆）" :rows="dashboardItemRows" />
        <ApiTable of="ChptDashboardGrid" title="Events" :rows="dashboardEvents" />
        <ApiTable of="ChptDashboardGrid" title="Slots" :rows="dashboardSlots" />
        <ApiTable of="ChptDashboardGrid" title="方法（ref）" :rows="dashboardMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptMasterDetail ============ -->
    <section id="chpt-master-detail" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMasterDetail 清單＋明細</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>左邊清單、右邊明細（工單、警報、簽核單、設備）。容器變窄時自動改成兩頁：先看清單，選了進明細，按「返回清單」回來。
          依「容器」寬度切換，放在側欄或對話框裡也正確。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptMasterDetail } from '@/components/library'</code>
        </p>

        <div class="mb-3 flex flex-wrap items-center gap-3 text-sm">
          <ChptSegmented v-model="mdMode" :options="mdModeOptions" aria-label="版面" size="sm" />
          <span class="text-content-secondary">目前選取：{{ mdSelected ?? '（無）' }}</span>
        </div>
        <div class="h-[26rem] overflow-hidden rounded-lg border border-stroke-default bg-surface-primary" data-master-detail-demo>
          <ChptMasterDetail v-model="mdSelected" :items="mdOrders" item-key="no" :mode="mdMode" list-label="工單">
            <template #item="{ item, selected }">
              <div class="flex items-center justify-between gap-2">
                <span class="font-medium">{{ item.no }}</span>
                <span class="rounded px-1.5 py-0.5 text-xs" :class="selected ? 'bg-surface-primary text-content-primary' : MD_STATUS[item.status].tone">{{ MD_STATUS[item.status].text }}</span>
              </div>
              <div class="mt-0.5 truncate text-xs" :class="selected ? '' : 'text-content-secondary'">{{ item.product }} · {{ item.line }}</div>
            </template>
            <template #detail="{ item }">
              <div class="space-y-4 p-4 sm:p-6">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-lg font-semibold text-content-primary">{{ item.no }}</h3>
                  <span class="rounded px-1.5 py-0.5 text-xs" :class="MD_STATUS[item.status].tone">{{ MD_STATUS[item.status].text }}</span>
                </div>
                <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <dt class="text-content-secondary">產品</dt><dd class="text-content-primary">{{ item.product }}</dd>
                  <dt class="text-content-secondary">產線</dt><dd class="text-content-primary">{{ item.line }}</dd>
                  <dt class="text-content-secondary">進度</dt><dd class="tabular-nums text-content-primary">{{ item.done.toLocaleString() }} / {{ item.qty.toLocaleString() }} pcs</dd>
                  <dt class="text-content-secondary">交期</dt><dd class="text-content-primary">{{ item.due }}</dd>
                </dl>
                <div class="h-2 overflow-hidden rounded-full bg-surface-tertiary" role="progressbar" :aria-valuenow="Math.round((item.done / item.qty) * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="`${item.no} 完成率`">
                  <div class="h-full bg-accent-solid" :style="{ width: `${(item.done / item.qty) * 100}%` }" />
                </div>
              </div>
            </template>
          </ChptMasterDetail>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="masterDetailSample" />
        </div>

        <ApiTable of="ChptMasterDetail" title="Props" :rows="masterDetailProps" />
        <ApiTable of="ChptMasterDetail" title="Events" :rows="masterDetailEvents" />
        <ApiTable of="ChptMasterDetail" title="Slots" :rows="masterDetailSlots" />
        <ApiTable of="ChptMasterDetail" title="方法（ref）" :rows="masterDetailMethods" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>外層要給高度（例如 <code>h-[32rem]</code> 或在 flex 版面裡 <code>flex-1</code>），清單與明細才會各自捲動。
          清單是 listbox：左右並排時方向鍵移動就會換明細；兩頁模式方向鍵只移動，Enter 才進明細，Esc 或「返回清單」回來，焦點回到剛才那一筆。
          明細要有網址（可以分享、重新整理）時，把 <code>v-model</code> 接到 useUrlParam 或路由參數。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptEquipmentWall ============ -->
    <section id="chpt-equipment-wall" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptEquipmentWall 機台狀態牆</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>產線看板、值班畫面 —— 一眼看出哪幾台停了、停多久、為什麼。每台一張卡：狀態（顏色 + 圖示 + 文字）、
          已持續多久、警報原因、工單、稼動率與其他數值；停機的卡片整張帶紅。工具列的狀態數量也是篩選，可搜尋名稱、工單、料號。
          狀態改變時卡片閃一下外框，變成停機時以 aria-live 念出。鍵盤：整面牆一個 Tab 停駐點，方向鍵在卡片間移動。
          狀態名稱與 StateTimeline 相同，同一份 MES 資料可以兩邊共用。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptEquipmentWall.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-4">
            <ChptSwitch v-model="wallLive" label="模擬即時更新（每 3 秒）" />
            <ChptSwitch v-model="wallCompact" label="精簡" />
            <ChptSwitch v-model="wallSortStatus" label="停機排前面" />
          </div>
          <ChptEquipmentWall
            :items="machines"
            :density="wallCompact ? 'compact' : 'comfortable'"
            :sort-by="wallSortStatus ? 'status' : 'none'"
            @item-click="(m) => (pickedMachine = m.name)"
          />
          <p class="mt-3 text-sm text-content-secondary" aria-live="polite">{{ pickedMachine ? `開啟 ${pickedMachine} 的明細` : '點一張卡片開啟明細' }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="wallSample" />
        <ApiTable of="ChptEquipmentWall" title="Props" :rows="wallProps" />
        <ApiTable of="-" title="EquipmentItem（items 的每一筆）" :rows="wallItemRows" />
        <ApiTable of="ChptEquipmentWall" title="Events" :rows="wallEvents" />
        <ApiTable of="ChptEquipmentWall" title="Slots" :rows="wallSlots" />
        <ApiTable of="ChptEquipmentWall" title="方法（ref）" :rows="wallMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptFloorPlan ============ -->
    <section id="chpt-floor-plan" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFloorPlan 廠區配置圖</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>把機台畫在廠區平面圖上，一眼看出停機的在哪一區。資料和上面的 ChptEquipmentWall <strong>是同一份</strong>
          （EquipmentItem 加上 <code>x</code> / <code>y</code>）—— 打開上面的「模擬即時更新」，這裡也會跟著變。平面圖可以是背景圖片或區域（zones），
          座標用自己的單位（這裡是公尺）。Ctrl + 滾輪或兩指縮放、拖曳平移；點機台看明細；圖例可只突顯某個狀態。手指上下滑是捲動頁面，移動或縮放過之後才是移動圖，按「顯示整張」恢復。
          鍵盤：Tab 進入後方向鍵依位置移動（移到畫面外會自動平移）、Enter 看明細、+ / − / 0 縮放。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptFloorPlan.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptFloorPlan :items="placedMachines" :plan-width="60" :plan-height="32" :zones="floorZones" :height="380" label="二廠 1F 配置圖" />
        </div>
        <ChptCodeBlock class="mt-6" :code="floorSample" />
        <ApiTable of="ChptFloorPlan" title="Props" :rows="floorProps" />
        <ApiTable of="-" title="FloorPlanItem / FloorZone" :rows="floorDataRows" />
        <ApiTable of="ChptFloorPlan" title="Events" :rows="floorEvents" />
        <ApiTable of="ChptFloorPlan" title="Slots" :rows="floorSlots" />
        <ApiTable of="ChptFloorPlan" title="方法（ref）" :rows="floorMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptAlarmCenter ============ -->
    <section id="chpt-alarm-center" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAlarmCenter 警報中心</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>要有人處理的設備 / 品質警報（ChptLogViewer 是原始紀錄，這裡是待辦清單）。
          排序是「未確認 → 已確認 → 暫停 → 已結束」，同狀態再依嚴重度與時間；嚴重度同時用顏色、圖示與文字。
          可以<strong>確認</strong>（記下確認人與時間）、<strong>暫停</strong>一段時間（時間到自動回來）、<strong>升級</strong>（通知上一層）。
          條件已恢復但還沒人確認的警報仍算未確認、標「已恢復」—— 短暫的異常也要讓人知道發生過；確認後才結束。
          未確認的嚴重警報色條閃動（系統設定減少動態效果時不閃），新警報以 aria-live 念出；開啟 <code>sound</code> 時有未確認的嚴重 / 重要警報就定時響，可靜音。
          鍵盤：↑↓ 在警報間移動、A 確認、S 暫停、E 升級、Enter 展開說明。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptAlarmCenter.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-4">
            <ChptSwitch v-model="alarmLive" label="模擬新警報（每 5 秒）" />
            <ChptSwitch v-model="alarmSound" label="警報音" />
          </div>
          <ChptAlarmCenter
            v-model="alarms"
            operator="王小明"
            :sound="alarmSound"
            :max-height="460"
            @ack="(ids) => toast.success(`已確認 ${ids.length} 筆`)"
            @escalate="(ids) => toast.info(`已通知課長（${ids.length} 筆）`)"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="alarmSample" />
        <ApiTable of="ChptAlarmCenter" title="Props" :rows="alarmProps" />
        <ApiTable of="-" title="AlarmItem（v-model 的每一筆）" :rows="alarmItemRows" />
        <ApiTable of="ChptAlarmCenter" title="Events" :rows="alarmEvents" />
        <ApiTable of="ChptAlarmCenter" title="Slots" :rows="alarmSlots" />
        <ApiTable of="ChptAlarmCenter" title="方法（ref）" :rows="alarmMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptAndonBoard ============ -->
    <section id="chpt-andon-board" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAndonBoard 安東看板</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>給產線大螢幕的呼叫看板 —— 站點呼叫維修、缺料、品質、主管，大家都看得到誰在等、等多久。
          每站一張卡片：綠色是正常；有呼叫時依等待時間由黃轉紅（紅色閃動）。還沒人回應時依「等了多久」、處理中時依「處理了多久」升級
          （<code>thresholds</code>，分鐘；這裡為了示範設成很短）。呼叫、回應、完成都在卡片上操作；「電視模式」字更大，另有全螢幕按鈕。
          ChptAlarmCenter 是設備自己報的警報；安東是人按的呼叫，兩者可以並用。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptAndonBoard.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-4">
            <ChptSwitch v-model="andonLive" label="模擬現場呼叫（每 6 秒）" />
            <ChptSwitch v-model="andonTv" label="電視模式" />
            <ChptSwitch v-model="andonActiveFirst" label="有呼叫的站排前面" />
          </div>
          <ChptAndonBoard
            v-model="andonCalls"
            :stations="andonStations"
            :thresholds="{ respond: [0.5, 1.5], resolve: [2, 4] }"
            operator="陳技術員"
            :tv="andonTv"
            :active-first="andonActiveFirst"
            title="二廠 1F"
            @resolve="(c) => toast.success(`${c.station} 的呼叫已完成`)"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="andonSample" />
        <ApiTable of="ChptAndonBoard" title="Props" :rows="andonProps" />
        <ApiTable of="-" title="AndonStation / AndonCall / AndonCallType" :rows="andonDataRows" />
        <ApiTable of="ChptAndonBoard" title="Events" :rows="andonEvents" />
        <ApiTable of="ChptAndonBoard" title="方法（ref）" :rows="andonMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptFeederMap ============ -->
    <section id="chpt-feeder-map" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFeederMap 上料防錯</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>SMT / 插件線上料、換料時防止裝錯料。先掃站位（或點選站位），再掃料盤條碼，跟 BOM 比對料號（含代用料）：
          正確就上料並嗶一聲；錯料時整塊變紅、響警報，必須按「已確認」才能繼續掃。同一盤料不能同時裝在兩個站位。
          站位圖顯示每個站位裝的料盤、剩餘數量（低於 <code>lowQty</code> 為低料、0 為用完）與估計還能生產幾片（<code>perBoard</code>）；
          數量由父層依生產扣減。上料紀錄（含錯料）用 <code>v-model:log</code> 保存，可匯出 CSV。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptFeederMap.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <ChptSwitch v-model="feederRunning" label="模擬生產（扣減數量）" />
            <span class="text-content-secondary">沒有掃描槍？點這些條碼試試：</span>
            <ChptButton v-for="c in feederCodes" :key="c.code" size="xs" is-outline @click="feederRef?.scan(c.code)">{{ c.label }}</ChptButton>
          </div>
          <ChptFeederMap
            ref="feederRef"
            v-model:loads="feederLoads"
            v-model:log="feederLog"
            :slots="feederSlots"
            :low-qty="500"
            operator="林作業員"
            title="SMT-3 / 工單 WO-2611-0051"
            @mismatch="(e) => toast.error(`${e.slot} 錯料：${e.partNo}`)"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="feederSample" />
        <ApiTable of="ChptFeederMap" title="Props" :rows="feederProps" />
        <ApiTable of="-" title="FeederSlot / FeederLoad / FeederLogEntry" :rows="feederDataRows" />
        <ApiTable of="ChptFeederMap" title="Events" :rows="feederEvents" />
        <ApiTable of="ChptFeederMap" title="方法（ref）" :rows="feederMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptPickList ============ -->
    <section id="chpt-pick-list" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPickList 揀料清單</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>倉庫依工單備料（Kitting）。掃「料號」、「料號*數量」或「料號*數量*批號」累加已揀數；
          <strong>料號不在單上、超過需求、已經揀完</strong>都會擋下並說明，掃到替代料時先詢問。清單可依儲位自然排序（A-2 在 A-10 前面，揀料動線最短）並隱藏已完成，
          給了庫存數會標出缺料。可撤銷上一筆。掃描框沿用 <code>ChptScanInput</code>（掃描槍、手動輸入都可以）。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptPickList.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <p class="mb-3 text-xs text-content-secondary">
            試試看：<code>C0402-104*200*L2611A</code>、<code>R0603-1K</code>、<code>U-MCU-F103</code>（不在單上）、<code>C0402-104B*50</code>（替代料）
          </p>
          <ChptPickList v-model="plLines" title="WO-2611-0042 揀料單" @complete="() => (plLog = '揀料完成！可以送線')" />
          <p v-if="plLog" class="mt-2 text-xs text-success" aria-live="polite">{{ plLog }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="plSample" />
        <ApiTable of="ChptPickList" title="Props" :rows="plProps" />
        <ApiTable of="-" title="PickLine 與計算函式" :rows="plDataRows" />
        <ApiTable of="ChptPickList" title="Events" :rows="plEvents" />
        <ApiTable of="ChptPickList" title="方法（ref）" :rows="plMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptStorageMap ============ -->
    <section id="chpt-storage-map" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptStorageMap 儲位圖</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>倉庫、線邊倉、冷藏庫的儲位配置與庫存。區 → 料架 → 層 → 格，依<strong>使用率</strong>、<strong>料號</strong>或<strong>效期</strong>上色；
          搜尋料號 / 品名 / 批號 / 儲位會標出位置（可接掃描槍用 <code>locate()</code>）。點儲位看明細；拖曳庫存（或整格）到別的儲位、
          或按「移動」再點目的儲位即可移庫，會檢查停用與容量。快到期（<code>warnDays</code>）與已過期的庫存會標示。方向鍵在同一個料架裡移動。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptStorageMap.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="text-content-secondary">試試定位：</span>
            <ChptButton size="xs" is-outline @click="storageRef?.locate('SOLDER-305')">SOLDER-305</ChptButton>
            <ChptButton size="xs" is-outline @click="storageRef?.locate('L2315')">批號 L2315</ChptButton>
            <ChptButton size="xs" is-outline @click="storageRef?.locate('A-02-2-3')">儲位 A-02-2-3</ChptButton>
          </div>
          <ChptStorageMap
            ref="storageRef"
            v-model:stocks="storageStocks"
            v-model:mode="storageMode"
            v-model:selected="storageSelected"
            :bins="storageBins"
            title="二廠倉庫"
            @move="(e) => toast.success(`已移到 ${e.to}`)"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="storageSample" />
        <ApiTable of="ChptStorageMap" title="Props" :rows="storageProps" />
        <ApiTable of="-" title="StorageBin / StorageStock" :rows="storageDataRows" />
        <ApiTable of="ChptStorageMap" title="Events" :rows="storageEvents" />
        <ApiTable of="ChptStorageMap" title="方法（ref）" :rows="storageMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptHourlyBoard ============ -->
    <section id="chpt-hourly-board" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptHourlyBoard 逐時產出看板</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>產線的 hour-by-hour board。每個時段一列：計畫、實際（線上人員每小時填）、差異、累計差異、達成率；
          落後的時段要選原因（<code>reasons</code>），沒填的會標出來。上方是目前應做、實際、差異、達成率，以及照目前效率的班別預估。
          目前時段高亮、未來時段淡化；計畫可以用 <code>buildHourlySlots</code> 依班別、休息與產能算出來。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptHourlyBoard.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-4">
            <ChptSwitch v-model="hourlyLive" label="使用電腦時間（關閉時固定在 13:40）" />
            <ChptSwitch v-model="hourlyTv" label="電視模式" />
          </div>
          <ChptHourlyBoard
            v-model:slots="hourlySlots"
            :reasons="hourlyReasons"
            :now="hourlyNow"
            :tv="hourlyTv"
            title="SMT-3 早班（每小時 120 片）"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="hourlySample" />
        <ApiTable of="ChptHourlyBoard" title="Props" :rows="hourlyProps" />
        <ApiTable of="-" title="HourlySlot 與計算函式" :rows="hourlyDataRows" />
        <ApiTable of="ChptHourlyBoard" title="Events" :rows="hourlyEvents" />
        <ApiTable of="ChptHourlyBoard" title="方法（ref）" :rows="hourlyMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptPmSchedule ============ -->
    <section id="chpt-pm-schedule" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPmSchedule 保養計畫</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>設備的預防保養（PM）追蹤。每個項目依時間（<code>everyDays</code>）、用量（<code>everyUsage</code>，例如打件次數、運轉小時），
          或兩者先到者排程；下次到期從最近一次完成起算。「依設備」列出逾期 / 即將到期 / 正常，現場按「完成保養」登錄日期、用量讀值、執行人與結果，
          展開紀錄可看每次是否準時；「月曆」顯示當月預定與已完成的保養（只依用量的項目給 <code>usagePerDay</code> 就能推估日期）。上方是準時達成率。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptPmSchedule.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-4">
            <ChptSwitch v-model="pmReadonly" label="唯讀" />
            <span class="text-xs text-content-secondary" aria-live="polite">{{ pmLog }}</span>
          </div>
          <ChptPmSchedule
            v-model="pmRecords"
            v-model:view="pmView"
            :plans="pmPlans"
            :readonly="pmReadonly"
            title="SMT 二課 預防保養"
            @complete="onPmComplete"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="pmSample" />
        <ApiTable of="ChptPmSchedule" title="Props" :rows="pmProps" />
        <ApiTable of="-" title="PmPlan / PmRecord 與計算函式" :rows="pmDataRows" />
        <ApiTable of="ChptPmSchedule" title="Events" :rows="pmEvents" />
        <ApiTable of="ChptPmSchedule" title="方法（ref）" :rows="pmMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptToolLife ============ -->
    <section id="chpt-tool-life" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptToolLife 刀具 / 模具壽命</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>CNC 刀具、沖壓模具、射出模具的壽命管理。每把一張卡：已用次數對比壽命上限（灰線是警戒比例），
          狀態分成正常、警戒、超過壽命，並用每小時用量推算還能用多久——「約 3.2 小時」比「剩 640 次」更好排換刀時間。
          <code>lock-expired</code> 時超過壽命的刀具標示鎖定，報工端用 <code>isLocked(id)</code> 擋下。換刀時選原因，用量歸零並寫入紀錄；
          紀錄會統計平均實際壽命與提早換刀的次數，用來檢討壽命設定或找崩刃的原因。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptToolLife.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSwitch v-model="toolLock" size="sm" label="超過壽命時鎖定" />
          <ChptButton size="sm" color="secondary" is-outline icon="add" @click="runTools">模擬生產 30 分鐘</ChptButton>
        </div>
        <div class="bg-surface-secondary rounded-lg p-3 sm:p-4 border border-stroke-light">
          <ChptToolLife v-model:tools="tools" title="CNC-05 刀具" :lock-expired="toolLock" operator="林育誠" @replace="(p) => (toolLog = `${p.tool.name} 換刀：換下時 ${p.change.used} 次，${p.change.reason ?? '未填原因'}`)" />
          <p v-if="toolLog" class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ toolLog }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="toolSample" />
        <ApiTable of="ChptToolLife" title="Props" :rows="toolProps" />
        <ApiTable of="-" title="ToolItem 與計算函式" :rows="toolDataRows" />
        <ApiTable of="ChptToolLife" title="Events" :rows="toolEvents" />
        <ApiTable of="ChptToolLife" title="方法（ref）" :rows="toolMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptHeijunkaBox ============ -->
    <section id="chpt-heijunka-box" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptHeijunkaBox 平準化箱</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>混線生產的排程。把一個班的需求排成數量與品種都平均分散的順序——需求 A:B:C = 6:4:2 會排成 A B A C B A…，
          而不是先做完 A 再做 B（大批量生產讓後工程的用料一下子很多、一下子沒有）。卡片依序分到各時段（pitch），
          可以拖曳或聚焦後用 ← → 移到相鄰時段；上方即時顯示與理想比例的最大偏差，下方是各時段張數與容量。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptHeijunkaBox.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptButton size="sm" color="secondary" is-outline icon="shuffle" @click="hjBatch">改成大批量排法（對照）</ChptButton>
        </div>
        <div class="bg-surface-secondary rounded-lg p-3 sm:p-4 border border-stroke-light">
          <ChptHeijunkaBox v-model="hjPlan" :products="hjProducts" :slots="hjSlots" :capacity="3" title="組裝二線 早班（每時段 30 分鐘）" />
        </div>
        <ChptCodeBlock class="mt-6" :code="hjSample" />
        <ApiTable of="ChptHeijunkaBox" title="Props" :rows="hjProps" />
        <ApiTable of="-" title="計算函式" :rows="hjFns" />
        <ApiTable of="ChptHeijunkaBox" title="Events" :rows="hjEvents" />
        <ApiTable of="ChptHeijunkaBox" title="方法（ref）" :rows="hjMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>拖曳只能在同一個產品的那一列內換時段（換產品等於改需求）。偏差是「每個位置上已排數量與理想累計量的差」取最大值，
          自動平準化的結果通常小於 1 件。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptRouteCard ============ -->
    <section id="chpt-route-card" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptRouteCard 製程途程卡</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>工單的途程與報工進度。工序依序排列，<strong>上一站的良品就是下一站的投入</strong>；每站顯示投入 / 良品 / 不良 / 在製與良率，
          進度條綠色是良品、紅色是不良，目前在做的站會標出來。上方是完成數、累計良率（1 − 累計不良 ÷ 投入）、直通率 RTY（各站良率相乘，比只看最後良率更能看出哪裡在流失）、不良與在製。
          有在製的站可以直接報工，數量超過可報工數會擋下；報工比投入還多（資料錯誤）會警示。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptRouteCard.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-4">
            <ChptSwitch v-model="rcReadonly" label="唯讀" />
            <span class="text-xs text-content-secondary" aria-live="polite">{{ rcLog }}</span>
          </div>
          <ChptRouteCard
            v-model:ops="rcOps"
            :order-qty="500"
            operator="王小明"
            :readonly="rcReadonly"
            title="WO-2611-0042 A1024 主機板"
            @report="(p) => (rcLog = `報工 ${p.opId}：良品 ${p.good}、不良 ${p.scrap}；完成 ${p.summary.completed}`)"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="rcSample" />
        <ApiTable of="ChptRouteCard" title="Props" :rows="rcProps" />
        <ApiTable of="-" title="RouteOp 與計算函式" :rows="rcDataRows" />
        <ApiTable of="ChptRouteCard" title="Events" :rows="rcEvents" />
        <ApiTable of="ChptRouteCard" title="方法（ref）" :rows="rcMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptApprovalFlow ============ -->
    <section id="chpt-approval-flow" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptApprovalFlow 簽核流程</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>工程變更（ECN）、異常處理單、採購單的簽核進度與簽核動作。關卡依序進行；多人關卡可以是
          <strong>會簽</strong>（全部同意）或<strong>或簽</strong>（一人同意即可），任一人退回整份退回。每一關顯示花了 / 已經等了多久，
          超過 <code>slaHours</code> 標示逾時。簽核人可以<strong>委託</strong>給別人代理。輪到 <code>operator</code>（或他是代理人）時，
          該關卡下方出現簽核區：意見、同意、退回（退回要寫原因）、委託。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptApprovalFlow.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-3">
            <span class="text-sm text-content-secondary">以誰的身分檢視：</span>
            <ChptSegmented v-model="approvalOperator" :options="approvalOperators" aria-label="檢視身分" size="xs" />
            <ChptButton size="xs" is-outline icon="restart_alt" @click="approvalFlow = makeApprovalFlow()">重設</ChptButton>
          </div>
          <ChptApprovalFlow
            v-model="approvalFlow"
            :operator="approvalOperator"
            :delegates="approvalDelegates"
            @approve="() => toast.success('已同意（送出到後端）')"
            @reject="() => toast.warning('已退回')"
            @delegate="(p) => toast.info(`已委託給 ${p.to.name}`)"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="approvalSample" />
        <ApiTable of="ChptApprovalFlow" title="Props" :rows="approvalProps" />
        <ApiTable of="-" title="ApprovalFlowData / ApprovalStep / Approver" :rows="approvalDataRows" />
        <ApiTable of="ChptApprovalFlow" title="Events" :rows="approvalEvents" />
        <ApiTable of="ChptApprovalFlow" title="方法（ref）" :rows="approvalMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptSwimlane ============ -->
    <section id="chpt-swimlane" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSwimlane 泳道流程圖</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>跨部門 / 角色的作業流程：SOP、異常處理、客訴、ECN 簽核。每條泳道是一個部門或角色，節點有
          <strong>開始 / 步驟 / 判斷 / 文件 / 結束</strong>五種形狀，可標負責人與作業時間（分鐘）。欄位依流程先後自動排列，
          回頭的連線（重工、退回）以虛線從下方繞回。上方是總作業時間與<strong>最長路徑</strong>（不含退回的關鍵路徑），可標示出來；
          各泳道左側是該部門的時間合計。方向鍵在節點間移動（← → 沿著流程、↑ ↓ 換泳道），Enter 選取看詳細內容，可匯出 PNG。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSwimlane, swimLongestPath } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptSwimlane
            v-model:selected="swimSelected"
            :lanes="swimLanes"
            :nodes="swimNodes"
            :edges="swimEdges"
            title="製程異常處理流程（NCR）"
            export-name="ncr-flow"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="swimSample" />
        <ApiTable of="ChptSwimlane" title="Props" :rows="swimProps" />
        <ApiTable of="-" title="SwimLane / SwimNode / SwimEdge 與計算函式" :rows="swimDataRows" />
        <ApiTable of="ChptSwimlane" title="Events" :rows="swimEvents" />
        <ApiTable of="ChptSwimlane" title="方法（ref）" :rows="swimMethods" />
      </DocLazy>
    </section>
  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { ChptCard, ChptCollapse, ChptBreadcrumb, ChptSteps, ChptDivider, ChptButton, ChptTag, ChptCodeBlock, ChptSwitch, ChptSegmented, ChptPageHeader, ChptMasterDetail } from '@/components/library'
import { buildHourlySlots } from '@/examples'
import ApiTable from './_ApiTable.vue'

// ---- ChptEquipmentWall ----
const minutesAgo = (m) => Date.now() - m * 60_000
const machines = ref([
  { id: 'm1', name: 'SMT-01 印刷機', group: 'SMT 一線', status: 'run', since: minutesAgo(184), utilization: 92, workOrder: 'WO-2611-0042', product: 'PCB-A12', metrics: [{ label: '產出', value: 1260, unit: 'pcs' }, { label: 'CT', value: 21.4, unit: 's' }] },
  { id: 'm2', name: 'SMT-02 貼片機', group: 'SMT 一線', status: 'down', since: minutesAgo(25), alarm: '吸嘴 N3 真空異常', utilization: 71, workOrder: 'WO-2611-0042', product: 'PCB-A12' },
  { id: 'm3', name: 'SMT-03 貼片機', group: 'SMT 一線', status: 'run', since: minutesAgo(312), utilization: 88, workOrder: 'WO-2611-0042', metrics: [{ label: '拋料率', value: 0.12, unit: '%' }] },
  { id: 'm4', name: 'SMT-04 回焊爐', group: 'SMT 一線', status: 'run', since: minutesAgo(600), utilization: 95, metrics: [{ label: '峰溫', value: 245, unit: '°C' }] },
  { id: 'm5', name: 'SMT-05 印刷機', group: 'SMT 二線', status: 'idle', since: minutesAgo(12), alarm: '等待物料', utilization: 64, workOrder: 'WO-2611-0051' },
  { id: 'm6', name: 'SMT-06 貼片機', group: 'SMT 二線', status: 'maintenance', since: minutesAgo(95), alarm: '週保養', utilization: 40 },
  { id: 'm7', name: 'SMT-07 貼片機', group: 'SMT 二線', status: 'run', since: minutesAgo(48), utilization: 83, workOrder: 'WO-2611-0051', product: 'PCB-B07' },
  { id: 'm8', name: 'SMT-08 回焊爐', group: 'SMT 二線', status: 'run', since: minutesAgo(1500), utilization: 90 },
  { id: 'm9', name: 'AOI-01', group: '檢測', status: 'run', since: minutesAgo(130), utilization: 86, metrics: [{ label: '誤判', value: 3.1, unit: '%' }] },
  { id: 'm10', name: 'AOI-02', group: '檢測', status: 'offline', since: minutesAgo(8) },
  { id: 'm11', name: 'ICT-01', group: '檢測', status: 'run', since: minutesAgo(75), utilization: 78, workOrder: 'WO-2611-0042' },
  { id: 'm12', name: 'FCT-01', group: '檢測', status: 'idle', since: minutesAgo(3), utilization: 58 },
])
const wallLive = ref(false)
const wallCompact = ref(false)
const wallSortStatus = ref(false)
const pickedMachine = ref('')
const ALARMS = ['吸嘴真空異常', '飛達卡料', '軌道卡板', '溫度超出規格']
let wallTimer = null
let tick = 0
watch(wallLive, (on) => {
  clearInterval(wallTimer)
  if (!on) return
  wallTimer = setInterval(() => {
    // 固定的輪替（不用亂數）：每次改一台機台的狀態
    tick++
    const m = machines.value[(tick * 5) % machines.value.length]
    const next = m.status === 'run' ? (tick % 3 === 0 ? 'down' : 'idle') : 'run'
    m.status = next
    m.since = Date.now()
    m.alarm = next === 'down' ? ALARMS[tick % ALARMS.length] : next === 'idle' ? '等待物料' : undefined
  }, 3000)
})
onBeforeUnmount(() => clearInterval(wallTimer))
// ---- ChptFloorPlan：同一份 machines 資料加上位置（公尺） ----
const machinePos = {
  m1: [4, 5], m2: [10, 5], m3: [16, 5], m4: [22, 4.5, 8, 4],
  m5: [4, 15], m6: [10, 15], m7: [16, 15], m8: [22, 14.5, 8, 4],
  m9: [38, 6], m10: [44, 6], m11: [38, 15], m12: [44, 15],
}
const placedMachines = computed(() =>
  machines.value.map((m) => {
    const [x, y, w, h] = machinePos[m.id]
    return { ...m, x, y, w: w ?? 5, h: h ?? 3 }
  })
)
const floorZones = [
  { id: 'z1', label: 'SMT 一線', x: 2, y: 2, w: 30, h: 8 },
  { id: 'z2', label: 'SMT 二線', x: 2, y: 12, w: 30, h: 8 },
  { id: 'z3', label: '檢測區', x: 36, y: 2, w: 16, h: 18 },
  { id: 'z4', label: '物料倉', x: 2, y: 23, w: 22, h: 7, color: 'rgb(var(--t-surface-muted))' },
  { id: 'z5', label: '出貨區', x: 36, y: 23, w: 22, h: 7, color: 'rgb(var(--t-surface-muted))' },
]
const floorSample = `<ChptFloorPlan :items="machines" :plan-width="60" :plan-height="32" :zones="zones" @item-click="openDetail">
  <template #detail="{ item }">…自訂明細…</template>
</ChptFloorPlan>

// machines：ChptEquipmentWall 的資料加上位置（平面圖單位）
//   { id: 'm2', name: 'SMT-02 貼片機', status: 'down', since, alarm, x: 10, y: 5, w: 5, h: 3 }
// zones：[{ id: 'z1', label: 'SMT 一線', x: 2, y: 2, w: 30, h: 8 }]
// 或用平面圖圖片：background-src="/floor-2f.png"`
const floorProps = [
  { name: 'items', type: 'FloorPlanItem[]', def: '—', desc: 'EquipmentItem 加上 x / y（左上角）與 w / h（預設 4 × 3）' },
  { name: 'planWidth / planHeight', type: 'number', def: '—', desc: '平面圖大小（自己的單位：公尺、格）' },
  { name: 'zones', type: 'FloorZone[]', def: '[]', desc: '區域（產線、倉庫）：虛線框與名稱' },
  { name: 'backgroundSrc', type: 'string', def: "''", desc: '平面圖圖片（拉伸到 planWidth × planHeight）' },
  { name: 'height', type: 'number', def: '420', desc: '高度（px），寬度跟著容器' },
  { name: 'minZoom / maxZoom', type: 'number', def: '0.5 / 8', desc: '相對於「整張」的縮放範圍' },
  { name: 'showLegend', type: 'boolean', def: 'true', desc: '圖例（各狀態數量，點了只突顯該狀態）' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '計算持續時間用的現在時間；不給時每 30 秒更新' },
  { name: 'label', type: 'string', def: '語系', desc: '圖的名稱（螢幕閱讀器）' },
]
const floorDataRows = [
  { name: 'FloorPlanItem', type: 'EquipmentItem & { x, y, w?, h? }', def: '—', desc: '狀態欄位與 ChptEquipmentWall 相同' },
  { name: 'FloorZone', type: '{ id, label, x, y, w, h, color? }', def: '—', desc: '區域；color 為底色（任何 CSS 顏色）' },
]
const floorEvents = [{ name: 'item-click', params: '(item: FloorPlanItem)', desc: '點擊或 Enter 一台機台' }]
const floorSlots = [{ name: 'detail', params: '{ item }', desc: '明細卡的內容（預設：狀態、持續時間、警報、工單、稼動率）' }]
const floorMethods = [
  { name: 'fit()', type: '() => void', desc: '回到整張平面圖' },
  { name: 'select(id)', type: '(id: string | null) => void', desc: '選取並聚焦某一台；null 關閉明細' },
]

const wallSample = `<ChptEquipmentWall :items="machines" sort-by="status" @item-click="openDetail">
  <template #extra="{ item }">
    <ChptButton v-if="item.status === 'down'" size="xs" @click.stop="callTech(item)">呼叫技術員</ChptButton>
  </template>
</ChptEquipmentWall>

// machines：[{ id: 'm2', name: 'SMT-02 貼片機', group: 'SMT 一線', status: 'down',
//              since: '2026-11-20T08:35:00', alarm: '吸嘴 N3 真空異常', utilization: 71,
//              workOrder: 'WO-2611-0042', metrics: [{ label: '產出', value: 1260, unit: 'pcs' }] }]`
const wallProps = [
  { name: 'items', type: 'EquipmentItem[]', def: '—', desc: '機台清單；狀態改變時傳新陣列或直接改物件都可以' },
  { name: 'groupBy', type: 'boolean', def: '有 group 就分組', desc: '依 group（產線、區域）分組，每組標題顯示各狀態數量' },
  { name: 'sortBy', type: "'none' | 'status' | 'name'", def: "'none'", desc: '排序：保持原順序／停機 > 保養 > 待機 > 離線 > 運轉／名稱（數字自然排序）' },
  { name: 'minCardWidth', type: 'number', def: '200', desc: '卡片最小寬度（px），欄數依容器寬度自動決定' },
  { name: 'density', type: "'comfortable' | 'compact'", def: "'comfortable'", desc: '精簡模式只顯示名稱、狀態、時間與警報' },
  { name: 'showToolbar / searchable', type: 'boolean', def: 'true', desc: '工具列（狀態數量＝篩選、平均稼動率）／搜尋框' },
  { name: 'announceStatuses', type: 'EquipmentStatus[]', def: "['down']", desc: '變成這些狀態時以 aria-live 念出' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '計算持續時間用的現在時間；不給時每 30 秒自己更新' },
]
const wallItemRows = [
  { name: 'id / name', type: 'string', def: '—', desc: '唯一鍵／顯示名稱' },
  { name: 'status', type: "'run' | 'idle' | 'maintenance' | 'down' | 'offline'", def: '—', desc: '狀態（顏色 + 圖示 + 文字）' },
  { name: 'group', type: 'string', def: '—', desc: '分組（產線、區域）' },
  { name: 'since', type: 'string | number | Date', def: '—', desc: '進入目前狀態的時間（顯示「已停機 25 分」）' },
  { name: 'alarm', type: 'string', def: '—', desc: '警報或停機原因（停機時紅字）' },
  { name: 'utilization', type: 'number（0–100）', def: '—', desc: '稼動率（進度條）' },
  { name: 'workOrder / product', type: 'string', def: '—', desc: '目前工單／料號（可搜尋）' },
  { name: 'metrics', type: '{ label, value, unit? }[]', def: '—', desc: '其他數值，顯示前三個' },
]
const wallEvents = [{ name: 'item-click', params: '(item: EquipmentItem)', desc: '點擊或 Enter 一張卡片（有綁時卡片是按鈕）' }]
const wallSlots = [{ name: 'extra', params: '{ item }', desc: '卡片最下方的自訂內容（按鈕請加 @click.stop）' }]
const wallMethods = [
  { name: 'setStatusFilter(statuses)', type: '(statuses: EquipmentStatus[]) => void', desc: '設定狀態篩選（空陣列為全部）' },
  { name: 'setQuery(q)', type: '(q: string) => void', desc: '設定搜尋文字' },
]
import { useToast } from '@/components/library'
import { lazyDemo } from './docLazy.js'

// 只在下方段落用到的元件：段落渲染時才下載
const ChptDashboardGrid = lazyDemo(() => import('@/components/library/ui/ChptDashboardGrid.vue'))
const ChptSwimlane = lazyDemo(() => import('@/components/library/ui/ChptSwimlane.vue'))
const ChptEquipmentWall = lazyDemo(() => import('@/examples/ChptEquipmentWall.vue'))
const ChptFloorPlan = lazyDemo(() => import('@/examples/ChptFloorPlan.vue'))
const ChptAlarmCenter = lazyDemo(() => import('@/examples/ChptAlarmCenter.vue'))
const ChptAndonBoard = lazyDemo(() => import('@/examples/ChptAndonBoard.vue'))
const ChptFeederMap = lazyDemo(() => import('@/examples/ChptFeederMap.vue'))
const ChptPickList = lazyDemo(() => import('@/examples/ChptPickList.vue'))
const ChptStorageMap = lazyDemo(() => import('@/examples/ChptStorageMap.vue'))
const ChptHourlyBoard = lazyDemo(() => import('@/examples/ChptHourlyBoard.vue'))
const ChptPmSchedule = lazyDemo(() => import('@/examples/ChptPmSchedule.vue'))
const ChptToolLife = lazyDemo(() => import('@/examples/ChptToolLife.vue'))
const ChptHeijunkaBox = lazyDemo(() => import('@/examples/ChptHeijunkaBox.vue'))
const ChptRouteCard = lazyDemo(() => import('@/examples/ChptRouteCard.vue'))
const ChptApprovalFlow = lazyDemo(() => import('@/examples/ChptApprovalFlow.vue'))

/** 文件示範的事件回饋（DocLayout 掛了全域 ChptToast） */
const toast = useToast()

// ---- ChptPickList ----
const plLines = ref([
  { id: 'l1', partNo: 'C0402-104', description: '電容 0.1µF 0402', required: 400, picked: 200, location: 'A-10-1', substitutes: ['C0402-104B'], lots: [{ lot: 'L2610C', qty: 200 }] },
  { id: 'l2', partNo: 'R0603-1K', description: '電阻 1kΩ 0603', required: 300, location: 'A-2-3' },
  { id: 'l3', partNo: 'U-PMIC-02', description: '電源 IC', required: 100, picked: 100, location: 'C-1-1', lots: [{ lot: 'P8812', qty: 100 }] },
  { id: 'l4', partNo: 'J-USB-C', description: 'USB-C 連接器', required: 100, location: 'B-4-2', onHand: 60 },
  { id: 'l5', partNo: 'X-24M', description: '石英震盪器 24MHz', required: 100, location: 'B-12-1' },
])
const plLog = ref('')
const plSample = `<ChptPickList
  v-model="lines"
  :allow-over="false"
  @scan="(r) => r.status === 'ok' && api.pick(r.line)"
  @complete="() => api.kitDone(workOrder)"
/>

// lines：[{ id, partNo: 'C0402-104', required: 400, picked: 200, location: 'A-10-1',
//          onHand?: 1200, substitutes?: ['C0402-104B'] }]`
const plProps = [
  { name: 'v-model', type: 'PickLine[]', def: '[]', desc: '揀料項目；掃碼後累加 picked 並記錄批號' },
  { name: 'v-model:sort', type: "'location' | 'order'", def: "'location'", desc: '依儲位（自然排序）或需求順序' },
  { name: 'allowOver', type: 'boolean', def: 'false', desc: '允許超揀' },
  { name: 'autofocus', type: 'boolean', def: 'false', desc: '掃描框自動聚焦' },
  { name: 'sound', type: 'boolean', def: 'false', desc: '掃描的嗶聲回饋' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看（不顯示掃描框與撤銷）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
]
const plDataRows = [
  { name: 'PickLine', type: '{ id, partNo, description?, required, picked?, location?, unit?, onHand?, substitutes?, lots? }', def: '—', desc: 'onHand 小於還要揀的數量時標為缺料；lots 是已揀的批號紀錄' },
  { name: 'applyPickScan(lines, raw, options?)', type: '→ PickScanResult', def: '—', desc: "status：'ok' | 'substitute' | 'over' | 'done' | 'unknown' | 'invalid'；替代料要帶 confirmSubstitute: true 再呼叫一次" },
  { name: 'parsePickScan(raw)', type: '→ { partNo, qty, lot? } | null', def: '—', desc: '「料號」「料號*數量」「料號*數量*批號」，分隔符號可以是 * | 或逗號' },
  { name: 'summarizePick(lines)', type: '→ PickSummary', def: '—', desc: '完成項數、缺料項數、已揀 / 需求數量、進度、是否全部完成' },
]
const plEvents = [
  { name: 'update:modelValue', params: '(lines)', desc: '掃碼或撤銷後的清單' },
  { name: 'update:sort', params: '(sort)', desc: '切換排序' },
  { name: 'scan', params: '(result)', desc: '每一次掃碼的結果（含被擋下的）' },
  { name: 'complete', params: '(summary)', desc: '全部揀完的那一刻' },
]
const plMethods = [
  { name: 'scan(raw)', type: '(string) => PickScanResult | null', desc: '用程式送入一筆掃碼' },
  { name: 'undo()', type: '() => void', desc: '撤銷上一筆' },
  { name: 'summary()', type: '() => PickSummary', desc: '目前的統計' },
]

// ---- ChptStorageMap ----
const stoDay = 86_400_000
const stoNow = Date.now()
const storageBins = []
for (const [zone, rack, levels, positions, capacity] of [
  ['A 區 常溫', 'A-01', 4, 5, 1000],
  ['A 區 常溫', 'A-02', 4, 5, 1000],
  ['B 區 冷藏', 'B-01', 3, 4, 400],
]) {
  for (let level = 1; level <= levels; level++) {
    for (let position = 1; position <= positions; position++) {
      if (rack === 'B-01' && level === 3 && position === 4) continue
      storageBins.push({ id: `${rack}-${level}-${position}`, zone, rack, level, position, capacity, blocked: rack === 'A-02' && level === 4 && position === 5 })
    }
  }
}
const stoItems = [
  ['PCB-A12', 'A12 主板空板', 'pcs'],
  ['IC-MCU-F4', 'MCU F4 系列', 'pcs'],
  ['CAP-0402', '電容 0402 捲盤', 'reel'],
  ['SOLDER-305', 'SAC305 錫膏', 'jar'],
  ['FLUX-RMA', 'RMA 助焊劑', 'btl'],
  ['CASE-B07', 'B07 外殼', 'pcs'],
]
let stoSeed = 7
const stoRand = () => ((stoSeed = (stoSeed * 1103515245 + 12345) % 2147483648) / 2147483648)
const storageStocks = ref(
  storageBins.flatMap((b, i) => {
    if (b.blocked || stoRand() < 0.25) return []
    const cold = b.zone.startsWith('B')
    const [item, name, unit] = cold ? stoItems[3 + Math.floor(stoRand() * 2)] : stoItems[Math.floor(stoRand() * 3) + (stoRand() < 0.3 ? 3 : 0) % 6]
    const days = cold ? Math.round(stoRand() * 50) - 5 : Math.round(stoRand() * 300) + 20
    return [{ id: `S${i}`, bin: b.id, item, name, unit, qty: Math.round(b.capacity * (0.15 + stoRand() * 0.85)), lot: `L23${String(10 + (i % 12)).padStart(2, '0')}`, expiry: stoNow + days * stoDay }]
  })
)
const storageMode = ref('utilization')
const storageSelected = ref(null)
const storageRef = useTemplateRef('storageRef')
const storageSample = `<ChptStorageMap
  v-model:stocks="stocks"
  v-model:mode="mode"
  v-model:selected="selected"
  :bins="[
    { id: 'A-01-1-1', zone: 'A 區 常溫', rack: 'A-01', level: 1, position: 1, capacity: 1000 },
    { id: 'A-01-1-2', zone: 'A 區 常溫', rack: 'A-01', level: 1, position: 2, capacity: 1000, blocked: true },
  ]"
  :warn-days="30"
  @move="(e) => api.transfer(e.stocks, e.to)"
/>

<!-- 掃描料號後定位 -->
<ChptScanInput @scan="(r) => storageRef.locate(r.value)" />`
const storageProps = [
  { name: 'bins', type: 'StorageBin[]', def: '—', desc: '儲位：區、料架、層（1 = 最下層）、格、容量、停用' },
  { name: 'v-model:stocks', type: 'StorageStock[]', def: '[]', desc: '庫存（儲位、料號、品名、數量、批號、效期）；移庫後更新' },
  { name: 'v-model:mode', type: "'utilization' | 'item' | 'expiry'", def: "'utilization'", desc: '上色方式：使用率、料號、效期' },
  { name: 'v-model:selected', type: 'string | null', def: 'null', desc: '選取的儲位' },
  { name: 'warnDays', type: 'number', def: '30', desc: '幾天內到期算「快到期」' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '計算效期用的現在時間' },
  { name: 'allowOverCapacity', type: 'boolean', def: 'false', desc: '允許移入後超過容量' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看（不能移庫）' },
  { name: 'itemColors', type: 'Record<item, color>', def: '{}', desc: '自訂料號顏色；其他料號依數量多寡取類別色（超過 8 種為「其他」）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
]
const storageDataRows = [
  { name: 'StorageBin', type: '{ id, zone, rack, level, position, capacity?, blocked? }', def: '—', desc: '同一料架缺的格位會留空' },
  { name: 'StorageStock', type: '{ id, bin, item, qty, name?, unit?, lot?, expiry? }', def: '—', desc: 'expiry：epoch ms、ISO 字串或 Date' },
]
const storageEvents = [
  { name: 'update:stocks', params: '(stocks)', desc: '移庫後的庫存' },
  { name: 'update:mode', params: '(mode)', desc: '切換上色方式' },
  { name: 'update:selected', params: '(id | null)', desc: '選取儲位' },
  { name: 'move', params: '({ stocks, from, to })', desc: '移庫完成（拖曳或「移動」→ 點目的儲位）' },
  { name: 'move-reject', params: "({ reason: 'blocked' | 'overCapacity' | 'unknown', to, stockIds })", desc: '移庫被拒絕' },
]
const storageMethods = [
  { name: 'locate(query)', type: '(query: string) => string[]', desc: '搜尋並選取第一個符合的儲位（例如接掃描）；回傳符合的儲位' },
  { name: 'select(id)', type: '(id: string | null) => void', desc: '選取儲位' },
  { name: 'startMove(stockIds) / cancelMove()', type: '—', desc: '開始 / 取消移庫（接著點目的儲位）' },
]

// ---- ChptFeederMap ----
const feederSlots = [
  { id: 'M1-F-01', group: 'M1 前側', partNo: 'RC0402-10K', description: '電阻 10KΩ 0402', perBoard: 12 },
  { id: 'M1-F-02', group: 'M1 前側', partNo: 'RC0402-1K', description: '電阻 1KΩ 0402', perBoard: 8 },
  { id: 'M1-F-03', group: 'M1 前側', partNo: 'CC0402-100N', description: '電容 100nF 0402', perBoard: 20, alternates: ['GRM155-100N'] },
  { id: 'M1-F-04', group: 'M1 前側', partNo: 'CC0603-10U', description: '電容 10µF 0603', perBoard: 4 },
  { id: 'M1-F-05', group: 'M1 前側', partNo: 'RC0402-10K', description: '電阻 10KΩ 0402', perBoard: 6 },
  { id: 'M1-F-06', group: 'M1 前側', partNo: 'LED0603-G', description: 'LED 綠 0603', perBoard: 2 },
  { id: 'M1-R-01', group: 'M1 後側', partNo: 'IC-SOT23-LDO', description: 'LDO 3.3V SOT-23', perBoard: 1 },
  { id: 'M1-R-02', group: 'M1 後側', partNo: 'D-SOD323-1N4148', description: '二極體 SOD-323', perBoard: 3 },
  { id: 'M1-R-03', group: 'M1 後側', partNo: 'Q-SOT23-2N7002', description: 'MOSFET SOT-23', perBoard: 2 },
  { id: 'M1-R-04', group: 'M1 後側', partNo: 'X-3225-16M', description: '石英 16MHz 3225', perBoard: 1 },
]
const feederAt = Date.now() - 40 * 60_000
const feederLoads = ref({
  'M1-F-01': { reelId: 'R-231101', partNo: 'RC0402-10K', qty: 8200, lot: 'L2310A', loadedAt: feederAt },
  'M1-F-02': { reelId: 'R-231102', partNo: 'RC0402-1K', qty: 430, lot: 'L2310A', loadedAt: feederAt },
  'M1-F-03': { reelId: 'R-231103', partNo: 'GRM155-100N', qty: 9600, loadedAt: feederAt },
  'M1-F-04': { reelId: 'R-231104', partNo: 'CC0603-10U', qty: 3100, loadedAt: feederAt },
  'M1-F-06': { reelId: 'R-231106', partNo: 'LED0603-G', qty: 0, loadedAt: feederAt },
  'M1-R-01': { reelId: 'R-231201', partNo: 'IC-SOT23-LDO', qty: 2400, loadedAt: feederAt },
  'M1-R-02': { reelId: 'R-231202', partNo: 'D-SOD323-1N4148', qty: 2950, loadedAt: feederAt },
  'M1-R-03': { reelId: 'R-231203', partNo: 'Q-SOT23-2N7002', qty: 1800, loadedAt: feederAt },
  'M1-R-04': { reelId: 'R-231204', partNo: 'X-3225-16M', qty: 980, loadedAt: feederAt },
})
const feederLog = ref([])
const feederRef = useTemplateRef('feederRef')
const feederCodes = [
  { label: '站位 M1-F-05', code: 'M1-F-05' },
  { label: '料盤 RC0402-10K（正確）', code: 'RC0402-10K|5000|R-240001|L2311B' },
  { label: '料盤 RC0402-1K（錯料）', code: 'RC0402-1K|5000|R-240002|L2311B' },
  { label: '站位 M1-F-06', code: 'M1-F-06' },
  { label: '料盤 LED0603-G', code: 'LED0603-G|4000|R-240003' },
]
const feederRunning = ref(false)
let feederTimer = null
watch(feederRunning, (on) => {
  clearInterval(feederTimer)
  if (!on) return
  feederTimer = setInterval(() => {
    const next = { ...feederLoads.value }
    for (const s of feederSlots) {
      const l = next[s.id]
      if (l && l.qty > 0) next[s.id] = { ...l, qty: Math.max(0, l.qty - s.perBoard * 10) }
    }
    feederLoads.value = next
  }, 1000)
})
onBeforeUnmount(() => clearInterval(feederTimer))
const feederSample = `<ChptFeederMap
  v-model:loads="loads"
  v-model:log="log"
  :slots="[
    { id: 'M1-F-01', group: 'M1 前側', partNo: 'RC0402-10K', description: '電阻 10KΩ 0402', perBoard: 12 },
    { id: 'M1-F-03', group: 'M1 前側', partNo: 'CC0402-100N', alternates: ['GRM155-100N'], perBoard: 20 },
  ]"
  :low-qty="500"
  :parse-reel="(code) => myParser(code)"
  operator="林作業員"
  @load="(e) => api.saveLoading(e)"
  @mismatch="(e) => api.reportMismatch(e)"
/>`
const feederProps = [
  { name: 'slots', type: 'FeederSlot[]', def: '—', desc: '站位（BOM）：站位代碼、料號、代用料、說明、每片用量、分組' },
  { name: 'v-model:loads', type: 'Record<slotId, FeederLoad>', def: '{}', desc: '每個站位目前裝的料盤；數量由父層依生產扣減' },
  { name: 'v-model:log', type: 'FeederLogEntry[]', def: '[]', desc: '上料紀錄（含錯料）' },
  { name: 'lowQty', type: 'number', def: '200', desc: '數量 ≤ 這個值算低料' },
  { name: 'parseReel', type: '(code: string) => FeederReel | null', def: 'parseReelCode', desc: '料盤條碼解析；預設「料號|數量|料盤號[|批號]」（也接受 ; , Tab）' },
  { name: 'operator', type: 'string', def: "''", desc: '操作員（寫進紀錄）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '正確嗶一聲、錯料響警報（可在畫面上靜音）' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看（不能掃描、選站位）' },
  { name: 'autofocus', type: 'boolean', def: 'false', desc: '掃描框自動取得焦點（產線專用畫面建議開）' },
  { name: 'maxLog', type: 'number', def: '1000', desc: '紀錄最多保留幾筆' },
  { name: 'filename', type: 'string', def: "'feeder-log'", desc: '匯出 CSV 的檔名' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '紀錄時間；不給時用 Date.now()' },
]
const feederDataRows = [
  { name: 'FeederSlot', type: '{ id, partNo, group?, alternates?, description?, perBoard? }', def: '—', desc: 'id 就是站位條碼的內容（比對不分大小寫）' },
  { name: 'FeederLoad', type: '{ reelId, partNo, qty, lot?, loadedAt, operator? }', def: '—', desc: '站位目前裝的料盤' },
  { name: 'FeederLogEntry', type: "{ at, slot, expected, reelId, partNo, qty, lot?, result: 'ok' | 'mismatch', operator? }", def: '—', desc: '一筆上料紀錄' },
]
const feederEvents = [
  { name: 'update:loads', params: '(loads)', desc: '上料正確後更新' },
  { name: 'update:log', params: '(log)', desc: '新增一筆紀錄（正確或錯料）' },
  { name: 'load', params: '(entry: FeederLogEntry)', desc: '料號正確，已上料' },
  { name: 'mismatch', params: '(entry: FeederLogEntry)', desc: '料號不符 BOM（沒有上料）；畫面鎖住直到確認' },
  { name: 'select', params: '(slotId: string | null)', desc: '選到的站位（掃描或點選）；取消或上料完成為 null' },
  { name: 'reject', params: "({ reason, code })", desc: 'needSlot（先掃站位）、unknownCode、badReel（料盤條碼格式不符）、reelInUse（已裝在別的站位）、locked（錯料未確認）' },
]
const feederMethods = [
  { name: 'scan(code)', type: '(code: string) => void', desc: '送入一筆條碼（站位或料盤），例如接 ChptCameraScanner' },
  { name: 'selectSlot(id)', type: '(id: string | null) => void', desc: '選站位 / 取消' },
  { name: 'acknowledge()', type: '() => void', desc: '確認錯料（已取下）' },
  { name: 'exportCsv()', type: '() => void', desc: '下載上料紀錄 CSV' },
]

// ---- ChptHourlyBoard ----
const hourlyReasons = [
  { code: 'C01', label: '換線' },
  { code: 'M02', label: '缺料' },
  { code: 'E03', label: '設備故障' },
  { code: 'Q04', label: '品質異常' },
  { code: 'P05', label: '人員不足' },
]
const hourlyBase = buildHourlySlots({
  start: '08:00',
  end: '17:00',
  rate: 120,
  breaks: [
    { start: '10:00', end: '10:10' },
    { start: '12:00', end: '13:00' },
    { start: '15:00', end: '15:10' },
  ],
})
const hourlyFilled = { '08:00': [118], '09:00': [96, 'C01'], '10:00': [104], '11:00': [87, null, '貼片機拋料，已換吸嘴'], '13:00': [78] }
const hourlySlots = ref(
  hourlyBase.map((s) => {
    const f = hourlyFilled[s.start]
    return f ? { ...s, actual: f[0], reason: f[1] ?? null, note: f[2] ?? '' } : s
  })
)
const hourlyLive = ref(false)
const hourlyTv = ref(false)
const hourlyNow = computed(() => {
  if (hourlyLive.value) return undefined
  const d = new Date()
  d.setHours(13, 40, 0, 0)
  return d.getTime()
})
const hourlySample = `<ChptHourlyBoard
  v-model:slots="slots"
  :reasons="[{ code: 'C01', label: '換線' }, { code: 'M02', label: '缺料' }, …]"
  title="SMT-3 早班"
  @change="({ slot, field }) => api.saveHourly(slot)"
/>

// 依班別、休息與產能產生時段
const slots = ref(buildHourlySlots({
  start: '08:00', end: '17:00', rate: 120,
  breaks: [{ start: '12:00', end: '13:00' }],
}))`
const hourlyProps = [
  { name: 'v-model:slots', type: 'HourlySlot[]', def: '—', desc: '時段（start、end、plan、actual、reason、note、breakMinutes）；可用 buildHourlySlots 產生' },
  { name: 'reasons', type: '{ code, label }[]', def: '[]', desc: '落後原因代碼；給了才顯示原因欄，落後（實際 < 計畫）的已過時段要選' },
  { name: 'shiftStart', type: 'string', def: '第一個時段的開始', desc: "班別開始 'HH:mm'（跨午夜的班別判斷用）" },
  { name: 'now', type: 'number | Date | null', def: 'undefined', desc: '現在時間：不給時用電腦時間、每 30 秒更新；null 不判斷目前時段' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'tv', type: 'boolean', def: 'false', desc: '電視模式（字更大）' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看' },
  { name: 'showNote', type: 'boolean', def: 'true', desc: '備註欄' },
  { name: 'filename', type: 'string', def: "'hourly-board'", desc: '匯出 CSV 的檔名' },
]
const hourlyDataRows = [
  { name: 'HourlySlot', type: '{ id, start, end, plan, actual?, reason?, note?, breakMinutes? }', def: '—', desc: "start / end 是 'HH:mm'；actual 還沒填為 null" },
  { name: 'buildHourlySlots(options)', type: '({ start, end, rate, breaks?, interval? }) => HourlySlot[]', def: '—', desc: '計畫 = 產能 × 扣掉休息的分鐘 ÷ 60；跨午夜的班別也可以' },
  { name: 'hourlySummary(slots, nowMin, shiftStart)', type: '→ HourlySummary', def: '—', desc: '逐列累計、目前應做 / 實際、達成率、班別預估、待填原因數' },
]
const hourlyEvents = [
  { name: 'update:slots', params: '(slots)', desc: '填實際、選原因、寫備註' },
  { name: 'change', params: "({ slot, field: 'actual' | 'reason' | 'note' })", desc: '某個時段改了哪一欄（存檔用）' },
]
const hourlyMethods = [
  { name: 'exportCsv()', type: '() => void', desc: '下載逐時資料 CSV' },
  { name: 'summary', type: 'HourlySummary', desc: '目前的摘要' },
]

// ---- ChptPmSchedule ----
// 示範資料以今天為基準往前推，任何時候打開都有逾期 / 即將到期 / 正常的項目
const pmDay = (n) => {
  const d = new Date()
  d.setHours(9, 0, 0, 0)
  d.setDate(d.getDate() - n)
  return d.getTime()
}
const pmPlans = [
  { id: 'p1', equipment: 'SMT-01 印刷機', title: '鋼板清洗', everyDays: 7, owner: '王小明' },
  { id: 'p2', equipment: 'SMT-01 印刷機', title: '刮刀檢查', everyDays: 30, owner: '王小明' },
  { id: 'p3', equipment: 'SMT-02 貼片機', title: '吸嘴保養', everyUsage: 200000, usageUnit: '次', currentUsage: 586500, usagePerDay: 9000, owner: '陳志豪' },
  { id: 'p4', equipment: 'SMT-02 貼片機', title: 'Feeder 校正', everyDays: 90, owner: '陳志豪' },
  { id: 'p5', equipment: 'SMT-04 回焊爐', title: '輸送鏈潤滑', everyDays: 14, everyUsage: 300, usageUnit: '小時', currentUsage: 1760, usagePerDay: 20, owner: '林佳蓉' },
  { id: 'p6', equipment: 'SMT-04 回焊爐', title: '爐膛清潔', everyDays: 30, owner: '林佳蓉' },
  { id: 'p7', equipment: 'AOI-01', title: '鏡頭校正', everyDays: 60, start: pmDay(20) },
]
const pmRecords = ref([
  { id: 'r1', planId: 'p1', date: pmDay(22), by: '王小明', result: 'ok' },
  { id: 'r2', planId: 'p1', date: pmDay(15), by: '王小明', result: 'ok' },
  { id: 'r3', planId: 'p1', date: pmDay(9), by: '李大同', result: 'ok', note: '代班' },
  { id: 'r4', planId: 'p1', date: pmDay(3), by: '王小明', result: 'ok' },
  { id: 'r5', planId: 'p2', date: pmDay(65), by: '王小明', result: 'ok' },
  { id: 'r6', planId: 'p2', date: pmDay(34), by: '王小明', result: 'issue', note: '刮刀邊緣缺角，已更換' },
  { id: 'r7', planId: 'p2', date: pmDay(4), by: '王小明', result: 'ok' },
  { id: 'r8', planId: 'p3', date: pmDay(50), usage: 198000, by: '陳志豪', result: 'ok' },
  { id: 'r9', planId: 'p3', date: pmDay(24), usage: 403000, by: '陳志豪', result: 'ok' },
  { id: 'r10', planId: 'p4', date: pmDay(70), by: '陳志豪', result: 'ok' },
  { id: 'r11', planId: 'p5', date: pmDay(30), usage: 1200, by: '林佳蓉', result: 'ok' },
  { id: 'r12', planId: 'p5', date: pmDay(13), usage: 1500, by: '林佳蓉', result: 'ok' },
  { id: 'r13', planId: 'p6', date: pmDay(75), by: '林佳蓉', result: 'ok' },
  { id: 'r14', planId: 'p6', date: pmDay(40), by: '林佳蓉', result: 'issue', note: '助焊劑殘留多，加做一次' },
])
const pmView = ref('equipment')
const pmReadonly = ref(false)
const pmLog = ref('')
function onPmComplete(rec, plan) {
  pmLog.value = `已登錄：${plan.equipment} · ${plan.title}`
}
const pmSample = `<ChptPmSchedule
  v-model="records"
  :plans="[
    { id: 'p1', equipment: 'SMT-01 印刷機', title: '鋼板清洗', everyDays: 7 },
    // 依用量：每 20 萬次，給目前讀值；usagePerDay 用來推估月曆上的日期
    { id: 'p3', equipment: 'SMT-02 貼片機', title: '吸嘴保養', everyUsage: 200000, usageUnit: '次',
      currentUsage: counter.value, usagePerDay: 9000 },
    // 兩者都設：先到者為準
    { id: 'p5', equipment: 'SMT-04 回焊爐', title: '輸送鏈潤滑', everyDays: 14, everyUsage: 300, usageUnit: '小時' },
  ]"
  :due-soon-days="7"
  :tolerance-days="1"
  @complete="(record, plan) => api.savePm(record)"
/>

// 報表：本季的準時達成率
const { rate, onTime, total } = pmCompliance(plans, records.value, Date.now(), { from: '2026-10-01' })`
const pmProps = [
  { name: 'plans', type: 'PmPlan[]', def: '—', desc: '保養項目（設備、名稱、週期、目前用量…）' },
  { name: 'v-model', type: 'PmRecord[]', def: '[]', desc: '完成紀錄' },
  { name: 'v-model:view', type: "'equipment' | 'month'", def: "'equipment'", desc: '依設備或月曆' },
  { name: 'v-model:month', type: 'string', def: '本月', desc: "月曆顯示的月份 'YYYY-MM'" },
  { name: 'now', type: 'number | string | Date', def: 'undefined', desc: '現在時間；不給時用電腦時間' },
  { name: 'dueSoonDays', type: 'number', def: '7', desc: '幾天內到期算「即將到期」' },
  { name: 'dueSoonRatio', type: 'number', def: '0.9', desc: '用量用掉多少比例算「即將到期」' },
  { name: 'toleranceDays', type: 'number', def: '0', desc: '準時的寬限天數（晚幾天內仍算準時）' },
  { name: 'from', type: 'number | string | Date | null', def: 'null', desc: '達成率的統計起點；不給時不限' },
  { name: 'complianceTarget', type: 'number', def: '0.9', desc: '達成率目標，未達時以紅色顯示' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看（不顯示「完成保養」）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
]
const pmDataRows = [
  { name: 'PmPlan', type: '{ id, equipment, title, everyDays?, everyUsage?, usageUnit?, currentUsage?, usagePerDay?, start?, startUsage?, owner? }', def: '—', desc: 'everyDays / everyUsage 至少給一個；都給時先到者為準。沒有紀錄時從 start / startUsage 起算' },
  { name: 'PmRecord', type: "{ id, planId, date, usage?, by?, note?, result?: 'ok' | 'issue' }", def: '—', desc: '一次完成；usage 是當時的用量讀值，下次依用量的到期從這裡起算' },
  { name: 'pmPlanState(plan, records, now, options?)', type: '→ PmPlanState', def: '—', desc: "下次到期日 / 用量、剩幾天、用量比例、狀態（'overdue' | 'due' | 'ok' | 'unscheduled'）" },
  { name: 'pmCompliance(plans, records, now, window?, toleranceDays?)', type: '→ PmCompliance', def: '—', desc: '每次完成對照當時的到期條件（含寬限天數）；目前逾期未做的算一次未達成。回傳 rate、onTime、late、missed' },
  { name: 'projectPmDues(plans, records, now, from, to)', type: '→ PmDue[]', def: '—', desc: '期間內的預定保養日；只依用量的項目用 usagePerDay 推估（estimated: true）' },
]
const pmEvents = [
  { name: 'update:modelValue', params: '(records)', desc: '登錄完成後的整份紀錄' },
  { name: 'update:view', params: '(view)', desc: '切換檢視' },
  { name: 'update:month', params: "(month: 'YYYY-MM')", desc: '月曆換月' },
  { name: 'complete', params: '(record, plan)', desc: '登錄了一筆完成（存檔用）' },
]
const pmMethods = [
  { name: 'complete(planId, input?)', type: '(string, { date?, usage?, by?, note?, result? }) => PmRecord | null', desc: '登錄完成；日期在未來、早於上一次或用量倒退時回傳 null' },
  { name: 'states()', type: '() => PmPlanState[]', desc: '各項目目前的狀態' },
  { name: 'compliance()', type: '() => PmCompliance', desc: '準時達成率' },
]

// ---- ChptToolLife ----
const toolHoursAgo = (h) => new Date(Date.now() - h * 3600_000).toISOString()
const tools = ref([
  { id: 't1', name: 'T01 φ10 端銑刀', station: '粗加工', used: 1820, life: 2000, ratePerHour: 120, history: [
    { at: toolHoursAgo(20), used: 2000, reason: '到壽命', by: '林育誠' }, { at: toolHoursAgo(38), used: 1450, reason: '崩刃', by: '王建宏' }, { at: toolHoursAgo(55), used: 2000, reason: '到壽命' },
  ] },
  { id: 't2', name: 'T02 φ6 鑽頭', station: '鑽孔', used: 3100, life: 3000, ratePerHour: 200, history: [{ at: toolHoursAgo(16), used: 3000, reason: '到壽命' }] },
  { id: 't3', name: 'T03 M6 絲攻', station: '攻牙', used: 820, life: 2500, ratePerHour: 200 },
  { id: 't4', name: 'T04 面銑刀片', station: '粗加工', used: 410, life: 600, ratePerHour: 40, warnAt: 0.6, history: [{ at: toolHoursAgo(15), used: 380, reason: '磨耗，尺寸偏大' }] },
  { id: 't5', name: 'T05 φ4 球刀', station: '精加工', used: 150, life: 1200, ratePerHour: 60 },
  { id: 'm1', name: '壓鑄模 HSG-220', station: '壓鑄機 3', used: 78200, life: 80000 },
])
const toolLock = ref(true)
const toolLog = ref('')
const runTools = () => {
  tools.value = tools.value.map((t) => ({ ...t, used: t.used + Math.round((t.ratePerHour ?? 300) / 2) }))
}
const toolSample = `<ChptToolLife
  v-model:tools="tools"   // [{ id, name, station?, used, life, warnAt?, ratePerHour?, history? }]
  :warn-at="0.85"
  lock-expired
  :operator="user.name"
  @replace="({ tool, change }) => api.logToolChange(tool.id, change)"
/>`
const toolProps = [
  { name: 'tools', type: 'ToolItem[]', def: '—', desc: '刀具（v-model:tools，換刀時寫回）' },
  { name: 'warnAt', type: 'number', def: '0.85', desc: '預設警戒比例（個別刀具可用 warnAt 覆寫）' },
  { name: 'unit', type: 'string', def: '語系（次）', desc: '用量單位' },
  { name: 'reasons', type: 'string[]', def: '語系', desc: '換刀原因選項' },
  { name: 'lockExpired', type: 'boolean', def: 'false', desc: '超過壽命的刀具標示鎖定' },
  { name: 'operator', type: 'string', def: '—', desc: '換刀時記錄的人員' },
  { name: 'now', type: 'string', def: '現在', desc: '換刀時間（ISO）' },
  { name: 'historyLimit', type: 'number', def: '5', desc: '每把刀具顯示的紀錄筆數' },
  { name: 'defaultSort', type: "'remaining' | 'station' | 'name'", def: "'remaining'", desc: '初始排序' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '不能換刀' },
  { name: 'title', type: 'string', def: '語系', desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const toolDataRows = [
  { name: 'ToolItem', type: '{ id, name, station?, used, life, warnAt?, ratePerHour?, history? }', def: '—', desc: 'history 是換刀紀錄 { at, used, reason?, by? }，最新的在前面' },
  { name: 'toolStatus(tool, warnAt?)', type: "→ 'ok' | 'warn' | 'expired'", def: '—', desc: '依用量比例判斷狀態' },
  { name: 'remainingUses / remainingHours(tool)', type: '→ number / number | null', def: '—', desc: '剩餘次數、依每小時用量推算的剩餘時間' },
  { name: 'lifeStats(tool, warnAt?)', type: '→ { changes, avgActual, avgRatio, early }', def: '—', desc: '換刀紀錄的平均實際壽命與提早換刀次數' },
  { name: 'replaceTool(tool, change)', type: '→ ToolItem', def: '—', desc: '寫入紀錄並歸零（不改原物件）' },
]
const toolEvents = [
  { name: 'update:tools', params: '(tools)', desc: '換刀後的刀具清單' },
  { name: 'replace', params: '({ tool, change })', desc: '換刀：換之前的刀具與紀錄' },
]
const toolMethods = [
  { name: 'summary()', type: '() => Record<ToolStatus, number>', desc: '各狀態的數量' },
  { name: 'isLocked(id)', type: '(string) => boolean', desc: '是否鎖定（lockExpired 且超過壽命）' },
]

// ---- ChptHeijunkaBox ----
const hjProducts = [
  { id: 'A', name: 'A 標準型', demand: 12 },
  { id: 'B', name: 'B 加大型', demand: 8 },
  { id: 'C', name: 'C 外銷型', demand: 4 },
  { id: 'D', name: 'D 客製', demand: 2 },
]
const hjSlots = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:30']
const hjPlan = ref(null)
const hjBatch = () => {
  const seq = hjProducts.flatMap((p) => Array(p.demand).fill(p.id))
  hjPlan.value = hjSlots.map((_, i) => seq.slice(Math.round((i * seq.length) / hjSlots.length), Math.round(((i + 1) * seq.length) / hjSlots.length)))
}
const hjSample = `<ChptHeijunkaBox
  v-model="plan"            // 各時段的產品順序 [['A', 'B', 'A'], ['C', 'A', 'B'], …]；不給時自動平準化
  :products="[{ id: 'A', name: '標準型', demand: 12 }, { id: 'B', demand: 8 }, …]"
  :slots="['08:00', '08:30', …]"
  :capacity="3"
/>`
const hjProps = [
  { name: 'products', type: 'HeijunkaProduct[]', def: '—', desc: '產品與需求 { id, name?, demand, color? }' },
  { name: 'slots', type: 'string[]', def: '—', desc: '時段標籤，數量就是時段數' },
  { name: 'modelValue', type: 'string[][] | null', def: 'null', desc: '各時段的產品順序（v-model）；null 時依需求自動平準化' },
  { name: 'capacity', type: 'number', def: '—', desc: '每個時段的容量（張），超過時標紅' },
  { name: 'deviationLimit', type: 'number', def: '1', desc: '偏差超過這個值時標紅（件）' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '不能移動卡片' },
  { name: 'title', type: 'string', def: '語系', desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有需求時的文字' },
]
const hjFns = [
  { name: 'levelSequence(products)', type: '→ string[]', def: '—', desc: '平準化順序（goal chasing：每個位置選與理想累計量差距最大的產品）' },
  { name: 'slotPlan(sequence, slots)', type: '→ string[][]', def: '—', desc: '依序切成各時段，張數盡量相同' },
  { name: 'mixDeviation(sequence, products)', type: '→ { max, byProduct }', def: '—', desc: '與理想比例的最大偏差' },
  { name: 'moveHeijunkaCard(plan, productId, from, to)', type: '→ string[][]', def: '—', desc: '把一張卡片移到另一個時段（不改原陣列）' },
]
const hjEvents = [
  { name: 'update:modelValue', params: '(plan)', desc: '移動卡片或自動平準化' },
  { name: 'move', params: '({ productId, from, to })', desc: '移動一張卡片' },
]
const hjMethods = [
  { name: 'plan()', type: '() => string[][]', desc: '目前各時段的順序' },
  { name: 'deviation()', type: '() => MixDeviation', desc: '與理想比例的偏差' },
  { name: 'autoLevel()', type: '() => void', desc: '依需求重新平準化' },
]

// ---- ChptRouteCard ----
const rcOps = ref([
  { id: 'smt', seq: 10, name: 'SMT 貼片', workCenter: 'SMT-2', good: 496, scrap: 4, startedAt: Date.now() - 8 * 3600_000, operator: '陳志豪' },
  { id: 'aoi', seq: 20, name: 'AOI 檢查', workCenter: 'AOI-01', good: 489, scrap: 7, startedAt: Date.now() - 6 * 3600_000 },
  { id: 'dip', seq: 30, name: 'DIP 插件 / 波焊', workCenter: 'DIP 線', good: 300, scrap: 3, startedAt: Date.now() - 2 * 3600_000 },
  { id: 'ict', seq: 40, name: 'ICT 測試', workCenter: 'ICT-02', good: 180, scrap: 6, startedAt: Date.now() - 3600_000 },
  { id: 'fct', seq: 50, name: 'FCT 功能測試', workCenter: 'FCT-01' },
  { id: 'pack', seq: 60, name: '包裝入庫', workCenter: '包裝區' },
])
const rcReadonly = ref(false)
const rcLog = ref('')
const rcSample = `<ChptRouteCard
  v-model:ops="ops"
  :order-qty="500"
  :operator="currentUser"
  @report="({ opId, good, scrap }) => api.report(workOrder, opId, good, scrap)"
/>

// ops：依途程順序
// [{ id: 'smt', seq: 10, name: 'SMT 貼片', workCenter: 'SMT-2', good: 496, scrap: 4 }, …]`
const rcProps = [
  { name: 'v-model:ops', type: 'RouteOp[]', def: '—', desc: '工序（依順序）；報工後寫回良品 / 不良數' },
  { name: 'orderQty', type: 'number', def: '—', desc: '工單投入數（第一站的投入）' },
  { name: 'operator', type: 'string', def: "''", desc: '報工時記錄的作業員' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看（不顯示報工）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
]
const rcDataRows = [
  { name: 'RouteOp', type: '{ id, seq, name, workCenter?, good?, scrap?, startedAt?, operator? }', def: '—', desc: 'good / scrap 是累計報工數；有 startedAt 但還沒報工也算進行中' },
  { name: 'summarizeRoute(ops, orderQty)', type: '→ RouteSummary', def: '—', desc: "每站投入 / 在製 / 良率 / 狀態（'done' | 'running' | 'waiting' | 'pending'），完成數、累計良率（1 − 累計不良 ÷ 投入）、RTY、目前站" },
  { name: 'reportRoute(ops, orderQty, opId, good, scrap, meta?)', type: "→ RouteOp[] | 'over' | 'invalid'", def: '—', desc: '報工；超過在製回傳 over，數量不合法回傳 invalid' },
]
const rcEvents = [
  { name: 'update:ops', params: '(ops)', desc: '報工後的工序' },
  { name: 'report', params: '({ opId, good, scrap, summary })', desc: '報工（存檔用）' },
]
const rcMethods = [{ name: 'summary()', type: '() => RouteSummary', desc: '目前的統計' }]

// ---- ChptAndonBoard ----
const andonStations = [
  { id: 's1', name: 'SMT-01 印刷', group: 'SMT 一線' },
  { id: 's2', name: 'SMT-02 貼片', group: 'SMT 一線' },
  { id: 's3', name: 'SMT-04 回焊', group: 'SMT 一線' },
  { id: 's4', name: 'AOI-01', group: '檢測' },
  { id: 's5', name: '手插 A', group: 'DIP 線' },
  { id: 's6', name: '波焊', group: 'DIP 線' },
  { id: 's7', name: 'ICT-01', group: '檢測' },
  { id: 's8', name: '包裝', group: '出貨' },
]
const secondsAgo = (s) => Date.now() - s * 1000
const andonCalls = ref([
  { id: 'c1', station: 's2', type: 'maintenance', raisedAt: secondsAgo(130), by: '林作業員', note: '吸嘴 N3 真空異常' },
  { id: 'c2', station: 's4', type: 'quality', raisedAt: secondsAgo(40), by: '王檢驗員' },
  { id: 'c3', station: 's5', type: 'material', raisedAt: secondsAgo(200), respondedAt: secondsAgo(90), responder: '倉管小李' },
  { id: 'c4', station: 's8', type: 'supervisor', raisedAt: secondsAgo(500), respondedAt: secondsAgo(480), resolvedAt: secondsAgo(300), responder: '張組長' },
])
const andonLive = ref(false)
const andonTv = ref(false)
const andonActiveFirst = ref(false)
let andonTimer = null
let andonTick = 0
watch(andonLive, (on) => {
  clearInterval(andonTimer)
  if (!on) return
  andonTimer = setInterval(() => {
    // 固定輪替：某一站呼叫某種原因（同一站同一原因進行中時不會重複）
    andonTick++
    const station = andonStations[(andonTick * 3) % andonStations.length].id
    const type = ['maintenance', 'material', 'quality', 'supervisor'][andonTick % 4]
    if (andonCalls.value.some((c) => c.station === station && c.type === type && !c.resolvedAt)) return
    andonCalls.value = [...andonCalls.value, { id: `live-${andonTick}`, station, type, raisedAt: Date.now(), by: '作業員' }]
  }, 6000)
})
onBeforeUnmount(() => clearInterval(andonTimer))
const andonSample = `<ChptAndonBoard
  v-model="calls"
  :stations="[{ id: 's1', name: 'SMT-01 印刷', group: 'SMT 一線' }, …]"
  :thresholds="{ respond: [3, 10], resolve: [20, 45] }"
  :operator="user.name"
  tv sound
  @raise="api.raise" @respond="api.respond" @resolve="api.resolve"
/>

// calls：[{ id: 'c1', station: 's2', type: 'maintenance', raisedAt: '2026-11-23T09:12', by: '林作業員', note: '吸嘴異常' }]
// 回應後：respondedAt、responder；完成後：resolvedAt（看板只顯示進行中的呼叫）`
const andonProps = [
  { name: 'stations', type: 'AndonStation[]', def: '—', desc: '站點（每站一張卡片）' },
  { name: 'v-model', type: 'AndonCall[]', def: '—', desc: '呼叫清單（可以包含已完成的）' },
  { name: 'types', type: 'AndonCallType[]', def: '維修、缺料、品質、主管', desc: '呼叫原因（key、label、icon）；預設的名稱依語系' },
  { name: 'thresholds', type: '{ respond: [黃, 紅], resolve: [黃, 紅] }', def: '{ respond: [3, 10], resolve: [20, 45] }', desc: '升級門檻（分鐘）：未回應等了多久、處理中處理了多久' },
  { name: 'operator', type: 'string', def: "''", desc: '目前操作的人（呼叫記在 by、回應記在 responder）' },
  { name: 'tv', type: 'boolean', def: 'false', desc: '電視模式：字更大、卡片更寬' },
  { name: 'sound', type: 'boolean', def: 'false', desc: '新呼叫與轉紅時響（可靜音）' },
  { name: 'canRaise', type: 'boolean', def: 'true', desc: '卡片下方的呼叫按鈕' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只顯示（例如走廊的大螢幕）' },
  { name: 'activeFirst', type: 'boolean', def: 'false', desc: '有呼叫的站（越嚴重越前面）排前面' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '計時用的現在時間；不給時每秒更新' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
]
const andonDataRows = [
  { name: 'AndonStation', type: '{ id, name, group? }', def: '—', desc: '站點' },
  { name: 'AndonCall', type: '{ id, station, type, raisedAt, by?, note?, respondedAt?, responder?, resolvedAt? }', def: '—', desc: '狀態：未回應 → 處理中（respondedAt）→ 完成（resolvedAt）' },
  { name: 'AndonCallType', type: '{ key, label, icon? }', def: '—', desc: 'icon 是 Material Symbols 名稱' },
]
const andonEvents = [
  { name: 'update:modelValue', params: '(calls: AndonCall[])', desc: '呼叫清單更新（v-model）' },
  { name: 'raise', params: '(call: AndonCall)', desc: '新增呼叫（同一站同一原因進行中時不會重複）' },
  { name: 'respond', params: '(call: AndonCall)', desc: '回應' },
  { name: 'resolve', params: '(call: AndonCall)', desc: '完成' },
]
const andonMethods = [
  { name: 'raise(stationId, type)', type: '(stationId: string, type: string) => void', desc: '由程式呼叫（例如設備自動觸發）' },
  { name: 'toggleFullscreen()', type: '() => Promise<void>', desc: '切換全螢幕' },
]

// ---- ChptApprovalFlow ----
const hoursAgo = (h) => Date.now() - h * 3_600_000
const makeApprovalFlow = () => ({
  submittedAt: hoursAgo(30),
  submitter: '張工程師',
  steps: [
    { id: 's1', name: '申請單位主管', approvers: [{ id: 'u-lee', name: '李組長', title: 'SMT 組長', status: 'approved', actedAt: hoursAgo(27), comment: '同意，請製程確認回焊曲線。' }], slaHours: 8 },
    {
      id: 's2',
      name: '製程 / 品保會簽',
      mode: 'all',
      slaHours: 24,
      approvers: [
        { id: 'u-chen', name: '陳工程師', title: '製程', status: 'approved', actedAt: hoursAgo(20) },
        { id: 'u-wu', name: '吳課長', title: '品保', delegatedTo: { id: 'u-lin', name: '林副課長', title: '品保' }, delegatedAt: hoursAgo(10) },
        { id: 'u-huang', name: '黃工程師', title: '設備' },
      ],
    },
    { id: 's3', name: '廠長核准', mode: 'any', approvers: [{ id: 'u-ho', name: '何廠長' }, { id: 'u-tsai', name: '蔡副廠長' }], slaHours: 8 },
  ],
})
const approvalFlow = ref(makeApprovalFlow())
const approvalOperator = ref('u-huang')
const approvalOperators = [
  { label: '黃工程師（待簽）', value: 'u-huang' },
  { label: '林副課長（代理）', value: 'u-lin' },
  { label: '何廠長', value: 'u-ho' },
  { label: '訪客', value: 'guest' },
]
const approvalDelegates = [
  { id: 'u-kao', name: '高工程師', title: '設備' },
  { id: 'u-lin', name: '林副課長', title: '品保' },
  { id: 'u-ho', name: '何廠長' },
]
const approvalSample = `<ChptApprovalFlow v-model="flow" :operator="user.id" :delegates="colleagues" @approve="api.approve" @reject="api.reject" @delegate="api.delegate" />

// flow：
// { submittedAt: '2026-11-22T09:00', submitter: '張工程師', steps: [
//   { id: 's1', name: '申請單位主管', approvers: [{ id: 'u-lee', name: '李組長', status: 'approved', actedAt: … }], slaHours: 8 },
//   { id: 's2', name: '製程 / 品保會簽', mode: 'all', approvers: [{ id: 'u-chen', name: '陳工程師' }, { id: 'u-wu', name: '吳課長' }] },
//   { id: 's3', name: '廠長核准', mode: 'any', approvers: [{ id: 'u-ho', name: '何廠長' }, { id: 'u-tsai', name: '蔡副廠長' }] },
// ] }`
const approvalProps = [
  { name: 'v-model', type: 'ApprovalFlowData', def: '—', desc: '整份流程資料；簽核動作直接改這份資料' },
  { name: 'operator', type: 'string', def: "''", desc: '目前操作的人（id）；輪到他（或他是代理人）時顯示簽核區' },
  { name: 'delegates', type: '{ id, name, title? }[]', def: '[]', desc: '可以委託的人（自動排除自己與同一關的簽核人）' },
  { name: 'requireRejectComment', type: 'boolean', def: 'true', desc: '退回時一定要寫原因' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只顯示進度，不顯示簽核區' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '計算等待時間用的現在時間；不給時每分鐘更新' },
  { name: 'label', type: 'string', def: '語系', desc: '區塊名稱（螢幕閱讀器）' },
]
const approvalDataRows = [
  { name: 'ApprovalFlowData', type: '{ submittedAt, submitter?, steps }', def: '—', desc: '送出時間、送出者、關卡' },
  { name: 'ApprovalStep', type: '{ id, name, mode?, approvers, slaHours? }', def: '—', desc: "mode：'single' | 'all'（會簽）| 'any'（或簽）；多人時預設 all" },
  { name: 'Approver', type: '{ id, name, title?, status?, actedAt?, comment?, delegatedTo?, delegatedAt? }', def: '—', desc: "status：'pending' | 'approved' | 'rejected'；委託時記的是代理人的決定" },
]
const approvalEvents = [
  { name: 'update:modelValue', params: '(flow: ApprovalFlowData)', desc: '簽核後的流程資料（v-model）' },
  { name: 'approve', params: '({ stepId, approverId, comment })', desc: '同意' },
  { name: 'reject', params: '({ stepId, approverId, comment })', desc: '退回' },
  { name: 'delegate', params: '({ stepId, approverId, to })', desc: '委託' },
]
const approvalMethods = [{ name: 'acting', type: '{ stepIndex, approver } | null', desc: '目前輪到 operator 簽的關卡與簽核人' }]

// ---- ChptSwimlane ----
const swimLanes = [
  { id: 'line', label: '產線' },
  { id: 'qa', label: '品保' },
  { id: 'eng', label: '製程工程' },
  { id: 'mgr', label: '廠長室' },
]
const swimNodes = [
  { id: 's', lane: 'line', type: 'start', label: '發現不良' },
  { id: 'isolate', lane: 'line', label: '隔離不良品、開立異常單', owner: '組長', minutes: 10 },
  { id: 'confirm', lane: 'qa', label: '確認不良現象與數量', owner: 'QE', minutes: 20 },
  { id: 'ship', lane: 'qa', type: 'decision', label: '影響出貨？', minutes: 5 },
  { id: 'notify', lane: 'mgr', label: '通知客戶、凍結出貨', owner: '廠長', minutes: 30, description: '24 小時內回覆客戶初步報告' },
  { id: 'rca', lane: 'eng', label: '原因分析（魚骨 / 5 Why）', owner: 'PE', minutes: 120 },
  { id: 'report', lane: 'eng', type: 'document', label: '對策報告（8D）', owner: 'PE', minutes: 60 },
  { id: 'approve', lane: 'mgr', label: '核准對策', owner: '廠長', minutes: 15 },
  { id: 'apply', lane: 'line', label: '導入對策、教育訓練', owner: '組長', minutes: 45 },
  { id: 'verify', lane: 'qa', type: 'decision', label: '效果確認', owner: 'QE', minutes: 240, description: '連續三批無同類不良才算有效' },
  { id: 'e', lane: 'qa', type: 'end', label: '結案' },
]
const swimEdges = [
  { from: 's', to: 'isolate' },
  { from: 'isolate', to: 'confirm' },
  { from: 'confirm', to: 'ship' },
  { from: 'ship', to: 'notify', label: '是' },
  { from: 'ship', to: 'rca', label: '否' },
  { from: 'notify', to: 'rca' },
  { from: 'rca', to: 'report' },
  { from: 'report', to: 'approve' },
  { from: 'approve', to: 'apply' },
  { from: 'apply', to: 'verify' },
  { from: 'verify', to: 'e', label: '有效' },
  { from: 'verify', to: 'rca', label: '無效，重新分析' },
]
const swimSelected = ref(null)
const swimSample = `<ChptSwimlane
  v-model:selected="selected"
  :lanes="[{ id: 'line', label: '產線' }, { id: 'qa', label: '品保' }, …]"
  :nodes="[
    { id: 's', lane: 'line', type: 'start', label: '發現不良' },
    { id: 'confirm', lane: 'qa', label: '確認不良現象', owner: 'QE', minutes: 20 },
    { id: 'ship', lane: 'qa', type: 'decision', label: '影響出貨？' },
    { id: 'report', lane: 'eng', type: 'document', label: '對策報告（8D）', minutes: 60 },
    …
  ]"
  :edges="[
    { from: 's', to: 'confirm' },
    { from: 'ship', to: 'notify', label: '是' },
    { from: 'verify', to: 'rca', label: '無效' },   // 回頭的連線自動以虛線繞回
  ]"
  @select="(node) => openStep(node)"
/>`
const swimProps = [
  { name: 'lanes', type: 'SwimLane[]', def: '—', desc: '泳道（部門 / 角色），由上到下' },
  { name: 'nodes', type: 'SwimNode[]', def: '—', desc: '節點；lane 不存在的會略過' },
  { name: 'edges', type: 'SwimEdge[]', def: '[]', desc: '連線（from → to，可加 label）；回頭的連線自動判斷並以虛線繞回' },
  { name: 'v-model:selected', type: 'string | null', def: 'undefined', desc: '選取的節點；不綁時元件自己記' },
  { name: 'v-model:highlightLongest', type: 'boolean', def: 'undefined', desc: '標示最長路徑；不綁時由上方按鈕切換' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'exportable', type: 'boolean', def: 'true', desc: '顯示匯出 PNG 按鈕' },
  { name: 'exportName', type: 'string', def: "'swimlane'", desc: '匯出檔名（不含副檔名）' },
]
const swimDataRows = [
  { name: 'SwimLane', type: '{ id, label }', def: '—', desc: '' },
  { name: 'SwimNode', type: "{ id, lane, label, type?: 'start' | 'step' | 'decision' | 'document' | 'end', owner?, minutes?, col?, description? }", def: '—', desc: 'col 是最小欄位（對齊或留空用）；description 在選取時顯示' },
  { name: 'SwimEdge', type: '{ from, to, label? }', def: '—', desc: '判斷的分支用 label 寫「是 / 否」' },
  { name: 'layoutSwimlane(lanes, nodes, edges)', type: '→ SwimLayout', def: '—', desc: '每個節點的欄與泳道、哪些連線是回頭的' },
  { name: 'swimTotals(lanes, nodes)', type: '→ { total, byLane }', def: '—', desc: '總作業時間與各泳道時間（分鐘）' },
  { name: 'swimLongestPath(layout)', type: '→ { minutes, path }', def: '—', desc: '不含回頭連線、作業時間加總最大的路徑' },
]
const swimEvents = [
  { name: 'update:selected', params: '(id)', desc: '選取節點' },
  { name: 'update:highlightLongest', params: '(value)', desc: '切換最長路徑標示' },
  { name: 'select', params: '(node)', desc: '點選或按 Enter 選取節點' },
]
const swimMethods = [
  { name: 'exportPng()', type: '() => Promise<Blob | null>', desc: '整張圖輸出 PNG（不受捲動影響）' },
  { name: 'layout()', type: '() => SwimLayout', desc: '目前的版面' },
  { name: 'longestPath()', type: '() => { minutes, path }', desc: '最長路徑' },
  { name: 'focusNode(id)', type: '(string) => void', desc: '把鍵盤焦點移到節點' },
]

// ---- ChptAlarmCenter ----
const alarms = ref([
  { id: 'a1', title: '吸嘴 N3 真空異常', severity: 'critical', code: 'E-1023', source: 'SMT-02 貼片機', group: 'SMT 一線', raisedAt: minutesAgo(25), count: 3, detail: '真空值低於 -60 kPa 持續 5 秒。\n建議：檢查吸嘴是否堵塞、真空管是否脫落。' },
  { id: 'a2', title: '回焊爐第 6 區溫度偏高', severity: 'major', code: 'T-0602', source: 'SMT-08 回焊爐', group: 'SMT 二線', raisedAt: minutesAgo(9), cleared: true, clearedAt: minutesAgo(4), detail: '實測 252 °C，上限 250 °C（已回到規格內，仍需確認）。' },
  { id: 'a3', title: '飛達 F12 即將缺料', severity: 'minor', code: 'M-0112', source: 'SMT-07 貼片機', group: 'SMT 二線', raisedAt: minutesAgo(6) },
  { id: 'a4', title: 'AOI-02 通訊中斷', severity: 'major', code: 'N-0001', source: 'AOI-02', group: '檢測', raisedAt: minutesAgo(8), acked: true, ackedBy: '陳技術員', ackedAt: minutesAgo(5) },
  { id: 'a5', title: '週保養到期', severity: 'info', code: 'PM-W', source: 'SMT-06 貼片機', group: 'SMT 二線', raisedAt: minutesAgo(95), acked: true, ackedBy: '李組長', ackedAt: minutesAgo(90) },
  { id: 'a6', title: '誤判率超過 3%', severity: 'minor', code: 'Q-0310', source: 'AOI-01', group: '檢測', raisedAt: minutesAgo(40), shelvedUntil: minutesAgo(-50) },
  { id: 'a7', title: '軌道卡板', severity: 'major', code: 'E-2001', source: 'SMT-03 貼片機', group: 'SMT 一線', raisedAt: minutesAgo(130), acked: true, ackedBy: '陳技術員', ackedAt: minutesAgo(128), cleared: true, clearedAt: minutesAgo(120) },
])
const alarmLive = ref(false)
const alarmSound = ref(false)
const NEW_ALARMS = [
  { title: '飛達卡料', severity: 'major', code: 'E-1101', source: 'SMT-01 印刷機', group: 'SMT 一線' },
  { title: '錫膏黏度超出規格', severity: 'minor', code: 'Q-0021', source: 'SMT-05 印刷機', group: 'SMT 二線' },
  { title: '緊急停止按鈕被按下', severity: 'critical', code: 'S-0000', source: 'SMT-04 回焊爐', group: 'SMT 一線' },
  { title: 'ICT 治具計數到期', severity: 'info', code: 'PM-F', source: 'ICT-01', group: '檢測' },
]
let alarmTimer = null
let alarmTick = 0
watch(alarmLive, (on) => {
  clearInterval(alarmTimer)
  if (!on) return
  alarmTimer = setInterval(() => {
    // 固定輪替：新增一筆警報，並讓最舊的一筆未恢復警報恢復
    alarmTick++
    const base = NEW_ALARMS[alarmTick % NEW_ALARMS.length]
    const open = alarms.value.find((a) => !a.cleared)
    alarms.value = [
      { ...base, id: `live-${alarmTick}`, raisedAt: Date.now() },
      ...alarms.value.map((a) => (alarmTick % 2 === 0 && a === open ? { ...a, cleared: true, clearedAt: Date.now() } : a)),
    ]
  }, 5000)
})
onBeforeUnmount(() => clearInterval(alarmTimer))
const alarmSample = `<ChptAlarmCenter v-model="alarms" :operator="user.name" sound @ack="(ids) => api.ack(ids)" @escalate="notifyManager" />

// alarms：
//   { id: 'a1', title: '吸嘴 N3 真空異常', severity: 'critical', code: 'E-1023', source: 'SMT-02 貼片機',
//     raisedAt: '2026-11-23T08:15:00', count: 3, detail: '建議：檢查吸嘴是否堵塞' }
// 設備回報恢復時：把該筆設成 cleared: true（確認過的就結束，沒確認的仍要人確認）`
const alarmProps = [
  { name: 'v-model', type: 'AlarmItem[]', def: '—', desc: '警報清單；確認、暫停、升級會直接改這份清單' },
  { name: 'operator', type: 'string', def: "''", desc: '目前操作的人（確認時記在 ackedBy）' },
  { name: 'shelveOptions', type: 'number[]', def: '[15, 60, 240]', desc: '暫停的選項（分鐘）；S 鍵用第一個' },
  { name: 'sound', type: 'boolean', def: 'false', desc: '有未確認的嚴重 / 重要警報時定時響（瀏覽器要使用者先互動過才會出聲）' },
  { name: 'soundInterval', type: 'number', def: '10000', desc: '響的間隔（毫秒）' },
  { name: 'maxHeight', type: 'number', def: '0', desc: '清單最大高度（px），超過時捲動；0 為不限' },
  { name: 'searchable', type: 'boolean', def: 'true', desc: '顯示搜尋框（比對訊息、代碼、來源）' },
  { name: 'defaultView', type: "'open' | 'unacked' | 'shelved' | 'all'", def: "'open'", desc: '預設顯示；open = 未結束且未暫停' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只顯示，不能操作' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '計算時間用的現在時間；不給時每 15 秒更新' },
  { name: 'label', type: 'string', def: '語系', desc: '清單名稱（螢幕閱讀器）' },
]
const alarmItemRows = [
  { name: 'id / title', type: 'string', def: '—', desc: '識別碼、警報訊息' },
  { name: 'severity', type: "'critical' | 'major' | 'minor' | 'info'", def: '—', desc: '嚴重度' },
  { name: 'raisedAt', type: 'string | number | Date', def: '—', desc: '發生時間' },
  { name: 'code / source / group', type: 'string', def: '—', desc: '警報代碼、來源（機台）、分組（產線）' },
  { name: 'detail', type: 'string', def: '—', desc: '說明、建議處置（展開時顯示）' },
  { name: 'count', type: 'number', def: '1', desc: '重複發生次數（大於 1 時顯示 ×n）' },
  { name: 'acked / ackedBy / ackedAt', type: 'boolean / string / 時間', def: '—', desc: '確認狀態' },
  { name: 'cleared / clearedAt', type: 'boolean / 時間', def: '—', desc: '條件已恢復（設備回報正常）' },
  { name: 'shelvedUntil', type: '時間 | null', def: '—', desc: '暫停提醒到這個時間' },
  { name: 'escalated', type: 'number', def: '0', desc: '已升級次數' },
]
const alarmEvents = [
  { name: 'update:modelValue', params: '(alarms: AlarmItem[])', desc: '清單更新（v-model）' },
  { name: 'ack', params: '(ids: string[])', desc: '確認了哪些警報（送給後端）' },
  { name: 'shelve', params: '(ids: string[], minutes: number)', desc: '暫停' },
  { name: 'unshelve', params: '(ids: string[])', desc: '恢復提醒' },
  { name: 'escalate', params: '(ids: string[])', desc: '升級' },
]
const alarmSlots = [{ name: 'detail', params: '{ alarm }', desc: '展開時的自訂內容（例如趨勢圖、處置 SOP 連結）' }]
const alarmMethods = [{ name: 'ack(ids?)', type: '(ids?: string[]) => void', desc: '確認指定的警報；不給時確認畫面上所有未確認的' }]

// ---- DashboardGrid ----
const defaultDashboard = () => [
  { id: 'oee', title: 'OEE', x: 0, y: 0, w: 3, h: 2 },
  { id: 'output', title: '產量', x: 3, y: 0, w: 3, h: 2 },
  { id: 'yield', title: '良率', x: 6, y: 0, w: 3, h: 2 },
  { id: 'shift', title: '值班', x: 9, y: 0, w: 3, h: 2, static: true },
  { id: 'alarm', title: '今日異常', x: 0, y: 2, w: 9, h: 2 },
]
const dashEditable = ref(true)
const dashLayout = ref(defaultDashboard())
const dashRef = ref(null)
function resetDashboard() {
  dashLayout.value = defaultDashboard()
  dashRef.value?.clearSaved()
}
const dashboardSample = `<ChptDashboardGrid v-model="layout" :cols="12" :row-height="64" editable persist-key="line-a">
  <!-- 每個區塊的內容：插槽名稱 = 區塊 id（或用 default 插槽的 { item } 自己判斷） -->
  <template #oee><OeeGauge /></template>
  <template #output><OutputChart /></template>
</ChptDashboardGrid>

const layout = ref([
  { id: 'oee', title: 'OEE', x: 0, y: 0, w: 3, h: 2 },
  { id: 'output', title: '產量', x: 3, y: 0, w: 6, h: 2, minW: 3 },
  { id: 'shift', title: '值班', x: 9, y: 0, w: 3, h: 2, static: true }, // 固定不動
])`
const mdMode = ref('auto')
const mdModeOptions = [
  { label: '自動', value: 'auto' },
  { label: '並排', value: 'split' },
  { label: '兩頁', value: 'stack' },
]
const MD_STATUS = {
  running: { text: '生產中', tone: 'bg-success-subtle text-success-on-subtle' },
  abnormal: { text: '異常', tone: 'bg-danger-subtle text-danger-on-subtle' },
  waiting: { text: '待料', tone: 'bg-warning-subtle text-warning-on-subtle' },
  done: { text: '已完工', tone: 'bg-info-subtle text-info-on-subtle' },
}
const mdOrders = [
  { no: 'WO-2412-0031', product: '主機板 A', line: 'SMT-1', status: 'running', qty: 1200, done: 860, due: '12/18' },
  { no: 'WO-2412-0032', product: '電源板 B', line: 'SMT-1', status: 'abnormal', qty: 800, done: 120, due: '12/19' },
  { no: 'WO-2412-0033', product: '控制板 C', line: 'SMT-2', status: 'waiting', qty: 500, done: 0, due: '12/20' },
  { no: 'WO-2412-0034', product: '顯示板 D', line: 'SMT-2', status: 'done', qty: 300, done: 300, due: '12/12' },
  { no: 'WO-2412-0035', product: '感測板 E', line: 'DIP-1', status: 'running', qty: 2000, done: 1540, due: '12/22' },
  { no: 'WO-2412-0036', product: '通訊板 F', line: 'DIP-1', status: 'running', qty: 650, done: 210, due: '12/23' },
  { no: 'WO-2412-0037', product: '主機板 A', line: 'SMT-3', status: 'waiting', qty: 1200, done: 0, due: '12/24' },
  { no: 'WO-2412-0038', product: '電源板 B', line: 'SMT-3', status: 'running', qty: 900, done: 450, due: '12/26' },
]
const mdSelected = ref('WO-2412-0032')
const masterDetailSample = `<ChptMasterDetail v-model="selectedNo" :items="orders" item-key="no" class="h-[32rem]">
  <template #item="{ item, selected }">
    <strong>{{ item.no }}</strong> · {{ item.product }}
  </template>
  <template #detail="{ item }">
    <OrderDetail :order="item" />
  </template>
</ChptMasterDetail>

// 明細要有網址：/orders?no=WO-2412-0031
const selectedNo = useUrlParam('no', urlField.nullableString())`
const masterDetailProps = [
  { name: 'items', type: 'T[]', def: '[]', desc: '清單資料' },
  { name: 'itemKey', type: 'string | (item) => string | number', def: "'id'", desc: '每一筆的唯一識別' },
  { name: 'modelValue', type: 'string | number | null', def: 'null', desc: '選取的那一筆的 key（v-model）' },
  { name: 'mode', type: "'auto' | 'split' | 'stack'", def: "'auto'", desc: 'auto 依容器寬度切換；split 固定並排；stack 固定兩頁' },
  { name: 'breakpoint', type: 'number', def: '768', desc: '容器寬度達到多少（px）才並排' },
  { name: 'listWidth', type: 'string', def: "'20rem'", desc: '並排時清單的寬度' },
  { name: 'autoSelect', type: 'boolean', def: 'false', desc: '並排、還沒選時自動選第一筆' },
  { name: 'listLabel / detailLabel', type: 'string', def: "'清單' / '明細'", desc: '清單與明細區塊的無障礙名稱' },
  { name: 'backText', type: 'string', def: "'返回清單'", desc: '兩頁模式返回鈕的文字' },
  { name: 'emptyText / listEmptyText', type: 'string', def: '—', desc: '還沒選、沒有資料時的提示' },
]
const masterDetailEvents = [
  { name: 'update:modelValue', params: '(key)', desc: '選取改變' },
  { name: 'select', params: '(item)', desc: '使用者選了一筆（點擊、鍵盤）' },
  { name: 'back', params: '()', desc: '兩頁模式按「返回清單」或 Esc' },
]
const masterDetailSlots = [
  { name: 'item', params: '{ item, index, selected }', desc: '清單每一列的內容' },
  { name: 'detail', params: '{ item, index, back, split }', desc: '明細內容' },
  { name: 'list-header', params: '{ count }', desc: '清單上方（搜尋框、篩選）' },
  { name: 'empty / list-empty', params: '—', desc: '還沒選、沒有資料時' },
]
const masterDetailMethods = [
  { name: 'back', params: '()', desc: '兩頁模式回到清單' },
  { name: 'focusList / focusDetail', params: '()', desc: '把焦點放到清單（目前那一筆）或明細' },
]

const dashboardProps = [
  { name: 'modelValue', type: 'DashboardItem[]', def: '—', desc: '版面（v-model）；拖曳、調整大小、鍵盤操作後送出新的陣列。拖到一半換成新的版面也可以：放下時照現在的算，拿著的那一塊不見了就取消' },
  { name: 'cols / rowHeight / gap', type: 'number', def: '12 / 72 / 12', desc: '欄數；一列的高度與區塊間距（px）' },
  { name: 'editable', type: 'boolean', def: 'false', desc: '可以拖曳移動、調整大小' },
  { name: 'compact', type: "'vertical' | 'none'", def: "'vertical'", desc: '往上靠攏，或保留空位' },
  { name: 'stackBelow', type: 'number', def: '640', desc: '容器寬度小於這個值（px）時改成一欄由上到下排列、不能編輯；0 為不切換' },
  { name: 'persistKey', type: 'string', def: '—', desc: '把版面記在 localStorage（chpt-dashboard:{persistKey}），掛載時套用' },
  { name: 'ariaLabel', type: 'string', def: '語系（繁中「儀表板」）', desc: '區域名稱' },
]
const dashboardItemRows = [
  { name: 'id / title', type: 'string', def: '—', desc: '唯一鍵（也是內容插槽的名稱）；標題列文字' },
  { name: 'x / y / w / h', type: 'number', def: '—', desc: '位置與大小（以格為單位）' },
  { name: 'minW / maxW / minH / maxH', type: 'number', def: '—', desc: '調整大小的限制' },
  { name: 'static', type: 'boolean', def: 'false', desc: '固定不動：不能拖、不會被推開' },
]
const dashboardEvents = [
  { name: 'update:modelValue', params: '(layout: DashboardItem[])', desc: '版面改變' },
  { name: 'layout-change', params: '(layout: DashboardItem[])', desc: '拖曳、調整大小或鍵盤操作結束且版面有變（適合在這裡存到後端）' },
]
const dashboardSlots = [
  { name: '{id}', params: '{ item }', desc: '該區塊的內容（插槽名稱 = 區塊 id）' },
  { name: 'default', params: '{ item }', desc: '沒有專屬插槽的區塊用這個' },
  { name: 'actions', params: '{ item }', desc: '標題列右側（例如更多選單、重新整理鈕）' },
]
const dashboardMethods = [
  { name: 'layout()', type: '() => DashboardItem[]', desc: '目前（整理過的）版面' },
  { name: 'clearSaved()', type: '() => void', desc: '清掉 persistKey 記住的版面' },
]

const currentStep = ref(0)
const steps = ref([
  { title: '填寫資料', status: 'done' },
  { title: '確認資訊', status: 'process' },
  { title: '完成', status: 'pending' },
])

function stepNext() {
  if (currentStep.value >= steps.value.length - 1) return
  currentStep.value++
  updateSteps()
}
function stepBack() {
  if (currentStep.value <= 0) return
  currentStep.value--
  updateSteps()
}
function updateSteps() {
  steps.value = steps.value.map((s, i) => ({
    ...s,
    status: i < currentStep.value ? 'done' : i === currentStep.value ? 'process' : 'pending',
  }))
}

const crumbs = [
  { label: '首頁' },
  { label: '報表' },
  { label: '良率分析' },
]

const collapses = [
  { title: '為什麼需要此功能？', content: '提升資料操作的效率與一致性，並提供良好的使用者體驗。' },
  { title: '如何開始？', content: '透過 imports 統一引出組件後即可在畫面上使用。' },
  { title: '注意事項', content: '部分元件需搭配正確的 data 型別，請參考各元件之 Props 定義。' },
]
const openPanels = ref([0])

function onCardClick() {
  toast.info('卡片被點擊')
}

// ---- 程式碼範例（字串，避免模板解析） ----
const cardSample = `<ChptCard title="標題" icon="inbox" hoverable @click="onClick">
  <p>內容</p>
  <template #extra>
    <ChptTag label="啟用" color="success" />
  </template>
  <template #footer>
    <p>底部</p>
  </template>
</ChptCard>`

const collapseSample = `<ChptCollapse
  v-model="openPanels"
  :items="[{ title: '面板一', content: '內容...' }]"
  :multiple="true"
/>`

const breadcrumbSample = `<ChptBreadcrumb
  :items="[{ label: '首頁' }, { label: '報表' }, { label: '良率分析' }]"
  @select="handleSelect"
/>`

const stepsSample = `<ChptSteps :steps="[
  { title: '填寫資料', status: 'done' },
  { title: '確認資訊', status: 'process' },
  { title: '完成', status: 'pending' }
]" />`

const dividerSample = `<ChptDivider text="或" />
<ChptDivider direction="vertical" class="h-10" />`

// ---- API 資料（與元件 props/emits 對齊） ----
const cardProps = [
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'icon', type: 'string', def: "''", desc: '前置 Material Symbols 圖示名' },
  { name: 'padding', type: "'none'|'sm'|'md'|'lg'", def: "'sm'", desc: '內容內邊距' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '是否全寬' },
  { name: 'hoverable', type: 'boolean', def: 'false', desc: '滑入 hover 效果' },
]
const cardEvents = [{ name: 'click', params: '(event: MouseEvent)', desc: '點擊卡片時' }]
const cardSlots = [
  { name: 'header', params: '—', desc: '整列標題（含 title+icon+extra）' },
  { name: 'extra', params: '—', desc: '標題列右側內容（如標籤／按鈕）' },
  { name: 'default', params: '—', desc: '主要內容' },
  { name: 'footer', params: '—', desc: '底部列（自動加分隔邊框）' },
]

const collapseProps = [
  { name: 'items', type: 'CollapseItem[]', def: '[]', desc: '面板定義：{ title, content? }' },
  { name: 'modelValue', type: 'number[]', def: '[]', desc: '展開的 index 陣列（v-model）' },
  { name: 'multiple', type: 'boolean', def: 'false', desc: '是否可同時展開多個' },
]
const collapseEvents = [{ name: 'update:modelValue', params: '(value: number[])', desc: '展開狀態變更' }]

const breadcrumbProps = [
  { name: 'items', type: 'BreadcrumbItem[]', def: '[]', desc: '項目：{ label, to? }' },
  { name: 'separator', type: 'string', def: "'chevron_right'", desc: '分隔符 Material Symbols 圖示名' },
]
const breadcrumbEvents = [{ name: 'select', params: '(item)', desc: '點擊非路由項目時' }]
const breadcrumbSlots = [
  { name: 'item-<index>', params: '{ item }', desc: '自訂第 index 個項目的內容' },
]

const headerSticky = ref(true)
const headerCrumbs = [{ label: '生產管理' }, { label: '工單' }, { label: 'WO-2412-0031' }]
const headerActions = [
  { key: 'edit', label: '編輯', icon: 'edit' },
  { key: 'print', label: '列印', icon: 'print' },
  { key: 'pause', label: '暫停', icon: 'pause' },
  { key: 'close', label: '結案', icon: 'task_alt', primary: true },
]
function onHeaderBack(e) {
  // 文件頁裡不要真的回上一頁
  e.preventDefault()
  toast.info('按了返回')
}
const pageHeaderSample = `<ChptPageHeader
  :title="order.no"
  :subtitle="\`計畫 \${order.qty} pcs · 交期 \${order.due}\`"
  :breadcrumb="[{ label: '工單', to: '/work-orders' }, { label: order.no }]"
  back
  :actions="[
    { key: 'edit', label: '編輯', icon: 'edit' },
    { key: 'close', label: '結案', icon: 'task_alt', primary: true },
  ]"
  sticky
  document-title="%s｜MES"
  focus-title
  @action="onAction"
>
  <template #extra><ChptTag color="success">生產中</ChptTag></template>
  <!-- 預設插槽：放頁籤、篩選列 -->
  <ChptTabs v-model="tab" :tabs="tabs" />
</ChptPageHeader>`
const pageHeaderProps = [
  { name: 'title', type: 'string', def: '—', desc: '標題（必填）' },
  { name: 'subtitle', type: 'string', def: "''", desc: '副標題；精簡模式時收起' },
  { name: 'level', type: '1 | 2 | 3', def: '1', desc: '標題層級（h1 / h2 / h3）' },
  { name: 'breadcrumb', type: '{ label, to? }[]', def: '[]', desc: '麵包屑；精簡模式時收起' },
  { name: 'back', type: 'boolean | string | RouteLocation', def: 'false', desc: 'true 回上一頁；給路徑就前往（沒有 router 時是一般連結）' },
  { name: 'backLabel', type: 'string', def: "'返回'", desc: '返回鈕的無障礙名稱' },
  { name: 'actions', type: 'ToolbarItem[]', def: '[]', desc: '右側操作（同 ChptToolbar 的 items），放不下收進「更多」' },
  { name: 'actionsLabel', type: 'string', def: "'頁面操作'", desc: '操作列的無障礙名稱' },
  { name: 'sticky', type: 'boolean', def: 'false', desc: '黏在頂端；黏住後縮小（收起麵包屑與副標題）' },
  { name: 'documentTitle', type: 'string', def: "''", desc: "瀏覽器分頁標題，%s 換成 title（例如 '%s｜MES'）；卸載時還原" },
  { name: 'focusTitle', type: 'boolean', def: 'false', desc: '掛載時把焦點放到標題' },
  { name: 'padded', type: 'boolean', def: 'true', desc: '左右內距' },
]
const pageHeaderEvents = [
  { name: 'back', params: '(event: MouseEvent)', desc: '按返回；呼叫 event.preventDefault() 就不會自動導覽' },
  { name: 'action', params: '(item: ToolbarItem)', desc: '按了操作按鈕' },
]
const pageHeaderSlots = [
  { name: 'title', params: '—', desc: '自訂標題內容' },
  { name: 'extra', params: '{ compact }', desc: '標題旁邊（狀態標籤等）' },
  { name: 'subtitle', params: '—', desc: '自訂副標題' },
  { name: 'actions', params: '{ compact }', desc: '取代預設的工具列' },
  { name: 'default', params: '{ compact }', desc: '標題列下方（頁籤、篩選列）' },
]
const pageHeaderMethods = [{ name: 'focus', params: '()', desc: '把焦點放到標題（例如切換頁籤後）' }]

const stepsProps = [
  { name: 'steps', type: 'StepItem[]', def: '[]', desc: '步驟：{ title, status? }' },
  { name: 'showLabel', type: 'boolean', def: 'true', desc: '是否顯示步驟文字' },
]

const dividerProps = [
  { name: 'direction', type: "'horizontal'|'vertical'", def: "'horizontal'", desc: '方向' },
  { name: 'text', type: 'string', def: "''", desc: '水平分隔線中間文字' },
  { name: 'color', type: 'string', def: "'neutral-200'", desc: '線條色名（不加 border- 前綴）' },
]
const dividerSlots = [{ name: 'default', params: '—', desc: '中間內容（取代 text）' }]
</script>
