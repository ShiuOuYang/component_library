<template>
  <div
    class="w-full font-sans flex flex-col text-content-primary"
    :class="[props.containerBgColor, props.containerRounded, props.containerShadow, props.fontSize, sizing?.share ? ['min-h-0', { 'print:!max-h-none': !props.virtual }] : 'mb-5', { 'overflow-clip': onlyTable() }]"
    :style="sizing?.share ? { [sizing.rule]: sizing.value } : undefined"
  >
    <!-- 搜尋和分頁控制區 -->
    <!-- flex-wrap：窄螢幕（手機、平板直式）時工具列換行，不會把分頁與欄位設定推到表格外面 -->
    <div v-if="hasToolbar()" class="flex flex-wrap justify-between items-center gap-2 px-3 py-2 border-b border-stroke-light" :class="props.controlBgColor">
      <div class="flex flex-wrap items-center gap-2.5">
        <!-- 搜尋容器 -->
        <div v-if="props.searchable" class="relative flex items-center">
          <input
            type="text"
            v-bind="AS_TYPED"
            enterkeyhint="search"
            ref="searchInput"
            v-live
            v-model="searchQuery"
            :placeholder="searchPlaceholderText"
            :aria-label="searchPlaceholderText"
            class="w-48 h-7 pl-2.5 border border-stroke-default rounded text-xs text-content-primary bg-surface-primary transition-colors shadow-inner focus:outline-none focus:border-stroke-focus focus:ring-1 focus:ring-stroke-focus"
            :class="searchQuery ? 'pr-7' : 'pr-2.5'"
            @keydown.enter="!isImeKey($event) && performSearch()"
          />
          <!-- 清除鈕：清空後 watch 會重新搜尋（回第 1 頁並送出 search 事件） -->
          <button
            v-if="searchQuery"
            type="button"
            class="absolute right-1 inline-flex h-5 w-5 items-center justify-center rounded text-content-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
            :aria-label="t.table.clearSearch"
            @click="clearSearch"
          >
            <span class="material-symbols-outlined text-sm" aria-hidden="true">close</span>
          </button>
        </div>

        <!-- 勾選狀態：有勾才出現，數字變動時禮貌報讀 -->
        <div v-if="selectionEnabled && props.selectionSummary" class="flex items-center gap-2 text-xs" :class="{ 'min-h-5': !hasControls() }" aria-live="polite">
          <template v-if="selectedKeySet.size > 0">
            <span class="font-medium text-content-secondary">{{ locale.selectedCount(selectedKeySet.size) }}</span>
            <!-- 這一頁都勾了，別頁還有：不用一頁一頁翻 -->
            <button
              v-if="canSelectAll"
              type="button"
              class="rounded px-1.5 py-0.5 text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
              data-select-all
              @click="selectAll"
            >{{ t.bulkActionBar.selectAll(everyKey.length) }}</button>
            <button
              type="button"
              class="rounded px-1.5 py-0.5 text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
              @click="clearSelection"
            >{{ locale.clear }}</button>
            <slot name="selection-actions" :keys="[...selectedKeySet]" :rows="selectedRows" :clear="clearSelection"></slot>
          </template>
          <!-- 這一排只有它的時候，還沒選也把位置留著：勾了第一筆，表格才不會往下跳 -->
          <span v-else-if="!hasControls()" class="text-content-tertiary">{{ locale.selectedCount(0) }}</span>
        </div>

        <slot name="left-controls"></slot>
      </div>

      <div class="ml-auto flex flex-wrap items-center justify-end gap-2.5">
        <!-- 分頁控制區 (top 或 both 時顯示) -->
        <!-- 虛擬捲動不分頁：只顯示總筆數 -->
        <span v-if="props.virtual && props.paginated" class="text-xs text-content-secondary" aria-live="polite">{{ locale.pagination.total(totalItems) }}</span>
        <ChptPagination
          v-else-if="paged && paginationPosition !== 'bottom'"
          variant="compact"
          :aria-label="topNavLabel"
          :current-page="currentPage"
          :items-per-page="pageSize"
          :total-items="totalItems"
          :page-count="groups ? totalPages : undefined"
          bg-color="bg-surface-secondary"
          @update:current-page="handlePageChange"
          @update:items-per-page="handlePageSizeChange"
        />

        <!-- 分組：一次收合、打開每一組 -->
        <button
          v-if="grouping"
          type="button"
          class="inline-flex h-7 items-center gap-1 rounded border border-stroke-default bg-surface-primary px-2 text-xs text-content-primary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-fold-all
          @click="foldAll(!allFolded)"
        >
          <span class="material-symbols-outlined text-base" aria-hidden="true">{{ allFolded ? 'unfold_more' : 'unfold_less' }}</span>
          {{ allFolded ? t.table.group.expandAll : t.table.group.collapseAll }}
        </button>

        <!-- 欄位設定：勾選要顯示的欄位（persistKey 時記在瀏覽器） -->
        <ChptPopover v-if="props.columnSettings" placement="bottom-end" :title="t.table.columnSettings" width="16rem">
          <!-- 點擊由 ChptPopover 外層處理（這裡再綁 toggle 會開了又關） -->
          <template #default="{ attrs }">
            <button
              type="button"
              v-bind="attrs"
              class="inline-flex h-7 items-center gap-1 rounded border border-stroke-default bg-surface-primary px-2 text-xs text-content-primary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            >
              <span class="material-symbols-outlined text-base" aria-hidden="true">view_column</span>
              {{ t.table.columns }}
              <span v-if="hiddenSet.size" class="rounded bg-accent-subtle px-1 text-[10px] text-accent-on-subtle">{{ settingLeaves.length - hiddenSet.size }}/{{ settingLeaves.length }}</span>
            </button>
          </template>
          <template #content>
            <ul class="max-h-64 overflow-y-auto text-sm" role="list" data-fill v-bind="columnRange.bind">
              <li v-for="leaf in settingLeaves" :key="leaf.id">
                <label class="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-surface-secondary pointer-coarse:py-2">
                  <input
                    type="checkbox"
                    class="table-check"
                    :checked="!hiddenSet.has(leaf.id)"
                    v-controlled
                    v-disabled="!hiddenSet.has(leaf.id) && hiddenSet.size >= settingLeaves.length - 1"
                    @change="toggleColumnVisible(leaf.id)"
                  />
                  <span class="truncate text-content-primary">{{ leaf.label }}</span>
                </label>
              </li>
            </ul>
            <div class="mt-2 flex justify-end border-t border-stroke-light pt-2">
              <button
                type="button"
                class="rounded px-2 py-0.5 text-xs text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
                @click="resetColumnSettings"
              >{{ t.table.resetColumns }}</button>
            </div>
          </template>
        </ChptPopover>

        <slot name="right-controls"></slot>
      </div>
    </div>

    <!-- 正在篩選的欄位：捲到右邊、藏起來的欄位也看得到，可以一個一個取消。面板開著時先不多出這一排 -->
    <div
      v-if="props.filterSummary && hasFilters"
      ref="chipsEl"
      :class="[props.controlBgColor, { 'px-3 py-1.5': held ? held.chips : chips.length }]"
      :style="held ? { height: `${held.chips}px`, overflow: 'hidden' } : undefined"
      data-table-filters
    >
      <ChptActiveFilters size="sm" :items="chips" :return-focus="filterHome" @remove="setFilter($event.key, undefined)" @clear="clearFilters" />
    </div>

    <!-- 表格內容：外層放載入遮罩，內層是捲動容器（虛擬捲動、給了 maxHeight 時可上下捲） -->
    <div class="relative w-full mb-0 border-t border-b border-stroke-light" :class="sizing?.share ? ['flex min-h-0 flex-col', { 'flex-1': sizing.rule === 'height' }] : undefined">
    <!-- 本地搜尋、篩選馬上看得到結果：停下來後報讀符合筆數（遠端模式由父層決定何時查詢，不報讀） -->
    <span class="sr-only" aria-live="polite" data-table-live>{{ searchAnnouncement }}</span>
    <!--
      內容超出、出現捲軸時捲動區要能用鍵盤聚焦（方向鍵捲動），並且要有名稱 ——
      手機上寬表格只能左右捲，原本鍵盤與螢幕閱讀器使用者捲不到右邊的欄位
    -->
    <div
      ref="scroller"
      v-uncover-focus
      class="relative w-full overflow-x-auto focus:outline-none"
      :class="{
        'overflow-y-auto': sizing,
        '[overflow-anchor:none]': props.virtual,
        'flex-1': sizing?.share && sizing.rule === 'height',
        'print:!max-h-none print:!overflow-visible': sizing && !props.virtual,
      }"
      :style="boxStyle"
      :tabindex="scrollable ? 0 : undefined"
      :role="scrollable ? 'group' : undefined"
      :aria-label="scrollable ? tableLabel : undefined"
      @scroll.passive="onScroll"
    >
      <table
        ref="tableEl"
        class="w-full border-collapse text-xs whitespace-nowrap min-w-max text-content-primary"
        :class="{ 'table-fixed': props.resizable || held }"
        :aria-label="props.ariaLabel"
        :aria-busy="props.loading || undefined"
        :aria-rowcount="ariaRowCount"
        :role="props.tree ? 'treegrid' : undefined"
      >
        <!--
          🔧 table-layout: fixed 的欄寬只看 <col> 與第一列：多層表頭的葉欄在第二列以後，
          寫在 <th> 上的寬度不算數（子欄被壓到只剩幾 px、拖曳調整也沒反應）
        -->
        <colgroup v-if="props.resizable">
          <col v-for="n in leadCount" :key="`lead-${n}`" style="width: 2.5rem" />
          <col v-for="column in displayColumns" :key="colId(column)" :style="{ width: `${currentWidthOf(column)}px` }" />
          <col />
        </colgroup>
        <colgroup v-else-if="held">
          <col v-for="(width, i) in held.widths" :key="i" :style="{ width: `${width}px` }" />
        </colgroup>

        <!--
          表頭可以多層：columns 裡有 children 的是群組欄，標題橫跨底下所有欄位；
          沒有 children 的葉欄往下延伸到最後一層（rowspan）。排序、欄寬都只在葉欄上。
          sticky 掛在 <thead>：多列表頭時每一列不必各自算 top
        -->
        <thead ref="thead" class="sticky top-0 z-10" :class="{ 'is-sticky-head': sizing }">
          <tr v-for="(row, level) in headerRows" :key="level" :aria-rowindex="ariaRowCount ? level + 1 : undefined">
            <template v-if="level === 0">
              <th
                v-if="expandEnabled"
                scope="col"
                data-lead
                :rowspan="headerDepth > 1 ? headerDepth : undefined"
                class="lead-col header-cell bg-gradient-to-b"
                :class="[props.headerBgGradient, { 'is-fixed': hasFixedStart }]"
                :style="leadFixedStyle(0)"
              ><span class="sr-only">{{ t.table.expand }}</span></th>
              <th
                v-if="selectionEnabled"
                scope="col"
                data-lead
                :rowspan="headerDepth > 1 ? headerDepth : undefined"
                class="lead-col header-cell bg-gradient-to-b"
                :class="[props.headerBgGradient, { 'has-divider': expandEnabled, 'is-fixed': hasFixedStart }]"
                :style="leadFixedStyle(expandEnabled ? 1 : 0)"
              >
                <label v-if="!singleSelect" class="check-hit">
                  <input
                    type="checkbox"
                    class="table-check"
                    :checked="pageSelectionState === 'all'"
                    v-controlled
                    :indeterminate="pageSelectionState === 'some'"
                    v-disabled="selectablePageKeys.length === 0"
                    :aria-label="paged ? locale.selectPage : t.common.selectAll"
                    @change="togglePageSelection"
                  />
                </label>
                <span v-else class="sr-only">{{ locale.select }}</span>
              </th>
            </template>

            <template v-for="cell in row" :key="cell.id">
              <!-- 群組欄：標題置中，橫跨底下的欄位 -->
              <th
                v-if="cell.isGroup"
                v-bind="cell.column.headerProps"
                scope="colgroup"
                :colspan="cell.colspan"
                class="header-cell group-cell font-semibold py-1.5 px-2 text-center whitespace-nowrap"
                :class="[headerBgClass(cell.column), headerTextClass(cell.column, props.groupHeaderTextColor), { 'has-divider': cell.divider }, fixedClassOf(cell.column, true)]"
                :style="[cell.column.style, fixedStyleOf(cell.column, true)]"
              >{{ cell.column.title }}</th>

              <!-- 葉欄：可排序、可調整欄寬。左右內距跟儲存格（<style> 的 td）一樣，靠左、靠右時標題才跟內容對得齊 -->
              <th
                v-else
                :aria-label="isFilterable(cell.column) ? cell.column.title : undefined"
                v-bind="cell.column.headerProps"
                scope="col"
                :rowspan="cell.rowspan > 1 ? cell.rowspan : undefined"
                :data-leaf="leafIndexMap.get(cell.column)"
                :style="[cell.column.style, widthStyle(cell.column), fixedStyleOf(cell.column), headLift(cell.column)]"
                :class="[
                  'header-cell leaf-cell font-medium py-2 px-1.5 whitespace-nowrap',
                  headerBgClass(cell.column),
                  getColumnSortInfo(cell.column.key) !== null ? 'text-accent' : headerTextClass(cell.column, props.headerTextColor),
                  {
                    'is-sortable': isColumnClickable(cell.column),
                    'is-sorted': getColumnSortInfo(cell.column.key) !== null,
                    'relative': props.resizable,
                    'has-divider': cell.divider,
                  },
                  fixedClassOf(cell.column),
                ]"
                :aria-sort="ariaSortFor(cell.column)"
                :tabindex="isColumnClickable(cell.column) ? 0 : undefined"
                @click="handleHeaderClick(cell.column)"
                @keydown.enter.self.prevent="handleHeaderClick(cell.column)"
                @keydown.space.self.prevent="handleHeaderClick(cell.column)"
              >
                <div class="flex items-center gap-1 min-h-[24px]" :class="justifyClass(cell.column)">
                  <span class="truncate">{{ cell.column.title }}</span>

                  <!-- 排序圖示：上下兩個小箭頭，目前的方向亮起；多欄排序時前面標出優先順序 -->
                  <span
                    v-if="isColumnClickable(cell.column)"
                    aria-hidden="true"
                    class="sort-indicator"
                    :class="getColumnSortInfo(cell.column.key)?.direction ? `is-${getColumnSortInfo(cell.column.key)!.direction}` : ''"
                  >
                    <span
                      v-if="sortColumns.length > 1 && getColumnSortInfo(cell.column.key) !== null"
                      class="sort-order"
                    >{{ getColumnSortInfo(cell.column.key)!.index + 1 }}</span>
                    <svg class="sort-arrows" viewBox="0 0 8 14" width="8" height="14" focusable="false">
                      <path class="arrow-up" d="M1 5.5 4 2.5 7 5.5" />
                      <path class="arrow-down" d="M1 8.5 4 11.5 7 8.5" />
                    </svg>
                  </span>
                  <!-- 表頭的名稱只唸標題（aria-label）：不連篩選鈕、打開的面板一起唸 -->
                  <ColumnFilter
                    v-if="isFilterable(cell.column)"
                    :column="cell.column"
                    :filter="innerFilters[cell.column.key!]"
                    :source="filterSource"
                    :class="props.resizable ? 'pointer-coarse:mr-2' : ''"
                    @change="setFilter(cell.column.key!, $event)"
                    @toggle="holdLayout(cell.column.key!, $event)"
                  />
                </div>

                <!-- 欄寬拖曳把手：WAI-ARIA window splitter（可聚焦、左右鍵調整） -->
                <span
                  v-if="props.resizable && cell.column.resizable !== false"
                  role="separator"
                  aria-orientation="vertical"
                  tabindex="0"
                  :aria-label="t.table.resize(cell.column.title)"
                  :aria-valuenow="Math.round(currentWidthOf(cell.column))"
                  :aria-valuemin="minWidthOf(cell.column)"
                  class="col-resizer"
                  @click.stop
                  @pointerdown.stop.prevent="startResize($event, cell.column)"
                  @dblclick.stop="resetWidth(cell.column)"
                  @keydown="onResizerKeydown($event, cell.column)"
                ></span>
              </th>
            </template>

            <!--
              resizable 用 table-layout: fixed；表格又要撐滿容器時，多出來的寬度會被平均分給
              每一欄 —— 拖到 120px 的欄實際變 180px。最後放一個不設寬度的填充欄吃掉剩餘空間
            -->
            <th
              v-if="props.resizable && level === 0"
              role="presentation"
              :rowspan="headerDepth > 1 ? headerDepth : undefined"
              class="filler-col header-cell bg-gradient-to-b"
              :class="[props.headerBgGradient]"
            ></th>
          </tr>
        </thead>
        <tbody v-bind="rangeCheck.bind" :class="{ 'is-held-inside': sizing }">
          <tr v-if="paginatedData.length === 0">
            <td :colspan="totalColumnCount" class="py-5 text-center text-content-tertiary italic bg-surface-secondary">{{ props.loading ? '' : noMatch ? t.table.noMatch : (props.noDataText ?? locale.noData) }}</td>
          </tr>
          <!--
            ⚠️ 原本資料列「只」能透過 table-row 插槽畫出來，沒有預設內容 ——
               照文件只傳 columns + data 時，分頁顯示「共 7 筆」，表身卻是空的（文檔頁的示範就是這樣）。
               現在預設依 columns 畫出每一格；要整列自訂仍可用 table-row，只改某一格用 cell。
               （用 table-row 整列自訂時，勾選欄、展開欄、row-click 都要自己處理）
          -->
          <template v-else>
            <!--
              虛擬捲動：可視範圍外的列不畫，用撐高度的空白列代替，捲軸長度仍是完整資料的長度。
              parity 空白列讓資料列在 DOM 裡的奇偶跟絕對列序一致，斑馬紋才不會隨捲動閃動
            -->
            <template v-if="props.virtual">
              <tr class="virtual-spacer" aria-hidden="true"><td :colspan="totalColumnCount" :style="{ height: `${windowRange.padTop - (pinnedHead ? rowHeightPx : 0)}px` }"></td></tr>
              <tr v-if="(windowRange.start - (pinnedHead ? 1 : 0)) % 2 === 0" class="virtual-spacer" aria-hidden="true"><td :colspan="totalColumnCount"></td></tr>
            </template>
            <template v-for="({ row: item, at, line, key, block }, index) in drawn" :key="key">
              <!-- 分組：組名、幾筆，有合計的欄位寫這一組的小計 -->
              <tr
                v-if="block"
                class="group-row"
                :class="{ 'is-sticky': sizing }"
                :aria-rowindex="ariaRowCount ? headerDepth + line + 1 : undefined"
                :style="props.virtual ? { height: `${rowHeightPx}px` } : undefined"
                :data-group="block.group.name"
              >
                <td v-if="expandEnabled" class="lead-col group-cell" :class="{ 'is-fixed': hasFixedStart }" :style="leadFixedStyle(0)"></td>
                <td v-if="selectionEnabled" class="lead-col group-cell" :class="{ 'is-fixed': hasFixedStart }" :style="leadFixedStyle(expandEnabled ? 1 : 0)">
                  <label v-if="!singleSelect" class="check-hit">
                    <input
                      type="checkbox"
                      class="table-check"
                      :checked="groupChecks.get(block.group) === 'all'"
                      v-controlled
                      :indeterminate="groupChecks.get(block.group) === 'some'"
                      v-disabled="!groupKeys.get(block.group)?.length"
                      :aria-label="t.table.group.select(groupLabel(block.group))"
                      @change="toggleGroupCheck(block.group)"
                    />
                  </label>
                </td>
                <th
                  scope="row"
                  :colspan="groupLabelSpan"
                  class="group-cell group-label"
                  :class="fixedClassOf(displayColumns[groupLabelSpan - 1])"
                  :style="fixedStyleOf(displayColumns[0])"
                >
                  <div class="group-title">
                    <button
                      type="button"
                      class="group-toggle touch-target-sm"
                      :aria-expanded="!block.folded"
                      :aria-label="slots.group ? groupLabel(block.group) : undefined"
                      data-group-toggle
                      @click="toggleGroup(block.group)"
                    >
                      <span class="material-symbols-outlined text-base transition-transform duration-150" :class="{ 'rotate-90': !block.folded }" aria-hidden="true">chevron_right</span>
                      <template v-if="!slots.group">
                        <span v-if="grouping?.column" class="group-field">{{ grouping.column.title }}</span>
                        <span class="group-name">{{ groupLabel(block.group) }}</span>
                        <span v-if="!props.remote" class="group-note">{{ t.table.group.count(block.group.rows.length) }}</span>
                        <span v-if="block.continued" class="group-note">{{ t.table.group.continued }}</span>
                      </template>
                    </button>
                    <slot
                      name="group"
                      :value="block.group.value"
                      :label="groupLabel(block.group)"
                      :rows="block.group.rows"
                      :column="grouping?.column"
                      :collapsed="block.folded"
                      :continued="block.continued"
                    ></slot>
                  </div>
                </th>
                <td
                  v-for="(column, i) in displayColumns.slice(groupLabelSpan)"
                  :key="column.key ?? column.title"
                  class="group-cell"
                  :class="fixedClassOf(column)"
                  :style="[widthStyle(column), alignStyle(column), fixedStyleOf(column)]"
                >
                  <slot
                    v-if="column.summary && !props.remote"
                    name="summary-cell"
                    :column="column"
                    :value="groupSums.get(block.group)?.[i + groupLabelSpan]"
                    :rows="block.group.rows"
                    :group="block.group.value"
                  >{{ formatSummary(column, groupSums.get(block.group)?.[i + groupLabelSpan]) }}</slot>
                </td>
                <td v-if="props.resizable" role="presentation" class="filler-col group-cell"></td>
              </tr>
              <slot v-else name="table-row" :item="item" :index="at">
                <tr
                  class="data-row"
                  :class="[
                    rowClassOf(item, at),
                    {
                      'is-selected': selectedKeySet.has(keyOf(item, at)),
                      'is-clickable': hasRowClickListener,
                    },
                  ]"
                  :aria-selected="selectionEnabled ? selectedKeySet.has(keyOf(item, at)) : undefined"
                  :aria-rowindex="ariaRowCount ? headerDepth + line + 1 : undefined"
                  :aria-level="props.tree ? (metaOf(item)?.level ?? 0) + 1 : undefined"
                  :aria-expanded="props.tree && metaOf(item)?.hasChildren ? metaOf(item)!.expanded : undefined"
                  :style="props.virtual ? { height: `${rowHeightPx}px` } : undefined"
                  :tabindex="hasRowClickListener ? 0 : undefined"
                  @click="onRowClick(item, at, $event)"
                  @keydown.enter.self="onRowClick(item, at, $event)"
                >
                  <td v-if="expandEnabled" class="lead-col" :class="{ 'is-fixed': hasFixedStart }" :style="leadFixedStyle(0)">
                    <button
                      v-if="canExpandRow(item)"
                      type="button"
                      class="expand-toggle"
                      :aria-expanded="expandedKeySet.has(keyOf(item, at))"
                      :aria-controls="expandIdOf(item, at)"
                      :aria-label="expandedKeySet.has(keyOf(item, at)) ? locale.collapseRow : locale.expandRow"
                      @click.stop="toggleExpand(item, at)"
                    >
                      <span
                        class="material-symbols-outlined text-base transition-transform duration-150"
                        :class="{ 'rotate-90': expandedKeySet.has(keyOf(item, at)) }"
                        aria-hidden="true"
                      >chevron_right</span>
                    </button>
                  </td>
                  <td v-if="selectionEnabled" class="lead-col" :class="{ 'is-fixed': hasFixedStart }" :style="leadFixedStyle(expandEnabled ? 1 : 0)">
                    <!-- 手指點整格都是勾選（見 .check-hit），不會按偏變成點整列 -->
                    <label class="check-hit" @click.stop>
                      <input
                        :type="singleSelect ? 'radio' : 'checkbox'"
                        class="table-check"
                        :name="singleSelect ? `${uid}-select` : undefined"
                        :checked="selectedKeySet.has(keyOf(item, at))"
                        v-controlled
                        v-disabled="!canSelectRow(item)"
                        :aria-label="t.table.selectRow(rowLabelOf(item, at))"
                        @change="toggleRow(item, at)"
                      />
                    </label>
                  </td>
                  <td
                    v-for="{ column, span, merging } in mergedCells?.[index] ?? plainCells"
                    :key="column.key ?? column.title"
                    :rowspan="span > 1 ? span : undefined"
                    v-bind="cellPropsOf(column, item, at)"
                    :class="[toneOf(column) ? `tone-cell-${toneOf(column)}` : undefined, fixedClassOf(column), { 'is-merging': merging }]"
                    :style="[column.style, widthStyle(column), alignStyle(column), fixedStyleOf(column)]"
                  >
                    <!-- 樹狀：第一欄依層級縮排，有子列時前面是展開 / 收合鈕 -->
                    <span
                      v-if="props.tree && column === displayColumns[0]"
                      class="tree-cell"
                      :style="{ paddingLeft: `${(metaOf(item)?.level ?? 0) * props.treeIndent}px` }"
                    >
                      <button
                        v-if="metaOf(item)?.hasChildren"
                        type="button"
                        class="tree-toggle touch-target-sm"
                        :aria-expanded="metaOf(item)?.expanded"
                        :aria-label="metaOf(item)?.expanded ? locale.collapseRow : locale.expandRow"
                        @click.stop="toggleTreeRow(item, at)"
                      >
                        <span
                          class="material-symbols-outlined text-base transition-transform duration-150"
                          :class="{ 'rotate-90': metaOf(item)?.expanded }"
                          aria-hidden="true"
                        >chevron_right</span>
                      </button>
                      <span v-else class="tree-toggle-spacer" aria-hidden="true"></span>
                    </span>
                    <!-- 行內編輯：編輯中換成輸入框 / 下拉；可編輯的格子是一顆按鈕（Enter / F2 / 雙擊開始編輯） -->
                    <span v-if="isEditingCell(item, at, column)" class="cell-editor" @click.stop @dblclick.stop>
                      <span class="cell-editor-box">
                        <!-- 原本的內容留著（只是看不見）撐住格子，欄寬、列高才不會一編輯就跳 -->
                        <span class="cell-edit-trigger invisible" aria-hidden="true">
                          <slot
                            name="cell"
                            :item="item"
                            :column="column"
                            :value="column.key ? item[column.key] : undefined"
                          >{{ displayText(item, column) }}</slot>
                        </span>
                        <select
                          v-if="column.editor === 'select'"
                          data-cell-editor
                          class="cell-editor-input"
                          :value="editDraft"
                          v-controlled
                          :aria-label="column.title"
                          :aria-invalid="editError ? 'true' : undefined"
                          :aria-describedby="editError ? `${uid}-edit-error` : undefined"
                          @input="editDraft = ($event.target as HTMLSelectElement).value"
                          @change="editDraft = ($event.target as HTMLSelectElement).value"
                          @keydown="onEditorKeydown"
                          @blur="onEditorBlur"
                        >
                          <option v-for="opt in column.editOptions ?? []" :key="String(opt.value)" :value="String(opt.value)">{{ opt.label }}</option>
                        </select>
                        <input
                          v-else
                          data-cell-editor
                          class="cell-editor-input"
                          :type="column.editor === 'number' ? 'number' : 'text'"
                          enterkeyhint="done"
                          :inputmode="column.editor !== 'number' || Number(item[column.key!]) < 0 ? undefined : 'decimal'"
                          v-value="editDraft"
                          :aria-label="column.title"
                          :aria-invalid="editError ? 'true' : undefined"
                          :aria-describedby="editError ? `${uid}-edit-error` : undefined"
                          @input="editDraft = ($event.target as HTMLInputElement).value"
                          @keydown="onEditorKeydown"
                          @blur="onEditorBlur"
                        />
                      </span>
                      <span v-if="editError" :id="`${uid}-edit-error`" role="alert" class="cell-edit-error">{{ editError }}</span>
                    </span>
                    <button
                      v-else-if="canEditCell(column, item)"
                      type="button"
                      class="cell-edit-trigger"
                      :data-edit-cell="editCellId(item, at, column)"
                      :aria-label="t.table.editCell(column.title, displayText(item, column))"
                      @click="props.editTrigger === 'click' && startEdit(item, at, column)"
                      @dblclick="startEdit(item, at, column)"
                      @keydown="onEditTriggerKeydown($event, item, at, column)"
                    >
                      <slot
                        name="cell"
                        :item="item"
                        :column="column"
                        :value="column.key ? item[column.key] : undefined"
                      >{{ displayText(item, column) }}</slot>
                    </button>
                    <!-- 合併的格子可能比畫面還高：在表格裡捲的時候，字留在看得到的地方 -->
                    <div v-else-if="span > 1" class="merged-text">
                      <slot
                        name="cell"
                        :item="item"
                        :column="column"
                        :value="column.key ? item[column.key] : undefined"
                      >{{ column.key ? item[column.key] : '' }}</slot>
                    </div>
                    <slot
                      v-else
                      name="cell"
                      :item="item"
                      :column="column"
                      :value="column.key ? item[column.key] : undefined"
                    >{{ column.key ? item[column.key] : '' }}</slot>
                  </td>
                  <td v-if="props.resizable" role="presentation" class="filler-col"></td>
                </tr>
                <tr
                  v-if="expandEnabled && expandedKeySet.has(keyOf(item, at))"
                  :id="expandIdOf(item, at)"
                  :ref="(el) => observeExpandRow(el as Element | null, keyOf(item, at))"
                  class="expand-row"
                >
                  <td :colspan="totalColumnCount">
                    <slot name="expand" :item="item" :index="at"></slot>
                  </td>
                </tr>
              </slot>
            </template>
            <tr v-if="props.virtual && windowRange.padBottom > 0" class="virtual-spacer" aria-hidden="true"><td :colspan="totalColumnCount" :style="{ height: `${windowRange.padBottom}px` }"></td></tr>
          </template>
        </tbody>
        <!-- 表格底部 -->
        <tfoot v-if="hasFooterSlot || hasSummary" :class="{ 'is-sticky-foot': sizing }">
          <!-- 合計列：預設對篩選後的全部資料計算（summaryScope='page' 時只算這一頁） -->
          <tr v-if="hasSummary && paginatedData.length" class="summary-row">
            <td v-if="expandEnabled" class="lead-col" :class="{ 'is-fixed': hasFixedStart }" :style="leadFixedStyle(0)"></td>
            <component
              :is="summaryLabelIndex === -1 ? 'th' : 'td'"
              v-if="selectionEnabled"
              :scope="summaryLabelIndex === -1 ? 'row' : undefined"
              class="lead-col"
              :class="{ 'is-fixed': hasFixedStart }"
              :style="leadFixedStyle(expandEnabled ? 1 : 0)"
            >{{ summaryLabelIndex === -1 ? (props.summaryLabel ?? t.table.summary) : '' }}</component>
            <template v-for="(column, i) in displayColumns" :key="column.key ?? column.title">
              <th
                v-if="i === summaryLabelIndex"
                scope="row"
                :class="fixedClassOf(column)"
                :style="[widthStyle(column), alignStyle(column), fixedStyleOf(column)]"
              >{{ props.summaryLabel ?? t.table.summary }}</th>
              <td
                v-else
                :class="[toneOf(column) ? `tone-cell-${toneOf(column)}` : undefined, fixedClassOf(column)]"
                :style="[widthStyle(column), alignStyle(column), fixedStyleOf(column)]"
              >
                <slot v-if="column.summary" name="summary-cell" :column="column" :value="summaryValues[i]" :rows="summaryRows">{{ formatSummary(column, summaryValues[i]) }}</slot>
              </td>
            </template>
            <td v-if="props.resizable" role="presentation" class="filler-col"></td>
          </tr>
          <slot name="footer"></slot>
        </tfoot>
      </table>
    </div>
      <span class="focus-cover" aria-hidden="true"></span>

      <!-- 載入中：保留舊資料在底下（半透明遮罩），避免整張表閃成空白 -->
      <div
        v-if="props.loading"
        class="absolute inset-0 z-20 flex items-center justify-center bg-surface-primary/60"
      >
        <ChptSpinner loading :text="props.loadingText ?? locale.loading" />
      </div>
    </div>

    <!-- 分頁控制區 (下方) -->
    <div v-if="hasBottomBar()" class="flex flex-wrap justify-between items-center gap-2 px-3 py-2 border-t border-stroke-light" :class="props.bottomControlBgColor">
      <div class="flex flex-wrap items-center gap-2.5">
        <slot name="bottom-left-controls"></slot>
      </div>

      <div class="ml-auto flex flex-wrap items-center justify-end gap-2.5">
        <ChptPagination
          v-if="paged"
          variant="compact"
          :aria-label="bottomNavLabel"
          :current-page="currentPage"
          :items-per-page="pageSize"
          :total-items="totalItems"
          :page-count="groups ? totalPages : undefined"
          bg-color="bg-surface-primary"
          @update:current-page="handlePageChange"
          @update:items-per-page="handlePageSizeChange"
        />

        <slot name="bottom-right-controls"></slot>
      </div>
    </div>

    <!-- 其他模態框或彈出內容的插槽 -->
    <slot name="modals"></slot>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, shallowReactive, shallowRef, useSlots, onMounted, onBeforeUnmount, onBeforeUpdate, onUpdated, getCurrentInstance, useId, nextTick } from 'vue'
import ChptActiveFilters, { type ActiveFilterItem } from './ChptActiveFilters.vue'
import ChptPagination from './ChptPagination.vue'
import ChptSpinner from './ChptSpinner.vue'
import ChptPopover from './ChptPopover.vue'
import ColumnFilter from './table/ColumnFilter.vue'
import { useHeldLayout } from './table/useHeldLayout'
import { boundsOf, choicesOf, isFiltering, nameOf, testOf, type ColumnFilter as Filter, type ColumnFilters, type FilterKind, type FilterSource } from './table/columnFilters'
import { compareKeys, isNothing, orderKey, orderTypeOf, readDate, type OrderType } from './table/columnOrder'
import { mergeSpans } from './table/mergeCells'
import { blocksOf, GroupHead, groupRows, linesOf, sizeOfGroups, type GroupBlock, type RowGroup } from './table/rowGroups'
import { vDisabled } from '../shared/disabled'
import { AS_TYPED, isImeKey, isShortcut, vLive, vValue } from '../shared/typing'
import { useConfig, useLocale } from '../shared/config'
import { readStoredJSON, writeStoredJSON } from '../shared/safeStorage'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRangeCheck } from '../shared/useRangeCheck'
import { copyOf, nearest, rowMark, sameContent, uniqueKeys } from '../shared/sameRow'
import { useRowAnchor } from '../shared/useRowAnchor'
import { useRowKeys } from '../shared/useRowKeys'
import { useSteadyPlace } from '../shared/useSteadyPlace'
import { vUncoverFocus } from '../shared/uncoverFocus'
import { vControlled } from '../shared/controlled'
import { localeNumber } from '../shared/intl'
import type { SelectOption } from '../shared/types/ui.types'

/**
 * ChptTable - 資料表格：排序、篩選、分頁、分組、勾選、展開列、樹狀、合計、合併儲存格、欄位設定、編輯儲存格、虛擬捲動、伺服器端模式
 */

// === 型別定義 ===
export type DataRow = Record<string, unknown>

export interface Column {
  key?: string
  title: string
  sortable?: boolean
  sortType?: 'string' | 'number' | 'date'
  style?: string | Record<string, string>
  /** 初始欄寬（px）；resizable 時為拖曳起點 */
  width?: number
  /** 拖曳時的最小欄寬（px，預設 48，有篩選鈕的 72） */
  minWidth?: number
  /** resizable 開啟時，個別欄位可設 false 不給拖 */
  resizable?: boolean
  /** 表頭與儲存格的對齊（預設置中）；同 Vuetify 用 start / end，也接受 left / right。數字欄通常靠右（end） */
  align?: ColumnAlign
  /**
   * 子欄位：有 children 的是群組欄（多層表頭，同 Vuetify 的 headers.children），
   * 標題橫跨底下所有欄位，本身不排序、不顯示資料。可以一直往下巢狀
   */
  children?: Column[]
  /**
   * 這一欄表頭 <th> 的屬性（同 Vuetify 的 headerProps）：class、style、title、data-* 都可以。
   * class 或 style 裡有底色、文字色時，取代表格預設的表頭顏色 —— 例如 { class: 'bg-success-subtle text-success-on-subtle' }
   */
  headerProps?: Record<string, unknown>
  /**
   * 整欄的顏色：表頭用這個色系的淡底與深色字，儲存格加上同色系的半透明淡底（斑馬紋、hover 仍看得出來）。
   * 設在群組欄時底下所有欄位一起變色（子欄位可以再指定別的顏色）；深淺主題自動切換
   */
  color?: ColumnColor
  /** 這一欄每個儲存格 <td> 的屬性（同 Vuetify 的 cellProps）；給函式時依那一列決定 */
  cellProps?: Record<string, unknown> | ((ctx: CellContext) => Record<string, unknown> | undefined)
  /**
   * 固定欄：橫向捲動時固定在左側（'start'）或右側（'end'）；也接受 'left' / 'right' / true（= start）。
   * 設在最上層欄位（含群組）；固定在左的自動排到最前面、右的排到最後面
   */
  fixed?: ColumnFixed
  /**
   * 欄名旁的篩選；沒寫的看整張表的 filterable。true 照內容決定：文字給勾選清單，數字、日期給範圍；
   * 也可以指定 'list'（勾選清單）、'range'（從～到）、'text'（包含哪些字）
   */
  filterable?: boolean | FilterKind
  /** 勾選清單的選項：要用別的名稱、固定順序，或 remote 時列出全部（前端只有這一頁的資料） */
  filterOptions?: (SelectOption<string | number | boolean> | string | number)[]
  /**
   * 上下相同的格子合併成一格。左邊合併的欄位不一樣時，右邊就算一樣也分開；可以編輯的格子不合併。
   * 給函式時，回傳的值一樣才合併（例如同一張工單才合併機台）。樹狀資料不合併
   */
  merge?: boolean | ((item: DataRow) => unknown)
  /** 合計列：這一欄的彙總方式；有任何欄位設定時，表格底部出現合計列，分組時每一組也有小計 */
  summary?: SummaryType | ((values: unknown[], rows: DataRow[]) => unknown)
  /** 合計值的顯示格式；不給時數字依語系加千分位、最多 2 位小數 */
  summaryFormat?: (value: unknown) => string
  /**
   * 行內編輯：這一欄的格子可以直接改（需要 key）。給函式時依那一列決定（例如已結案的列不能改）。
   * 改完送出 cell-change，表格不會自己改資料 —— 由父層更新 data
   */
  editable?: boolean | ((item: DataRow) => boolean)
  /** 編輯器：文字（預設）、數字、下拉 */
  editor?: 'text' | 'number' | 'select'
  /** editor 為 'select' 時的選項 */
  editOptions?: { label: string; value: string | number }[]
  /**
   * 送出前檢查：回傳字串（錯誤訊息）或 false 時不送出，留在編輯狀態並顯示訊息；
   * 回傳 true / undefined 表示通過
   */
  validate?: (value: unknown, item: DataRow) => string | boolean | undefined | void
}

/** cell-change 事件內容 */
export interface CellChangeEvent {
  item: DataRow
  key: string
  value: unknown
  oldValue: unknown
  column: Column
  index: number
}

export type ColumnFixed = 'start' | 'end' | 'left' | 'right' | boolean

/** 內建的合計方式：加總、平均、最小、最大、非空值筆數 */
export type SummaryType = 'sum' | 'avg' | 'min' | 'max' | 'count'

export type ColumnAlign = 'start' | 'center' | 'end' | 'left' | 'right'

/** 欄位顏色（語意色） */
export type ColumnColor = 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'

/** cellProps 函式拿到的內容 */
export interface CellContext {
  item: DataRow
  value: unknown
  column: Column
  index: number
}

export type RowKey = string | number

export interface SortItem {
  key: string
  direction: 'asc' | 'desc'
}

export interface DefaultSort {
  column: string | null
  direction: 'asc' | 'desc'
}

/** remote 模式下，任何會影響查詢的變動都會送出這個 payload（交給 API） */
export interface ChangeEvent {
  page: number
  pageSize: number
  sortColumns: SortItem[]
  query: string
  /** 每一欄的篩選：欄位的 key 對應勾選的值（沒有資料的是 null）、包含的字，或 { from, to } */
  filters: ColumnFilters
  /** 這次是因為什麼而變動 */
  reason: 'page' | 'pageSize' | 'sort' | 'search' | 'filter'
}

export interface SortEvent {
  // 多欄排序陣列（依照點擊順序）
  sortColumns: SortItem[]
  // 向下相容：第一個排序欄位
  column: string | null
  direction: 'asc' | 'desc'
  columnConfig: Column
  enabledColumns: string[]
}

// === Props ===
/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<{
  // 表格數據
  data?: DataRow[]
  // 表格列配置
  columns?: Column[]
  /** 搜尋框；頁面自己有查詢條件、資料只有幾筆時關掉 */
  searchable?: boolean
  /** 分頁；關掉就一次列出全部，也不顯示總筆數。資料多時不要關（每一列都會畫出來），或改用 virtual */
  paginated?: boolean
  /** 點欄名排序；個別欄位另外用 column.sortable 決定 */
  sortable?: boolean
  // 搜尋提示文字
  searchPlaceholder?: string
  // 無數據時顯示的文字
  noDataText?: string
  // 默認每頁顯示數量
  defaultPageSize?: number
  // 自訂過濾器函數
  customFilter?: ((data: DataRow[], query: string) => DataRow[]) | null
  // 默認排序欄位
  defaultSort?: DefaultSort
  // 分頁控制項位置: 'top' | 'bottom' | 'both'
  paginationPosition?: 'top' | 'bottom' | 'both'
  /**
   * 分頁導航（<nav>）的名稱。同一頁有多個表格時請各給一個（例如「工單分頁」），
   * 螢幕閱讀器的地標清單才分得出是哪個表格的分頁（WCAG landmark 名稱要唯一）。
   */
  paginationLabel?: string
  // 表格容器背景色
  containerBgColor?: string
  // 表格容器圓角
  containerRounded?: string
  // 表格容器陰影
  containerShadow?: string
  // 表頭背景漸層色
  headerBgGradient?: string
  // 表頭文字顏色
  headerTextColor?: string
  /** 群組表頭（有 children 的欄位）的文字顏色 */
  groupHeaderTextColor?: string
  // 偶數行背景色
  evenRowBgColor?: string
  // Hover 行背景色
  hoverRowBgColor?: string
  // 控制列背景色
  controlBgColor?: string
  // 底部控制列背景色
  bottomControlBgColor?: string
  // 字體大小
  fontSize?: string

  // ===== 企業用擴充 =====
  /** 每列的唯一鍵：欄位名或函式。勾選 / 展開跨頁保留都靠它（預設 'id'，沒有時退回列序） */
  rowKey?: string | ((row: DataRow) => RowKey)
  /** 勾選列：true 為多選（含全選本頁），'single' 為單選 */
  selectable?: boolean | 'single'
  /** 已勾選的鍵（v-model:selected-keys） */
  selectedKeys?: RowKey[]
  /** 哪些列可以勾（例如已結案的不給勾） */
  isRowSelectable?: (row: DataRow) => boolean
  /** 上方顯示「已選 N 筆 / 清除」摘要；改用 ChptBulkActionBar 時關掉，避免重複顯示與報讀 */
  selectionSummary?: boolean
  /** 已展開的鍵（v-model:expanded-keys）；有 #expand 插槽才會出現展開欄 */
  expandedKeys?: RowKey[]
  /** 哪些列可以展開 */
  isRowExpandable?: (row: DataRow) => boolean
  /** 伺服器端模式：不在前端過濾 / 排序 / 分頁，改送 change 事件，data 只放當頁 */
  remote?: boolean
  /** 伺服器端模式的總筆數（分頁用） */
  total?: number
  /** 載入中：表格蓋上半透明遮罩與 Spinner，並設 aria-busy */
  loading?: boolean
  loadingText?: string
  /**
   * 表格的無障礙名稱（螢幕閱讀器讀「員工清單 表格」）；也用來命名可捲動的區域。
   * 一頁有多個表格時請給，否則只聽得到「表格」分不出是哪一個
   */
  ariaLabel?: string
  /** 可拖曳調整欄寬（也可 Tab 到把手用 ← → 調整，雙擊還原） */
  resizable?: boolean
  /** 每列額外的 class（例如依狀態上色） */
  rowClass?: string | ((row: DataRow, index: number) => string | Record<string, boolean> | undefined)

  /**
   * 表格（含表頭）最高到哪裡，超過就在裡面上下捲，表頭與合計列留著；資料少時跟著變矮。
   * 數字是 px，也可以給 '60vh' 這類 CSS 值；百分比算整個元件（含工具列、分頁），'100%' 就是最高填滿外層（外層要有固定高度）
   */
  maxHeight?: number | string

  // ===== 分組 =====
  /**
   * 依這一欄（欄位的 key）分組：同一組的排在一起，前面一列寫組名、幾筆，有 summary 的欄位寫小計，可以收合。
   * 要算的（依月份、依班別）給函式。樹狀資料不分組
   */
  groupBy?: string | ((row: DataRow) => unknown)
  /** 收合的組：那一欄的值，沒有資料的是 null（v-model:collapsed-groups） */
  collapsedGroups?: (string | number | boolean | null)[]
  /** 一開始全部收合，之後才出現的組也是；綁了 collapsedGroups 時照它的 */
  defaultCollapseAll?: boolean

  // ===== 虛擬捲動 =====
  /**
   * 虛擬捲動：不分頁，表身固定高度可上下捲，只畫看得到的列（上萬筆也順）。
   * 每一列固定 rowHeight 高 —— 這是能直接算出捲動位置的前提；展開的明細列高度會自動量測
   */
  virtual?: boolean
  /** virtual 時表格（含表頭）的高度（CSS 值）；百分比算整個元件，'100%' 是填滿外層。資料少時要跟著變矮，改給 maxHeight */
  height?: string
  /** virtual 時每一列的高度（px）。儲存格內容比這個高時會撐高列、捲動位置會偏移，請配合內容設定 */
  rowHeight?: number
  /** virtual 時可視範圍上下各多畫幾列（捲快時不會看到空白） */
  overscan?: number
  /** virtual 時距離底部多少 px 送出 reach-bottom（無限捲動載入下一批） */
  reachBottomThreshold?: number

  // ===== 每一欄的篩選 =====
  /** 欄名旁顯示篩選鈕（需要 key）；個別欄位另外用 column.filterable 決定 */
  filterable?: boolean
  /** 每一欄的篩選（v-model:filters），例如 { status: ['異常', null], qty: { from: 100 }, name: '馬達' } */
  filters?: ColumnFilters
  /** 正在篩選的欄位列在表格上方，可以一個一個取消；自己用 ChptActiveFilters 列出來時關掉 */
  filterSummary?: boolean

  // ===== 欄位設定 =====
  /** 右上角顯示「欄位」按鈕，讓使用者勾選要顯示的欄位 */
  columnSettings?: boolean
  /** 隱藏的欄位（欄位的 key，沒有 key 時用 title；v-model:hidden-columns） */
  hiddenColumns?: string[]
  /**
   * 把隱藏的欄位與拖曳過的欄寬記在瀏覽器（localStorage，鍵為 chpt-table:{persistKey}），
   * 重新整理後還在。同一個系統裡每張表格給不同的值
   */
  persistKey?: string

  // ===== 樹狀資料 =====
  /**
   * 樹狀資料（例如 BOM 階層）：childrenKey 裡的子列縮排顯示在父列下方，第一欄有展開 / 收合鈕。
   * 排序在同一層的兄弟之間進行；搜尋保留符合的列與它的上層並自動展開；分頁以最上層計算。
   * 請給 rowKey（展開狀態、勾選都靠它）
   */
  tree?: boolean
  /** 子列的欄位名稱 */
  childrenKey?: string
  /** 已展開的樹節點（v-model:tree-expanded-keys） */
  treeExpandedKeys?: RowKey[]
  /** 一開始全部展開（沒給 treeExpandedKeys 時） */
  defaultExpandAll?: boolean
  /** 每一層的縮排（px） */
  treeIndent?: number

  // ===== 合計列 =====
  /** 合計列第一格的文字（預設取語系：合計） */
  summaryLabel?: string
  /** 合計的範圍：all 為篩選後的全部資料（預設）、page 為目前這一頁 */
  summaryScope?: 'all' | 'page'

  // ===== 行內編輯 =====
  /** 可編輯的格子怎麼開始編輯：雙擊（預設，單擊仍可選列 / 觸發 row-click）或單擊。鍵盤一律是 Enter / F2 */
  editTrigger?: 'dblclick' | 'click'
}>(), {
  data: () => [],
  columns: () => [],
  searchable: true,
  paginated: true,
  sortable: true,
  editTrigger: 'dblclick',
  // 文字預設取自 ChptConfigProvider 的 locale（預設繁中）
  searchPlaceholder: undefined,
  noDataText: undefined,
  defaultPageSize: 5,
  customFilter: null,
  defaultSort: () => ({ column: null, direction: 'asc' }),
  paginationPosition: 'top',
  paginationLabel: '',
  containerBgColor: 'bg-surface-primary',
  containerRounded: 'rounded-lg',
  containerShadow: 'shadow-sm',
  headerBgGradient: 'from-accent-subtle to-accent-subtle',
  headerTextColor: 'text-content-primary',
  groupHeaderTextColor: 'text-accent',
  // ⚠️ 原本寫死 rgb(250 250 250) / rgb(232 245 239)：深色模式下偶數列與 hover 列還是淺色，
  //    整張表變成黑白相間。check:theme 只掃 Tailwind class，抓不到這種色值，要用主題變數
  evenRowBgColor: 'rgb(var(--t-surface-secondary))',
  hoverRowBgColor: 'rgb(var(--t-accent-subtle))',
  controlBgColor: 'bg-surface-primary',
  bottomControlBgColor: 'bg-surface-secondary',
  fontSize: 'text-xs',
  rowKey: 'id',
  selectable: false,
  selectedKeys: undefined,
  isRowSelectable: undefined,
  selectionSummary: true,
  expandedKeys: undefined,
  isRowExpandable: undefined,
  remote: false,
  total: undefined,
  loading: false,
  loadingText: undefined,
  resizable: false,
  rowClass: undefined,
  maxHeight: undefined,
  groupBy: undefined,
  collapsedGroups: undefined,
  defaultCollapseAll: false,
  virtual: false,
  height: '28rem',
  rowHeight: 32,
  overscan: 8,
  reachBottomThreshold: 120,
  summaryLabel: undefined,
  summaryScope: 'all',
  filterable: false,
  filters: undefined,
  filterSummary: true,
  columnSettings: false,
  hiddenColumns: undefined,
  persistKey: undefined,
  tree: false,
  childrenKey: 'children',
  treeExpandedKeys: undefined,
  defaultExpandAll: false,
  treeIndent: 16,
  ariaLabel: undefined,
})

const config = useConfig()
const locale = computed(() => config.value.locale)

/** 上下都有分頁時兩個 <nav> 要不同名；有給 paginationLabel 就用它當前綴 */
const topNavLabel = computed(() => {
  if (props.paginationPosition !== 'both') return props.paginationLabel || undefined
  const top = locale.value.pagination.navTop
  return props.paginationLabel ? `${props.paginationLabel}（${top}）` : top
})
const bottomNavLabel = computed(() => {
  if (props.paginationPosition !== 'both') return props.paginationLabel || undefined
  const bottom = locale.value.pagination.navBottom
  return props.paginationLabel ? `${props.paginationLabel}（${bottom}）` : bottom
})
const searchPlaceholderText = computed(() => props.searchPlaceholder ?? locale.value.searchPlaceholder)

const emit = defineEmits<{
  'update:page': [page: number]
  'update:pageSize': [pageSize: number]
  'search': [query: string]
  'sort': [info: SortEvent]
  'change': [info: ChangeEvent]
  'update:selectedKeys': [keys: RowKey[]]
  'selection-change': [keys: RowKey[], rows: DataRow[]]
  'update:expandedKeys': [keys: RowKey[]]
  'row-click': [row: DataRow, index: number, event: MouseEvent | KeyboardEvent]
  'column-resize': [info: { key: string; width: number }]
  /** virtual 時捲到接近底部（loading 時不送；新資料進來前只送一次） */
  'reach-bottom': []
  /** 樹節點展開 / 收合 */
  'update:treeExpandedKeys': [keys: RowKey[]]
  /** 使用者收合、打開了某一組 */
  'update:collapsedGroups': [groups: (string | number | boolean | null)[]]
  /** 使用者改了某一欄的篩選 */
  'update:filters': [filters: ColumnFilters]
  /** 使用者在欄位設定裡顯示 / 隱藏欄位 */
  'update:hiddenColumns': [keys: string[]]
  /** 行內編輯送出（值有變才送）；表格不會自己改資料 */
  'cell-change': [info: CellChangeEvent]
}>()
useKeepFocus()

// 獲取插槽信息
const slots = useSlots()
/** 上面那一排有沒有搜尋、分頁、按鈕這些。插槽有沒有給不會觸發 computed 重算，所以寫成函式，畫面更新時再看 */
const hasControls = (): boolean =>
  props.searchable || props.columnSettings || (paged.value && props.paginationPosition !== 'bottom') || (props.virtual && props.paginated) || !!slots['left-controls'] || !!slots['right-controls']
/** 都關掉了就整排不畫 */
const hasToolbar = (): boolean => hasControls() || (selectionEnabled.value && props.selectionSummary)
const hasBottomBar = (): boolean =>
  props.paginationPosition !== 'top' && (props.paginated || !!slots['bottom-left-controls'] || !!slots['bottom-right-controls'])
/**
 * 上下都沒有東西、只剩表格：表頭就在最上面，方角要跟著外框的圓角切掉。
 * 用 overflow-clip，不用 hidden：hidden 會讓外框在高度有限的容器裡被壓扁，少掉下面幾列還捲不到。
 */
const onlyTable = (): boolean => !hasToolbar() && !hasBottomBar()
const hasFooterSlot = computed(() => !!slots.footer)


// 搜尋和分頁狀態
const searchQuery = ref<string>('')
const currentPage = ref<number>(1)
const pageSize = ref<number>(props.defaultPageSize)

// 排序狀態 - 支援多欄排序，依照點擊順序決定優先級
const sortColumns = ref<SortItem[]>(
  props.defaultSort.column
    ? [{ key: props.defaultSort.column, direction: props.defaultSort.direction }]
    : []
)

// 向下相容的 computed：取第一個排序欄位
/**
 * 欄位的 aria-sort 值。
 *
 * 原本表頭只有 @click，既沒有 tabindex 也沒有鍵盤事件 —— 排序功能對鍵盤
 * 使用者完全不存在；而排序狀態只靠視覺上的 ▲▼ 表示，螢幕閱讀器讀不到。
 * 注意不要在 <th> 上覆寫 role（例如改成 button），那會破壞表格語意；
 * 讓它維持 columnheader，再以 tabindex + keydown 提供鍵盤操作即可。
 */
function ariaSortFor(column: Column): 'ascending' | 'descending' | 'none' | undefined {
  // 只有可排序的欄位才需要 aria-sort；不可排序的欄位不應出現這個屬性
  if (!isColumnClickable(column)) return undefined
  const info = getColumnSortInfo(column.key)
  if (info === null) return 'none'
  return info.direction === 'asc' ? 'ascending' : 'descending'
}

const sortColumn = computed(() => sortColumns.value.length > 0 ? sortColumns.value[0].key : null)
const sortDirection = computed(() => sortColumns.value.length > 0 ? sortColumns.value[0].direction : 'asc')

// 查詢某欄位在多欄排序中的資訊
function getColumnSortInfo(columnKey: string | undefined): { index: number; direction: 'asc' | 'desc' } | null {
  if (!columnKey) return null
  const idx = sortColumns.value.findIndex(s => s.key === columnKey)
  if (idx === -1) return null
  return { index: idx, direction: sortColumns.value[idx].direction }
}

// 啟用排序的欄位集合 - 初始化時自動啟用所有有 key 的欄位
const enabledSortColumns = ref<Set<string>>(new Set())

/** 有 children 的是群組欄 */
const isGroup = (column: Column): boolean => !!column.children && column.children.length > 0

type FixedSide = 'start' | 'end'
function fixedSideOf(value: ColumnFixed | undefined): FixedSide | undefined {
  if (value === true || value === 'start' || value === 'left') return 'start'
  if (value === 'end' || value === 'right') return 'end'
  return undefined
}

/** 最上層欄位：固定在左的排到最前面、固定在右的排到最後面（其餘維持原順序） */
const orderedColumns = computed<Column[]>(() => {
  const cols = props.columns
  if (!cols.some((c) => fixedSideOf(c.fixed))) return cols
  return [
    ...cols.filter((c) => fixedSideOf(c.fixed) === 'start'),
    ...cols.filter((c) => !fixedSideOf(c.fixed)),
    ...cols.filter((c) => fixedSideOf(c.fixed) === 'end'),
  ]
})

/** 底下的葉欄（真正顯示資料的欄位），依左到右的順序 */
function leavesOf(columns: Column[]): Column[] {
  return columns.flatMap((c) => (isGroup(c) ? leavesOf(c.children!) : [c]))
}

/** 表頭有幾層 */
function depthOf(columns: Column[]): number {
  return columns.reduce((max, c) => Math.max(max, isGroup(c) ? 1 + depthOf(c.children!) : 1), 0)
}

// ===== 欄位設定與記憶 =====
interface PersistedSettings { hidden?: string[]; widths?: Record<string, number> }
const storageKey = computed(() => (props.persistKey ? `chpt-table:${props.persistKey}` : ''))

/** 讀記住的設定；私密瀏覽、儲存空間被停用時 localStorage 會丟錯 —— 讀不到就當沒有 */
function readPersisted(): PersistedSettings {
  if (!storageKey.value) return {}
  return readStoredJSON<PersistedSettings>(storageKey.value, {}, (v) => !!v && typeof v === 'object' && !Array.isArray(v))
}
const persisted = readPersisted()

const innerHidden = ref<string[]>(props.hiddenColumns ?? (Array.isArray(persisted.hidden) ? persisted.hidden : []))
watch(() => props.hiddenColumns, (keys) => { if (keys) innerHidden.value = [...keys] })
const hiddenSet = computed(() => new Set(innerHidden.value))

/** 欄位設定清單：所有葉欄（多層表頭時標上群組名稱） */
const settingLeaves = computed(() => {
  const out: { id: string; label: string }[] = []
  const walk = (cols: Column[], prefix: string) => {
    for (const c of cols) {
      if (isGroup(c)) walk(c.children!, `${prefix}${c.title} / `)
      else out.push({ id: colId(c), label: `${prefix}${c.title}` })
    }
  }
  walk(orderedColumns.value, '')
  return out
})

function setHidden(keys: string[]): void {
  innerHidden.value = keys
  emit('update:hiddenColumns', [...keys])
}

const columnRange = useRangeCheck<string>(() => settingLeaves.value.map((leaf) => leaf.id))
function toggleColumnVisible(id: string): void {
  const { keys, on } = columnRange.pick(id, (key) => !hiddenSet.value.has(key))
  if (on) return setHidden(innerHidden.value.filter((key) => !keys.includes(key)))
  const next = new Set([...innerHidden.value, ...keys])
  // 至少留一欄（全部隱藏的表格沒有意義，也拿不回欄位設定以外的東西）
  if (settingLeaves.value.every((leaf) => next.has(leaf.id))) next.delete(id)
  if (next.size !== hiddenSet.value.size) setHidden([...next])
}

function resetColumnSettings(): void {
  setHidden([])
  colWidths.value = {}
}

/** 去掉隱藏的葉欄；群組底下都隱藏時整個群組拿掉（群組是複製的，葉欄仍是原本的物件） */
function pruneHidden(cols: Column[]): Column[] {
  if (!hiddenSet.value.size) return cols
  return cols.flatMap((c) => {
    if (isGroup(c)) {
      const kids = pruneHidden(c.children!)
      return kids.length ? [{ ...c, children: kids }] : []
    }
    return hiddenSet.value.has(colId(c)) ? [] : [c]
  })
}
const visibleColumns = computed(() => pruneHidden(orderedColumns.value))

// 如果父組件沒有傳 columns，自動從資料第一筆的 key 生成；有群組欄時只取葉欄
const displayColumns = computed<Column[]>(() => {
  if (props.columns && props.columns.length > 0) {
    return leavesOf(visibleColumns.value)
  }
  if (props.data && props.data.length > 0) {
    return Object.keys(props.data[0]).map(key => ({ key, title: key }))
  }
  return []
})

/** 每個欄位實際的顏色：自己有指定就用自己的，否則沿用最近的群組 */
const colorMap = computed(() => {
  const map = new Map<Column, ColumnColor>()
  const walk = (columns: Column[], inherited: ColumnColor | undefined) => {
    for (const c of columns) {
      const color = c.color ?? inherited
      if (color) map.set(c, color)
      if (isGroup(c)) walk(c.children!, color)
    }
  }
  walk(visibleColumns.value, undefined)
  return map
})

const toneOf = (column: Column): ColumnColor | undefined => colorMap.value.get(column)

interface HeaderCell {
  id: string
  column: Column
  isGroup: boolean
  colspan: number
  rowspan: number
  /** 左邊要不要畫分隔線（表格最左邊那格不用） */
  divider: boolean
}

const headerDepth = computed(() => Math.max(1, visibleColumns.value.length ? depthOf(visibleColumns.value) : 1))

/**
 * 表頭的每一列：群組欄的 colspan 是底下的葉欄數；葉欄的 rowspan 延伸到最後一層。
 * 沒有群組欄時只有一列，與原本的單層表頭相同
 */
const headerRows = computed<HeaderCell[][]>(() => {
  const source = props.columns.length ? visibleColumns.value : displayColumns.value
  const depth = headerDepth.value
  const rows: HeaderCell[][] = Array.from({ length: depth }, () => [])
  const lead = (expandEnabled.value ? 1 : 0) + (selectionEnabled.value ? 1 : 0)
  let leafIndex = 0
  const walk = (columns: Column[], level: number, path: string) => {
    const names = uniqueKeys(columns.map(colId))
    columns.forEach((column, i) => {
      const id = `${path}${names[i]}`
      const divider = leafIndex > 0 || lead > 0
      if (isGroup(column)) {
        rows[level].push({ id, column, isGroup: true, colspan: leavesOf(column.children!).length, rowspan: 1, divider })
        walk(column.children!, level + 1, `${id}/`)
      } else {
        rows[level].push({ id, column, isGroup: false, colspan: 1, rowspan: depth - level, divider })
        leafIndex++
      }
    })
  }
  walk(source, 0, '')
  return rows
})

/** 把 class 綁定（字串、陣列、物件）攤平成 class 名稱 */
function classNames(value: unknown): string[] {
  if (!value) return []
  if (typeof value === 'string') return value.split(/\s+/).filter(Boolean)
  if (Array.isArray(value)) return value.flatMap(classNames)
  if (typeof value === 'object') return Object.entries(value as Record<string, unknown>).filter(([, on]) => on).map(([name]) => name)
  return []
}

/** style 綁定（字串、物件、陣列）裡有哪些屬性（kebab-case） */
function styleKeys(value: unknown): string[] {
  if (!value) return []
  if (typeof value === 'string') return value.split(';').map((d) => d.split(':')[0].trim().toLowerCase()).filter(Boolean)
  if (Array.isArray(value)) return value.flatMap(styleKeys)
  if (typeof value === 'object') return Object.keys(value).map((k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`))
  return []
}

/** text- 開頭但不是顏色的 Tailwind class（字級、對齊、換行） */
const NON_COLOR_TEXT = /^text-(xs|sm|base|lg|[2-9]?xl|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip)$/

/** headerProps 有沒有自己指定底色、文字色（有的話不套表格預設，免得兩個 class 打架） */
function customHeaderColors(column: Column): { bg: boolean; text: boolean } {
  const hp = column.headerProps
  if (!hp) return { bg: false, text: false }
  const names = classNames(hp.class)
  const keys = styleKeys(hp.style)
  return {
    bg: names.some((n) => n.startsWith('bg-')) || keys.some((k) => k.startsWith('background')),
    text: names.some((n) => n.startsWith('text-') && !NON_COLOR_TEXT.test(n)) || keys.includes('color'),
  }
}

/** 表頭底色：headerProps 有指定就用它的，其次是欄位的 color，最後是表格的漸層 */
function headerBgClass(column: Column): string[] {
  if (customHeaderColors(column).bg) return []
  const tone = toneOf(column)
  return tone ? [`tone-bg-${tone}`] : ['bg-gradient-to-b', props.headerBgGradient]
}

/** 表頭文字色：headerProps 有指定就用它的，其次是欄位的 color */
function headerTextClass(column: Column, fallback: string): string {
  if (customHeaderColors(column).text) return ''
  const tone = toneOf(column)
  return tone ? `tone-text-${tone}` : fallback
}

/** 對齊統一成 left / center / right */
function alignOf(column: Column): 'left' | 'center' | 'right' | undefined {
  const a = column.align
  if (a === 'start' || a === 'left') return 'left'
  if (a === 'end' || a === 'right') return 'right'
  return a === 'center' ? 'center' : undefined
}

/** 葉欄表頭內容的水平對齊 */
function justifyClass(column: Column): string {
  const a = alignOf(column)
  return a === 'left' ? 'justify-start' : a === 'right' ? 'justify-end' : 'justify-center'
}

/** 儲存格的對齊（沒指定時沿用預設的置中） */
function alignStyle(column: Column): Record<string, string> | undefined {
  const a = alignOf(column)
  return a ? { textAlign: a } : undefined
}

/** 儲存格的額外屬性（cellProps） */
function cellPropsOf(column: Column, item: DataRow, index: number): Record<string, unknown> | undefined {
  const cp = column.cellProps
  if (!cp) return undefined
  return typeof cp === 'function' ? cp({ item, value: column.key ? item[column.key] : undefined, column, index }) : cp
}

// 在組件掛載時自動啟用所有可排序的欄位
onMounted(() => {
  displayColumns.value.forEach(column => {
    if (isColumnClickable(column) && column.key) {
      enabledSortColumns.value.add(column.key)
    }
  })
})

// 檢查欄位是否可以點擊排序（有 key 的欄位都可以點擊）
function isColumnClickable(column: Column): boolean {
  // 如果明確設定為 false，或是群組欄，則不可點擊；欄位沒寫時看整張表的設定
  if (!(column.sortable ?? props.sortable) || isGroup(column)) {
    return false
  }
  
  // 如果沒有 key，則不可點擊
  if (!column.key) {
    return false
  }
  
  return true
}

// 處理表頭點擊 - 支援多欄排序，依照點擊順序決定優先級
function handleHeaderClick(column: Column): void {
  // 1) 守門：不可排序的欄位直接 return
  if (!isColumnClickable(column)) return

  // 2) 找這個欄位是否「已經在排序清單裡」
  const existingIdx = sortColumns.value.findIndex(s => s.key === column.key)

  if (existingIdx !== -1) {
    // 已在清單中
    const current = sortColumns.value[existingIdx]
    if (current.direction === 'asc') {
      // 狀態 asc → 切成 desc
      // console.log(`切換 ${column.key} 的排序方向為 desc`, current, existingIdx)
      sortColumns.value[existingIdx] = { ...current, direction: 'desc' }
    } else {
      // 狀態 desc → 移除這個欄位（不再參與排序）
      sortColumns.value.splice(existingIdx, 1)
    }
  } else {
    // 不在清單中 → 加到「末尾」，方向 asc
    // 末尾 = 優先級最低
    sortColumns.value.push({ key: column.key!, direction: 'asc' })
  }

  // 3) 觸發響應式更新（因為 splice/push 在某些情況下 Vue 追蹤不到）
  sortColumns.value = [...sortColumns.value]
  
  // 4)排序後重置到第一頁
  currentPage.value = 1
  
  // 發出排序事件（向下相容 + 新的多欄排序資訊）
  emit('sort', {
    sortColumns: [...sortColumns.value],
    column: sortColumn.value,
    direction: sortDirection.value,
    columnConfig: column,
    enabledColumns: Array.from(enabledSortColumns.value)
  })
  emitChange('sort')
}

/** 一欄的全部資料（樹狀連子列），不管有沒有被篩掉：篩選前後才會是同一種比法 */
function* valuesIn(key: string, rows: DataRow[] = props.data): Generator<unknown> {
  for (const row of rows) {
    yield row[key]
    if (props.tree) yield* valuesIn(key, childrenOf(row))
  }
}

/** 排序中的每一欄怎麼比：欄位自己沒指定的，看整欄的內容是數字、日期還是文字 */
const sortRules = computed(() => {
  const columns = leavesOf(props.columns)
  return sortColumns.value.map(({ key, direction }) => {
    const told = columns.find((c) => c.key === key)?.sortType
    return { key, direction, type: told ?? orderTypeOf(valuesIn(key)), told: !!told }
  })
})

/** 照排序中的欄位排，前面的欄位一樣才比下一欄 */
function sortData(data: DataRow[]): DataRow[] {
  const rules = sortRules.value
  if (!rules.length || data.length < 2) return data
  return data
    .map((row) => ({ row, keys: rules.map(({ key, type, told }) => orderKey(row[key], type, told)) }))
    .sort((a, b) => {
      for (let i = 0; i < rules.length; i++) {
        const result = compareKeys(a.keys[i], b.keys[i], rules[i].direction)
        if (result) return result
      }
      return 0
    })
    .map(({ row }) => row)
}

const searchText = computed(() => searchQuery.value.toLowerCase().trim())

/** 符合搜尋的列；樹狀的連子列一起看，在 treeMatches */
const searchedData = computed(() => {
  if (props.customFilter) return props.customFilter(props.data, searchQuery.value)
  return !searchText.value || props.tree ? props.data : props.data.filter((item) => rowMatches(item, searchText.value))
})

// 過濾後的數據
const filteredData = computed(() => {
  // 伺服器端模式：資料已經是 API 過濾、排序、分頁後的當頁結果
  if (props.remote) return props.data
  const rows = searchedData.value
  if (!props.tree) return columnTests.value.length ? rows.filter((row) => passes(row)) : rows
  // 樹狀：保留符合的列與它的所有上層（不複製資料列 —— 勾選拿到的仍是原本的物件）
  const kept = treeMatches.value?.kept
  return !kept || (props.customFilter && !columnTests.value.length) ? rows : rows.filter((row) => kept.has(row))
})

/** 這一列的某個值（子列陣列除外）包含關鍵字 */
function rowMatches(item: DataRow, query: string): boolean {
  return Object.entries(item).some(([k, val]) => {
    if (props.tree && k === props.childrenKey) return false
    if (val !== null && val !== undefined && typeof val !== 'object') {
      return String(val).toLowerCase().includes(query)
    }
    return false
  })
}

// ===== 樹狀資料 =====
function childrenOf(row: DataRow): DataRow[] {
  const c = row[props.childrenKey]
  return Array.isArray(c) ? (c as DataRow[]) : []
}

/** 搜尋、篩選時要留下的列：符合的列與它的上層；`count` 是符合的有幾列。沒有搜尋、篩選時是 null */
const treeMatches = computed(() => {
  if (!props.tree || (!searchText.value && !columnTests.value.length)) return null
  const kept = new Set<DataRow>()
  let count = 0
  const visit = (row: DataRow): boolean => {
    let keep = isFound(row) && passes(row)
    if (keep) count++
    for (const child of childrenOf(row)) if (visit(child)) keep = true
    if (keep) kept.add(row)
    return keep
  }
  props.data.forEach(visit)
  return { kept, count }
})

/** 樹狀的這一列符合搜尋；有 customFilter 又有篩選時，搜尋由它決定，這裡只看篩選 */
const isFound = (row: DataRow): boolean =>
  !searchText.value || (!!props.customFilter && columnTests.value.length > 0) || rowMatches(row, searchText.value)

// ===== 每一欄的篩選 =====
const innerFilters = shallowRef<ColumnFilters>(props.filters ?? {})
watch(() => props.filters, (now, before) => {
  // 外面直接改同一個物件的，已經跟著變了；每次畫面更新都給內容一樣的新物件，不算改過
  if (!now || (now !== before && sameContent(now, innerFilters.value))) return
  innerFilters.value = now
  currentPage.value = 1
}, { deep: true })

/** 有在篩的欄位，格子裡的內容符不符合；伺服器端模式由 API 篩 */
const columnTests = computed(() => {
  if (props.remote) return []
  const columns = leavesOf(props.columns)
  return Object.entries(innerFilters.value).flatMap(([key, filter]) =>
    isFiltering(filter) ? [{ key, test: testOf(filter, columns.find((c) => c.key === key)?.sortType) }] : []
  )
})
/** 符合每一欄的篩選；`except` 那一欄不看 */
function passes(row: DataRow, except?: string): boolean {
  return columnTests.value.every(({ key, test }) => key === except || test(row[key]))
}

function isFilterable(column: Column): boolean {
  return !!column.key && !isGroup(column) && !!(column.filterable ?? props.filterable)
}
/** 有篩選鈕，或外面給了篩選 */
const hasFilters = computed(() => chips.value.length > 0 || displayColumns.value.some(isFilterable))

function applyFilters(next: ColumnFilters): void {
  innerFilters.value = next
  if (!props.remote && currentPage.value !== 1) emit('update:page', 1)
  currentPage.value = 1
  emit('update:filters', next)
  emitChange('filter')
}
function setFilter(key: string, filter: Filter | undefined): void {
  applyFilters(isFiltering(filter) ? { ...innerFilters.value, [key]: filter } : Object.fromEntries(Object.entries(innerFilters.value).filter(([k]) => k !== key)))
}
const clearFilters = (): void => applyFilters({})

/** 這一欄的內容，只看符合搜尋、其他欄篩選的列：選了就一定有資料（跟 Excel 一樣） */
function* optionsIn(key: string, rows: DataRow[] = searchedData.value): Generator<unknown> {
  for (const row of rows) {
    if ((!props.tree || isFound(row)) && passes(row, key)) yield row[key]
    if (props.tree) yield* optionsIn(key, childrenOf(row))
  }
}

/** 伺服器端查到沒有資料時，照上一次看到的：數量欄的面板才不會從填範圍變成打字 */
const lastRows = shallowRef(props.data)
watch(() => props.data, (rows) => {
  if (props.remote && rows.length) lastRows.value = rows
})
const typeOf = (column: Column): OrderType =>
  column.sortType ?? orderTypeOf(valuesIn(column.key!, props.data.length ? props.data : lastRows.value))

/** 提醒過的欄位：面板開著時每次更新都會再算一次，說一次就好 */
const warned = new Set<string>()
function kindOf(column: Column, type: OrderType): FilterKind {
  const now = innerFilters.value[column.key!]
  const told = typeof column.filterable === 'string' ? column.filterable : null
  const given = !!column.filterOptions || (column.editor === 'select' && !!column.editOptions)
  if (told && (told !== 'list' || given || !props.remote)) return told
  if (told && import.meta.env.DEV && !warned.has(column.key!)) {
    warned.add(column.key!)
    console.warn(`[ChptTable] 欄位「${column.title}」：伺服器端模式看不到全部的資料，勾選清單要給 filterOptions；先改成打字篩選`)
  }
  // 已經在篩的照它的寫法開，不然看不到現在是什麼條件；只看空白的哪一種都有
  if (Array.isArray(now) && now.some((value) => !isNothing(value))) return given || !props.remote ? 'list' : 'text'
  if (isFiltering(now) && !Array.isArray(now)) return typeof now === 'string' ? 'text' : 'range'
  return given ? 'list' : type !== 'string' ? 'range' : props.remote ? 'text' : 'list'
}

/** 欄位給的選項：篩選的清單，沒有就用編輯的下拉 */
function optionsOf(column: Column | undefined): NonNullable<Column['filterOptions']> {
  return column?.filterOptions ?? (column?.editor === 'select' ? column.editOptions : undefined) ?? []
}

/** 篩選面板要的內容，打開了才算 */
function filterSource(column: { key?: string; title: string }): FilterSource {
  const { key, filterOptions, editOptions, editor } = column as Column
  const type = typeOf(column)
  const now = innerFilters.value[key!]
  return {
    kind: kindOf(column, type),
    type,
    total: treeMatches.value?.count ?? totalItems.value,
    lazy: props.remote,
    choices: () =>
      choicesOf({
        values: props.remote ? [] : optionsIn(key!),
        type,
        given: filterOptions ?? (editor === 'select' ? editOptions : undefined),
        picked: Array.isArray(now) ? now : [],
        counted: !props.remote,
      }),
    bounds: () => (props.remote ? null : boundsOf(optionsIn(key!), type, !!(column as Column).sortType)),
    blanks: () => (props.remote ? 0 : [...optionsIn(key!)].filter(testOf([null])).length),
  }
}

/** 列在表格上方的條件 */
const chips = computed<ActiveFilterItem[]>(() =>
  Object.entries(innerFilters.value).flatMap(([key, filter]) =>
    isFiltering(filter) ? [{ key, label: settingLeaves.value.find((leaf) => leaf.id === key)?.label ?? key, value: filterText(key, filter) }] : []
  )
)
function filterText(key: string, filter: Filter): string {
  const words = t.value.table.filter
  if (typeof filter === 'string') return words.including(filter.trim())
  if (Array.isArray(filter)) {
    const column = leavesOf(props.columns).find((c) => c.key === key)
    const options = optionsOf(column)
    const names = filter.map((value) => {
      const option = options.find((o) => nameOf(typeof o === 'object' ? o.value : o) === nameOf(value))
      return typeof option === 'object' ? option.label : nameOf(value) || words.blank
    })
    return names.length > 3 ? words.picked(names.length) : words.joined(names)
  }
  const [from, to] = [filter.from, filter.to].map((edge) =>
    isNothing(edge) ? '' : typeof edge === 'number' ? localeNumber(edge, locale.value.code, { maximumFractionDigits: 10 }) : String(edge)
  )
  if (from && to) return words.between(from, to)
  const isDate = readDate(filter.from ?? filter.to) !== null
  if (from) return isDate ? words.since(from) : words.atLeast(from)
  return isDate ? words.until(to) : words.atMost(to)
}
/** 條件都取消之後，焦點放回篩選鈕 */
const filterHome = (): HTMLElement | null => thead.value?.querySelector<HTMLElement>('[data-filter-toggle]') ?? searchInput.value

/** 有資料，只是都不符合條件 */
const noMatch = computed(() => (props.remote ? !!searchText.value || chips.value.length > 0 : props.data.length > 0 && !filteredData.value.length))

/** 篩選面板開著時，欄寬、高度、上面那一排先不變；欄位多了、少了、換位置就不留（內容一樣的新陣列不算） */
const chipsEl = ref<HTMLElement | null>(null)
const { held, hold: holdLayout, drop: dropLayout } = useHeldLayout({ head: () => thead.value, box: () => scroller.value, chips: () => chipsEl.value })
watch(() => displayColumns.value.map(colId).join('\n'), dropLayout)

/** 所有有子列的節點鍵（defaultExpandAll 用） */
function allParentKeys(rows: DataRow[], out: RowKey[] = []): RowKey[] {
  rows.forEach((row, i) => {
    if (childrenOf(row).length) {
      out.push(keyOf(row, i))
      allParentKeys(childrenOf(row), out)
    }
  })
  return out
}

const innerTreeExpanded = ref<RowKey[]>(props.treeExpandedKeys ?? (props.tree && props.defaultExpandAll ? allParentKeys(props.data) : []))
watch(() => props.treeExpandedKeys, (keys) => { if (keys) innerTreeExpanded.value = [...keys] })
const treeExpandedSet = computed(() => new Set(innerTreeExpanded.value))

function toggleTreeRow(row: DataRow, index: number): void {
  const key = keyOf(row, index)
  innerTreeExpanded.value = treeExpandedSet.value.has(key)
    ? innerTreeExpanded.value.filter((k) => k !== key)
    : [...innerTreeExpanded.value, key]
  emit('update:treeExpandedKeys', [...innerTreeExpanded.value])
}

interface TreeMeta { level: number; hasChildren: boolean; expanded: boolean; index: number }
/** 攤平後每一列的層級資訊（只有樹狀模式有） */
let treeMetaStore = new WeakMap<DataRow, TreeMeta>()
const metaOf = (row: DataRow): TreeMeta | undefined => treeMetaStore.get(row)

// ===== 分組 =====
/** 依什麼分組 */
const grouping = computed(() => {
  const by = props.groupBy
  if (!by || props.tree) return null
  if (typeof by === 'function') return { read: by, column: undefined }
  return { read: (row: DataRow): unknown => row[by], column: leavesOf(props.columns).find((c) => c.key === by) }
})

/** 每一組和它的列，照目前的搜尋、篩選、排序；沒有分組是 null */
const groups = computed<RowGroup<DataRow>[] | null>(() => {
  const by = grouping.value
  if (!by) return null
  // 伺服器端手上只有這一頁：照它給的順序
  if (props.remote) return groupRows(props.data, by.read)
  const { read, column } = by
  return groupRows(sortData(filteredData.value), read, {
    type: column?.sortType ?? orderTypeOf(props.data.map(read)),
    told: !!column?.sortType,
    // 按了那一欄的排序，是組跟著換先後
    direction: sortColumns.value.find((s) => s.key === props.groupBy)?.direction ?? 'asc',
    given: optionsOf(column).map((option) => (typeof option === 'object' ? option.value : option)),
  })
})

/** 收合了哪幾組。all 是沒有另外按過的也收合，之後才出現的組一樣；except 是跟它相反的那幾組 */
interface Folding { all: boolean; except: ReadonlySet<string> }
/** 沒綁 collapsedGroups 時自己記著 */
const ownFolding = shallowRef<Folding>({ all: props.defaultCollapseAll, except: new Set() })
// 換一欄分組：重新開始（給函式的每次更新都可能是新的一個，不能當成換了）
watch(() => (typeof props.groupBy === 'function' ? '' : props.groupBy), () => (ownFolding.value = { all: props.defaultCollapseAll, except: new Set() }))
/** 搜尋時找到的都要看得到：先全部打開，另外記；清掉搜尋就回到原本的 */
const searchFolding = shallowRef<Folding | null>(null)
watch(() => !!searchText.value, (on) => (searchFolding.value = on ? { all: false, except: new Set() } : null))
const folding = computed<Folding>(
  () => searchFolding.value ?? (props.collapsedGroups ? { all: false, except: new Set(props.collapsedGroups.map(nameOf)) } : ownFolding.value)
)
const foldedIn = ({ all, except }: Folding) => (group: RowGroup<DataRow>): boolean => all !== except.has(group.name)
const isFolded = computed(() => foldedIn(folding.value))
/** 還沒有資料時照預設的 */
const allFolded = computed(() => (groups.value?.length ? groups.value.every(isFolded.value) : folding.value.all))

// 排序和過濾後的數據（分組時一組一組排好）
const sortedAndFilteredData = computed(() => {
  if (groups.value) return groups.value.flatMap((group) => group.rows)
  return props.remote ? filteredData.value : sortData(filteredData.value)
})

/** 分頁用的總筆數：remote 時由父層告知 */
const totalItems = computed(() =>
  props.remote ? (props.total ?? props.data.length) : sortedAndFilteredData.value.length
)

/** 有沒有在分頁。虛擬捲動、關掉分頁時「本頁」就是篩選、排序後的全部資料（全選、勾選狀態、合計都以此為準） */
const paged = computed(() => props.paginated && !props.virtual)

// 計算總頁數（分組時收合的組只佔一列，後面的往前補）
const totalPages = computed(() => {
  const size = groups.value && !props.remote ? sizeOfGroups(groups.value, isFolded.value) : totalItems.value
  return Math.ceil(size / pageSize.value) || 1
})

// 分頁後的數據
const startIndex = computed(() => (paged.value ? (currentPage.value - 1) * pageSize.value : 0))
const endIndex = computed(() => startIndex.value + pageSize.value)

/** 這一頁有哪幾組、每一組的哪幾列 */
const blocks = computed(() => {
  if (!groups.value) return null
  return paged.value && !props.remote ? blocksOf(groups.value, isFolded.value, startIndex.value, endIndex.value) : blocksOf(groups.value, isFolded.value)
})

const paginatedData = computed(() => {
  // 收合的組在這一頁，它的列就算這一頁的
  if (blocks.value) return blocks.value.flatMap((block) => (block.folded ? block.group.rows : block.rows))
  if (props.remote) return props.data
  if (!paged.value) return sortedAndFilteredData.value
  return sortedAndFilteredData.value.slice(startIndex.value, endIndex.value)
})

/** 分組時畫面上的每一列，組名也是一列 */
const groupLines = computed(() => (blocks.value ? linesOf(blocks.value, props.remote ? startIndex.value : 0) : null))
/** 是組名那一列的話，是哪一組 */
function blockOf(row: DataRow): GroupBlock<DataRow> | undefined {
  return row instanceof GroupHead ? row.block : undefined
}
/** displayRows 的第 line 列是資料的第幾筆 */
function atOf(line: number): number {
  return groupLines.value ? groupLines.value.at[line] : line + startIndex.value
}

/**
 * 實際畫出來的列：一般模式就是 paginatedData；分組時多了組名；樹狀模式把展開的子列攤平插在父列下方
 * （子列同樣依目前的排序，在兄弟之間排）。搜尋中自動展開到符合的列
 */
const displayRows = computed<DataRow[]>(() => {
  if (!props.tree) {
    treeMetaStore = new WeakMap()
    return groupLines.value?.rows ?? paginatedData.value
  }
  const out: DataRow[] = []
  const meta = new WeakMap<DataRow, TreeMeta>()
  const kept = treeMatches.value?.kept
  const searching = !!kept?.size
  const walk = (rows: DataRow[], level: number) => {
    rows.forEach((row) => {
      // 與 drawn 的 at 一致（沒有 rowKey 時退回的列序才對得上）
      const index = out.length + startIndex.value
      const kids = childrenOf(row).filter((c) => !searching || kept.has(c))
      const expanded = kids.length > 0 && (searching || treeExpandedSet.value.has(keyOf(row, index)))
      meta.set(row, { level, hasChildren: kids.length > 0, expanded, index })
      out.push(row)
      if (expanded) walk(props.remote ? kids : sortData(kids), level + 1)
    })
  }
  walk(paginatedData.value, 0)
  treeMetaStore = meta
  return out
})

function setFolding(next: Folding): void {
  if (searchFolding.value) {
    searchFolding.value = next
    return
  }
  ownFolding.value = next
  // 現在被篩掉的組、資料裡已經沒有的組也算
  const everyGroup = grouping.value ? groupRows(props.data, grouping.value.read).map((group) => group.value) : []
  const known = new Map([...(props.collapsedGroups ?? []), ...everyGroup].map((value) => [nameOf(value), value]))
  emit('update:collapsedGroups', [...known].flatMap(([name, value]) => (next.all !== next.except.has(name) ? [value] : [])))
}

/** 只改這一組 */
function flipped(group: RowGroup<DataRow>): Folding {
  const except = new Set(folding.value.except)
  if (!except.delete(group.name)) except.add(group.name)
  return { all: folding.value.all, except }
}

/**
 * 收合、打開之後看得到 group：它可能換到前面的頁，或組名停在表頭下面、其實早就捲過去了。
 * was 是之前捲到哪裡，組名留在原位；沒給的放到最上面
 */
function fold(next: Folding, group: RowGroup<DataRow> | undefined, was?: number): void {
  setFolding(next)
  if (!group) return
  const page = pageOf(group.from, next)
  // 一起換頁：分兩次的話組名會先不見，焦點就跑到別組
  if (paged.value && !props.remote && page !== currentPage.value) {
    currentPage.value = page
    emit('update:page', page)
  }
  void nextTick(() => keepHead(group, was))
}

/** 全部收合、打開；看的還是現在最上面那一組 */
function foldAll(on: boolean): void {
  fold({ all: on, except: new Set() }, groupAtTop())
}

/** 按了組名：組名還在原位，再按一次是同一組 */
function toggleGroup(group: RowGroup<DataRow>): void {
  fold(flipped(group), group, scroller.value?.scrollTop ?? 0)
}

/** 畫面上組名那幾列，由上到下 */
const headRows = (): HTMLElement[] => [...(tableEl.value?.querySelectorAll<HTMLElement>(':scope > tbody > tr.group-row') ?? [])]
/** 組名捲到最上面時，捲動區捲了多少 */
function headOffset(line: number): number {
  if (props.virtual) return offsetOf(line)
  const nth = displayRows.value.slice(0, line).filter((row) => row instanceof GroupHead).length
  return (headRows()[nth]?.offsetTop ?? 0) - headHeight.value
}

/** 正在看的最上面那一組 */
function groupAtTop(): RowGroup<DataRow> | undefined {
  const now = blocks.value ?? []
  const el = sizing.value ? scroller.value : null
  if (!el) return now[0]?.group
  const lines = groupLines.value
  if (props.virtual) return lines ? blockOf(lines.rows[lines.head[indexAt(el.scrollTop)]])?.group : undefined
  return now[Math.max(0, headRows().filter((row) => row.offsetTop - headHeight.value <= el.scrollTop + 1).length - 1)]?.group
}

function keepHead(group: RowGroup<DataRow>, was?: number): void {
  const el = scroller.value
  // 資料照原樣又給了一次的話，組是新的
  const now = groups.value?.includes(group) ? group : groups.value?.find((one) => one.name === group.name)
  const line = displayRows.value.findIndex((row) => !!now && blockOf(row)?.group === now)
  if (!el || !sizing.value || line < 0) return
  // 🔧 多了、少了好幾列時，瀏覽器會自己捲動，讓下面的內容看起來不動：就算位置沒變也要再設一次
  el.scrollTop = Math.min(was ?? Infinity, headOffset(line))
  scrollTop.value = el.scrollTop
}

/** 第 at 筆在哪一組 */
const groupAt = (at: number): RowGroup<DataRow> | undefined => groups.value?.find((group) => at < group.from + group.rows.length)

/** 第 at 筆在收合的組裡：打開它。回傳有沒有打開，本來就看得到的是 false */
function openAt(at: number): boolean {
  const group = groupAt(at)
  if (!group || !isFolded.value(group)) return false
  setFolding(flipped(group))
  return true
}

/** 第 at 筆在第幾頁 */
function pageOf(at: number, state = folding.value): number {
  const group = groupAt(at)
  const before = group ? sizeOfGroups(groups.value!.slice(0, groups.value!.indexOf(group)), foldedIn(state)) + at - group.from : at
  return Math.floor(before / pageSize.value) + 1
}

// 處理頁面變化
function handlePageChange(page: number): void {
  if (page < 1) page = 1
  if (page > totalPages.value) page = totalPages.value
  currentPage.value = page
  
  emit('update:page', currentPage.value)
  emitChange('page')
}

// 處理分頁大小變更
function handlePageSizeChange(size?: number) {
  if (size != null) {
    pageSize.value = size
  }
  if (!pageSize.value || pageSize.value < 1) {
    pageSize.value = 10
  } else if (pageSize.value > 1000) {
    pageSize.value = 1000
  }
  
  if (currentPage.value > totalPages.value) {
    currentPage.value = totalPages.value || 1
  }
  
  emit('update:pageSize', pageSize.value)
  emitChange('pageSize')
}

// 執行搜尋
function performSearch() {
  currentPage.value = 1
  emit('search', searchQuery.value)
  emitChange('search')
}

function emitChange(reason: ChangeEvent['reason']): void {
  emit('change', {
    page: currentPage.value,
    pageSize: pageSize.value,
    sortColumns: [...sortColumns.value],
    query: searchQuery.value,
    filters: { ...innerFilters.value },
    reason,
  })
}

// 資料更新時保留頁碼，只在超出總頁數時拉回最後一頁
// ⚠️ 原本 deep watch props.data 一變就回第 1 頁：即時同步、改某一列的值都會把正在看第 5 頁的人打回第 1 頁，
//    而且每次都要走遍整份資料。回第 1 頁只留給搜尋 / 排序（performSearch、handleSort）；
//    父層換了一批不相干的資料要從頭看時，呼叫 expose 的 resetPage()。
//    （remote 模式的頁碼與總筆數由父層決定，這裡不動）
watch(totalPages, (pages) => {
  if (props.remote) return
  if (currentPage.value > pages) currentPage.value = pages
})

// 監聽搜尋查詢變化
// ⚠️ 本地模式邊打邊篩，原本卻要按 Enter 才回第 1 頁：停在第 3 頁打字，符合的資料只剩兩頁時
//    被拉到最後一頁、只剩一頁以上時還停在原頁，前面幾筆符合的資料看不到。現在關鍵字一變就回第 1 頁；
//    search 事件仍只在 Enter / 清空時送出（遠端模式靠它決定何時查詢）
watch(searchQuery, (newVal) => {
  if (!newVal) {
    performSearch()
  } else if (!props.remote && currentPage.value !== 1) {
    currentPage.value = 1
    emit('update:page', 1)
  }
})

// 搜尋框收起來之後，不能還照著看不到的關鍵字篩選
watch(() => props.searchable, (on) => { if (!on) searchQuery.value = '' })

const searchInput = ref<HTMLInputElement | null>(null)
function clearSearch(): void {
  searchQuery.value = ''
  searchInput.value?.focus()
}

/** 報讀符合筆數：停止輸入、改篩選 500ms 後才更新，不會每打一個字就念一次 */
const searchAnnouncement = ref('')
let announceTimer: ReturnType<typeof setTimeout> | undefined
watch([searchQuery, innerFilters, () => totalItems.value], ([query, filters], [asked, before]) => {
  if (props.remote || (!query.trim() && filters === before)) {
    // 篩選一直開著、資料定時更新時不用每次都唸；剛改完篩選、還沒唸的照樣唸
    if (query !== asked) clearTimeout(announceTimer)
    searchAnnouncement.value = ''
    return
  }
  clearTimeout(announceTimer)
  announceTimer = setTimeout(() => {
    searchAnnouncement.value = t.value.table.searchResults(treeMatches.value?.count ?? totalItems.value)
  }, 500)
})
onBeforeUnmount(() => clearTimeout(announceTimer))

// ===================================================================
// 列鍵、勾選、展開、row-click、欄寬
// ===================================================================
const uid = useId()
const instance = getCurrentInstance()

/** 列自己的鍵；沒有 rowKey 欄位時是 undefined */
function ownKeyOf(row: DataRow): RowKey | undefined {
  if (row instanceof GroupHead) return `\u0000${row.id}`
  if (typeof props.rowKey === 'function') return props.rowKey(row)
  const v = row[props.rowKey]
  return typeof v === 'string' || typeof v === 'number' ? v : undefined
}
/** 每列的唯一鍵；沒有 rowKey 欄位時退回列序（跨頁 / 資料變動時不穩定，建議給 id） */
function keyOf(row: DataRow, index: number): RowKey {
  return ownKeyOf(row) ?? `__row_${index}`
}
/** 不看位置也認得出是哪一列；沒有自己的鍵時用內容 */
const identityOf = (row: DataRow): RowKey => ownKeyOf(row) ?? rowMark(row)

function rowClassOf(row: DataRow, index: number) {
  if (!props.rowClass) return undefined
  return typeof props.rowClass === 'function' ? props.rowClass(row, index) : props.rowClass
}

/** 螢幕閱讀器用的列名稱：第一個有值的欄位 */
function rowLabelOf(row: DataRow, index: number): string {
  for (const col of displayColumns.value) {
    if (col.key && row[col.key] != null && row[col.key] !== '') return String(row[col.key])
  }
  return t.value.table.row(index + 1)
}

// ----- 勾選 -----
const selectionEnabled = computed(() => props.selectable !== false)
const singleSelect = computed(() => props.selectable === 'single')
const innerSelected = ref<RowKey[]>(props.selectedKeys ?? [])
watch(() => props.selectedKeys, (keys) => { if (keys) innerSelected.value = [...keys] })
const selectedKeySet = computed(() => new Set(innerSelected.value))

/**
 * 看過的列（鍵 → 列）：remote 模式下其他頁的資料不在 props.data 裡，
 * selection-change 仍要能回傳跨頁勾選的完整列。
 *
 * ⚠️ 必須是響應式的 Map：原本是一般的 Map，selectedRows 只依賴勾選的鍵，
 *    父層更新了已勾選那列的內容（同一個鍵、新的資料）時不會重算，
 *    selection-actions 插槽與 ref 的 selectedRows 停在舊資料。
 *    用 shallowReactive：只追蹤 Map 的增刪改，不把每一列包成深層 Proxy。
 */
const seenRows = shallowReactive(new Map<RowKey, DataRow>())
watch(() => props.data, (rows) => {
  const current = new Set<RowKey>()
  // 樹狀時連子列一起記（勾選的子列也要拿得回原本的物件）
  const record = (list: DataRow[]) => list.forEach((row, i) => {
    const key = keyOf(row, i)
    current.add(key)
    seenRows.set(key, row)
    if (props.tree) record(childrenOf(row))
  })
  record(rows)
  // 只留這次的資料與勾選中的列：remote 長時間翻頁時快取才不會一直長大
  const selected = selectedKeySet.value
  for (const key of seenRows.keys()) {
    if (!current.has(key) && !selected.has(key)) seenRows.delete(key)
  }
}, { immediate: true })

const selectedRows = computed(() =>
  innerSelected.value.map((k) => seenRows.get(k)).filter((r): r is DataRow => !!r)
)

function canSelectRow(row: DataRow): boolean {
  return props.isRowSelectable ? props.isRowSelectable(row) : true
}

function commitSelection(keys: RowKey[]): void {
  innerSelected.value = keys
  emit('update:selectedKeys', [...keys])
  emit('selection-change', [...keys], selectedRows.value)
}

/** 一起勾起來或取消；本來就是那樣的不動，都沒變就不送事件 */
function checkRows(keys: readonly RowKey[], on: boolean): void {
  const changed = new Set(keys.filter((k) => selectedKeySet.value.has(k) !== on))
  if (!changed.size) return
  commitSelection(on ? [...innerSelected.value, ...changed] : innerSelected.value.filter((k) => !changed.has(k)))
}

/** 按住 Shift 勾：從上一次勾的到這一列一起改 */
const rangeCheck = useRangeCheck<RowKey>(() => selectablePageKeys.value)

function toggleRow(row: DataRow, index: number): void {
  if (!canSelectRow(row)) return
  const key = keyOf(row, index)
  if (singleSelect.value) {
    commitSelection(selectedKeySet.value.has(key) ? [] : [key])
    return
  }
  const { keys, on } = rangeCheck.pick(key, (k) => selectedKeySet.value.has(k))
  checkRows(keys, on)
}

/** 分組時每一組可以勾的，連同在別頁的 */
const groupKeys = computed(() => {
  const first = props.remote ? startIndex.value : 0
  return new Map(
    (groups.value ?? []).map((group) => [group, group.rows.flatMap((row, i) => (canSelectRow(row) ? [keyOf(row, first + group.from + i)] : []))] as const)
  )
})

/** 本頁可勾的列鍵；收合的組在這一頁，它的列就算這一頁的 */
const selectablePageKeys = computed<RowKey[]>(() =>
  displayRows.value.flatMap((row, i) => {
    const block = blockOf(row)
    if (block) return block.folded ? (groupKeys.value.get(block.group) ?? []) : []
    return canSelectRow(row) ? [keyOf(row, atOf(i))] : []
  })
)

/** 全勾 / 部分 / 都沒勾 */
function checkStateOf(keys: readonly RowKey[]): 'all' | 'some' | 'none' {
  const picked = keys.filter((k) => selectedKeySet.value.has(k)).length
  if (picked === 0) return 'none'
  return picked === keys.length ? 'all' : 'some'
}
/** 表頭全選框的狀態 */
const pageSelectionState = computed(() => checkStateOf(selectablePageKeys.value))

/** 每一組的勾選框。先算好：虛擬捲動每捲一格都會重畫 */
const groupChecks = computed(() => new Map([...groupKeys.value].map(([group, keys]) => [group, checkStateOf(keys)] as const)))
/** 勾整組；已經都勾了就整組取消 */
function toggleGroupCheck(group: RowGroup<DataRow>): void {
  checkRows(groupKeys.value.get(group) ?? [], groupChecks.value.get(group) !== 'all')
}

/** 全選本頁；已全選時取消本頁（其他頁的勾選保留） */
function togglePageSelection(): void {
  checkRows(selectablePageKeys.value, pageSelectionState.value !== 'all')
}

/** 符合搜尋、篩選而且可以勾的全部：別頁的、樹狀收合起來的都算；伺服器端模式手上只有這一頁 */
const everyKey = computed<RowKey[]>(() => {
  if (props.remote) return selectablePageKeys.value
  if (!props.tree) return sortedAndFilteredData.value.flatMap((row, i) => (canSelectRow(row) ? [keyOf(row, i)] : []))
  const kept = treeMatches.value?.kept
  const keysIn = (rows: DataRow[]): RowKey[] =>
    rows.flatMap((row) => {
      if (kept && !kept.has(row)) return []
      const key = canSelectRow(row) ? ownKeyOf(row) : undefined
      return [...(key === undefined ? [] : [key]), ...keysIn(childrenOf(row))]
    })
  return keysIn(sortedAndFilteredData.value)
})
/** 這一頁都勾了，還有沒勾到的 */
const canSelectAll = computed(() => pageSelectionState.value === 'all' && everyKey.value.some((k) => !selectedKeySet.value.has(k)))
function selectAll(): void {
  if (selectionEnabled.value && !singleSelect.value) checkRows(everyKey.value, true)
}

function clearSelection(): void {
  commitSelection([])
}

// ----- 展開 -----
const expandEnabled = computed(() => !!slots.expand)
const innerExpanded = ref<RowKey[]>(props.expandedKeys ?? [])
watch(() => props.expandedKeys, (keys) => { if (keys) innerExpanded.value = [...keys] })
const expandedKeySet = computed(() => new Set(innerExpanded.value))

function canExpandRow(row: DataRow): boolean {
  return props.isRowExpandable ? props.isRowExpandable(row) : true
}

function expandIdOf(row: DataRow, index: number): string {
  return `${uid}-expand-${String(keyOf(row, index)).replace(/\s+/g, '_')}`
}

function toggleExpand(row: DataRow, index: number): void {
  const key = keyOf(row, index)
  innerExpanded.value = expandedKeySet.value.has(key)
    ? innerExpanded.value.filter((k) => k !== key)
    : [...innerExpanded.value, key]
  emit('update:expandedKeys', [...innerExpanded.value])
}

/** 前導欄（展開、勾選）的數量 */
const leadCount = computed(() => (selectionEnabled.value ? 1 : 0) + (expandEnabled.value ? 1 : 0))
const totalColumnCount = computed(() => displayColumns.value.length + leadCount.value + (props.resizable ? 1 : 0))

// ----- row-click -----
/** 有人監聽 row-click 時，列才可聚焦、滑鼠變手指（沒監聽就不要假裝能點） */
const hasRowClickListener = computed(() => !!instance?.vnode.props?.onRowClick)

const INTERACTIVE = 'a, button, input, select, textarea, label, [role="button"], [role="checkbox"], [role="switch"], [contenteditable="true"]'

function onRowClick(row: DataRow, index: number, event: MouseEvent | KeyboardEvent): void {
  if (!hasRowClickListener.value) return
  // 點的是列裡的按鈕 / 連結 / 輸入框時，不當成點整列
  const target = event.target as HTMLElement | null
  const row_el = event.currentTarget as HTMLElement | null
  const hit = target?.closest(INTERACTIVE)
  if (hit && hit !== row_el && row_el?.contains(hit)) return
  emit('row-click', row, index, event)
}

// ----- 行內編輯 -----
interface EditingCell {
  /** 哪一格，見 editCellId；那一列現在不在資料裡時是空的 */
  id: string
  column: Column
  /** 哪一列，見 identityOf；最後一次看到它是第幾列 */
  row: RowKey
  index: number
  /** 開始編輯時的文字：沒動過的離開時不送 */
  start: string
}
const editing = shallowRef<EditingCell | null>(null)
const editDraft = ref('')
const editError = ref('')

function canEditCell(column: Column, item: DataRow): boolean {
  if (!column.key || !column.editable) return false
  return typeof column.editable === 'function' ? column.editable(item) : true
}
function editCellId(item: DataRow, index: number, column: Column): string {
  return `${String(keyOf(item, index))}\u0000${column.key}`
}
function isEditingCell(item: DataRow, index: number, column: Column): boolean {
  return !!editing.value && editing.value.id === editCellId(item, index, column)
}
/** 格子顯示的文字（下拉欄顯示選項的 label） */
function displayText(item: DataRow, column: Column): string {
  const v = column.key ? item[column.key] : undefined
  if (v == null) return ''
  const opt = column.editor === 'select' ? column.editOptions?.find((o) => o.value === v) : undefined
  return opt ? opt.label : String(v)
}

function cellEl(selector: string, id?: string): HTMLElement | null {
  const els = tableEl.value?.querySelectorAll<HTMLElement>(selector) ?? []
  for (const el of els) if (id === undefined || el.dataset.editCell === id) return el
  return null
}

/** 正在編輯的那一格現在是哪一筆：資料更新後是新的物件，也可能換了位置；不在了是 null */
function editedRow({ id, column }: EditingCell): { item: DataRow; index: number } | null {
  const i = displayRows.value.findIndex((row, i) => editCellId(row, atOf(i), column) === id)
  return i < 0 ? null : { item: displayRows.value[i], index: atOf(i) }
}

/** 還沒打字的整格選起來，一打就換掉 */
function focusEditor(): void {
  const el = cellEl('[data-cell-editor]')
  el?.focus()
  if (el instanceof HTMLInputElement && editDraft.value === editing.value?.start) el.select()
}

function startEdit(item: DataRow, index: number, column: Column): void {
  if (!canEditCell(column, item)) return
  const v = item[column.key!]
  const start = v == null ? '' : String(v)
  editing.value = { id: editCellId(item, index, column), column, row: identityOf(item), index, start }
  editDraft.value = start
  editError.value = ''
  nextTick(focusEditor)
}

function cancelEdit(returnFocus: boolean): void {
  const cur = editing.value
  if (!cur) return
  editing.value = null
  editError.value = ''
  if (returnFocus) nextTick(() => cellEl('[data-edit-cell]', cur.id)?.focus())
}

/** 送出：檢查不過時留在編輯狀態並顯示訊息；回傳是否送出 */
function commitEdit(returnFocus: boolean): boolean {
  const cur = editing.value
  if (!cur) return true
  const now = editedRow(cur)
  if (!now) return false
  const { item, index } = now
  const column = displayColumns.value.find((c) => c.key === cur.column.key) ?? cur.column
  const raw = editDraft.value
  let value: unknown = raw
  if (column.editor === 'number') {
    const text = raw.trim()
    value = text === '' ? null : Number(text)
    if (text !== '' && !Number.isFinite(value)) {
      editError.value = t.value.table.invalidNumber
      return false
    }
  } else if (column.editor === 'select') {
    value = column.editOptions?.find((o) => String(o.value) === raw)?.value ?? raw
  }
  const verdict = column.validate?.(value, item)
  if (verdict === false || (typeof verdict === 'string' && verdict)) {
    editError.value = typeof verdict === 'string' ? verdict : t.value.table.invalidValue
    return false
  }
  const key = column.key!
  const oldValue = item[key]
  editing.value = null
  editError.value = ''
  // 沒動過的不送：編輯中外面可能改了這一格，送出去就把它蓋掉了
  if (raw !== cur.start && !Object.is(oldValue, value)) emit('cell-change', { item, key, value, oldValue, column, index })
  if (returnFocus) nextTick(() => cellEl('[data-edit-cell]', cur.id)?.focus())
  return true
}

// 編輯中資料更新了：跟著同一列走
watch(
  () => (editing.value && !props.tree ? copyOf(sortedAndFilteredData.value) : null),
  (now, before) => {
    const cur = editing.value
    if (!cur || !now || !before) return
    const first = props.remote ? startIndex.value : 0
    let at = nearest(now, Math.max(0, cur.index - first), (row) => identityOf(row) === cur.row)
    if (at < 0) {
      // 沒有 rowKey 的是用內容認：同一個位置、內容又是以前沒有的，就是它自己被改了
      const here = now[cur.index - first] as DataRow | undefined
      if (here && ownKeyOf(here) === undefined && !before.some((row) => rowMark(row) === rowMark(here))) at = cur.index - first
    }
    const moved = at < 0 ? { id: '' } : { id: editCellId(now[at], first + at, cur.column), row: identityOf(now[at]), index: first + at }
    if (!sameContent({ ...cur, ...moved }, cur)) editing.value = { ...cur, ...moved }
    // 正在打字的話跟過去：前面多了幾筆被擠到下一頁的換頁，換到收合的組就打開
    if (at < 0 || cellEl('[data-cell-editor]') !== document.activeElement) return
    openAt(at)
    const page = pageOf(at)
    if (props.remote || !paged.value || page === currentPage.value) return
    currentPage.value = page
    emit('update:page', page)
  }
)

/** 正在更新畫面 */
let patching = false
/** 正在那一格打字。更新後輸入框可能換了一個，也可能先不見、過一會兒才回來（重新載入時先清空） */
let typing = false
onBeforeUpdate(() => {
  patching = true
  const el = cellEl('[data-cell-editor]')
  if (el) typing = el === document.activeElement
})
onUpdated(() => {
  patching = false
  if (typing && !document.activeElement?.closest(INTERACTIVE)) focusEditor()
})
// 🔧 更新畫面時換位置、拿掉輸入框，Chrome 也會送出 blur：那不是離開，打到一半的不能送出去
const onEditorBlur = () => patching || commitEdit(false)

function onEditorKeydown(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (event.key === 'Enter') {
    event.preventDefault()
    event.stopPropagation()
    commitEdit(true)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    cancelEdit(true)
  }
}

function onEditTriggerKeydown(event: KeyboardEvent, item: DataRow, index: number, column: Column): void {
  if (event.key !== 'Enter' && event.key !== 'F2') return
  event.preventDefault()
  event.stopPropagation()
  startEdit(item, index, column)
}

// ----- 欄寬 -----
const DEFAULT_MIN_WIDTH = 48
/** 有篩選鈕的：欄名至少留一個字 */
const FILTERABLE_MIN_WIDTH = 72
const colWidths = ref<Record<string, number>>(
  persisted.widths && typeof persisted.widths === 'object' ? { ...persisted.widths } : {}
)

// 記住欄位設定：只存隱藏的欄位與欄寬（寫不進去時 —— 私密瀏覽、空間滿 —— 不影響表格）
watch([innerHidden, colWidths], () => {
  if (storageKey.value) writeStoredJSON(storageKey.value, { hidden: innerHidden.value, widths: colWidths.value })
}, { deep: true })

function colId(column: Column): string {
  return column.key ?? column.title
}

function minWidthOf(column: Column): number {
  return column.minWidth ?? (isFilterable(column) ? FILTERABLE_MIN_WIDTH : DEFAULT_MIN_WIDTH)
}

function currentWidthOf(column: Column): number {
  return colWidths.value[colId(column)] ?? column.width ?? (props.resizable ? DEFAULT_RESIZABLE_WIDTH : 0)
}

/** resizable（table-layout: fixed）時沒給 width 的欄位用這個寬度，否則會被填充欄擠到 0 */
const DEFAULT_RESIZABLE_WIDTH = 140

function widthStyle(column: Column): Record<string, string> | undefined {
  const w = colWidths.value[colId(column)] ?? column.width ?? (props.resizable ? DEFAULT_RESIZABLE_WIDTH : undefined)
  if (!w) return undefined
  return { width: `${w}px`, minWidth: `${w}px`, maxWidth: `${w}px` }
}

function setWidth(column: Column, width: number): void {
  const w = Math.max(minWidthOf(column), Math.round(width))
  colWidths.value = { ...colWidths.value, [colId(column)]: w }
}

function measuredWidth(el: HTMLElement | null, column: Column): number {
  const current = currentWidthOf(column)
  if (current) return current
  return el?.getBoundingClientRect().width || DEFAULT_RESIZABLE_WIDTH
}

let stopResize: (() => void) | null = null

function startResize(event: PointerEvent, column: Column): void {
  if (event.button !== 0) return
  const th = (event.currentTarget as HTMLElement).closest('th')
  const { pointerId, clientX: startX } = event
  const startWidth = measuredWidth(th, column)
  const onMove = (e: PointerEvent) => {
    if (e.pointerId === pointerId) setWidth(column, startWidth + (e.clientX - startX))
  }
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return
    stopResize?.()
    // 手勢被系統收走：回到原本的寬度
    if (e.type === 'pointercancel') setWidth(column, startWidth)
    else emit('column-resize', { key: colId(column), width: currentWidthOf(column) })
  }
  stopResize = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    document.body.style.removeProperty('cursor')
    stopResize = null
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  document.body.style.cursor = 'col-resize'
}

function onResizerKeydown(event: KeyboardEvent, column: Column): void {
  const step = { ArrowLeft: -10, ArrowRight: 10 }[event.key]
  if (!step || isShortcut(event)) return
  event.preventDefault()
  event.stopPropagation()
  const el = document.activeElement?.closest('th') as HTMLElement | null
  setWidth(column, measuredWidth(el, column) + step)
  emit('column-resize', { key: colId(column), width: currentWidthOf(column) })
}

function resetWidth(column: Column): void {
  const next = { ...colWidths.value }
  delete next[colId(column)]
  colWidths.value = next
}

onBeforeUnmount(() => stopResize?.())

// ===================================================================
// 固定欄
// ===================================================================
/** 量到的欄寬（葉欄依顯示順序、前導欄依展開 / 勾選）與捲動區的寬度 */
const leafWidths = ref<number[]>([])
const leadWidths = ref<number[]>([])
const boxWidth = ref(0)
const tableEl = ref<HTMLTableElement | null>(null)

/** 設定要固定的最上層欄位（群組欄底下的葉欄一起固定，所以以最上層為單位） */
const fixedUnits = computed(() =>
  orderedColumns.value.flatMap((top) => {
    const side = fixedSideOf(top.fixed)
    return side ? [{ side, leaves: leavesOf([top]) }] : []
  })
)
const hasFixed = computed(() => fixedUnits.value.length > 0)

/** 固定欄之外至少留這麼寬（px）給捲動的欄位 */
const SCROLL_ROOM = 100

/**
 * 葉欄固定在哪一側。
 * 🔧 窄畫面上固定欄加起來可能比容器還寬，中間的欄位怎麼捲都看不到：
 * 留不到 SCROLL_ROOM 時暫時不固定 —— 先放開右側，再放開左側靠內的；變寬後恢復
 */
const fixedSideMap = computed(() => {
  const widths = leafWidths.value
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
  const lead = sum(leadWidths.value)
  const kept = [...fixedUnits.value]
  const used = () =>
    kept.reduce((total, unit) => total + sum(unit.leaves.map((leaf) => widths[leafIndexMap.value.get(leaf) ?? -1] ?? 0)), 0) +
    (kept.some((unit) => unit.side === 'start') ? lead : 0)
  if (boxWidth.value > 0 && lead + sum(widths) > boxWidth.value + 1) {
    while (kept.length && used() > boxWidth.value - SCROLL_ROOM) {
      const end = kept.findIndex((unit) => unit.side === 'end')
      kept.splice(end >= 0 ? end : kept.length - 1, 1)
    }
  }
  return new Map<Column, FixedSide>(kept.flatMap((unit) => unit.leaves.map((leaf) => [leaf, unit.side] as const)))
})
const hasFixedStart = computed(() => [...fixedSideMap.value.values()].includes('start'))

function measureColumns(): void {
  const table = tableEl.value
  if (!table || !hasFixed.value) return
  const width = (el: Element) => el.getBoundingClientRect().width
  const leaves = [...table.querySelectorAll<HTMLElement>('thead th[data-leaf]')].sort((a, b) => Number(a.dataset.leaf) - Number(b.dataset.leaf))
  const leads = [...table.querySelectorAll<HTMLElement>('thead th[data-lead]')]
  const lw = leaves.map(width)
  const dw = leads.map(width)
  // 只有真的變了才寫回，避免 ResizeObserver ↔ 重繪的無窮迴圈
  if (lw.join() !== leafWidths.value.join()) leafWidths.value = lw
  if (dw.join() !== leadWidths.value.join()) leadWidths.value = dw
  boxWidth.value = scroller.value?.clientWidth ?? 0
  updateScrollEdges()
}

/** 每個固定葉欄的偏移（px）：左側為 left、右側為 right */
const fixedOffsets = computed(() => {
  const map = new Map<Column, { side: FixedSide; offset: number }>()
  const cols = displayColumns.value
  let left = hasFixedStart.value ? leadWidths.value.reduce((a, b) => a + b, 0) : 0
  cols.forEach((c, i) => {
    if (fixedSideMap.value.get(c) !== 'start') return
    map.set(c, { side: 'start', offset: left })
    left += leafWidths.value[i] ?? 0
  })
  let right = 0
  for (let i = cols.length - 1; i >= 0; i--) {
    if (fixedSideMap.value.get(cols[i]) !== 'end') continue
    map.set(cols[i], { side: 'end', offset: right })
    right += leafWidths.value[i] ?? 0
  }
  return map
})

/** 左側固定區的最後一欄、右側固定區的第一欄：捲動時在這裡畫陰影，看得出後面還有內容 */
const lastStartFixed = computed(() => [...displayColumns.value].reverse().find((c) => fixedSideMap.value.get(c) === 'start'))
const firstEndFixed = computed(() => displayColumns.value.find((c) => fixedSideMap.value.get(c) === 'end'))

const scrolledFromStart = ref(false)
const scrolledToEnd = ref(true)
function updateScrollEdges(): void {
  const el = scroller.value
  if (!el || !hasFixed.value) return
  scrolledFromStart.value = el.scrollLeft > 0
  scrolledToEnd.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
}

/** 葉欄（含群組欄：底下全部固定在同一側時）的固定 class 與 style */
function fixedClassOf(column: Column, isGroupCell = false): Record<string, boolean> | undefined {
  const leaves = isGroupCell ? leavesOf([column]) : [column]
  const side = fixedSideMap.value.get(leaves[0])
  if (!side || !leaves.every((l) => fixedSideMap.value.get(l) === side)) return undefined
  return {
    'is-fixed': true,
    'is-fixed-start-last': side === 'start' && leaves.includes(lastStartFixed.value as Column) && scrolledFromStart.value,
    'is-fixed-end-first': side === 'end' && leaves.includes(firstEndFixed.value as Column) && !scrolledToEnd.value,
  }
}
function fixedStyleOf(column: Column, isGroupCell = false): Record<string, string> | undefined {
  const leaves = isGroupCell ? leavesOf([column]) : [column]
  if (!fixedClassOf(column, isGroupCell)) return undefined
  const side = fixedSideMap.value.get(leaves[0])!
  const anchor = side === 'start' ? leaves[0] : leaves[leaves.length - 1]
  const offset = fixedOffsets.value.get(anchor)?.offset ?? 0
  return side === 'start' ? { left: `${offset}px` } : { right: `${offset}px` }
}
/** 左側固定的表頭格：前一格疊在後一格上面，跨在欄界上的欄寬把手才不會有一半被下一格蓋住 */
function headLift(column: Column): Record<string, string> | undefined {
  if (!props.resizable || fixedSideMap.value.get(column) !== 'start') return undefined
  return { zIndex: String(2 + displayColumns.value.length - (leafIndexMap.value.get(column) ?? 0)) }
}
/** 前導欄（展開 / 勾選）：有左側固定欄時一起固定在最左 */
function leadFixedStyle(index: number): Record<string, string> | undefined {
  if (!hasFixedStart.value) return undefined
  return { left: `${leadWidths.value.slice(0, index).reduce((a, b) => a + b, 0)}px` }
}
const leafIndexMap = computed(() => new Map(displayColumns.value.map((c, i) => [c, i])))

let fixedObserver: ResizeObserver | null = null
onMounted(() => {
  measureColumns()
  if (typeof ResizeObserver === 'undefined' || !tableEl.value) return
  fixedObserver = new ResizeObserver(() => measureColumns())
  fixedObserver.observe(tableEl.value)
  if (scroller.value) fixedObserver.observe(scroller.value)
})
onBeforeUnmount(() => fixedObserver?.disconnect())
// 欄位、前導欄改變後重新量
watch([displayColumns, () => props.selectable, expandEnabled], () => nextTick(measureColumns))

// ===================================================================
// 合計列
// ===================================================================
const hasSummary = computed(() => displayColumns.value.some((c) => c.summary))
const summaryRows = computed<DataRow[]>(() => {
  if (props.remote) return props.data
  return props.summaryScope === 'page' ? paginatedData.value : sortedAndFilteredData.value
})

function toNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v.replace(/,/g, ''))
    return Number.isFinite(n) ? n : null
  }
  return null
}

function summarize(column: Column, rows: DataRow[]): unknown {
  const kind = column.summary
  if (!kind) return undefined
  const values = rows.map((r) => (column.key ? r[column.key] : undefined))
  if (typeof kind === 'function') return kind(values, rows)
  if (kind === 'count') return values.filter((v) => v !== null && v !== undefined && v !== '').length
  const nums = values.map(toNumber).filter((n): n is number => n !== null)
  if (!nums.length) return null
  switch (kind) {
    case 'sum':
      return nums.reduce((a, b) => a + b, 0)
    case 'avg':
      return nums.reduce((a, b) => a + b, 0) / nums.length
    case 'min':
      return nums.reduce((a, b) => Math.min(a, b))
    case 'max':
      return nums.reduce((a, b) => Math.max(a, b))
  }
}

/** 合計值（依葉欄順序；沒有設定 summary 的欄位為 undefined） */
const summaryValues = computed(() => displayColumns.value.map((c) => summarize(c, summaryRows.value)))

/** 分組時每一組每一欄的小計 */
const groupSums = computed(() => new Map((groups.value ?? []).map((group) => [group, displayColumns.value.map((c) => summarize(c, group.rows))] as const)))

/** 選項有另外的名稱時用它的 */
const groupNames = computed(
  () => new Map(optionsOf(grouping.value?.column).flatMap((option) => (typeof option === 'object' ? [[nameOf(option.value), option.label] as const] : [])))
)
const groupLabel = (group: RowGroup<DataRow>): string => groupNames.value.get(group.name) ?? (group.name || t.value.table.filter.blank)

/** 組名佔前面幾欄：到第一個有小計的欄位為止；左邊有固定欄時只佔固定的，才能跟著固定 */
const groupLabelSpan = computed(() => {
  const columns = displayColumns.value
  const sideOf = (column: Column) => fixedSideMap.value.get(column)
  const end = columns.findIndex((column, i) => i > 0 && ((column.summary && !props.remote) || sideOf(column) !== sideOf(columns[0])))
  return end < 0 ? columns.length : end
})

function formatSummary(column: Column, value: unknown): string {
  if (column.summaryFormat) return column.summaryFormat(value)
  if (value === null || value === undefined) return '—'
  if (typeof value === 'number') return localeNumber(value, locale.value.code, { maximumFractionDigits: 2 })
  return String(value)
}

/** 合計列標籤放在哪一格：第一個沒有合計的葉欄（都有的話放在前導欄） */
const summaryLabelIndex = computed(() => displayColumns.value.findIndex((c) => !c.summary))

// ===================================================================
// 虛擬捲動
// ===================================================================
const scroller = ref<HTMLElement | null>(null)
/**
 * 表格（含表頭）的高度：maxHeight 是最多到那裡，資料少時跟著變矮；virtual 沒給 maxHeight 時固定是 height；都沒有是 null。
 * 百分比（share）設在整個元件上：工具列、分頁照原本的高度，中間的表格縮到放得下
 */
const sizing = computed(() => {
  const max = typeof props.maxHeight === 'number' ? `${props.maxHeight}px` : props.maxHeight
  if (!max && !props.virtual) return null
  const value = max || props.height
  return { rule: max ? ('maxHeight' as const) : ('height' as const), value, share: value.includes('%') }
})
const boxStyle = computed(() => {
  const size = sizing.value
  // 外層沒有固定高度時，百分比等於沒有限制：virtual 會把每一列都畫出來，最多讓它一個畫面高
  const own = !size ? {} : !size.share ? { [size.rule]: size.value } : props.virtual ? { maxHeight: '100dvh' } : {}
  return held.value && size?.rule !== 'height' ? { ...own, minHeight: `${held.value.height}px` } : own
})
// 🔧 勾了第一列，上方的「已選 1 筆」在窄版面會換到新的一行，整張表往下推，接著要勾的那一列就點錯
useSteadyPlace(() => scroller.value, () => selectedKeySet.value.size)

/** 捲動區是否真的會捲（左右超出，或虛擬捲動固定高度） */
const scrollable = ref(false)
const tableLabel = computed(() => props.ariaLabel ?? t.value.table.label)
function updateScrollable(): void {
  const el = scroller.value
  scrollable.value = !!el && (props.virtual || el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
}
let scrollableObserver: ResizeObserver | null = null
onMounted(() => {
  updateScrollable()
  if (typeof ResizeObserver === 'undefined' || !scroller.value) return
  scrollableObserver = new ResizeObserver(updateScrollable)
  scrollableObserver.observe(scroller.value)
  if (tableEl.value) scrollableObserver.observe(tableEl.value)
})
onBeforeUnmount(() => scrollableObserver?.disconnect())
watch(() => props.virtual, () => nextTick(updateScrollable))
const thead = ref<HTMLElement | null>(null)
const scrollTop = ref(0)
const viewportHeight = ref(0)
const headHeight = ref(0)

/** 實際使用的列高：0、負數或 NaN 會讓索引算成 NaN、整張表空白，退回 1px */
const rowHeightPx = computed(() => (props.rowHeight > 0 ? props.rowHeight : 1))

/** 展開明細列量到的高度（依列鍵）；還沒量到時用估計值 */
const expandHeights = shallowReactive(new Map<RowKey, number>())
const EXPAND_ESTIMATE = 120

/**
 * 每一列頂端的位置（前綴和，長度 n + 1）。
 * 沒有展開的列時每列等高，直接用乘法，不必建陣列。
 */
const rowOffsets = computed<Float64Array | null>(() => {
  if (!props.virtual || !expandEnabled.value || expandedKeySet.value.size === 0) return null
  const rows = displayRows.value
  const h = rowHeightPx.value
  const out = new Float64Array(rows.length + 1)
  for (let i = 0; i < rows.length; i++) {
    const key = keyOf(rows[i], atOf(i))
    const extra = expandedKeySet.value.has(key) ? (expandHeights.get(key) ?? EXPAND_ESTIMATE) : 0
    out[i + 1] = out[i] + h + extra
  }
  return out
})

const offsetOf = (i: number): number => rowOffsets.value?.[i] ?? i * rowHeightPx.value
const totalBodyHeight = computed(() => offsetOf(displayRows.value.length))

/** 第一個底部超過 y 的列（offsets 已排序，用二分搜尋） */
function indexAt(y: number): number {
  const n = displayRows.value.length
  const off = rowOffsets.value
  if (!off) return Math.min(n, Math.max(0, Math.floor(y / rowHeightPx.value)))
  let lo = 0
  let hi = n
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (off[mid + 1] <= y) lo = mid + 1
    else hi = mid
  }
  return lo
}

/**
 * 要畫的範圍 [start, end) 與上下空白列的高度。
 * 表頭是 sticky、在表身之前：表身座標 y 的內容在可視範圍內 ⇔ scrollTop ≤ y ≤ scrollTop + 視窗高 − 表頭高
 */
const windowRange = computed(() => {
  const n = displayRows.value.length
  if (!props.virtual) return { start: 0, end: n, padTop: 0, padBottom: 0 }
  const top = scrollTop.value
  const bottom = top + Math.max(0, viewportHeight.value - headHeight.value)
  const start = Math.max(0, indexAt(top) - props.overscan)
  const end = Math.min(n, indexAt(bottom) + 1 + props.overscan)
  return { start, end, padTop: offsetOf(start), padBottom: totalBodyHeight.value - offsetOf(end) }
})

/** 實際畫出來的列與第一列的絕對索引 */
const renderedData = computed(() =>
  props.virtual ? displayRows.value.slice(windowRange.value.start, windowRange.value.end) : displayRows.value
)
/** 沒有 rowKey 的列：畫面上的元素（焦點、儲存格裡的輸入框）跟著內容走。展開記的是第幾列，有明細時照列序 */
const rowKeys = useRowKeys(() => (expandEnabled.value || renderedData.value.every((row) => ownKeyOf(row) !== undefined) ? [] : renderedData.value))
interface DrawnRow {
  row: DataRow
  key: RowKey
  /** 資料的第幾筆 */
  at: number
  /** displayRows 的第幾列 */
  line: number
  /** 是組名的話，是哪一組 */
  block?: GroupBlock<DataRow>
}
/** 虛擬捲動：正在看的那一組，組名捲出去了也要畫，才能停在表頭下面 */
const pinnedHead = computed<DrawnRow | null>(() => {
  const now = groupLines.value
  const line = now?.head[windowRange.value.start]
  if (!props.virtual || !now || line === undefined || line === windowRange.value.start) return null
  const row = now.rows[line]
  return { row, key: keyOf(row, now.at[line]), at: now.at[line], line, block: blockOf(row) }
})
/** 實際畫出來的列 */
const drawn = computed<DrawnRow[]>(() => {
  const first = windowRange.value.start
  const lines = renderedData.value.map((row, i) => ({ row, key: rowKeys.value[i] ?? keyOf(row, atOf(first + i)), at: atOf(first + i), line: first + i, block: blockOf(row) }))
  return pinnedHead.value ? [pinnedHead.value, ...lines] : lines
})

/** 一列要畫的格子，各跨幾列 */
interface BodyCell { column: Column; span: number; merging: boolean }
const plainCells = computed<BodyCell[]>(() => displayColumns.value.map((column) => ({ column, span: 1, merging: false })))
/** 有要合併的欄位時，每一列畫哪幾格：併進上面那一格的不畫 */
const mergedCells = computed<BodyCell[][] | null>(() => {
  const merging = props.tree ? [] : displayColumns.value.filter((column) => column.merge)
  if (!merging.length) return null
  const lines = drawn.value
  const names = merging.map((column) => (i: number): unknown => {
    const { row } = lines[i]
    // 可以改的一格一格留著：合併之後看不出改的是哪一列
    if (canEditCell(column, row)) return lines[i]
    return typeof column.merge === 'function' ? column.merge(row) : nameOf(column.key ? row[column.key] : undefined)
  })
  const opened = ({ row, at }: DrawnRow) => expandEnabled.value && expandedKeySet.value.has(keyOf(row, at))
  const spans = mergeSpans(lines.length, names, (i) => !!lines[i].block || !!lines[i - 1].block || opened(lines[i - 1]))
  return spans.map((row) =>
    displayColumns.value.flatMap((column) => {
      const i = merging.indexOf(column)
      const span = i < 0 ? 1 : row[i]
      return span ? [{ column, span, merging: i >= 0 }] : []
    })
  )
})

/**
 * 只畫部分列時告訴螢幕閱讀器總列數，每列帶 aria-rowindex：讀到「第 1,234 列，共 10,001 列」。
 * 有展開明細時列數不好對應（明細列不是資料列），就不宣告
 */
const ariaRowCount = computed(() =>
  props.virtual && !expandEnabled.value ? headerDepth.value + displayRows.value.length : undefined
)

function measure(): void {
  const el = scroller.value
  if (!el) return
  viewportHeight.value = el.clientHeight
  headHeight.value = thead.value?.offsetHeight ?? 0
  scrollTop.value = el.scrollTop
}

let reachArmed = true
function onScroll(): void {
  updateScrollEdges()
  const el = scroller.value
  if (!props.virtual || !el) return
  scrollTop.value = el.scrollTop
  // 編輯中的那一列捲出畫面，輸入框就拿掉了：等於離開，送出（檢查不過的留著，捲回來還看得到）
  const row = editing.value && editedRow(editing.value)
  if (row && (row.index < windowRange.value.start || row.index >= windowRange.value.end)) commitEdit(false)
  const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - props.reachBottomThreshold
  // 到底只送一次；離開底部區域或資料變多後才重新啟用（避免捲動事件連發 → 重複載入同一批）
  if (nearBottom && reachArmed && !props.loading && displayRows.value.length) {
    reachArmed = false
    emit('reach-bottom')
  } else if (!nearBottom) {
    reachArmed = true
  }
}
watch(() => displayRows.value.length, () => (reachArmed = true))

// 上面多了幾筆、少了幾筆：看到的還是同樣那幾列；正在編輯的那一列留在原位
const arrangement = () => JSON.stringify([searchQuery.value, sortColumns.value, innerFilters.value])
let arranged = arrangement()
watch(displayRows, () => (arranged = arrangement()), { flush: 'post' })
useRowAnchor({
  scroller: () => scroller.value,
  rows: () => (props.virtual ? displayRows.value : []),
  keyOf: identityOf,
  offsets: () => {
    const [offsets, h] = [rowOffsets.value, rowHeightPx.value]
    return (i) => offsets?.[i] ?? i * h
  },
  scrollTop,
  hold: () => editing.value?.row,
  // 自己搜尋、篩選、排序的從頭看
  skip: () => arranged !== arrangement(),
})

/** 捲到第 index 列（篩選、排序後的順序）；index 超出範圍時夾到兩端 */
function scrollToIndex(index: number): void {
  const el = scroller.value
  if (!props.virtual || !el) return
  const n = groups.value ? sortedAndFilteredData.value.length : displayRows.value.length
  const i = Math.min(Math.max(0, Math.floor(index)), Math.max(0, n - 1))
  const show = () => {
    const now = groupLines.value
    // 組名也佔一列，捲到之後又停在表頭下面：多留一列給它
    const line = now ? now.rows.findIndex((row, l) => now.at[l] === i && !(row instanceof GroupHead)) : i
    if (line < 0) return
    el.scrollTop = offsetOf(line) - (now ? rowHeightPx.value : 0)
    scrollTop.value = el.scrollTop
  }
  // 在收合的組裡：先打開
  if (openAt(i)) void nextTick(show)
  else show()
}

/** 捲到某個列鍵；找不到時回傳 false */
function scrollToKey(key: RowKey): boolean {
  const i = (groups.value ? sortedAndFilteredData.value : displayRows.value).findIndex((row, idx) => keyOf(row, idx) === key)
  if (i < 0) return false
  scrollToIndex(i)
  return true
}

// 搜尋、篩選、排序、換頁後從頭看
watch([searchQuery, sortColumns, innerFilters, currentPage, pageSize], () => {
  if (sizing.value && scroller.value) {
    scroller.value.scrollTop = 0
    scrollTop.value = 0
  }
}, { deep: true })

/**
 * 資料變少（篩選）或列高改變時，把捲動位置拉回範圍內。
 * 不校正的話：捲到第 8,000 筆後篩到剩 20 筆，第一個可畫的索引大於資料長度 → 表身空白，
 * 要等瀏覽器自己夾回 scrollTop、送出 scroll 事件才恢復
 */
watch(totalBodyHeight, () => {
  const el = scroller.value
  if (!props.virtual || !el) return
  const max = Math.max(0, totalBodyHeight.value + headHeight.value - viewportHeight.value)
  if (scrollTop.value > max) {
    el.scrollTop = max
    scrollTop.value = max
  }
})

// 展開明細列的高度量測
const expandObserved = new Map<Element, RowKey>()
let expandObserver: ResizeObserver | null = null
function recordExpandHeight(el: Element): void {
  const key = expandObserved.get(el)
  if (key === undefined) return
  const h = (el as HTMLElement).offsetHeight
  if (h > 0 && expandHeights.get(key) !== h) expandHeights.set(key, h)
}
function observeExpandRow(el: Element | null, key: RowKey): void {
  if (!props.virtual || !el || expandObserved.has(el)) return
  expandObserved.set(el, key)
  recordExpandHeight(el)
  expandObserver?.observe(el)
}
// 收合後的列從 DOM 移除，順手清掉觀察對象
watch(renderedData, () => {
  for (const el of [...expandObserved.keys()]) {
    if (!el.isConnected) {
      expandObserver?.unobserve(el)
      expandObserved.delete(el)
    }
  }
}, { flush: 'post' })

// 組名、合併的字捲到上面時停在表頭下緣：要知道表頭多高（虛擬捲動的在下面一起量）
watch([thead, () => !!sizing.value && !props.virtual && (!!groups.value || !!mergedCells.value)], ([el, on], _before, onCleanup) => {
  if (!el || !on) return
  measure()
  if (typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(() => measure())
  observer.observe(el)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })
const headTop = computed(() => `${headHeight.value}px`)
/** 合併的字還要讓開組名 */
const textTop = computed(() => `calc(${headHeight.value}px + ${!groups.value ? '0px' : props.virtual ? `${rowHeightPx.value}px` : '2rem'} + 0.375rem)`)

let viewportObserver: ResizeObserver | null = null
onMounted(() => {
  if (!props.virtual) return
  measure()
  if (typeof ResizeObserver === 'undefined') return
  viewportObserver = new ResizeObserver(() => measure())
  if (scroller.value) viewportObserver.observe(scroller.value)
  if (thead.value) viewportObserver.observe(thead.value)
  expandObserver = new ResizeObserver((entries) => entries.forEach((e) => recordExpandHeight(e.target)))
  expandObserved.forEach((_, el) => expandObserver?.observe(el))
})
onBeforeUnmount(() => {
  viewportObserver?.disconnect()
  expandObserver?.disconnect()
})

// defineExpose - 暴露組件方法和狀態
defineExpose({
  clearSelection,
  /** 勾選符合搜尋、篩選的全部（跨頁）；remote 時只有這一頁 */
  selectAll,
  /** 分組：全部收合、全部打開 */
  collapseAllGroups: () => foldAll(true),
  expandAllGroups: () => foldAll(false),
  /** virtual 時捲到第 index 列（篩選、排序後的順序） */
  scrollToIndex,
  /** virtual 時捲到某個列鍵；找不到回傳 false */
  scrollToKey,
  /** 樹狀：全部展開 / 全部收合 */
  expandAllTree: () => {
    innerTreeExpanded.value = allParentKeys(props.data)
    emit('update:treeExpandedKeys', [...innerTreeExpanded.value])
  },
  /** 欄位設定：還原成全部顯示、預設欄寬 */
  resetColumnSettings,
  collapseAllTree: () => {
    innerTreeExpanded.value = []
    emit('update:treeExpandedKeys', [])
  },
  selectedRows,
  refresh: performSearch,
  resetPage: () => { currentPage.value = 1 },
  resetSort: () => { 
    sortColumns.value = []
  },
  /** 取消每一欄的篩選 */
  clearFilters,
  clearEnabledSort: () => {
    enabledSortColumns.value.clear()
  },
  enableColumnSort: (columnKey: string) => {
    enabledSortColumns.value.add(columnKey)
  },
  // 向下相容：設定單一排序（會清除多欄排序）
  setSorting: (column: string | null, direction: 'asc' | 'desc') => {
    sortColumns.value = column ? [{ key: column, direction }] : []
  },
  // 新增：加入多欄排序
  addSort: (column: string, direction: 'asc' | 'desc') => {
    const idx = sortColumns.value.findIndex(s => s.key === column)
    if (idx !== -1) {
      sortColumns.value[idx] = { key: column, direction }
    } else {
      sortColumns.value.push({ key: column, direction })
    }
    sortColumns.value = [...sortColumns.value]
  },
  // 暴露 computed / ref 對象
  filteredData,
  sortedAndFilteredData,
  paginatedData,
  currentPage,
  pageSize,
  totalPages,
  startIndex,
  endIndex,
  sortColumns,
  sortColumn,
  sortDirection,
  enabledSortColumns
})

// 監聽 columns/data 變化，自動啟用新的可排序欄位
watch(displayColumns, (newColumns) => {
  newColumns.forEach(column => {
    if (isColumnClickable(column) && column.key) {
      enabledSortColumns.value.add(column.key)
    }
  })
}, { deep: true, immediate: true })
</script>

<style scoped>
/* 表格行的懸停和交替顏色效果 nth-child(even):套用在偶數行 */
:deep(tbody tr:nth-child(even)) {
  background-color: v-bind('props.evenRowBgColor');
}

@media (hover: hover) and (pointer: fine) {
  :deep(tbody tr:hover) {
    background-color: v-bind('props.hoverRowBgColor');
  }
}

/*
 * ⚠️ 以下原本全是寫死的淺色（rgb(55 65 81) 的字、rgb(229 231 235) 的線…）：
 *    深色模式下儲存格文字是深灰配深底、列與列之間是一條條白線。
 *    check:theme 只檢查 Tailwind class，看不到 <style> 裡的色值，所以一直沒被發現。
 */

/* 虛擬捲動的空白列：不吃斑馬紋、hover，也不要儲存格的內距與格線（高度要剛好） */
:deep(tbody tr.virtual-spacer),
:deep(tbody tr.virtual-spacer:hover) {
  background-color: transparent;
}

:deep(tbody tr.virtual-spacer > td) {
  padding: 0;
  border: 0;
  height: 0;
}

/* 警告行樣式 */
:deep(.warning-row) {
  background-color: rgb(var(--t-danger-subtle)) !important;
}

@media (hover: hover) and (pointer: fine) {
  :deep(.warning-row:hover) {
    background-color: rgb(var(--t-danger-subtle-hover)) !important;
  }
}

/* 指標未達標的樣式 */
:deep(.below-trigger) {
  color: rgb(var(--t-danger));
  font-weight: 600;
}

/* 表格單元格樣式 */
:deep(td) {
  padding: 0.375rem;
  text-align: center;
  border-bottom: 1px solid rgb(var(--t-stroke-light));
  /* 文字色由 <table> 繼承，不寫在這裡：這條規則帶 scoped 屬性選擇器，會蓋掉 cellProps 傳進來的文字色 class */
  transition: background-color 0.2s;
  max-width: 20rem;
  overflow: hidden;
  text-overflow: ellipsis;
  vertical-align: middle;
}


/* 按鈕容器確保居中；浮出的選單、泡泡（v-stay-in-view）裡的不算，不然選單會橫著排成一列 */
:deep(td button:not([data-floating] button)) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
}

/* ===== 表頭 ===== */
.header-cell {
  border-bottom: 1px solid rgb(var(--t-stroke-light));
}

/* 欄與欄之間的分隔線（最左邊那格不畫） */
.header-cell.has-divider {
  border-left: 1px solid rgb(var(--t-stroke-light));
}

/*
 * 固定住的格子：border-collapse 的線是整張表在畫，不跟著格子走，原本畫線的那 1px 會空出來，
 * 捲過去的字就從縫裡露出來。改畫在格子裡面（列印時沒有固定，照原本的）
 */
@media screen {
  .header-cell.has-divider.is-fixed {
    border-left: 0;
    box-shadow: inset 1px 0 0 rgb(var(--t-stroke-light));
  }
  .is-sticky-head .header-cell {
    border-bottom: 0;
    box-shadow: inset 0 -1px 0 rgb(var(--t-stroke-light));
  }
  .is-sticky-head .header-cell.has-divider {
    border-left: 0;
    box-shadow: inset 1px 0 0 rgb(var(--t-stroke-light)), inset 0 -1px 0 rgb(var(--t-stroke-light));
  }
}

.leaf-cell.is-sortable {
  cursor: pointer;
  user-select: none;
}

@media (hover: hover) and (pointer: fine) {
  .leaf-cell.is-sortable:hover {
    background-image: none;
    background-color: rgb(var(--t-accent-subtle-hover));
  }
}

.leaf-cell:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: -2px;
}

/* 排序圖示：沒排序時兩個箭頭都淡；排序中的方向用強調色 */
.sort-indicator {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 1px;
  color: rgb(var(--t-content-tertiary));
}

.sort-arrows {
  display: block;
}

.sort-arrows path {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.55;
  transition: opacity 0.15s, color 0.15s;
}

@media (hover: hover) and (pointer: fine) {
  .leaf-cell.is-sortable:hover .sort-arrows path {
    opacity: 0.9;
  }
}

.sort-indicator.is-asc .arrow-up,
.sort-indicator.is-desc .arrow-down {
  stroke: rgb(var(--t-accent));
  stroke-width: 1.8;
  opacity: 1;
}

.sort-indicator.is-asc .arrow-down,
.sort-indicator.is-desc .arrow-up {
  opacity: 0.3;
}

.sort-order {
  min-width: 10px;
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
  text-align: center;
  color: rgb(var(--t-accent));
}

/* ===== 欄位顏色（color）：表頭淡底深字，儲存格半透明淡底 ===== */
.tone-bg-accent {
  background-color: rgb(var(--t-accent-subtle));
}

.tone-text-accent {
  color: rgb(var(--t-accent-on-subtle));
}

.tone-cell-accent {
  --tone: rgb(var(--t-accent-subtle) / 0.55);
  background-color: var(--tone);
}

.tone-bg-success {
  background-color: rgb(var(--t-success-subtle));
}

.tone-text-success {
  color: rgb(var(--t-success-on-subtle));
}

.tone-cell-success {
  --tone: rgb(var(--t-success-subtle) / 0.55);
  background-color: var(--tone);
}

.tone-bg-warning {
  background-color: rgb(var(--t-warning-subtle));
}

.tone-text-warning {
  color: rgb(var(--t-warning-on-subtle));
}

.tone-cell-warning {
  --tone: rgb(var(--t-warning-subtle) / 0.55);
  background-color: var(--tone);
}

.tone-bg-danger {
  background-color: rgb(var(--t-danger-subtle));
}

.tone-text-danger {
  color: rgb(var(--t-danger-on-subtle));
}

.tone-cell-danger {
  --tone: rgb(var(--t-danger-subtle) / 0.55);
  background-color: var(--tone);
}

.tone-bg-info {
  background-color: rgb(var(--t-info-subtle));
}

.tone-text-info {
  color: rgb(var(--t-info-on-subtle));
}

.tone-cell-info {
  --tone: rgb(var(--t-info-subtle) / 0.55);
  background-color: var(--tone);
}

.tone-bg-neutral {
  background-color: rgb(var(--t-surface-tertiary));
}

.tone-text-neutral {
  color: rgb(var(--t-content-secondary));
}

.tone-cell-neutral {
  --tone: rgb(var(--t-surface-tertiary) / 0.5);
  background-color: var(--tone);
}

/* ===== 勾選 / 展開 / 可點列 / 欄寬把手 ===== */
.filler-col {
  padding: 0 !important;
}

.lead-col {
  width: 2.5rem;
  min-width: 2.5rem;
  max-width: 2.5rem;
  padding: 0 !important;
  text-align: center;
}

.table-check {
  width: 1rem;
  height: 1rem;
  cursor: pointer;
  accent-color: rgb(var(--t-accent-solid));
  vertical-align: middle;
}

.table-check:is(:disabled, [aria-disabled='true']) {
  cursor: not-allowed;
  opacity: 0.4;
}

.check-hit {
  display: inline-flex;
  vertical-align: middle;
}

/* 勾選框只有 16px，手指常常按偏變成點整列：用手指時整格都算（滑鼠照舊） */
@media (pointer: coarse) {
  .lead-col:not(.is-fixed) {
    position: relative;
  }
  .check-hit::before {
    content: '';
    position: absolute;
    inset: 0;
  }
}

.expand-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 0.375rem;
  color: rgb(var(--t-content-secondary));
}

/* 行內編輯：看起來是一般文字，滑過時才顯示可點的虛線底線 */
.cell-edit-trigger {
  display: block;
  width: 100%;
  min-height: 1.5rem;
  padding: 0 0.25rem;
  border-radius: 0.25rem;
  text-align: inherit;
  cursor: text;
  font: inherit;
  color: inherit;
  border-bottom: 1px dashed transparent;
  /* 點兩下是編輯，不要放大頁面 */
  touch-action: manipulation;
}
@media (hover: hover) and (pointer: fine) {
  .cell-edit-trigger:hover {
    border-bottom-color: rgb(var(--t-stroke-medium));
    background-color: rgb(var(--t-surface-primary) / 0.6);
  }
}
/* 沒有滑鼠可以滑過：虛線一直在，才看得出來這格可以改 */
@media not all and (hover: hover) and (pointer: fine) {
  .cell-edit-trigger {
    border-bottom-color: rgb(var(--t-stroke-medium));
  }
}
.cell-editor {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}
.cell-editor-box {
  position: relative;
}
/* 疊在原本的內容上：輸入框自己的寬、高不會撐開格子；欄位太窄時蓋到右邊那格，還是打得了字 */
.cell-editor-input {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  min-width: 4rem;
  height: 100%;
  max-height: 1.75rem;
  margin-block: auto;
  padding: 0 0.375rem;
  border: 1px solid rgb(var(--t-stroke-focus));
  border-radius: 0.25rem;
  background-color: rgb(var(--t-surface-primary));
  color: rgb(var(--t-content-primary));
  text-align: inherit;
}
.cell-editor-input:focus {
  outline: 2px solid rgb(var(--t-stroke-focus) / 0.4);
  outline-offset: 0;
}
.cell-editor-input[aria-invalid='true'] {
  border-color: rgb(var(--t-danger));
}
.cell-edit-error {
  font-size: 0.6875rem;
  line-height: 1rem;
  color: rgb(var(--t-danger));
  text-align: start;
}

@media (hover: hover) and (pointer: fine) {
  .expand-toggle:hover {
    background-color: rgb(var(--t-surface-tertiary));
    color: rgb(var(--t-content-primary));
  }
}

.table-check:focus-visible,
.expand-toggle:focus-visible,
.cell-edit-trigger:focus-visible,
.col-resizer:focus-visible,
tr.is-clickable:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: -2px;
}

/* 勾選中的列：比斑馬紋與 hover 優先 */
:deep(tbody tr.is-selected) {
  background-color: rgb(var(--t-accent-subtle));
}

/* 另外加一條左側強調線：rowClass（例如 warning-row）用 !important 蓋掉底色時，勾選狀態仍看得出來 */
:deep(tbody tr.is-selected > td:first-child) {
  box-shadow: inset 3px 0 0 rgb(var(--t-accent-solid));
}

tr.is-clickable {
  cursor: pointer;
}

/* 展開的明細列：不參與 hover 上色，左側一條強調線表示從屬於上一列 */
:deep(tbody tr.expand-row),
:deep(tbody tr.expand-row:hover) {
  background-color: rgb(var(--t-surface-secondary));
}

:deep(tbody tr.expand-row > td) {
  padding: 0.75rem 1rem 0.75rem 2.5rem;
  text-align: left;
  white-space: normal;
  max-width: none;
  box-shadow: inset 3px 0 0 rgb(var(--t-accent-solid));
}

.col-resizer {
  position: absolute;
  top: 0;
  right: -3px;
  z-index: 1;
  width: 7px;
  height: 100%;
  cursor: col-resize;
  touch-action: none;
}

.col-resizer::after {
  content: '';
  position: absolute;
  top: 25%;
  left: 3px;
  width: 1px;
  height: 50%;
  background-color: rgb(var(--t-stroke-default));
}

.col-resizer:focus-visible::after {
  top: 0;
  height: 100%;
  width: 2px;
  left: 2px;
  background-color: rgb(var(--t-accent-solid));
}
@media (hover: hover) and (pointer: fine) {
  .col-resizer:hover::after {
    top: 0;
    height: 100%;
    width: 2px;
    left: 2px;
    background-color: rgb(var(--t-accent-solid));
  }
}

/* 手指：7px 抓不到，左右各多一點（線還是畫在欄界上）；往上下滑照樣捲頁面 */
@media (pointer: coarse) {
  .col-resizer {
    right: -12px;
    width: 24px;
    touch-action: pan-y;
  }
  .col-resizer::after {
    left: 11.5px;
  }
  .col-resizer:focus-visible::after {
    left: 11px;
  }
}

/* ===== 固定欄 =====
 * 固定的格子一定要有不透明的底色，否則捲動時後面的內容會從底下透出來。
 * 列的底色（斑馬紋、hover、勾選、警告列）原本畫在 <tr> 上，固定格要自己再畫一次；
 * 欄位顏色（--tone，半透明）以 background-image 疊在上面。
 * 順序與上面 <tr> 的規則相同：一般 → 偶數列 → hover → 勾選 → 警告列（後者優先）
 */
th.is-fixed,
:deep(tbody tr > td.is-fixed),
tfoot :deep(.is-fixed) {
  position: sticky;
  z-index: 2;
}

:deep(tbody tr > td.is-fixed) {
  background-color: rgb(var(--t-surface-primary));
}

:deep(tbody tr:nth-child(even) > td.is-fixed) {
  background-color: v-bind('props.evenRowBgColor');
}

@media (hover: hover) and (pointer: fine) {
  :deep(tbody tr:hover > td.is-fixed) {
    background-color: v-bind('props.hoverRowBgColor');
  }
}

:deep(tbody tr.is-selected > td.is-fixed) {
  background-color: rgb(var(--t-accent-subtle));
}

:deep(tbody tr.warning-row > td.is-fixed) {
  background-color: rgb(var(--t-danger-subtle));
}

:deep(td.is-fixed[class*='tone-cell-']) {
  background-image: linear-gradient(var(--tone), var(--tone));
}

/* 捲動時固定區的邊緣畫一道陰影：看得出後面還有被蓋住的內容 */
.is-fixed-start-last::after,
.is-fixed-end-first::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: -1px;
  width: 10px;
  pointer-events: none;
}

.is-fixed-start-last::after {
  right: -10px;
  box-shadow: inset 8px 0 8px -8px rgb(0 0 0 / 0.18);
}

.is-fixed-end-first::after {
  left: -10px;
  box-shadow: inset -8px 0 8px -8px rgb(0 0 0 / 0.18);
}

/* <td> 會把超出去的切掉，陰影畫在外面就看不到了：留 10px 給它（不支援的瀏覽器照舊切掉，只是沒有陰影） */
td.is-fixed-start-last,
td.is-fixed-end-first {
  overflow: clip;
  overflow-clip-margin: 10px;
}

/* ===== 分組：組名那一列 =====
 * 自己的底色，不跟斑馬紋、hover 走（選擇器要比固定欄的那幾條重）
 */
tbody tr.group-row {
  height: 2rem;
}

tbody tr.group-row > .group-cell.group-cell {
  padding: 0 0.375rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  background-color: rgb(var(--t-surface-tertiary));
  border-bottom: 1px solid rgb(var(--t-stroke-light));
}

tbody tr.group-row > .group-label.group-label {
  max-width: none;
  text-align: left;
}

/* 左右捲的時候，組名留在看得到的地方 */
.group-title {
  position: sticky;
  left: 0.375rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: max-content;
  max-width: 100%;
}

.group-toggle {
  position: relative;
  display: inline-flex;
  min-width: 1.5rem;
  min-height: 1.5rem;
  align-items: center;
  gap: 0.375rem;
  padding-right: 0.25rem;
  border-radius: 0.25rem;
  color: rgb(var(--t-content-primary));
}

.group-toggle:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: -2px;
}

@media (hover: hover) and (pointer: fine) {
  .group-toggle:hover {
    color: rgb(var(--t-accent));
  }
}

.group-field,
.group-name,
.group-note {
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 固定欄很窄、放不下時先縮欄名，再縮筆數，組名留到最後 */
.group-field,
.group-note {
  flex-shrink: 10;
  font-weight: 400;
  color: rgb(var(--t-content-secondary));
}

.group-field {
  flex-shrink: 1000;
}

/* 在表格裡上下捲時：組名停在表頭下面，看得出現在是哪一組。線畫在格子裡面，理由同表頭 */
@media screen {
  tbody tr.group-row.is-sticky > .group-cell.group-cell {
    position: sticky;
    top: v-bind(headTop);
    z-index: 3;
    border-bottom: 0;
    box-shadow: inset 0 -1px 0 rgb(var(--t-stroke-light));
  }
  tbody tr.group-row.is-sticky > .group-label.group-label,
  tbody tr.group-row.is-sticky > .group-cell.is-fixed {
    z-index: 4;
  }
}

/* ===== 合併的欄位 =====
 * 一格跨好幾列：不跟著其中一列的斑馬紋、hover、勾選變色，右邊畫線才看得出範圍
 */
:deep(tbody tr > td.is-merging.is-merging) {
  overflow: visible;
  vertical-align: top;
  background-color: rgb(var(--t-surface-primary));
  border-right: 1px solid rgb(var(--t-stroke-light));
}

.merged-text {
  overflow: hidden;
  text-overflow: ellipsis;
}

@media screen {
  .is-held-inside .merged-text {
    position: sticky;
    top: v-bind(textTop);
  }
}

:deep(tbody tr > td.is-merging[class*='tone-cell-']) {
  background-image: linear-gradient(var(--tone), var(--tone));
}

/* ===== 合計列 ===== */
:deep(tfoot tr.summary-row > td),
:deep(tfoot tr.summary-row > th) {
  padding: 0.5rem 0.375rem;
  font-size: 0.75rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  background-color: rgb(var(--t-surface-secondary));
  border-top: 2px solid rgb(var(--t-stroke-default));
  border-bottom: 1px solid rgb(var(--t-stroke-light));
  white-space: nowrap;
}

:deep(tfoot tr.summary-row > td[class*='tone-cell-']) {
  background-image: linear-gradient(var(--tone), var(--tone));
}

/* 在表格裡上下捲時（virtual、maxHeight）：合計列固定在底部，捲到哪裡都看得到 */
tfoot.is-sticky-foot {
  position: sticky;
  bottom: 0;
  z-index: 5;
  background-color: rgb(var(--t-surface-secondary));
}

/* 上緣的線同上：固定住之後要畫在格子裡才看得到 */
@media screen {
  .is-sticky-foot :deep(tr:first-child > *) {
    border-top: 0;
    box-shadow: inset 0 1px 0 rgb(var(--t-stroke-default));
  }
  .is-sticky-foot :deep(tr.summary-row > *) {
    border-top: 0;
    box-shadow: inset 0 2px 0 rgb(var(--t-stroke-default));
  }
}

/* ===== 樹狀資料 ===== */
.tree-cell {
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
}

.tree-toggle,
.tree-toggle-spacer {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
  margin-right: 0.25rem;
  flex-shrink: 0;
}

.tree-toggle {
  border-radius: 0.25rem;
  color: rgb(var(--t-content-secondary));
}

@media (hover: hover) and (pointer: fine) {
  .tree-toggle:hover {
    background-color: rgb(var(--t-surface-tertiary));
    color: rgb(var(--t-content-primary));
  }
}

.tree-toggle:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: -2px;
}

/* 表格底部樣式 */
:deep(tfoot td) {
  padding: 0.5rem 0;
  text-align: center;
  background-color: rgb(var(--t-surface-secondary));
  font-size: 0.75rem;
  border-top: 1px solid rgb(var(--t-stroke-light));
}

:deep(tfoot .summary-row) {
  background-color: rgb(var(--t-surface-secondary));
  font-size: 0.875rem;
  padding: 0.625rem 0;
  text-align: center;
}
</style>