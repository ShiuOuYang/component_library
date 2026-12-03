<template>
  <div class="flex h-screen bg-surface-secondary">
    <!--
      跳到主要內容（WCAG 2.4.1）：鍵盤使用者不必每頁都 Tab 過四十幾個側欄連結。
      內容區是自己捲動的 <main>，焦點要進到裡面方向鍵才捲得動 —— 所以 main 設 tabindex="-1" 當跳轉目標。
    -->
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-toast focus:rounded-md focus:bg-surface-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-accent focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-stroke-focus"
      @click.prevent="focusMain"
    >跳到主要內容</a>
    <!-- 手機 / 平板直式：側欄是抽屜，打開時後面加遮罩（點了關閉） -->
    <div
      v-if="isNarrow && drawerOpen"
      class="fixed inset-0 z-backdrop bg-black/40"
      aria-hidden="true"
      @click="closeDrawer()"
    ></div>

    <!-- 左側導覽列 (Sidebar)
         寬螢幕：固定在左側，可收合成圖示列。
         窄螢幕（< 1024px）：原本也固定佔 288px，手機上內容區只剩一百多 px、每個區塊被擠到約 66px 寬；
         改成從左側滑出的抽屜，關閉時用 inert 移出 Tab 順序與無障礙樹。 -->
    <aside
      id="docs-sidebar"
      ref="sidebarRef"
      class="bg-surface-primary border-r border-stroke-light flex flex-col flex-shrink-0"
      :class="isNarrow
        ? ['fixed inset-y-0 left-0 z-modal w-72 max-w-[85vw] shadow-xl transition-transform duration-200', drawerOpen ? 'translate-x-0' : '-translate-x-full']
        : ['transition-all duration-300', collapsed ? 'w-16' : 'w-72']"
      :inert="isNarrow && !drawerOpen ? true : undefined"
      :aria-label="isNarrow ? '文件導覽' : undefined"
      @keydown.esc="isNarrow && closeDrawer(true)"
    >
      <div class="sticky top-0 bg-surface-primary z-10 border-b border-stroke-light">
        <!-- 展開狀態的標題 -->
        <div v-if="!collapsed" class="p-6 flex items-center justify-between">
          <router-link to="/docs" class="flex items-center space-x-3 group">
            <div class="w-10 h-10 bg-gradient-to-br from-primary-500 to-secondary-500 rounded-lg flex items-center justify-center shadow-sm shrink-0">
              <span class="text-white text-xl">🧩</span>
            </div>
            <div>
              <h1 class="text-lg font-bold text-content-primary leading-tight group-hover:text-accent transition-colors">
                組件庫文檔
              </h1>
              <p class="text-xs text-content-tertiary">Vue 3 企業級組件</p>
            </div>
          </router-link>
          <button v-if="isNarrow" type="button"
            @click="closeDrawer(true)"
            class="p-2 text-content-tertiary hover:text-content-primary hover:bg-surface-tertiary rounded-lg transition-colors"
            aria-label="關閉導覽"
          >
            <ChptIcon :size="20" color="current">close</ChptIcon>
          </button>
          <button v-else type="button"
            @click="toggleSidebar"
            class="p-2 text-content-tertiary hover:text-content-primary hover:bg-surface-tertiary rounded-lg transition-colors"
            title="收合側邊欄"
            aria-label="收合側邊欄"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 19l-7-7 7-7m8 14l-7-7 7-7"/>
            </svg>
          </button>
        </div>

        <!-- 指令面板入口：Ctrl / ⌘ + K 也能開 -->
        <div v-if="!collapsed" class="px-4 pb-3">
          <button
            type="button"
            class="flex w-full items-center gap-2 rounded-lg border border-stroke-default bg-surface-secondary px-3 py-1.5 text-sm text-content-tertiary hover:border-stroke-medium hover:text-content-secondary"
            @click="openPalette"
          >
            <ChptIcon :size="18" color="current">search</ChptIcon>
            <span class="flex-1 text-left">搜尋文件…</span>
            <kbd class="rounded border border-stroke-default px-1.5 text-[11px]">{{ paletteHotkey }}</kbd>
          </button>
        </div>

        <!-- 收合狀態的 Logo -->
        <div v-else class="py-3 flex items-center justify-center">
          <router-link to="/docs" class="w-10 h-10 bg-gradient-to-br from-primary-500 to-secondary-500 rounded-lg flex items-center justify-center group">
            <span class="text-white text-xl">🧩</span>
          </router-link>
        </div>
      </div>

      <!-- 導覽列表 (展開狀態) -->
      <nav v-if="!collapsed" class="flex-1 overflow-y-auto p-4 space-y-1">
        <!-- 首頁 -->
        <router-link to="/docs" class="nav-item" :class="{ 'nav-item-active': isActiveRoute('/docs', true) }">
          <span class="nav-icon">🏠</span>
          <span class="nav-text">首頁</span>
        </router-link>

        <!-- 各分類導覽項目（資料驅動） -->
        <template v-for="section in navSections" :key="section.title">
          <div class="mt-6 mb-2 flex items-center gap-2">
            <!-- 側欄分組名稱：原本是 h3（頁面還沒有 h2 就出現 h3，標題層級錯亂）且用 disabled 色（對比 2.52） -->
            <p class="px-3 text-xs font-semibold text-content-tertiary uppercase tracking-wider">{{ section.title }}</p>
            <div class="flex-1 h-px bg-surface-tertiary"></div>
          </div>

          <!-- 一般連結 -->
          <router-link
            v-for="item in plainItems(section.items)"
            :key="item.to"
            :to="item.to"
            class="nav-item"
            :class="{ 'nav-item-active': isActiveRoute(item.to) }"
          >
            <span class="nav-icon">{{ item.icon }}</span>
            <span class="nav-text">{{ item.label }}</span>
          </router-link>

          <!-- 可展開群組（有子元件錨點） -->
          <div v-for="item in groupItems(section.items)" :key="item.to" class="mb-1">
            <div class="flex items-center">
              <router-link
                :to="item.to"
                class="nav-item flex-1 min-w-0"
                :class="{ 'nav-item-active': isActiveRoute(item.to) }"
              >
                <span class="nav-icon">{{ item.icon }}</span>
                <span class="nav-text">{{ item.label }}</span>
              </router-link>
              <button
                type="button"
                class="flex items-center justify-center w-6 h-6 mr-1 rounded-md text-content-tertiary hover:text-accent-on-subtle hover:bg-accent-subtle transition-all duration-200"
                :title="expanded[item.to] ? '收合' : '展開元件'"
                @click="toggleGroup(item.to)"
              >
                <svg
                  class="w-4 h-4 transition-transform duration-200"
                  :class="expanded[item.to] ? 'rotate-90' : ''"
                  fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/>
                </svg>
              </button>
            </div>

            <div v-if="expanded[item.to]" class="ml-5 pl-2 border-l border-stroke-light space-y-0.5 mt-0.5">
              <button
                v-for="a in item.anchors"
                :key="a.id"
                type="button"
                class="block w-full text-left px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
                :class="activeAnchor === a.id
                  ? 'bg-accent-subtle text-accent-on-subtle'
                  : 'text-content-tertiary hover:bg-surface-tertiary hover:text-content-primary'"
                @click="jump(item, a.id)"
              >
                {{ a.label }}
              </button>
            </div>
          </div>
        </template>
      </nav>

      <!-- 收合狀態的快捷圖標列表 -->
      <nav v-if="collapsed" class="flex-1 overflow-y-auto px-2 py-3 space-y-2 flex flex-col items-center">
        <button type="button"
          @click="toggleSidebar"
          class="p-2 text-content-tertiary hover:text-accent-on-subtle hover:bg-accent-subtle rounded-lg transition-colors"
          title="展開側邊欄"
        >
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 5l7 7-7 7M5 5l7 7-7 7"/>
          </svg>
        </button>
        <div class="w-8 h-px bg-surface-muted"></div>
        <router-link
          v-for="shortcut in collapsedShortcuts"
          :key="shortcut.to"
          :to="shortcut.to"
          class="p-2 hover:bg-accent-subtle hover:text-accent-on-subtle rounded-lg transition-colors"
          :class="{ 'bg-accent-subtle text-accent-on-subtle': isActiveRoute(shortcut.to) }"
          :title="shortcut.title"
        >
          <span class="text-xl">{{ shortcut.icon }}</span>
        </router-link>
      </nav>

      <!-- 底部版本資訊 -->
      <div v-if="!collapsed" class="mt-auto border-t border-stroke-light bg-surface-primary">
        <div class="px-6 py-4">
          <div class="flex items-center gap-2 mb-3">
            <span class="w-2 h-2 rounded-full bg-success-500"></span>
            <span class="text-xs font-medium text-content-secondary">文件系統</span>
          </div>
          <div class="text-xs text-content-tertiary space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-content-tertiary">版本</span>
              <span class="font-mono font-semibold text-content-primary">{{ docsVersion }}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-content-tertiary">更新日期</span>
              <span class="font-mono text-content-secondary">{{ docsUpdated }}</span>
            </div>
          </div>
        </div>
      </div>
    </aside>

    <!-- 全域 Toast：整個文件站掛載一次（各頁的示範與事件回饋都用 useToast()） -->
    <ChptToast />
    <ChptCommandPalette v-model="paletteOpen" :commands="paletteCommands" recent-key="docs" placeholder="搜尋元件、頁面或動作…" />

    <!-- 右側內容區域 (Main Content) -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- 窄螢幕的頂端列：開啟導覽、站名、搜尋 -->
      <header v-if="isNarrow" class="flex flex-shrink-0 items-center gap-2 border-b border-stroke-light bg-surface-primary px-2 py-2">
        <button
          ref="menuButtonRef"
          type="button"
          class="rounded-lg p-2 text-content-secondary hover:bg-surface-tertiary hover:text-content-primary"
          aria-label="開啟導覽"
          aria-controls="docs-sidebar"
          :aria-expanded="drawerOpen"
          @click="openDrawer"
        >
          <ChptIcon :size="22" color="current">menu</ChptIcon>
        </button>
        <router-link to="/docs" class="min-w-0 flex-1 truncate text-base font-bold text-content-primary">組件庫文檔</router-link>
        <button
          type="button"
          class="rounded-lg p-2 text-content-secondary hover:bg-surface-tertiary hover:text-content-primary"
          aria-label="搜尋文件"
          @click="openPalette"
        >
          <ChptIcon :size="22" color="current">search</ChptIcon>
        </button>
      </header>
      <main id="main-content" ref="mainRef" tabindex="-1" class="min-w-0 flex-1 overflow-y-auto focus:outline-none">
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChptCommandPalette, ChptIcon, ChptToast, formatHotkey, useDarkMode } from '@/components/library';

// 版本與更新日期在建置時帶入（vite.config.js 的 define）；版本號還沒啟用（0.0.0）時顯示「未發布」
const docsVersion = __DOCS_VERSION__ === '0.0.0' ? '未發布' : `v${__DOCS_VERSION__}`;
const docsUpdated = __DOCS_UPDATED__;

const mainRef = useTemplateRef('mainRef');
/** 跳到主要內容：焦點移進 main（之後方向鍵 / PageDown 可以捲動內容區） */
function focusMain() {
  mainRef.value?.focus();
}

const route = useRoute();
const router = useRouter();

const isSidebarCollapsed = ref(false);

/** 窄螢幕（< 1024px，與 Tailwind 的 lg 相同）：側欄改成抽屜 */
const NARROW_QUERY = '(max-width: 1023.98px)';
const narrowMql = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(NARROW_QUERY) : null;
const isNarrow = ref(narrowMql?.matches ?? false);
const onNarrowChange = (e) => {
  isNarrow.value = e.matches;
  if (!e.matches) drawerOpen.value = false;
};
onMounted(() => narrowMql?.addEventListener('change', onNarrowChange));
onBeforeUnmount(() => narrowMql?.removeEventListener('change', onNarrowChange));

/** 抽屜狀態：只在窄螢幕有意義；抽屜裡永遠是展開的導覽（不顯示收合的圖示列） */
const drawerOpen = ref(false);
const collapsed = computed(() => !isNarrow.value && isSidebarCollapsed.value);
const sidebarRef = useTemplateRef('sidebarRef');
const menuButtonRef = useTemplateRef('menuButtonRef');
function openDrawer() {
  drawerOpen.value = true;
  // 焦點移進抽屜（第一個可聚焦的元素：關閉鈕），鍵盤與螢幕閱讀器使用者才知道抽屜打開了
  nextTick(() => sidebarRef.value?.querySelector('a, button')?.focus());
}
/** returnFocus：用 Esc 或關閉鈕關掉時，把焦點還給選單鈕；換頁關閉時焦點留在新頁面 */
function closeDrawer(returnFocus = false) {
  if (!drawerOpen.value) return;
  drawerOpen.value = false;
  if (returnFocus) nextTick(() => menuButtonRef.value?.focus());
}
const toggleSidebar = () => {
  if (isNarrow.value) {
    if (drawerOpen.value) closeDrawer(true);
    else openDrawer();
  } else {
    isSidebarCollapsed.value = !isSidebarCollapsed.value;
  }
};
/** 指令面板：窄螢幕時先關抽屜，面板才不會被抽屜蓋住 */
function openPalette() {
  closeDrawer();
  paletteOpen.value = true;
}

/** 記錄各群組是否展開（key = 群組頁 to） */
const expanded = ref({});

/** 目前高亮的子元件錨點 id（僅視覺用，跳轉後設值） */
const activeAnchor = ref('');

const plainItems = (items) => items.filter((i) => !i.anchors || i.anchors.length === 0);
const groupItems = (items) => items.filter((i) => i.anchors && i.anchors.length > 0);

function isActiveRoute(path, exact = false) {
  return exact ? route.path === path : route.path.startsWith(path);
}

function toggleGroup(to) {
  expanded.value = { ...expanded.value, [to]: !expanded.value[to] };
}

/** 點子元件：確保在該頁，再捲動到錨點 */
function jump(item, id) {
  activeAnchor.value = id;
  closeDrawer();
  const go = () => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  if (route.path === item.to) {
    go();
  } else {
    router.push(item.to);
    // 等路由元件掛載後再捲動
    setTimeout(go, 120);
  }
}

/**
 * 導覽分類與項目（資料驅動，對齊 @/components/library 群別）
 * anchors：該頁各元件區塊的 { label, id }；id 需與頁面 <section :id> 一致。
 */
const navSections = [
  {
    title: 'UI 組件',
    items: [
      {
        to: '/docs/components/form-atoms', icon: '🧩', label: '基礎表單元件',
        anchors: [
          { label: 'ChptInput', id: 'chpt-input' },
          { label: 'ChptSelect', id: 'chpt-select' },
          { label: 'ChptRadio', id: 'chpt-radio' },
          { label: 'ChptSwitch', id: 'chpt-switch' },
          { label: 'ChptDatePicker', id: 'chpt-datepicker' },
          { label: 'ChptInputNumber', id: 'chpt-inputnumber' },
          { label: 'ChptNumpad', id: 'chpt-numpad' },
          { label: 'ChptSlider', id: 'chpt-slider' },
          { label: 'ChptSegmented', id: 'chpt-segmented' },
          { label: 'ChptCheckbox', id: 'chpt-checkbox' },
          { label: 'ChptTextarea', id: 'chpt-textarea' },
        ],
      },
      {
        to: '/docs/components/pickers', icon: '🎯', label: '進階選擇元件',
        anchors: [
          { label: 'ChptAutocomplete', id: 'chpt-autocomplete' },
          { label: 'ChptCascader', id: 'chpt-cascader' },
          { label: 'ChptTransfer', id: 'chpt-transfer' },
          { label: 'ChptColorPicker', id: 'chpt-colorpicker' },
          { label: 'ChptRate', id: 'chpt-rate' },
          { label: 'ChptTimePicker', id: 'chpt-timepicker' },
          { label: 'ChptTreeSelect', id: 'chpt-treeselect' },
          { label: 'ChptCalendar', id: 'chpt-calendar' },
          { label: 'ChptInputTag', id: 'chpt-inputtag' },
        ],
      },
      {
        to: '/docs/components/form', icon: '📝', label: '表單驗證與上傳',
        anchors: [
          { label: 'ChptForm', id: 'chpt-form' },
          { label: 'ChptFormList', id: 'chpt-form-list' },
          { label: 'ChptStepForm', id: 'chpt-step-form' },
          { label: 'ChptSchemaForm', id: 'chpt-schema-form' },
          { label: 'ChptRichTextEditor', id: 'chpt-rich-text' },
          { label: 'ChptSignaturePad', id: 'chpt-signature' },
          { label: 'ChptChecklist（範例）', id: 'chpt-checklist' }, { label: 'ChptMeasurementSheet（範例）', id: 'chpt-measurement-sheet' }, { label: 'ChptWorkInstruction（範例）', id: 'chpt-work-instruction' }, { label: 'ChptAqlSampling（範例）', id: 'chpt-aql-sampling' }, { label: 'Chpt8DReport（範例）', id: 'chpt-8d-report' }, { label: 'ChptNcrDisposition（範例）', id: 'chpt-ncr-disposition' }, { label: 'ChptCalibrationBoard（範例）', id: 'chpt-calibration-board' }, { label: 'ChptQueryBuilder', id: 'chpt-query-builder' }, { label: 'ChptCronInput', id: 'chpt-cron-input' },
          { label: 'ChptImageCropper', id: 'chpt-image-cropper' },
          { label: 'ChptMentionInput', id: 'chpt-mention-input' },
          { label: 'ChptMaskedInput', id: 'chpt-masked-input' },
          { label: 'ChptUpload', id: 'chpt-upload' },
        ],
      },
      {
        to: '/docs/components/scan-input', icon: '📷', label: '條碼掃描輸入',
        anchors: [
          { label: '掃描站', id: 'station' },
          { label: '全頁接收', id: 'global' },
          { label: '相機掃碼', id: 'camera' },
          { label: '常見問題', id: 'tips' },
          { label: 'API', id: 'api' },
        ],
      },
      {
        to: '/docs/components/data-filter', icon: '📊', label: '資料呈現與過濾',
        anchors: [
          { label: 'ChptTable', id: 'chpt-table' },
          { label: 'ChptFixedTable', id: 'chpt-fixedtable' },
          { label: 'ChptPagination', id: 'chpt-pagination' },
          { label: 'ChptFilter', id: 'chpt-filter' },
          { label: 'ChptFilterBar', id: 'chpt-filterbar' },
          { label: 'ChptLogViewer', id: 'chpt-log-viewer' },
        ],
      },
      {
        to: '/docs/components/data-display', icon: '🗂️', label: '資料展示元件',
        anchors: [
          { label: 'ChptStatistic', id: 'chpt-statistic' },
          { label: 'ChptDescriptions', id: 'chpt-descriptions' },
          { label: 'ChptTimeline', id: 'chpt-timeline' },
          { label: 'ChptTree', id: 'chpt-tree' },
          { label: 'ChptImage', id: 'chpt-image' },
          { label: 'ChptList', id: 'chpt-list' },
          { label: 'ChptQRCode', id: 'chpt-qrcode' },
          { label: 'ChptBarcode', id: 'chpt-barcode' },
          { label: 'ChptLotTrace（範例）', id: 'chpt-lot-trace' },
          { label: 'ChptSerialRange（範例）', id: 'chpt-serial-range' },
          { label: 'ChptDiffViewer', id: 'chpt-diff-viewer' },
          { label: 'ChptAuditTrail', id: 'chpt-audit-trail' }, { label: 'ChptRecipeEditor（範例）', id: 'chpt-recipe-editor' },
          { label: 'ChptPivotTable', id: 'chpt-pivot-table' },
          { label: 'ChptOrgChart', id: 'chpt-org-chart' },
          { label: 'ChptBomTree（範例）', id: 'chpt-bom-tree' },
          { label: 'ChptEcnCutIn（範例）', id: 'chpt-ecn-cut-in' },
          { label: 'ChptMrpGrid（範例）', id: 'chpt-mrp-grid' },
          { label: 'ChptSupplierScorecard（範例）', id: 'chpt-supplier-scorecard' },
          { label: 'ChptJsonViewer', id: 'chpt-json-viewer' },
        ],
      },
      {
        to: '/docs/components/feedback', icon: '🛎️', label: '反饋元件',
        anchors: [
          { label: 'ChptAlert', id: 'chpt-alert' },
          { label: 'ChptTag', id: 'chpt-tag' },
          { label: 'ChptBadge', id: 'chpt-badge' },
          { label: 'ChptToast', id: 'chpt-toast' },
          { label: 'useNotification', id: 'use-notification' },
          { label: 'ChptProgress', id: 'chpt-progress' },
          { label: 'ChptSpinner', id: 'chpt-spinner' },
          { label: 'ChptEmpty', id: 'chpt-empty' },
          { label: 'ChptSkeleton', id: 'chpt-skeleton' },
          { label: 'ChptResult', id: 'chpt-result' },
        ],
      },
      {
        to: '/docs/components/interactive', icon: '🖱️', label: '互動元件',
        anchors: [
          { label: 'ChptTabs', id: 'chpt-tabs' },
          { label: 'ChptToast', id: 'chpt-toast' },
          { label: 'ChptButton', id: 'chpt-button' },
          { label: 'ChptProgress', id: 'chpt-progress' },
          { label: 'ChptAlert', id: 'chpt-alert' },
          { label: 'ChptAvatar', id: 'chpt-avatar' },
          { label: 'ChptTooltip', id: 'chpt-tooltip' },
          { label: 'ChptDowntimeLogger（範例）', id: 'chpt-downtime-logger' },
          { label: 'ChptKanban', id: 'chpt-kanban' },
          { label: 'ChptDefectAnnotator（範例）', id: 'chpt-defect-annotator' },
          { label: 'ChptImageCompare', id: 'chpt-image-compare' },
          { label: 'ChptTimeScrubber', id: 'chpt-time-scrubber' },
          { label: 'ChptShiftRoster（範例）', id: 'chpt-shift-roster' },
          { label: 'ChptShiftHandover（範例）', id: 'chpt-shift-handover' },
          { label: 'ChptScheduler', id: 'chpt-scheduler' },
          { label: 'ChptFishbone', id: 'chpt-fishbone' },
          { label: 'ChptFmeaTable（範例）', id: 'chpt-fmea-table' }, { label: 'ChptControlPlan（範例）', id: 'chpt-control-plan' },
          { label: 'ChptLabelDesigner（範例）', id: 'chpt-label-designer' },
          { label: 'ChptSkillMatrix（範例）', id: 'chpt-skill-matrix' },
          { label: 'ChptValueStreamMap（範例）', id: 'chpt-value-stream-map' },
          { label: 'ChptCommentThread', id: 'chpt-comment-thread' },
          { label: 'ChptSortableList', id: 'chpt-sortable-list' },
        ],
      },
      {
        to: '/docs/components/overlay', icon: '🗔', label: '浮層元件',
        anchors: [
          { label: 'ChptModal', id: 'chpt-modal' },
          { label: 'ChptDrawer', id: 'chpt-drawer' },
          { label: 'ChptPopconfirm', id: 'chpt-popconfirm' },
          { label: 'ChptDropdown', id: 'chpt-dropdown' },
          { label: 'ChptContextMenu', id: 'chpt-context-menu' },
          { label: 'ChptPopover', id: 'chpt-popover' },
          { label: 'useConfirm', id: 'use-confirm' },
          { label: 'ChptModalDock', id: 'chpt-modaldock' },
          { label: 'ChptTour', id: 'chpt-tour' },
        ],
      },
      {
        to: '/docs/components/tooltip', icon: '💬', label: 'ChptTooltip 提示框',
        anchors: [
          { label: '主題', id: 'chpt-tooltip-theme' },
          { label: '位置', id: 'chpt-tooltip-placement' },
          { label: '自訂內容', id: 'chpt-tooltip-content' },
        ],
      },
      {
        to: '/docs/components/utilities', icon: '🧰', label: '版面與實用元件',
        anchors: [
          { label: 'ChptSplitter', id: 'chpt-splitter' },
          { label: 'ChptVirtualList', id: 'chpt-virtuallist' },
          { label: 'ChptAffix', id: 'chpt-affix' },
          { label: 'ChptCarousel', id: 'chpt-carousel' },
          { label: 'CopyButton / Ellipsis / Countdown / Watermark', id: 'chpt-small-utils' },
          { label: 'ChptSpace', id: 'chpt-space' },
        ],
      },
      {
        to: '/docs/components/navigation', icon: '🧭', label: '導覽元件',
        anchors: [
          { label: 'ChptMenu', id: 'chpt-menu' },
          { label: 'ChptAnchor', id: 'chpt-anchor' },
          { label: 'ChptBackTop', id: 'chpt-backtop' },
          { label: 'ChptCommandPalette', id: 'chpt-command-palette' },
        ],
      },
      {
        to: '/docs/components/layout-nav', icon: '🧱', label: '佈局與流程元件',
        anchors: [
          { label: 'ChptCard', id: 'chpt-card' },
          { label: 'ChptCollapse', id: 'chpt-collapse' },
          { label: 'ChptBreadcrumb', id: 'chpt-breadcrumb' },
          { label: 'ChptSteps', id: 'chpt-steps' },
          { label: 'ChptDivider', id: 'chpt-divider' },
          { label: 'ChptDashboardGrid', id: 'chpt-dashboard-grid' },
          { label: 'ChptEquipmentWall（範例）', id: 'chpt-equipment-wall' },
          { label: 'ChptFloorPlan（範例）', id: 'chpt-floor-plan' },
          { label: 'ChptAlarmCenter（範例）', id: 'chpt-alarm-center' },
          { label: 'ChptAndonBoard（範例）', id: 'chpt-andon-board' },
          { label: 'ChptFeederMap（範例）', id: 'chpt-feeder-map' },
          { label: 'ChptPickList（範例）', id: 'chpt-pick-list' },
          { label: 'ChptStorageMap（範例）', id: 'chpt-storage-map' },
          { label: 'ChptHourlyBoard（範例）', id: 'chpt-hourly-board' },
          { label: 'ChptPmSchedule（範例）', id: 'chpt-pm-schedule' },
          { label: 'ChptToolLife（範例）', id: 'chpt-tool-life' },
          { label: 'ChptHeijunkaBox（範例）', id: 'chpt-heijunka-box' },
          { label: 'ChptRouteCard（範例）', id: 'chpt-route-card' },
          { label: 'ChptApprovalFlow（範例）', id: 'chpt-approval-flow' },
          { label: 'ChptSwimlane', id: 'chpt-swimlane' },
        ],
      },
      {
        to: '/docs/components/theme-tools', icon: '🌗', label: '主題與工具元件',
        anchors: [
          { label: 'ChptDarkModeToggle', id: 'chpt-darkmodetoggle' },
          { label: 'ChptHeaderLogoutButton', id: 'chpt-headerlogout' },
          { label: 'ChptConfigProvider', id: 'chpt-config-provider' },
        ],
      },
    ],
  },
  {
    title: '圖表 Charts',
    items: [
      {
        to: '/docs/components/dual-axis-chart', icon: '📊', label: '雙軸組合圖',
        anchors: [{ label: '基本示範', id: 'basic' }, { label: '進階範例', id: 'examples' }, { label: '連動高亮', id: 'highlight' }, { label: '多張圖同步', id: 'sync' }],
      },
      {
        to: '/docs/components/facet-charts', icon: '🧮', label: '分面圖',
        anchors: [{ label: 'FacetedChart', id: 'faceted-chart' }, { label: 'GridFacetChart', id: 'grid-facet-chart' }],
      },
      { to: '/docs/components/pareto', icon: '📈', label: '柏拉圖' },
      { to: '/docs/components/heatmap', icon: '🔥', label: '熱力圖' },
      {
        to: '/docs/components/status-scatter-map', icon: '🎯', label: '狀態散佈圖',
        anchors: [{ label: '基本示範', id: 'basic' }, { label: '5 萬個點', id: 'large' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/wafer-map', icon: '💿', label: '晶圓圖',
        anchors: [{ label: 'Bin 圖與分區良率', id: 'bin' }, { label: '數值模式', id: 'value' }, { label: '整批比較', id: 'lot' }, { label: '面板圖', id: 'panel' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/gantt-chart', icon: '🗓️', label: '甘特圖',
        anchors: [
          { label: '機台排程', id: 'basic' }, { label: '專案進度', id: 'project' },
          { label: '編輯排程', id: 'edit' }, { label: '大量資料', id: 'large' }, { label: 'API', id: 'api' },
        ],
      },
      {
        to: '/docs/components/horizontal-bar-chart', icon: '📶', label: '水平長條圖',
        anchors: [{ label: '排行榜', id: 'basic' }, { label: '強調與目標', id: 'emphasis' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/pie-chart', icon: '🥧', label: '圓餅圖',
        anchors: [{ label: '環圈圖', id: 'basic' }, { label: '圓餅與其他', id: 'pie' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/spc-charts', icon: '📉', label: 'SPC 管制圖與 Cpk',
        anchors: [
          { label: 'I-MR', id: 'imr' }, { label: 'X̄-R', id: 'xbar' }, { label: 'p 圖', id: 'p' },
          { label: '判異規則', id: 'rules' }, { label: '製程能力', id: 'capability' }, { label: 'EWMA / CUSUM', id: 'ewma' }, { label: 'API', id: 'api' },
        ],
      },
      {
        to: '/docs/components/probability-plot', icon: '📐', label: '機率圖（常態檢定）',
        anchors: [{ label: '常態檢定', id: 'normal' }, { label: '比較分配', id: 'compare' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/histogram-chart', icon: '📶', label: '直方圖',
        anchors: [{ label: '週期時間分布', id: 'cycle' }, { label: '兩班比較', id: 'compare' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/box-plot-chart', icon: '📦', label: '箱型圖',
        anchors: [{ label: '箱型圖', id: 'basic' }, { label: '小提琴圖', id: 'violin' }, { label: '四分位數算法', id: 'minitab' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/waterfall-chart', icon: '🪜', label: '瀑布圖',
        anchors: [{ label: '良率損失', id: 'yield' }, { label: '小計與成本', id: 'subtotal' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/scatter-chart', icon: '⚬', label: '散佈圖、迴歸與相關',
        anchors: [{ label: '分類與迴歸', id: 'basic' }, { label: '大量資料', id: 'large' }, { label: '相關矩陣', id: 'correlation' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/metric-tree-chart', icon: '🌳', label: '指標樹',
        anchors: [{ label: '月營收拆解', id: 'revenue' }, { label: 'OEE 拆解', id: 'oee' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/treemap-chart', icon: '🧱', label: '矩形樹圖',
        anchors: [{ label: '鑽取與分組顏色', id: 'group' }, { label: '依指標上色', id: 'metric' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/sunburst-chart', icon: '🌞', label: '旭日圖',
        anchors: [{ label: '不良原因', id: 'defects' }, { label: '成本結構', id: 'cost' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/parallel-chart', icon: '🎚️', label: '平行座標圖',
        anchors: [{ label: '找出製程視窗', id: 'window' }, { label: '大量資料', id: 'large' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/line-balance-chart', icon: '⚖️', label: '線平衡圖（山積圖）',
        anchors: [{ label: '找瓶頸', id: 'basic' }, { label: '拖曳重新平衡', id: 'rebalance' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/cumulative-flow-chart', icon: '🌊', label: '累積流量圖',
        anchors: [{ label: '測試站塞車', id: 'factory' }, { label: '起算階段', id: 'ecn' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/smed-chart', icon: '⏱️', label: '換線時間分析（範例）',
        anchors: [{ label: '射出機換模', id: 'molding' }, { label: '多人並行', id: 'crew' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/reliability-growth-chart', icon: '📈', label: '可靠度成長圖',
        anchors: [{ label: '樣機測試', id: 'prototype' }, { label: '現場故障', id: 'field' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/energy-load-chart', icon: '⚡', label: '用電負載圖（範例）',
        anchors: [{ label: '一週需量', id: 'week' }, { label: '單日與自訂電價', id: 'custom' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/abc-xyz-chart', icon: '🔠', label: 'ABC / XYZ 分析',
        anchors: [{ label: '備品庫存', id: 'inventory' }, { label: '門檻與唯讀', id: 'thresholds' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/reliability-quadrant-chart', icon: '🛠️', label: '設備可靠度象限圖',
        anchors: [{ label: '8 台設備', id: 'plant' }, { label: '目標值界線', id: 'target' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/dumbbell-chart', icon: '🏋️', label: '啞鈴圖 / 斜率圖',
        anchors: [{ label: '改善前後', id: 'kaizen' }, { label: '斜率圖', id: 'slope' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/ridgeline-chart', icon: '⛰️', label: '山脊圖',
        anchors: [{ label: '各機台與規格', id: 'spec' }, { label: '每天的週期時間', id: 'daily' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/horizon-chart', icon: '🌅', label: '地平線圖',
        anchors: [{ label: '溫區相對設定值', id: 'zones' }, { label: '同步十字線', id: 'sync' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/upset-chart', icon: '🔗', label: '集合交集圖',
        anchors: [{ label: '缺陷組合', id: 'defects' }, { label: '用集合輸入', id: 'sets' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/bump-chart', icon: '🏁', label: '排名變化圖',
        anchors: [{ label: '各線良率排名', id: 'yield' }, { label: '越小越好', id: 'suppliers' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/gage-rr-chart', icon: '📏', label: '量測系統分析圖',
        anchors: [{ label: '數位卡尺', id: 'caliper' }, { label: '需要改善的量測', id: 'poor' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/capability-summary-chart', icon: '🎯', label: '製程能力總覽',
        anchors: [{ label: 'CMM 18 個尺寸', id: 'cmm' }, { label: '製程漂移', id: 'drift' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/attribute-agreement-chart', icon: '🔍', label: '屬性一致性分析',
        anchors: [{ label: '外觀檢查', id: 'visual' }, { label: '沒有標準答案', id: 'grades' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/doe-effects-chart', icon: '🧪', label: '實驗設計效果圖',
        anchors: [{ label: '有重複', id: 'replicated' }, { label: 'Lenth 法', id: 'lenth' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/contour-plot', icon: '🗺️', label: '回應曲面等高線圖',
        anchors: [{ label: '打線拉力', id: 'wire-bond' }, { label: '目標值與規格', id: 'target' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/capacity-load-chart', icon: '🏗️', label: '產能負荷圖（範例）',
        anchors: [{ label: 'SMT 8 週負荷', id: 'smt' }, { label: '固定工作與交期', id: 'fixed' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/spaghetti-diagram', icon: '🍝', label: '動線圖',
        anchors: [{ label: '改善前後', id: 'kitting' }, { label: '沿走道的距離', id: 'cell' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/multi-vari-chart', icon: '🧩', label: '多變異圖',
        anchors: [{ label: '射出成型', id: 'molding' }, { label: '兩層因子', id: 'shift' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/marimekko-chart', icon: '🧱', label: '馬賽克圖',
        anchors: [{ label: '不良組成', id: 'defects' }, { label: '併成其他', id: 'returns' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/sankey-chart', icon: '🔀', label: '流向圖',
        anchors: [{ label: '不良品去向', id: 'defects' }, { label: '物料流向', id: 'material' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/network-graph', icon: '🕸️', label: '關係圖',
        anchors: [{ label: '設備相依', id: 'dependency' }, { label: '大量節點', id: 'large' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/state-timeline', icon: '🚦', label: '機台狀態時間軸',
        anchors: [{ label: '一天的狀態', id: 'basic' }, { label: '停最久的機台', id: 'summary' }, { label: '大量資料', id: 'large' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/chart-frame', icon: '🖼️', label: '圖表外框與匯出',
        anchors: [{ label: '匯出', id: 'basic' }, { label: '狀態', id: 'states' }, { label: 'Canvas 與自訂', id: 'custom' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/kpi-charts', icon: '🎛️', label: 'KPI 卡片與小圖',
        anchors: [{ label: 'KPI 卡片', id: 'cards' }, { label: '迷你趨勢線', id: 'sparkline' }, { label: '儀表', id: 'gauge' }, { label: '子彈圖', id: 'bullet' }, { label: '良率漏斗', id: 'funnel' }, { label: '日曆熱圖', id: 'calendar' }, { label: '雷達圖', id: 'radar' }, { label: 'OEE 損失瀑布', id: 'oee' }, { label: 'API', id: 'api' }],
      },
    ],
  },
  {
    title: '檢視器 Viewer',
    items: [
      { to: '/docs/components/gerber-viewer', icon: '🔬', label: 'Gerber 檢視器' },
      { to: '/docs/components/pcb-layout', icon: '🖥️', label: 'PCB Layout' },
      { to: '/docs/components/schematic-viewer', icon: '🔌', label: 'Schematic Viewer' },
    ],
  },
  {
    title: 'Excel',
    items: [
      { to: '/docs/components/excel-editor', icon: '📑', label: 'ChptExcelEditor' },
    ],
  },
  {
    title: '進階範例',
    items: [
      { to: '/docs/components/whiteboard', icon: '📝', label: 'Whiteboard 白板' },
    ],
  },
  {
    title: '開發指南',
    items: [
      { to: '/docs/guide/getting-started', icon: '🚀', label: '快速開始' },
      { to: '/docs/guide/best-practices', icon: '✨', label: '最佳實踐' },
    ],
  },
];

const collapsedShortcuts = [
  { to: '/docs', icon: '🏠', title: '首頁' },
  { to: '/docs/components/form-atoms', icon: '🧩', title: '基礎表單' },
  { to: '/docs/components/pickers', icon: '🎯', title: '進階選擇元件' },
  { to: '/docs/components/form', icon: '📝', title: '表單驗證與上傳' },
  { to: '/docs/components/scan-input', icon: '📷', title: '條碼掃描輸入' },
  { to: '/docs/components/data-filter', icon: '📊', title: '資料呈現與過濾' },
  { to: '/docs/components/data-display', icon: '🗂️', title: '資料展示' },
  { to: '/docs/components/feedback', icon: '🛎️', title: '反饋元件' },
  { to: '/docs/components/overlay', icon: '🗔', title: '浮層元件' },
  { to: '/docs/components/navigation', icon: '🧭', title: '導覽元件' },
  { to: '/docs/components/utilities', icon: '🧰', title: '版面與實用元件' },
  { to: '/docs/components/dual-axis-chart', icon: '📈', title: '圖表' },
  { to: '/docs/components/excel-editor', icon: '📑', title: 'Excel' },
];

// ===== 指令面板（Ctrl / ⌘ + K）：側欄的每一頁與每個元件錨點都搜得到 =====
const paletteOpen = ref(false);
const paletteHotkey = formatHotkey('mod+k').join(' ');
const { toggle: toggleDark } = useDarkMode();
const paletteCommands = computed(() => {
  const out = [{ id: '/docs', label: '首頁', group: '頁面', icon: 'home', to: '/docs' }];
  for (const section of navSections) {
    for (const item of section.items) {
      out.push({
        id: item.to,
        label: item.label,
        group: section.title,
        icon: 'article',
        to: item.to,
        // 路由的最後一段（wafer-map → wafer map）：中文標籤的頁面也能用英文元件名搜到
        keywords: [item.to.split('/').pop().replace(/-/g, ' '), ...(item.anchors ?? []).map((a) => a.label)],
      });
      for (const anchor of item.anchors ?? []) {
        out.push({
          id: `${item.to}#${anchor.id}`,
          label: anchor.label,
          group: section.title,
          description: item.label,
          icon: 'tag',
          perform: () => jump(item, anchor.id),
        });
      }
    }
  }
  out.push({ id: 'action:dark', label: '切換深色 / 淺色模式', group: '動作', icon: 'dark_mode', keywords: ['dark', 'theme', '主題'], perform: toggleDark });
  out.push({ id: 'action:sidebar', label: '收合 / 展開側邊欄', group: '動作', icon: 'side_navigation', keywords: ['sidebar'], perform: toggleSidebar });
  return out;
});

/** 切頁後自動展開所在群組（navSections 需已定義，故置於此） */
watch(
  () => route.path,
  (path) => {
    const next = { ...expanded.value };
    navSections.forEach((s) =>
      s.items.forEach((i) => {
        if (i.anchors && path.startsWith(i.to)) next[i.to] = true;
      })
    );
    expanded.value = next;
    activeAnchor.value = '';
    // 窄螢幕：點了導覽連結、換到新頁面時關閉抽屜
    closeDrawer();
  },
  { immediate: true }
);

/**
 * 網址帶 #錨點（分享的連結、首頁卡片）：捲到該段落。
 * 捲動容器是 <main> 而不是 window，router 的 scrollBehavior 管不到，所以在這裡處理；
 * 頁面元件是延遲載入的，段落可能還沒出現，短暫重試幾次。
 */
watch(
  () => route.fullPath,
  () => {
    const id = route.hash ? decodeURIComponent(route.hash.slice(1)) : '';
    if (!id) return;
    let tries = 0;
    const scroll = () => {
      const el = document.getElementById(id);
      if (el) {
        activeAnchor.value = id;
        el.scrollIntoView({ block: 'start' });
      } else if (++tries < 20) setTimeout(scroll, 50);
    };
    void nextTick(scroll);
  },
  { immediate: true }
);

</script>
<style scoped>
/* 導覽項目基礎樣式 */
.nav-item {
  @apply relative flex items-center px-3 py-2.5 text-sm font-medium text-content-primary rounded-lg transition-all duration-150;
  @apply hover:bg-accent-subtle hover:text-accent-on-subtle;
}
.nav-item::before {
  content: '';
  @apply absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-transparent rounded-r transition-all duration-150;
}
.nav-item-active {
  @apply bg-accent-subtle text-accent-on-subtle font-semibold;
}
.nav-item-active::before {
  @apply bg-primary-600 h-6;
}
.nav-icon {
  @apply mr-3 text-lg flex-shrink-0 transition-transform duration-150;
}
.nav-item:hover .nav-icon, .nav-item-active .nav-icon {
  @apply scale-110;
}
.nav-text {
  @apply flex-1 truncate;
}

/* 滾動條 */
/* 用主題變數：原本寫死淺灰，深色模式下側欄與內容區各有一條白色捲軸 */
nav {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--t-stroke-default)) rgb(var(--t-surface-tertiary));
}
nav::-webkit-scrollbar { width: 6px; }
nav::-webkit-scrollbar-track { background: rgb(var(--t-surface-tertiary)); }
nav::-webkit-scrollbar-thumb { background: rgb(var(--t-stroke-default)); border-radius: 3px; }
nav::-webkit-scrollbar-thumb:hover { background: rgb(var(--t-stroke-medium)); }

main {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--t-stroke-default)) rgb(var(--t-surface-secondary));
}
main::-webkit-scrollbar { width: 8px; }
main::-webkit-scrollbar-track { background: rgb(var(--t-surface-secondary)); }
main::-webkit-scrollbar-thumb { background: rgb(var(--t-stroke-default)); border-radius: 4px; }
main::-webkit-scrollbar-thumb:hover { background: rgb(var(--t-stroke-medium)); }
</style>
