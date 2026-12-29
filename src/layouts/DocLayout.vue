<template>
  <div class="flex h-screen bg-surface-secondary sr-only-parent">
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
            :title="item.code"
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
                :title="item.code"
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
                :title="a.code"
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
import { revealAndScroll } from '@/views/docs/components/docLazy.js';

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
  // 段落是捲到附近才渲染的：先渲染目標以上的段落，版面定案後再捲
  const go = () => void revealAndScroll(id);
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
 * anchors：該頁各元件區塊的 { label, code?, id }；label 為中文名稱，code 為英文元件名（顯示於提示並可搜尋），id 需與頁面 <section :id> 一致。
 */
const navSections = [
  {
    title: 'UI 組件',
    items: [
      {
        to: '/docs/components/form-atoms', icon: '🧩', label: '基礎表單元件',
        anchors: [
          { label: '輸入框', code: 'ChptInput', id: 'chpt-input' },
          { label: '搜尋框', code: 'ChptSearchInput', id: 'chpt-search-input' },
          { label: '下拉選單', code: 'ChptSelect', id: 'chpt-select' },
          { label: '單選群組', code: 'ChptRadio', id: 'chpt-radio' },
          { label: '開關', code: 'ChptSwitch', id: 'chpt-switch' },
          { label: '日期選擇', code: 'ChptDatePicker', id: 'chpt-datepicker' },
          { label: '數字輸入框', code: 'ChptInputNumber', id: 'chpt-inputnumber' },
          { label: '數值區間', code: 'ChptNumberRange', id: 'chpt-number-range' },
          { label: '時長輸入', code: 'ChptDurationInput', id: 'chpt-duration-input' },
          { label: '數值＋單位', code: 'ChptUnitInput', id: 'chpt-unit-input' },
          { label: '數字鍵盤', code: 'ChptNumpad', id: 'chpt-numpad' },
          { label: '驗證碼輸入', code: 'ChptPinInput', id: 'chpt-pin-input' },
          { label: '密碼強度', code: 'ChptPasswordStrength', id: 'chpt-password-strength' },
          { label: '行內文字編輯', code: 'ChptEditableText', id: 'chpt-editable-text' },
          { label: '滑桿', code: 'ChptSlider', id: 'chpt-slider' },
          { label: '分段控制器', code: 'ChptSegmented', id: 'chpt-segmented' },
          { label: '核取方塊群組', code: 'ChptCheckbox', id: 'chpt-checkbox' },
          { label: '選擇卡片', code: 'ChptCheckCard', id: 'chpt-check-card' },
          { label: '多行文字', code: 'ChptTextarea', id: 'chpt-textarea' },
        ],
      },
      {
        to: '/docs/components/pickers', icon: '🎯', label: '進階選擇元件',
        anchors: [
          { label: '自動完成', code: 'ChptAutocomplete', id: 'chpt-autocomplete' },
          { label: '級聯選擇', code: 'ChptCascader', id: 'chpt-cascader' },
          { label: '穿梭框', code: 'ChptTransfer', id: 'chpt-transfer' },
          { label: '顏色選擇', code: 'ChptColorPicker', id: 'chpt-colorpicker' },
          { label: '評分', code: 'ChptRate', id: 'chpt-rate' },
          { label: '時間選擇', code: 'ChptTimePicker', id: 'chpt-timepicker' },
          { label: '時間區間', code: 'ChptTimeRangePicker', id: 'chpt-time-range-picker' },
          { label: '樹狀下拉選擇', code: 'ChptTreeSelect', id: 'chpt-treeselect' },
          { label: '月曆', code: 'ChptCalendar', id: 'chpt-calendar' },
          { label: '期間切換', code: 'ChptPeriodPicker', id: 'chpt-period-picker' },
          { label: '標籤輸入', code: 'ChptInputTag', id: 'chpt-inputtag' },
        ],
      },
      {
        to: '/docs/components/form', icon: '📝', label: '表單驗證與上傳',
        anchors: [
          { label: '表單', code: 'ChptForm', id: 'chpt-form' },
          { label: '未儲存離開提醒', code: 'useUnsavedChanges', id: 'use-unsaved-changes' },
          { label: '表單操作列', code: 'ChptFormFooter', id: 'chpt-form-footer' },
          { label: '動態列', code: 'ChptFormList', id: 'chpt-form-list' },
          { label: '鍵值編輯器', code: 'ChptKeyValueEditor', id: 'chpt-key-value-editor' },
          { label: '分步表單', code: 'ChptStepForm', id: 'chpt-step-form' },
          { label: '依設定檔產生表單', code: 'ChptSchemaForm', id: 'chpt-schema-form' },
          { label: '富文字編輯器', code: 'ChptRichTextEditor', id: 'chpt-rich-text' },
          { label: '簽名板', code: 'ChptSignaturePad', id: 'chpt-signature' },
          { label: '點檢表（範例）', code: 'ChptChecklist', id: 'chpt-checklist' }, { label: '量測記錄表（範例）', code: 'ChptMeasurementSheet', id: 'chpt-measurement-sheet' }, { label: '作業指導書（範例）', code: 'ChptWorkInstruction', id: 'chpt-work-instruction' }, { label: '抽樣檢驗（範例）', code: 'ChptAqlSampling', id: 'chpt-aql-sampling' }, { label: '8D 報告（範例）', code: 'Chpt8DReport', id: 'chpt-8d-report' }, { label: '不合格品處置（範例）', code: 'ChptNcrDisposition', id: 'chpt-ncr-disposition' }, { label: '量具校驗（範例）', code: 'ChptCalibrationBoard', id: 'chpt-calibration-board' }, { label: '條件建構器', code: 'ChptQueryBuilder', id: 'chpt-query-builder' }, { label: '排程設定', code: 'ChptCronInput', id: 'chpt-cron-input' },
          { label: '圖片裁切', code: 'ChptImageCropper', id: 'chpt-image-cropper' },
          { label: '提及輸入', code: 'ChptMentionInput', id: 'chpt-mention-input' },
          { label: '格式化輸入', code: 'ChptMaskedInput', id: 'chpt-masked-input' },
          { label: '檔案上傳', code: 'ChptUpload', id: 'chpt-upload' },
          { label: '拖放檔案', code: 'ChptDropOverlay / useDropZone', id: 'chpt-drop-overlay' },
          { label: '附件清單', code: 'ChptFileList', id: 'chpt-file-list' },
          { label: '拍照存證', code: 'ChptPhotoCapture', id: 'chpt-photo-capture' },
        ],
      },
      {
        to: '/docs/components/scan-input', icon: '📷', label: '條碼掃描輸入',
        anchors: [
          { label: '掃描站', id: 'station' },
          { label: '全頁接收', id: 'global' },
          { label: '沒有輸入框的頁面', code: 'useScanListener', id: 'use-scan-listener' },
          { label: 'GS1 條碼解析', code: 'parseGs1', id: 'parse-gs1' },
          { label: '標籤比對', code: 'ChptLabelVerify', id: 'chpt-label-verify' },
          { label: '重工次數管控', code: 'ChptReworkLimit', id: 'chpt-rework-limit' },
          { label: '補印管控', code: 'ChptLabelReprint', id: 'chpt-label-reprint' },
          { label: '批次凍結', code: 'ChptLotHold', id: 'chpt-lot-hold' },
          { label: '看板補料', code: 'ChptKanbanReplenish', id: 'chpt-kanban-replenish' },
          { label: '工具借還', code: 'ChptToolCheckout', id: 'chpt-tool-checkout' },
          { label: '維修換件', code: 'ChptPartReplace', id: 'chpt-part-replace' },
          { label: '接料確認', code: 'ChptReelSplice', id: 'chpt-reel-splice' },
          { label: '載具綁定', code: 'ChptCarrierBind', id: 'chpt-carrier-bind' },
          { label: '退料', code: 'ChptMaterialReturn', id: 'chpt-material-return' },
          { label: '程式版本確認', code: 'ChptProgramCheck', id: 'chpt-program-check' },
          { label: '出貨點交', code: 'ChptShipmentCheck', id: 'chpt-shipment-check' },
          { label: '過站檢查', code: 'ChptRouteInterlock', id: 'chpt-route-interlock' },
          { label: '配件齊套確認', code: 'ChptKitCheck', id: 'chpt-kit-check' },
          { label: '併批', code: 'ChptLotMerge', id: 'chpt-lot-merge' },
          { label: '棧板堆疊', code: 'ChptPalletBuild', id: 'chpt-pallet-build' },
          { label: '耗材領用', code: 'ChptConsumableIssue', id: 'chpt-consumable-issue' },
          { label: '客退品收貨', code: 'ChptRmaReceive', id: 'chpt-rma-receive' },
          { label: '周轉箱收發', code: 'ChptContainerLedger', id: 'chpt-container-ledger' },
          { label: '訓練簽到', code: 'ChptSignInSheet', id: 'chpt-sign-in-sheet' },
          { label: '進料收貨', code: 'ChptAsnReceive', id: 'chpt-asn-receive' },
          { label: '廢棄物登錄', code: 'ChptWasteLog', id: 'chpt-waste-log' },
          { label: '月台排隊', code: 'ChptDockQueue', id: 'chpt-dock-queue' },
          { label: '訪客登記', code: 'ChptVisitorLog', id: 'chpt-visitor-log' },
          { label: '模具壽命', code: 'ChptMoldLife', id: 'chpt-mold-life' },
          { label: '巡邏打點', code: 'ChptPatrolRoute', id: 'chpt-patrol-route' },
          { label: '抄表', code: 'ChptMeterReading', id: 'chpt-meter-reading' },
          { label: '堆高機點檢', code: 'ChptForkliftCheck', id: 'chpt-forklift-check' },
          { label: '虛驚事件回報', code: 'ChptNearMiss', id: 'chpt-near-miss' },
          { label: '材積重量測', code: 'ChptDimWeight', id: 'chpt-dim-weight' },
          { label: '報廢登錄', code: 'ChptScrapLog', id: 'chpt-scrap-log' },
          { label: '作業許可', code: 'ChptWorkPermit', id: 'chpt-work-permit' },
          { label: '5S 稽核', code: 'ChptFiveSAudit', id: 'chpt-five-s-audit' },
          { label: '熱危害作息', code: 'ChptHeatStress', id: 'chpt-heat-stress' },
          { label: '改善提案', code: 'ChptKaizenIdea', id: 'chpt-kaizen-idea' },
          { label: '噪音暴露劑量', code: 'ChptNoiseDose', id: 'chpt-noise-dose' },
          { label: '化學品相容存放', code: 'ChptChemStorage', id: 'chpt-chem-storage' },
          { label: '防護具發放', code: 'ChptPpeIssue', id: 'chpt-ppe-issue' },
          { label: 'NIOSH 抬舉指數', code: 'ChptLiftingIndex', id: 'chpt-lifting-index' },
          { label: '局限空間進出管制', code: 'ChptConfinedSpace', id: 'chpt-confined-space' },
          { label: '氣體偵測器功能測試', code: 'ChptGasBumpTest', id: 'chpt-gas-bump-test' },
          { label: '無塵室著裝', code: 'ChptGowningCheck', id: 'chpt-gowning-check' },
          { label: '輪休頂班', code: 'ChptBreakRelief', id: 'chpt-break-relief' },
          { label: '安全行為觀察', code: 'ChptSafetyObservation', id: 'chpt-safety-observation' },
          { label: '手臂振動暴露', code: 'ChptVibrationExposure', id: 'chpt-vibration-exposure' },
          { label: '吊掛計算', code: 'ChptRiggingCheck', id: 'chpt-rigging-check' },
          { label: '動火後火警監視', code: 'ChptFireWatch', id: 'chpt-fire-watch' },
          { label: '堆高機負載換算', code: 'ChptForkliftCapacity', id: 'chpt-forklift-capacity' },
          { label: '照度量測', code: 'ChptIlluminanceSurvey', id: 'chpt-illuminance-survey' },
          { label: '寒冷作業', code: 'ChptColdStress', id: 'chpt-cold-stress' },
          { label: '密合度測試', code: 'ChptRespiratorFit', id: 'chpt-respirator-fit' },
          { label: '化學暴露評估', code: 'ChptChemExposure', id: 'chpt-chem-exposure' },
          { label: '光柵安全距離', code: 'ChptSafetyDistance', id: 'chpt-safety-distance' },
          { label: '墜落淨空距離', code: 'ChptFallClearance', id: 'chpt-fall-clearance' },
          { label: '洗眼器檢查', code: 'ChptEyewashCheck', id: 'chpt-eyewash-check' },
          { label: '局部排氣風速', code: 'ChptHoodVelocity', id: 'chpt-hood-velocity' },
          { label: '紙箱堆疊強度', code: 'ChptStackStrength', id: 'chpt-stack-strength' },
          { label: '強風停工管制', code: 'ChptWindStop', id: 'chpt-wind-stop' },
          { label: '接地電阻量測', code: 'ChptGroundResistance', id: 'chpt-ground-resistance' },
          { label: '壓降洩漏測試', code: 'ChptLeakTest', id: 'chpt-leak-test' },
          { label: '壓縮空氣洩漏成本', code: 'ChptAirLeakCost', id: 'chpt-air-leak-cost' },
          { label: '聽力閾值偏移', code: 'ChptHearingShift', id: 'chpt-hearing-shift' },
          { label: '緊急疏散點名', code: 'ChptMusterRoll', id: 'chpt-muster-roll' },
          { label: '梯子架設角度', code: 'ChptLadderSetup', id: 'chpt-ladder-setup' },
          { label: '急救箱藥品效期', code: 'ChptFirstAidKit', id: 'chpt-first-aid-kit' },
          { label: '單獨作業定時回報', code: 'ChptLoneWorker', id: 'chpt-lone-worker' },
          { label: '輻射劑量累積', code: 'ChptRadiationDose', id: 'chpt-radiation-dose' },
          { label: '壓力容器定期檢查', code: 'ChptPressureVessel', id: 'chpt-pressure-vessel' },
          { label: '快速換模分析', code: 'ChptSmedAnalysis', id: 'chpt-smed-analysis' },
          { label: '化學品洩漏應變', code: 'ChptSpillResponse', id: 'chpt-spill-response' },
          { label: '設備故障間隔', code: 'ChptMtbfTracker', id: 'chpt-mtbf-tracker' },
          { label: '滅火器檢查', code: 'ChptExtinguisherCheck', id: 'chpt-extinguisher-check' },
          { label: '安全十字', code: 'ChptSafetyCross', id: 'chpt-safety-cross' },
          { label: '氣瓶管理', code: 'ChptCylinderStore', id: 'chpt-cylinder-store' },
          { label: '絕緣電阻量測', code: 'ChptInsulationTest', id: 'chpt-insulation-test' },
          { label: '紅外線熱影像巡檢', code: 'ChptThermography', id: 'chpt-thermography' },
          { label: '貨櫃封條核對', code: 'ChptTrailerSeal', id: 'chpt-trailer-seal' },
          { label: '濾網壓差', code: 'ChptFilterDp', id: 'chpt-filter-dp' },
          { label: '刷卡登入', code: 'ChptBadgeLogin', id: 'chpt-badge-login' },
          { label: '上崗資格', code: 'ChptQualificationGate', id: 'chpt-qualification-gate' },
          { label: '靜電點檢', code: 'ChptEsdCheck', id: 'chpt-esd-check' },
          { label: '刷 NFC 卡', code: 'useNfcReader', id: 'use-nfc-reader' },
          { label: '防錯掃描序列', code: 'ChptScanSequence', id: 'chpt-scan-sequence' },
          { label: '序號收集', code: 'ChptSerialCollector', id: 'chpt-serial-collector' },
          { label: '裝箱', code: 'ChptCartonPack', id: 'chpt-carton-pack' },
          { label: '上架 / 揀貨確認', code: 'ChptPutaway', id: 'chpt-putaway' },
          { label: '盤點', code: 'ChptStockCount', id: 'chpt-stock-count' },
          { label: '先進先出檢查', code: 'ChptFifoCheck', id: 'chpt-fifo-check' },
          { label: '相機掃碼', id: 'camera' },
          { label: '常見問題', id: 'tips' },
          { label: 'API', id: 'api' },
        ],
      },
      {
        to: '/docs/components/data-filter', icon: '📊', label: '資料呈現與過濾',
        anchors: [
          { label: '通用表格', code: 'ChptTable', id: 'chpt-table' },
          { label: '欄位設定', code: 'ChptColumnSettings', id: 'chpt-column-settings' },
          { label: '固定欄位表格', code: 'ChptFixedTable', id: 'chpt-fixedtable' },
          { label: '分頁', code: 'ChptPagination', id: 'chpt-pagination' },
          { label: '過濾選擇', code: 'ChptFilter', id: 'chpt-filter' },
          { label: '多欄位過濾橫列', code: 'ChptFilterBar', id: 'chpt-filterbar' },
          { label: '已套用的篩選', code: 'ChptActiveFilters', id: 'chpt-active-filters' },
          { label: '設備日誌', code: 'ChptLogViewer', id: 'chpt-log-viewer' },
        ],
      },
      {
        to: '/docs/components/data-display', icon: '🗂️', label: '資料展示元件',
        anchors: [
          { label: '統計數值', code: 'ChptStatistic', id: 'chpt-statistic' },
          { label: '規格量表', code: 'ChptSpecGauge', id: 'chpt-spec-gauge' },
          { label: '描述清單', code: 'ChptDescriptions', id: 'chpt-descriptions' },
          { label: '時間軸', code: 'ChptTimeline', id: 'chpt-timeline' },
          { label: '相對時間', code: 'ChptRelativeTime', id: 'chpt-relative-time' },
          { label: '樹狀清單', code: 'ChptTree', id: 'chpt-tree' },
          { label: '圖片 / 看圖', code: 'ChptImage', id: 'chpt-image' },
          { label: '清單', code: 'ChptList', id: 'chpt-list' },
          { label: '關鍵字標示', code: 'ChptHighlight', id: 'chpt-highlight' },
          { label: 'QR 碼', code: 'ChptQRCode', id: 'chpt-qrcode' },
          { label: '一維條碼', code: 'ChptBarcode', id: 'chpt-barcode' },
          { label: '三色燈號', code: 'ChptTowerLight', id: 'chpt-tower-light' },
          { label: '七段顯示器', code: 'ChptSevenSegment', id: 'chpt-seven-segment' },
          { label: '判定大字', code: 'ChptVerdict', id: 'chpt-verdict' },
          { label: '工單進度', code: 'ChptOrderProgress', id: 'chpt-order-progress' },
          { label: '批號追溯圖（範例）', code: 'ChptLotTrace', id: 'chpt-lot-trace' },
          { label: '序號區間管理（範例）', code: 'ChptSerialRange', id: 'chpt-serial-range' },
          { label: '參數比對', code: 'ChptDiffViewer', id: 'chpt-diff-viewer' },
          { label: '文字比對', code: 'ChptTextDiff', id: 'chpt-text-diff' },
          { label: '變更紀錄', code: 'ChptAuditTrail', id: 'chpt-audit-trail' }, { label: '配方參數編輯（範例）', code: 'ChptRecipeEditor', id: 'chpt-recipe-editor' },
          { label: '樞紐分析表', code: 'ChptPivotTable', id: 'chpt-pivot-table' },
          { label: '組織圖', code: 'ChptOrgChart', id: 'chpt-org-chart' },
          { label: 'BOM 結構（範例）', code: 'ChptBomTree', id: 'chpt-bom-tree' },
          { label: '工程變更切換點（範例）', code: 'ChptEcnCutIn', id: 'chpt-ecn-cut-in' },
          { label: '物料需求計畫表（範例）', code: 'ChptMrpGrid', id: 'chpt-mrp-grid' },
          { label: '供應商評鑑（範例）', code: 'ChptSupplierScorecard', id: 'chpt-supplier-scorecard' },
          { label: 'JSON 檢視器', code: 'ChptJsonViewer', id: 'chpt-json-viewer' },
        ],
      },
      {
        to: '/docs/components/feedback', icon: '🛎️', label: '反饋元件',
        anchors: [
          { label: '提示條', code: 'ChptAlert', id: 'chpt-alert' },
          { label: '公告跑馬燈', code: 'ChptMarquee', id: 'chpt-marquee' },
          { label: '標籤', code: 'ChptTag', id: 'chpt-tag' },
          { label: '標籤清單', code: 'ChptTagList', id: 'chpt-tag-list' },
          { label: '徽章', code: 'ChptBadge', id: 'chpt-badge' },
          { label: '全域提示', code: 'ChptToast', id: 'chpt-toast' },
          { label: '通知中心', code: 'ChptNotificationBell', id: 'chpt-notification-bell' },
          { label: '分頁標題未讀數', code: 'useTitleBadge', id: 'use-title-badge' },
          { label: '背景作業', code: 'ChptJobCenter', id: 'chpt-job-center' },
          { label: '角落通知', code: 'useNotification', id: 'use-notification' },
          { label: '連線狀態', code: 'ChptNetworkStatus', id: 'chpt-network-status' },
          { label: '離線佇列', code: 'useOfflineQueue / ChptSyncQueue', id: 'use-offline-queue' },
          { label: '自動更新', code: 'ChptRefreshControl', id: 'chpt-refresh-control' },
          { label: '即時連線', code: 'useWebSocket', id: 'use-websocket' },
          { label: '伺服器推播', code: 'useEventSource', id: 'use-event-source' },
          { label: '自動儲存', code: 'ChptSaveStatus', id: 'chpt-save-status' },
          { label: '進度條', code: 'ChptProgress', id: 'chpt-progress' },
          { label: '載入指示器', code: 'ChptSpinner', id: 'chpt-spinner' },
          { label: '區塊載入遮罩', code: 'ChptLoading', id: 'chpt-loading' },
          { label: '空狀態', code: 'ChptEmpty', id: 'chpt-empty' },
          { label: '骨架屏', code: 'ChptSkeleton', id: 'chpt-skeleton' },
          { label: '結果頁', code: 'ChptResult', id: 'chpt-result' },
          { label: '非同步狀態', code: 'ChptAsyncState', id: 'chpt-async-state' },
          { label: '錯誤邊界', code: 'ChptErrorBoundary', id: 'chpt-error-boundary' },
        ],
      },
      {
        to: '/docs/components/interactive', icon: '🖱️', label: '互動元件',
        anchors: [
          { label: '頁籤', code: 'ChptTabs', id: 'chpt-tabs' },
          { label: '全域提示', code: 'ChptToast', id: 'chpt-toast' },
          { label: '按鈕', code: 'ChptButton', id: 'chpt-button' },
          { label: '分割按鈕', code: 'ChptSplitButton', id: 'chpt-split-button' },
          { label: '長按確認', code: 'ChptHoldButton', id: 'chpt-hold-button' },
          { label: '計數器', code: 'ChptTallyCounter', id: 'chpt-tally-counter' },
          { label: '原因代碼選擇', code: 'ChptReasonPicker', id: 'chpt-reason-picker' },
          { label: '呼叫支援', code: 'ChptHelpRequest', id: 'chpt-help-request' },
          { label: '拆批數量', code: 'ChptLotSplit', id: 'chpt-lot-split' },
          { label: '暴露時間管理', code: 'ChptFloorLife', id: 'chpt-floor-life' },
          { label: '穴位盤', code: 'ChptTrayMap', id: 'chpt-tray-map' },
          { label: '響應式工具列', code: 'ChptToolbar', id: 'chpt-toolbar' },
          { label: '批次操作列', code: 'ChptBulkActionBar', id: 'chpt-bulk-action-bar' },
          { label: '範圍選取', code: 'useSelection', id: 'use-selection' },
          { label: '已存檢視', code: 'ChptSavedViews', id: 'chpt-saved-views' },
          { label: '匯出選單', code: 'ChptExportMenu', id: 'chpt-export-menu' },
          { label: '快捷鍵', code: 'ChptKbd', id: 'chpt-kbd' },
          { label: '快捷鍵說明', code: 'ChptShortcutHelp', id: 'chpt-shortcut-help' },
          { label: '進度條', code: 'ChptProgress', id: 'chpt-progress' },
          { label: '提示條', code: 'ChptAlert', id: 'chpt-alert' },
          { label: '頭像', code: 'ChptAvatar', id: 'chpt-avatar' },
          { label: '頭像群組', code: 'ChptAvatarGroup', id: 'chpt-avatar-group' },
          { label: '文字提示', code: 'ChptTooltip', id: 'chpt-tooltip' },
          { label: '停機原因登錄（範例）', code: 'ChptDowntimeLogger', id: 'chpt-downtime-logger' },
          { label: '看板', code: 'ChptKanban', id: 'chpt-kanban' },
          { label: '缺陷標註（範例）', code: 'ChptDefectAnnotator', id: 'chpt-defect-annotator' },
          { label: '影像比對', code: 'ChptImageCompare', id: 'chpt-image-compare' },
          { label: '時間軸回放', code: 'ChptTimeScrubber', id: 'chpt-time-scrubber' },
          { label: '排班表（範例）', code: 'ChptShiftRoster', id: 'chpt-shift-roster' },
          { label: '交接班紀錄（範例）', code: 'ChptShiftHandover', id: 'chpt-shift-handover' },
          { label: '週 / 日行事曆', code: 'ChptScheduler', id: 'chpt-scheduler' },
          { label: '魚骨圖', code: 'ChptFishbone', id: 'chpt-fishbone' },
          { label: 'FMEA 分析表（範例）', code: 'ChptFmeaTable', id: 'chpt-fmea-table' }, { label: '控制計畫（範例）', code: 'ChptControlPlan', id: 'chpt-control-plan' },
          { label: '標籤設計器（範例）', code: 'ChptLabelDesigner', id: 'chpt-label-designer' },
          { label: '技能矩陣（範例）', code: 'ChptSkillMatrix', id: 'chpt-skill-matrix' },
          { label: '價值流圖（範例）', code: 'ChptValueStreamMap', id: 'chpt-value-stream-map' },
          { label: '留言串', code: 'ChptCommentThread', id: 'chpt-comment-thread' },
          { label: '拖曳排序清單', code: 'ChptSortableList', id: 'chpt-sortable-list' },
        ],
      },
      {
        to: '/docs/components/overlay', icon: '🗔', label: '浮層元件',
        anchors: [
          { label: '模態框', code: 'ChptModal', id: 'chpt-modal' },
          { label: '側滑抽屜', code: 'ChptDrawer', id: 'chpt-drawer' },
          { label: '彈出確認', code: 'ChptPopconfirm', id: 'chpt-popconfirm' },
          { label: '動作選單', code: 'ChptDropdown', id: 'chpt-dropdown' },
          { label: '右鍵選單', code: 'ChptContextMenu', id: 'chpt-context-menu' },
          { label: '氣泡卡片', code: 'ChptPopover', id: 'chpt-popover' },
          { label: '確認對話框', code: 'useConfirm', id: 'use-confirm' },
          { label: '主管授權', code: 'ChptAuthorize', id: 'chpt-authorize' },
          { label: '閒置提醒', code: 'ChptIdleTimeout', id: 'chpt-idle-timeout' },
          { label: '視窗口袋列', code: 'ChptModalDock', id: 'chpt-modaldock' },
          { label: '功能導覽', code: 'ChptTour', id: 'chpt-tour' },
        ],
      },
      {
        to: '/docs/components/tooltip', icon: '💬', label: '提示框', code: 'ChptTooltip',
        anchors: [
          { label: '主題', id: 'chpt-tooltip-theme' },
          { label: '位置', id: 'chpt-tooltip-placement' },
          { label: '自訂內容', id: 'chpt-tooltip-content' },
        ],
      },
      {
        to: '/docs/components/utilities', icon: '🧰', label: '版面與實用元件',
        anchors: [
          { label: '版面骨架', code: 'ChptAppShell', id: 'chpt-app-shell' },
          { label: '分割面板', code: 'ChptSplitter', id: 'chpt-splitter' },
          { label: '虛擬捲動清單', code: 'ChptVirtualList', id: 'chpt-virtuallist' },
          { label: '捲動時固定', code: 'ChptAffix', id: 'chpt-affix' },
          { label: '輪播', code: 'ChptCarousel', id: 'chpt-carousel' },
          { label: '複製按鈕 / 省略文字 / 倒數計時 / 浮水印', code: 'CopyButton / Ellipsis / Countdown / Watermark', id: 'chpt-small-utils' },
          { label: '碼表（工時量測）', code: 'ChptStopwatch', id: 'chpt-stopwatch' },
          { label: '要素工時量測', code: 'ChptTimeStudy', id: 'chpt-time-study' },
          { label: '班別時鐘', code: 'ChptShiftClock / useShift', id: 'chpt-shift-clock' },
          { label: '節拍計時', code: 'ChptTaktTimer', id: 'chpt-takt-timer' },
          { label: '製程計時', code: 'ChptProcessTimers', id: 'chpt-process-timers' },
          { label: '溫溼度監控', code: 'ChptEnvMonitor', id: 'chpt-env-monitor' },
          { label: '連續不良鎖機', code: 'ChptNgLock', id: 'chpt-ng-lock' },
          { label: '鎖附順序與扭力', code: 'ChptTorqueSequence', id: 'chpt-torque-sequence' },
          { label: '巡檢時機', code: 'ChptInspectionDue', id: 'chpt-inspection-due' },
          { label: '配料秤重', code: 'ChptBatchWeighing', id: 'chpt-batch-weighing' },
          { label: '雙人覆核', code: 'ChptDualVerify', id: 'chpt-dual-verify' },
          { label: '防呆驗證', code: 'ChptErrorProofCheck', id: 'chpt-error-proof-check' },
          { label: '首件放行', code: 'ChptFirstArticle', id: 'chpt-first-article' },
          { label: '清線確認', code: 'ChptLineClearance', id: 'chpt-line-clearance' },
          { label: '上鎖掛牌', code: 'ChptLockout', id: 'chpt-lockout' },
          { label: '留樣登記', code: 'ChptSampleRetain', id: 'chpt-sample-retain' },
          { label: '序列埠', code: 'useSerialPort', id: 'use-serial-port' },
          { label: '秤重站', code: 'ChptWeighStation', id: 'chpt-weigh-station' },
          { label: '點數秤', code: 'ChptCountingScale', id: 'chpt-counting-scale' },
          { label: '剪貼簿', code: 'useClipboard', id: 'use-clipboard' },
          { label: '列印區塊', code: 'ChptPrintArea / usePrint', id: 'chpt-print-area' },
          { label: '標籤排版列印', code: 'ChptLabelSheet', id: 'chpt-label-sheet' },
          { label: '間距', code: 'ChptSpace', id: 'chpt-space' },
        ],
      },
      {
        to: '/docs/components/navigation', icon: '🧭', label: '導覽元件',
        anchors: [
          { label: '導覽選單', code: 'ChptMenu', id: 'chpt-menu' },
          { label: '頁內目錄', code: 'ChptAnchor', id: 'chpt-anchor' },
          { label: '回到頂端', code: 'ChptBackTop', id: 'chpt-backtop' },
          { label: '懸浮按鈕', code: 'ChptFloatButton', id: 'chpt-float-button' },
          { label: '指令面板', code: 'ChptCommandPalette', id: 'chpt-command-palette' },
        ],
      },
      {
        to: '/docs/components/layout-nav', icon: '🧱', label: '佈局與流程元件',
        anchors: [
          { label: '卡片', code: 'ChptCard', id: 'chpt-card' },
          { label: '摺疊面板', code: 'ChptCollapse', id: 'chpt-collapse' },
          { label: '麵包屑', code: 'ChptBreadcrumb', id: 'chpt-breadcrumb' },
          { label: '頁首', code: 'ChptPageHeader', id: 'chpt-page-header' },
          { label: '步驟條', code: 'ChptSteps', id: 'chpt-steps' },
          { label: '分隔線', code: 'ChptDivider', id: 'chpt-divider' },
          { label: '儀表板格線', code: 'ChptDashboardGrid', id: 'chpt-dashboard-grid' },
          { label: '清單＋明細', code: 'ChptMasterDetail', id: 'chpt-master-detail' },
          { label: '機台狀態牆（範例）', code: 'ChptEquipmentWall', id: 'chpt-equipment-wall' },
          { label: '廠區配置圖（範例）', code: 'ChptFloorPlan', id: 'chpt-floor-plan' },
          { label: '警報中心（範例）', code: 'ChptAlarmCenter', id: 'chpt-alarm-center' },
          { label: '安東看板（範例）', code: 'ChptAndonBoard', id: 'chpt-andon-board' },
          { label: '上料防錯（範例）', code: 'ChptFeederMap', id: 'chpt-feeder-map' },
          { label: '揀料清單（範例）', code: 'ChptPickList', id: 'chpt-pick-list' },
          { label: '儲位圖（範例）', code: 'ChptStorageMap', id: 'chpt-storage-map' },
          { label: '逐時產出看板（範例）', code: 'ChptHourlyBoard', id: 'chpt-hourly-board' },
          { label: '保養計畫（範例）', code: 'ChptPmSchedule', id: 'chpt-pm-schedule' },
          { label: '刀具 / 模具壽命（範例）', code: 'ChptToolLife', id: 'chpt-tool-life' },
          { label: '平準化箱（範例）', code: 'ChptHeijunkaBox', id: 'chpt-heijunka-box' },
          { label: '製程途程卡（範例）', code: 'ChptRouteCard', id: 'chpt-route-card' },
          { label: '簽核流程（範例）', code: 'ChptApprovalFlow', id: 'chpt-approval-flow' },
          { label: '泳道流程圖', code: 'ChptSwimlane', id: 'chpt-swimlane' },
        ],
      },
      {
        to: '/docs/components/theme-tools', icon: '🌗', label: '主題與工具元件',
        anchors: [
          { label: '深色模式切換', code: 'ChptDarkModeToggle', id: 'chpt-darkmodetoggle' },
          { label: '螢幕寬度與偏好', code: 'useBreakpoints / useMediaQuery', id: 'use-breakpoints' },
          { label: '網址同步狀態', code: 'useUrlState', id: 'use-url-state' },
          { label: '本機儲存', code: 'useStorage', id: 'use-storage' },
          { label: '跨分頁同步', code: 'useBroadcast / useTabLeader', id: 'use-broadcast' },
          { label: '復原 / 重做', code: 'useHistory', id: 'use-history' },
          { label: '權限控制', code: 'usePermission / ChptCan / v-can', id: 'use-permission' },
          { label: '報讀公告', code: 'useAnnouncer', id: 'use-announcer' },
          { label: '焦點不會不見', code: 'useKeepFocus / v-disabled', id: 'use-keep-focus' },
          { label: '連點兩下不按錯', code: 'v-tap-guard', id: 'tap-guard' },
          { label: '固定的表頭不蓋住焦點', code: 'v-uncover-focus', id: 'uncover-focus' },
          { label: '浮出的選單不會被切掉', code: 'v-stay-in-view / v-top-layer', id: 'stay-in-view' },
          { label: '打字不會被打斷', code: 'v-value / v-live / isImeKey', id: 'typing' },
          { label: '手機的螢幕鍵盤', code: 'AS_TYPED / useNumberKeyboard / v-above-keyboard', id: 'soft-keyboard' },
          { label: '全螢幕 / 螢幕常亮', code: 'ChptFullscreenToggle / useFullscreen', id: 'use-fullscreen' },
          { label: '現場平板模式', code: 'ChptKioskMode / useKioskMode', id: 'chpt-kiosk-mode' },
          { label: '語音播報', code: 'useSpeech', id: 'use-speech' },
          { label: '語音指令', code: 'useVoiceCommand', id: 'use-voice-command' },
          { label: '提示音', code: 'useBeep / ChptSoundToggle', id: 'use-beep' },
          { label: '登出按鈕', code: 'ChptHeaderLogoutButton', id: 'chpt-headerlogout' },
          { label: '全域設定', code: 'ChptConfigProvider', id: 'chpt-config-provider' },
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
        anchors: [{ label: '垂直分面', code: 'FacetedChart', id: 'faceted-chart' }, { label: '網格分面', code: 'GridFacetChart', id: 'grid-facet-chart' }],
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
        anchors: [{ label: '排行榜', id: 'basic' }, { label: '強調與目標', id: 'emphasis' }, { label: '選取與展開', id: 'interact' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/pie-chart', icon: '🥧', label: '圓餅圖',
        anchors: [{ label: '環圈圖', id: 'basic' }, { label: '圓餅與其他', id: 'pie' }, { label: '選取與展開', id: 'interact' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/spc-charts', icon: '📉', label: 'SPC 管制圖與 Cpk',
        anchors: [
          { label: 'I-MR', id: 'imr' }, { label: 'X̄-R', id: 'xbar' }, { label: 'p 圖', id: 'p' },
          { label: '選取與縮放', id: 'explore' }, { label: '判異規則', id: 'rules' }, { label: '製程能力', id: 'capability' }, { label: 'EWMA / CUSUM', id: 'ewma' }, { label: 'API', id: 'api' },
        ],
      },
      {
        to: '/docs/components/probability-plot', icon: '📐', label: '機率圖（常態檢定）',
        anchors: [{ label: '常態檢定', id: 'normal' }, { label: '比較分配', id: 'compare' }, { label: '百分位與規格', id: 'explore' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/histogram-chart', icon: '📶', label: '直方圖',
        anchors: [{ label: '週期時間分布', id: 'cycle' }, { label: '兩班比較', id: 'compare' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/beeswarm-chart', icon: '🐝', label: '蜂群圖',
        anchors: [{ label: '各作業員週期時間', id: 'operators' }, { label: '模穴尺寸（直式）', id: 'cavities' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/waffle-chart', icon: '🧇', label: '格子圖',
        anchors: [{ label: '良品與不良', id: 'quality' }, { label: '產量達成率', id: 'progress' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/polar-area-chart', icon: '🌹', label: '玫瑰圖',
        anchors: [{ label: '24 小時異常分布', id: 'hours' }, { label: '一週虛驚事件', id: 'weekday' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/diverging-bar-chart', icon: '↔️', label: '發散長條圖',
        anchors: [{ label: '員工滿意度調查', id: 'survey' }, { label: '供應商稽核', id: 'audit' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/chord-diagram', icon: '🔗', label: '和弦圖',
        anchors: [{ label: '不良品流向', id: 'defects' }, { label: '部門支援', id: 'support' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/time-series-chart', icon: '📈', label: '時間序列圖',
        anchors: [{ label: '各線日產量', id: 'output' }, { label: '溫溼度', id: 'sensor' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/hexbin-chart', icon: '⬡', label: '六角密度圖',
        anchors: [{ label: 'SPI 錫膏', id: 'spi' }, { label: '晶圓參數', id: 'wafer' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/circle-pack-chart', icon: '🫧', label: '圓堆積圖',
        anchors: [{ label: '本月不良', id: 'defects' }, { label: '庫存金額', id: 'stock' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/slope-chart', icon: '⟋', label: '斜率圖',
        anchors: [{ label: '各線良率', id: 'yield' }, { label: '改善前後', id: 'kaizen' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/icicle-chart', icon: '🧊', label: '冰柱圖',
        anchors: [{ label: '停機分解', id: 'downtime' }, { label: '營收結構', id: 'revenue' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/radial-bar-chart', icon: '◎', label: '環形長條圖',
        anchors: [{ label: '各線達成率', id: 'attain' }, { label: '訓練完成率', id: 'training' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/punch-card-chart', icon: '⁘', label: '打卡圖',
        anchors: [{ label: '停機時段', id: 'downtime' }, { label: '機台 × 不良', id: 'defects' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/stacked-bar-chart', icon: '▥', label: '堆疊長條圖',
        anchors: [{ label: '每日不良組成', id: 'defects' }, { label: '各線各班產量', id: 'shifts' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/dot-plot-chart', icon: '⋯', label: '點圖',
        anchors: [{ label: '三班不良率', id: 'shifts' }, { label: '今年 vs 去年', id: 'yoy' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/ternary-chart', icon: '△', label: '三元圖',
        anchors: [{ label: '機台時間組成', id: 'machines' }, { label: '不良原因組成', id: 'defects' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/variwide-chart', icon: '▙', label: '寬度可變長條圖',
        anchors: [{ label: '不良率 × 產量', id: 'defects' }, { label: '停機率 × 台數', id: 'downtime' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/cycle-plot-chart', icon: '〰', label: '週期子序列圖',
        anchors: [{ label: '每月不良數', id: 'monthly' }, { label: '星期 × 時段', id: 'weekday' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/scatter-matrix-chart', icon: '⊞', label: '散佈圖矩陣',
        anchors: [{ label: '製程參數', id: 'process' }, { label: '依機台上色', id: 'groups' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/forest-plot-chart', icon: '⊢', label: '信賴區間圖',
        anchors: [{ label: '各機台平均尺寸', id: 'machines' }, { label: '由樣本計算', id: 'samples' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/candlestick-chart', icon: '┃', label: '高低圖',
        anchors: [{ label: '烘箱每日溫度', id: 'oven' }, { label: '由量測彙總', id: 'series' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/dendrogram-chart', icon: '🌿', label: '樹狀分群圖',
        anchors: [{ label: '相似的機台', id: 'machines' }, { label: '距離與合併方式', id: 'options' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/fan-chart', icon: '🪭', label: '分位數帶狀圖',
        anchors: [{ label: '每週尺寸分布', id: 'weekly' }, { label: '預測範圍', id: 'forecast' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/survival-chart', icon: '⏳', label: '存活曲線',
        anchors: [{ label: '供應商壽命比較', id: 'suppliers' }, { label: '單一族群', id: 'single' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/stacked-area-chart', icon: '🏔️', label: '堆疊面積圖',
        anchors: [{ label: '不良類別組成', id: 'defects' }, { label: '產量與流線圖', id: 'modes' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/bland-altman-chart', icon: '⚖️', label: '一致性分析圖',
        anchors: [{ label: '新舊量具比較', id: 'gauges' }, { label: '百分比與分組', id: 'percent' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/radial-heatmap-chart', icon: '🕓', label: '環狀熱度圖',
        anchors: [{ label: '警報時段', id: 'alarms' }, { label: '月份與產線', id: 'months' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/ecdf-chart', icon: '📈', label: '累積分布圖',
        anchors: [{ label: '供應商比較', id: 'suppliers' }, { label: '單組與信賴帶', id: 'single' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/marginal-scatter-chart', icon: '🎯', label: '邊際分布散佈圖',
        anchors: [{ label: '製程參數與板厚', id: 'process' }, { label: '分組與箱數', id: 'groups' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/tornado-chart', icon: '🌪️', label: '龍捲風圖',
        anchors: [{ label: '利潤敏感度', id: 'profit' }, { label: '收合與目標', id: 'yield' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/event-drop-chart', icon: '📍', label: '事件時間軸',
        anchors: [{ label: '機台警報', id: 'alarms' }, { label: '依類型篩選', id: 'shifts' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/box-plot-chart', icon: '📦', label: '箱型圖',
        anchors: [{ label: '箱型圖', id: 'basic' }, { label: '小提琴圖', id: 'violin' }, { label: '選取比較與門檻線', id: 'compare' }, { label: '四分位數算法', id: 'minitab' }, { label: 'API', id: 'api' }],
      },
      {
        to: '/docs/components/waterfall-chart', icon: '🪜', label: '瀑布圖',
        anchors: [{ label: '良率損失', id: 'yield' }, { label: '區間選取', id: 'range' }, { label: '小計與成本', id: 'subtotal' }, { label: 'API', id: 'api' }],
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
        anchors: [{ label: '不良品去向', id: 'defects' }, { label: '追蹤上下游', id: 'trace' }, { label: '物料流向', id: 'material' }, { label: 'API', id: 'api' }],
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
        anchors: [{ label: '匯出', id: 'basic' }, { label: '狀態', id: 'states' }, { label: '定時更新', id: 'live' }, { label: 'Canvas 與自訂', id: 'custom' }, { label: 'API', id: 'api' }],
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
      { to: '/docs/components/gerber-viewer', icon: '🔬', label: 'Gerber 檢視器', code: 'GerberViewer' },
      { to: '/docs/components/pcb-layout', icon: '🖥️', label: 'PCB 佈局檢視器', code: 'PcbLayout' },
      { to: '/docs/components/schematic-viewer', icon: '🔌', label: '電路圖檢視器', code: 'SchematicViewer' },
    ],
  },
  {
    title: 'Excel',
    items: [
      {
        to: '/docs/components/excel-editor', icon: '📑', label: 'Excel 編輯器', code: 'ChptExcelEditor',
        anchors: [
          { label: '完整試算表示範', id: 'excel-demo' },
          { label: '放進自己的資料', id: 'excel-data' },
          { label: '功能特色', id: 'excel-features' },
          { label: '匯出與匯入', code: 'ChptExcelExporter / ChptExcelUploader', id: 'excel-io' },
          { label: '匯入精靈', code: 'ChptImportWizard', id: 'chpt-import-wizard' },
        ],
      },
    ],
  },
  {
    title: '進階範例',
    items: [
      { to: '/docs/components/whiteboard', icon: '📝', label: '白板', code: 'Whiteboard' },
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
        keywords: [
          item.to.split('/').pop().replace(/-/g, ' '),
          ...(item.code ? [item.code] : []),
          ...(item.anchors ?? []).flatMap((a) => (a.code ? [a.label, a.code] : [a.label])),
        ],
      });
      for (const anchor of item.anchors ?? []) {
        out.push({
          id: `${item.to}#${anchor.id}`,
          label: anchor.label,
          group: section.title,
          description: item.label,
          keywords: anchor.code ? [anchor.code] : undefined,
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
 * 只看路徑與錨點：示範把篩選寫進網址 query（useUrlState）時不應該捲回錨點。
 */
watch(
  () => route.path + route.hash,
  () => {
    const id = route.hash ? decodeURIComponent(route.hash.slice(1)) : '';
    if (!id) return;
    let tries = 0;
    const scroll = () => {
      if (document.getElementById(id)) {
        activeAnchor.value = id;
        void revealAndScroll(id, { block: 'start' });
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

/* 檔案路徑、長的識別字放不下一行時自己斷開，不把整頁撐寬 */
main :deep(code) {
  overflow-wrap: break-word;
}

main {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--t-stroke-default)) rgb(var(--t-surface-secondary));
}
main::-webkit-scrollbar { width: 8px; }
main::-webkit-scrollbar-track { background: rgb(var(--t-surface-secondary)); }
main::-webkit-scrollbar-thumb { background: rgb(var(--t-stroke-default)); border-radius: 4px; }
main::-webkit-scrollbar-thumb:hover { background: rgb(var(--t-stroke-medium)); }
</style>
