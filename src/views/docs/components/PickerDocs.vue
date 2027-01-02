<template>
  <div class="w-full px-6 py-8 lg:px-10">
    <!-- 頁首 -->
    <div class="mb-8">
      <div class="flex items-center space-x-4">
        <div class="w-14 h-14 bg-gradient-to-br from-primary-600 to-secondary-600 rounded-xl flex items-center justify-center">
          <span class="text-3xl">🎯</span>
        </div>
        <div>
          <h1 class="text-3xl font-bold text-content-primary">進階選擇元件</h1>
          <p class="text-content-secondary mt-1">自動完成、級聯、穿梭框、顏色、評分與月曆 —— 都能放進 ChptFormItem 自動接上標籤與驗證。</p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2 mt-5">
        <span class="px-3 py-1 bg-success-subtle text-success-on-subtle rounded-full text-sm font-medium">✓ 完成</span>
        <span class="px-3 py-1 bg-accent-subtle text-accent-on-subtle rounded-full text-sm font-medium">WAI-ARIA</span>
        <span class="px-3 py-1 bg-surface-tertiary text-content-secondary rounded-full text-sm font-medium">淺色 / 深色主題</span>
      </div>
    </div>

    <div class="space-y-10">
      <!-- ============ ChptAutocomplete ============ -->
      <section id="chpt-autocomplete" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <h2 class="text-2xl font-bold text-content-primary mb-1">ChptAutocomplete 自動完成</h2>
        <p class="text-content-secondary text-sm mb-4">
          <strong>使用時機：</strong>可以自由輸入、但希望邊打邊給建議的文字欄位（料號、客戶、最近搜尋）。
          值就是文字本身，選建議只是幫忙填字。只能從清單裡選時用 ChptSelect。
        </p>
        <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 pb-24">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ChptAutocomplete v-model="state.station" label="站點（固定清單）" :options="stations" placeholder="輸入 SMT、AOI…" clearable full-width />
            <ChptAutocomplete
              v-model="state.part"
              label="料號（非同步查詢）"
              :fetch-suggestions="searchParts"
              placeholder="輸入 PN 開頭…"
              prefix-icon="search"
              full-width
            />
          </div>
          <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ state.station || '(空)' }} / {{ state.part || '(空)' }}</span></p>
        </div>
        <ChptCodeBlock :code="autocompleteSample" />
        <ApiTable of="ChptAutocomplete" title="Props" :rows="autocompleteProps" />
        <ApiTable of="ChptAutocomplete" title="Events" :rows="autocompleteEvents" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>WAI-ARIA combobox：焦點一直留在輸入框，↑↓ 以 aria-activedescendant 移動、Enter 選取、
          Escape 關閉（清單已關且 clearable 時清空）、Alt+↓ 只打開不移動。fetchSuggestions 會 debounce，且只採用最後一次查詢的結果。</p>
      </section>

      <!-- ============ ChptCascader ============ -->
      <section id="chpt-cascader" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptCascader 級聯選擇</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>有層級的選項，一欄一欄往右選（廠區 → 產線 → 機台）。v-model 是整條路徑的值陣列。
            層級很深或需要同時勾多個時改用 ChptTree。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 pb-72">
            <div class="flex flex-wrap items-start gap-4">
              <ChptCascader v-model="state.line" label="機台" :options="factoryTree" clearable />
              <ChptCascader v-model="state.area" label="區域（中間層可選、滑過展開）" :options="factoryTree" change-on-select expand-trigger="hover" />
              <ChptCascader v-model="state.lazy" label="延遲載入" :options="lazyRoots" :load="loadChildren" />
            </div>
            <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ JSON.stringify(state.line) }} / {{ JSON.stringify(state.area) }} / {{ JSON.stringify(state.lazy) }}</span></p>
          </div>
          <ChptCodeBlock :code="cascaderSample" />
          <ApiTable of="ChptCascader" title="Props" :rows="cascaderProps" />
          <ApiTable of="ChptCascader" title="Events" :rows="cascaderEvents" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>每一欄是一個 listbox（第 2 欄起以上一層命名）。↑↓ 在同一欄移動、→ 或 Enter 進入下一層、← 回上一層、
            Escape 關閉並把焦點還給觸發鈕。使用 load 時，沒有 children 且沒標 <code>leaf: true</code> 的節點都視為還有下一層。</p>
          <p class="text-sm text-content-secondary mt-2"><strong>節點很多：</strong>直接給就好，展開的超過 100 列時只畫看得到的附近，見<RouterLink class="text-accent underline" to="/docs/guide/best-practices#long-lists">最佳實踐：清單、選單很長時</RouterLink>。</p>
        </DocLazy>
      </section>

      <!-- ============ ChptTransfer ============ -->
      <section id="chpt-transfer" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptTransfer 穿梭框</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>從一份清單挑一批出來（通知對象、報表欄位、權限）。v-model 是右邊（已選）的 key 陣列。
            選項少於十個時直接用 checkbox 群組更簡單。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
            <ChptTransfer v-model="state.members" :data="people" :titles="['全部人員', '通知對象']" filterable aria-label="通知對象" />
            <p class="text-sm text-content-secondary mt-3">已選：<span class="font-mono">{{ state.members.join(', ') || '(無)' }}</span></p>
          </div>
          <ChptCodeBlock :code="transferSample" />
          <ApiTable of="ChptTransfer" title="Props" :rows="transferProps" />
          <ApiTable of="ChptTransfer" title="Events" :rows="transferEvents" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>刻意用原生 checkbox 與按鈕組成，鍵盤與螢幕閱讀器不需要學新的操作方式；
            全選、按住 <kbd>Shift</kbd> 勾一整段（從上一次勾的到這一項），只作用在「搜尋結果中未停用」的項目，移動後以 live region 報讀移了幾項。窄螢幕時左右清單改為上下排列。</p>
          <p class="text-sm text-content-secondary mt-2"><strong>項目很多：</strong>上千項直接給就好，兩邊都只畫看得到的附近，見<RouterLink class="text-accent underline" to="/docs/guide/best-practices#long-lists">最佳實踐：清單、選單很長時</RouterLink>。</p>
        </DocLazy>
      </section>

      <!-- ============ ChptColorPicker ============ -->
      <section id="chpt-colorpicker" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptColorPicker 顏色選擇</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>讓使用者設定標記色、圖表系列色。v-model 是小寫六碼 #rrggbb 或 null。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 pb-80">
            <div class="flex flex-wrap items-start gap-6">
              <ChptColorPicker v-model="state.color" label="標記色" />
              <ChptColorPicker v-model="state.seriesColor" label="系列色（只顯示色塊）" :show-text="false" :presets="['#2563eb', '#16a34a', '#dc2626', '#ca8a04']" />
            </div>
            <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ state.color ?? 'null' }} / {{ state.seriesColor ?? 'null' }}</span></p>
          </div>
          <ChptCodeBlock :code="colorSample" />
          <ApiTable of="ChptColorPicker" title="Props" :rows="colorProps" />
          <ApiTable of="ChptColorPicker" title="Events" :rows="colorEvents" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>取色交給原生 <code>&lt;input type="color"&gt;</code>（含滴管、鍵盤可操作）；
            色碼欄接受 #abc／abc／#AABBCC 並正規化。預設色按鈕以色碼命名並帶 aria-pressed。</p>
        </DocLazy>
      </section>

      <!-- ============ ChptRate ============ -->
      <section id="chpt-rate" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptRate 評分</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>滿意度、嚴重度這類 1~N 的等級。v-model 是整數，0 表示未評分。
            開 <code>allow-half</code> 可以評半顆星（v-model 是 0.5 的倍數），唯讀顯示平均分時也會畫出半顆。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 space-y-3">
            <div class="flex flex-wrap items-center gap-6">
              <ChptRate v-model="state.score" aria-label="滿意度" :texts="rateTexts" show-text />
              <ChptRate v-model="state.severity" aria-label="嚴重度" icon="local_fire_department" color="danger" :count="3" size="lg" />
            </div>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-content-secondary">
              半顆星：<ChptRate v-model="state.halfScore" allow-half aria-label="供應商評分" />
              <span class="tabular-nums" data-rate-half-value>{{ state.halfScore }}</span>
            </div>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-content-secondary">
              唯讀：<ChptRate :model-value="4" readonly aria-label="平均評分" size="sm" />
              <span>平均 4.3：</span><ChptRate :model-value="4.3" readonly allow-half aria-label="平均評分" size="sm" />
            </div>
          </div>
          <ChptCodeBlock :code="rateSample" />
          <ApiTable of="ChptRate" title="Props" :rows="rateProps" />
          <ApiTable of="ChptRate" title="Events" :rows="rateEvents" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>WAI-ARIA radiogroup：整組一個 Tab 停駐點，方向鍵直接改分數、Home／End、Delete 清除。
            分數靠實心／空心形狀區分，不只靠顏色。唯讀時改為 role="img" 一次唸出「評分 4 / 5」。
            半顆星改用 slider（一個停駐點，← → 每次 0.5、PageUp／PageDown 每次 1），報讀「3.5 星」，不必在十個單選鈕之間移動。</p>
        </DocLazy>
      </section>

      <!-- ============ ChptTimePicker ============ -->
      <section id="chpt-timepicker" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptTimePicker 時間選擇</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>班別起訖、排程時間這類「一天中的某個時刻」。v-model 是 'HH:mm'（或 'HH:mm:ss'）。
            要連日期一起選時用 ChptDatePicker 的 enableTimePicker。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 pb-72">
            <div class="flex flex-wrap items-start gap-6">
              <ChptTimePicker v-model="state.shiftStart" label="早班開始" />
              <ChptTimePicker v-model="state.meeting" label="會議（15 分鐘一格，08:00–18:00）" :minute-step="15" min="08:00" max="18:00" />
              <ChptTimePicker v-model="state.stamp" label="含秒" show-seconds />
            </div>
            <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ state.shiftStart ?? 'null' }} / {{ state.meeting ?? 'null' }} / {{ state.stamp ?? 'null' }}</span></p>
          </div>
          <ChptCodeBlock :code="timeSample" />
          <ApiTable of="ChptTimePicker" title="Props" :rows="timeProps" />
          <ApiTable of="ChptTimePicker" title="Events" :rows="timeEvents" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>可以直接打字：930、0930、9:30 都會變成 09:30，打錯或超出範圍會還原。
            面板的時／分／秒各是一個 listbox：輸入框按 ↓ 進入，↑↓ 改值（立即生效）、← → 換欄、Enter／Escape 關閉並回到輸入框。</p>
        </DocLazy>
      </section>

      <!-- ============ ChptTimeRangePicker ============ -->
      <section id="chpt-time-range-picker" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptTimeRangePicker 時間區間</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>班別、停機時段、可用時段這類「從幾點到幾點」。v-model 是 [開始, 結束]，兩邊各是一個完整的 ChptTimePicker。
            夜班 22:00 – 06:00 這種跨午夜的區間開 allowOvernight。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 pb-72">
            <div class="flex flex-wrap items-start gap-6">
              <ChptTimeRangePicker v-model="state.dayShift" label="日班" :minute-step="15" />
              <ChptTimeRangePicker v-model="state.nightShift" label="夜班（可跨午夜）" allow-overnight :minute-step="15" />
            </div>
            <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ JSON.stringify(state.dayShift) }} / {{ JSON.stringify(state.nightShift) }}</span></p>
          </div>
          <ChptCodeBlock :code="timeRangeSample" />
          <ApiTable of="ChptTimeRangePicker" title="Props" :rows="timeRangeProps" />
          <ApiTable of="ChptTimeRangePicker" title="Events" :rows="timeRangeEvents" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>不跨日時，開始的上限是結束、結束的下限是開始（面板停用、打字超出會還原）。
            跨日時結束早於或等於開始會標「隔日」，時長以跨日計算。兩個輸入框以「標籤 開始時間／結束時間」命名，外層群組以標籤命名、時長以 aria-describedby 一起念出；
            放在 ChptFormItem 裡時，FormItem 的標籤指向開始時間。</p>
        </DocLazy>
      </section>

      <!-- ============ ChptTreeSelect ============ -->
      <section id="chpt-treeselect" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptTreeSelect 樹狀下拉選擇</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>選項有階層、又想收在一個欄位裡（部門、廠區／產線、料號分類）。裡面就是 ChptTree，
            鍵盤操作、搜尋高亮與父子三態勾選都一樣。只需要沿著一條路往下選時，ChptCascader 更直覺。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 pb-80">
            <div class="flex flex-wrap items-start gap-6">
              <ChptTreeSelect v-model="state.dept" label="部門" :data="deptTree" filterable clearable show-path />
              <ChptTreeSelect v-model="state.depts" label="通知部門（多選）" :data="deptTree" multiple filterable clearable />
              <ChptTreeSelect v-model="state.lazyLine" label="產線（懶載入）" :data="lazyPlants" :load="loadLines" :cache-data="lazyCache" show-path clearable />
            </div>
            <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ JSON.stringify(state.dept) }} / {{ JSON.stringify(state.depts) }}</span></p>
          </div>
          <ChptCodeBlock :code="treeSelectSample" />
          <ApiTable of="ChptTreeSelect" title="Props" :rows="treeSelectProps" />
          <ApiTable of="ChptTreeSelect" title="Events" :rows="treeSelectEvents" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>多選的 v-model 與 ChptTree 的 checked 相同（完整勾選的節點，含父節點）；
            欄位上顯示哪些標籤由 displayStrategy 決定，不影響值。觸發鈕的名稱是「標籤 + 目前的值」。</p>
          <p class="text-sm text-content-secondary mt-2"><strong>懶載入：</strong>給 <code>load</code> 後行為同 ChptTree（展開才載入、失敗可重試）。
            載入結果存在 TreeSelect 這一層，關掉面板再打開不會重新載入。已選的值若在還沒載入的節點裡（例如編輯既有資料），
            用 <code>cacheData</code> 先提供這些節點的 key / label（要顯示路徑時連同祖先一起給），欄位上才有文字。</p>
        </DocLazy>
      </section>

      <!-- ============ ChptCalendar ============ -->
      <section id="chpt-calendar" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptCalendar 月曆</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>以月為單位檢視排程、值班、每日產量（#date-cell 插槽放內容）；compact 模式當作常駐的小月曆。
            只是要填一個日期欄位時用 ChptDatePicker。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
            <div class="flex flex-col items-start gap-4 2xl:flex-row">
              <ChptCalendar v-model="state.day" :first-day-of-week="1" class="min-w-0 flex-1">
                <template #date-cell="{ dateString }">
                  <ul v-if="events[dateString]" class="space-y-0.5">
                    <li
                      v-for="e in events[dateString]"
                      :key="e.text"
                      class="truncate rounded px-1"
                      :class="e.tone === 'danger' ? 'bg-danger-subtle text-danger-on-subtle' : 'bg-accent-subtle text-accent-on-subtle'"
                    >{{ e.text }}</li>
                  </ul>
                </template>
              </ChptCalendar>
              <ChptCalendar v-model="state.day" compact :disabled-date="isWeekend" />
            </div>
            <p class="text-sm text-content-secondary mt-3">選取：<span class="font-mono">{{ state.day || '(未選擇)' }}</span>（小月曆停用週末）</p>
          </div>
          <ChptCodeBlock :code="calendarSample" />
          <ApiTable of="ChptCalendar" title="Props" :rows="calendarProps" />
          <ApiTable of="ChptCalendar" title="Events" :rows="calendarEvents" />
          <ApiTable of="ChptCalendar" title="Slots" :rows="calendarSlots" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>WAI-ARIA grid：整個月曆一個 Tab 停駐點，←→ 一天、↑↓ 一週、Home／End 本週頭尾、
            PageUp／PageDown 換月（加 Shift 換年）。日期一律以本地時區計算，'2026-03-01' 不會因為 UTC 解析而變成 2 月 28 日。</p>
        </DocLazy>
      </section>

      <!-- ============ ChptPeriodPicker ============ -->
      <section id="chpt-period-picker" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptPeriodPicker 期間切換</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>報表、看板頁頂的「日 / 週 / 月 / 季 / 年」加上「‹ 上一期 · 下一期 ›」與「本週」。
            要任意起訖日期時用 ChptDatePicker 的區間模式；固定以一期為單位翻看時用這個，比較少按、不會選錯。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 space-y-4">
            <ChptPeriodPicker v-model="period.start" v-model:unit="period.unit" :units="['day', 'week', 'month', 'quarter', 'year']" @change="onPeriod" />
            <p class="text-sm text-content-secondary" data-period-demo>
              查詢條件：<span class="font-mono text-content-primary">{{ periodQuery }}</span>
            </p>
            <div class="border-t border-stroke-light pt-4">
              <p class="mb-2 text-sm text-content-secondary">只看月份、限制在 2026 年內、小尺寸：</p>
              <ChptPeriodPicker v-model="period.month" unit="month" :units="['month']" min="2026-01-01" max="2026-12-31" size="sm" label="報表月份" />
            </div>
          </div>
          <ChptCodeBlock :code="periodSample" />
          <ApiTable of="ChptPeriodPicker" title="Props / Events" :rows="periodProps" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>週一開始時週次採 ISO 8601（12/29 可能是隔年第 1 週）；
            期間計算函式 <code class="bg-surface-tertiary px-1 py-0.5 rounded">periodRange</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">shiftPeriod</code>、
            <code class="bg-surface-tertiary px-1 py-0.5 rounded">weekNumber</code> 也有匯出，後端查詢參數可以直接用。</p>
        </DocLazy>
      </section>

      <!-- ============ ChptInputTag ============ -->
      <section id="chpt-inputtag" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptInputTag 標籤輸入</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>一次輸入多個自由值：序號、Email、關鍵字。Enter 或逗號加入，貼上「A, B; C」一次拆成多個。
            選項是固定清單時改用 ChptSelect 多選。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <ChptInputTag v-model="state.serials" label="序號（格式 SN-數字，最多 5 個）" :max="5" :validate="checkSerial" full-width />
            <ChptInputTag v-model="state.keywords" label="關鍵字" placeholder="輸入後按 Enter" full-width />
          </div>
          <ChptCodeBlock :code="inputTagSample" />
          <ApiTable of="ChptInputTag" title="Props" :rows="inputTagProps" />
          <ApiTable of="ChptInputTag" title="Events" :rows="inputTagEvents" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>重複、超過上限或 validate 不通過的值不會加入，並以 aria-live 說明原因；
            輸入框空白時 Backspace 第一次只標記最後一個標籤、第二次才刪，避免連按刪過頭。中文輸入法選字的 Enter 不會送出。</p>
        </DocLazy>
      </section>

      <!-- 引入方式 -->
      <section class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light">
        <h2 class="text-2xl font-bold text-content-primary mb-2">引入方式</h2>
        <ChptCodeBlock :code="importSample" />
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { computed, reactive } from 'vue'
import { ChptAutocomplete, ChptCodeBlock } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import { lazyDemo } from './docLazy.js'

// 只在下方段落用到的元件：段落渲染時才下載
const ChptCascader = lazyDemo(() => import('@/components/library/ui/ChptCascader.vue'))
const ChptTransfer = lazyDemo(() => import('@/components/library/ui/ChptTransfer.vue'))
const ChptColorPicker = lazyDemo(() => import('@/components/library/ui/ChptColorPicker.vue'))
const ChptRate = lazyDemo(() => import('@/components/library/ui/ChptRate.vue'))
const ChptCalendar = lazyDemo(() => import('@/components/library/ui/ChptCalendar.vue'))
const ChptTimePicker = lazyDemo(() => import('@/components/library/ui/ChptTimePicker.vue'))
const ChptTimeRangePicker = lazyDemo(() => import('@/components/library/ui/ChptTimeRangePicker.vue'))
const ChptTreeSelect = lazyDemo(() => import('@/components/library/ui/ChptTreeSelect.vue'))
const ChptInputTag = lazyDemo(() => import('@/components/library/ui/ChptInputTag.vue'))
const ChptPeriodPicker = lazyDemo(() => import('@/components/library/ui/ChptPeriodPicker.vue'))

const state = reactive({
  serials: ['SN-880001', 'SN-880002'],
  keywords: ['回焊', '錫膏'],
  station: '',
  part: '',
  line: ['fab-a', 'smt', 'smt-1'],
  area: null,
  lazy: null,
  members: ['u2', 'u5'],
  color: '#3b82f6',
  seriesColor: null,
  score: 3,
  severity: 1,
  halfScore: 3.5,
  day: null,
  shiftStart: '07:30',
  meeting: null,
  stamp: null,
  dayShift: ['08:00', '17:00'],
  nightShift: ['22:00', '06:00'],
  dept: 'smt-a',
  depts: ['qa', 'iqc', 'oqc'],
  lazyLine: 'tn-l2',
})

// ---- Autocomplete ----
const stations = ['SMT', 'AOI', 'DIP', 'ICT', 'FCT', 'Packing', { value: 'Rework', description: '重工站' }]
const parts = Array.from({ length: 60 }, (_, i) => `PN-${String(1000 + i * 7)}`)
function searchParts(query) {
  // 模擬 API：300ms 後回傳
  return new Promise((resolve) =>
    setTimeout(() => resolve(parts.filter((p) => p.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8)), 300)
  )
}
const autocompleteSample = `<ChptAutocomplete v-model="station" label="站點" :options="['SMT', 'AOI', 'DIP']" clearable />

<!-- 非同步：回傳陣列或 Promise；元件負責 debounce 與丟棄過期結果 -->
<ChptAutocomplete v-model="part" label="料號" :fetch-suggestions="q => api.searchParts(q)" />`
const autocompleteProps = [
  { name: 'modelValue', type: 'string', def: "''", desc: '輸入框文字（v-model）；只要 @select 時可以不綁' },
  { name: 'options', type: 'AutocompleteSuggestion[]', def: '[]', desc: "字串或 { value, label?, description?, disabled? }" },
  { name: 'fetchSuggestions', type: '(query) => Suggestion[] | Promise', def: '—', desc: '自訂查詢；設定後不使用 options' },
  { name: 'filter', type: '(item, query) => boolean', def: '包含（不分大小寫）', desc: 'options 的過濾方式' },
  { name: 'debounce', type: 'number', def: '200', desc: 'fetchSuggestions 的延遲（ms）' },
  { name: 'openOnFocus / autoHighlight', type: 'boolean', def: 'true / false', desc: '聚焦就列出建議／第一筆自動成為目前項目' },
  { name: 'maxItems', type: 'number', def: '50', desc: '最多列幾筆' },
  { name: 'label / placeholder / prefixIcon / errorText', type: 'string', def: "''", desc: '標籤／佔位符／前綴圖示／錯誤訊息' },
  { name: 'size / clearable / disabled / fullWidth', type: '…', def: "'sm' / false…", desc: '尺寸與狀態' },
  { name: 'emptyText / loadingText', type: 'string', def: "'沒有符合的建議' / '載入中…'", desc: '提示文字' },
]
const autocompleteEvents = [
  { name: 'update:modelValue', params: '(value: string)', desc: '打字或選取建議' },
  { name: 'select', params: '(item)', desc: '選了某個建議（原始物件）' },
  { name: 'focus / blur', params: '(FocusEvent)', desc: '焦點進出' },
]

// ---- Cascader ----
const factoryTree = [
  {
    value: 'fab-a',
    label: 'FAB-A',
    children: [
      { value: 'smt', label: 'SMT', children: [{ value: 'smt-1', label: 'SMT-01' }, { value: 'smt-2', label: 'SMT-02' }, { value: 'smt-3', label: 'SMT-03（保養中）', disabled: true }] },
      { value: 'aoi', label: 'AOI', children: [{ value: 'aoi-1', label: 'AOI-01' }] },
    ],
  },
  {
    value: 'fab-b',
    label: 'FAB-B',
    children: [{ value: 'bond', label: 'Bonding', children: [{ value: 'bond-1', label: 'BD-01' }, { value: 'bond-2', label: 'BD-02' }] }],
  },
  { value: 'office', label: '辦公區' },
]
const lazyRoots = [
  { value: 'north', label: '北區' },
  { value: 'south', label: '南區' },
]
function loadChildren(node, path) {
  return new Promise((resolve) =>
    setTimeout(() => {
      if (path.length >= 2) return resolve([])
      resolve(
        [1, 2, 3].map((n) => ({ value: `${node.value}-${n}`, label: `${node.label} ${n} 號`, leaf: path.length === 1 }))
      )
    }, 400)
  )
}
const cascaderSample = `<ChptCascader v-model="path" label="機台" :options="factoryTree" clearable />
<!-- path = ['fab-a', 'smt', 'smt-1']，畫面顯示「FAB-A / SMT / SMT-01」 -->

<ChptCascader v-model="area" :options="factoryTree" change-on-select expand-trigger="hover" />

<!-- 延遲載入：回傳子節點；葉節點標 leaf: true -->
<ChptCascader v-model="v" :options="roots" :load="(node, path) => api.children(node.value)" />`
const cascaderProps = [
  { name: 'modelValue', type: '(string | number)[] | null', def: 'null', desc: '路徑值陣列（v-model）' },
  { name: 'options', type: 'CascaderOption[]', def: '[]', desc: '{ value, label, children?, disabled?, leaf? }' },
  { name: 'separator / showAllLevels', type: 'string / boolean', def: "' / ' / true", desc: '顯示的分隔與是否顯示整條路徑' },
  { name: 'changeOnSelect', type: 'boolean', def: 'false', desc: '中間層也可當成答案' },
  { name: 'expandTrigger', type: "'click' | 'hover'", def: "'click'", desc: '展開下一層的方式' },
  { name: 'load', type: '(node, path) => Promise<CascaderOption[]>', def: '—', desc: '延遲載入子層' },
  { name: 'label / placeholder / errorText / emptyText', type: 'string', def: "'' / '請選擇'…", desc: '文字' },
  { name: 'size / clearable / disabled / fullWidth', type: '…', def: "'sm' / false…", desc: '尺寸與狀態' },
]
const cascaderEvents = [
  { name: 'update:modelValue', params: '(path | null)', desc: '選取變更' },
  { name: 'change', params: '(path | null, nodes: CascaderOption[])', desc: '同上，帶路徑上的節點' },
]

// ---- Transfer ----
const people = [
  { key: 'u1', label: '王小明', description: 'SMT 製程' },
  { key: 'u2', label: '林美華', description: 'AOI 品保' },
  { key: 'u3', label: '陳建宏', description: '設備' },
  { key: 'u4', label: '張雅婷', description: '生管', disabled: true },
  { key: 'u5', label: '李志強', description: '廠長' },
  { key: 'u6', label: '黃怡君', description: 'IE' },
  { key: 'u7', label: '吳宗翰', description: '採購' },
]
const transferSample = `<ChptTransfer
  v-model="members"
  :data="people"
  :titles="['全部人員', '通知對象']"
  filterable
  @change="(keys, direction, moved) => log(direction, moved)"
/>`
const transferProps = [
  { name: 'modelValue', type: '(string | number)[]', def: '[]', desc: '右邊（已選）的 key（v-model）' },
  { name: 'data', type: 'TransferItem[]', def: '[]', desc: '{ key, label, description?, disabled? }' },
  { name: 'titles / buttonTexts', type: '[string, string]', def: "['可選項目','已選項目'] / ['加入','移除']", desc: '左右標題與按鈕文字' },
  { name: 'filterable / filterPlaceholder / filterMethod', type: '…', def: 'false', desc: '搜尋' },
  { name: 'targetOrder', type: "'original' | 'push'", def: "'original'", desc: '右邊照資料原本順序／新加入的排最後' },
  { name: 'listHeight', type: 'string', def: "'16rem'", desc: '清單高度' },
  { name: 'emptyText / ariaLabel', type: 'string', def: "'沒有資料' / ''", desc: '空清單文字／整個元件的名稱' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '禁用' },
]
const transferEvents = [
  { name: 'update:modelValue', params: '(keys)', desc: '已選變更' },
  { name: 'change', params: "(keys, 'left' | 'right', movedKeys)", desc: '移動方向與移動的 key' },
]

// ---- ColorPicker ----
const colorSample = `<ChptColorPicker v-model="color" label="標記色" />
<ChptColorPicker v-model="series" :show-text="false" :presets="['#2563eb', '#16a34a', '#dc2626']" />`
const colorProps = [
  { name: 'modelValue', type: 'string | null', def: 'null', desc: '#rrggbb（v-model）' },
  { name: 'presets', type: 'string[]', def: '16 色', desc: '預設色（任何 #hex，會正規化並去重）' },
  { name: 'showText', type: 'boolean', def: 'true', desc: '按鈕上顯示色碼' },
  { name: 'clearable', type: 'boolean', def: 'true', desc: '可清除成 null' },
  { name: 'label / errorText', type: 'string', def: "''", desc: '標籤／錯誤訊息' },
  { name: 'size / disabled / fullWidth', type: '…', def: "'sm' / false", desc: '尺寸與狀態' },
]
const colorEvents = [
  { name: 'update:modelValue', params: '(value: string | null)', desc: '顏色變更' },
  { name: 'change', params: '(value: string | null)', desc: '同上' },
]

// ---- Rate ----
const rateTexts = ['很差', '差', '普通', '好', '很好']
const rateSample = `<ChptRate v-model="score" aria-label="滿意度" :texts="['很差', '差', '普通', '好', '很好']" show-text />
<ChptRate v-model="severity" icon="local_fire_department" color="danger" :count="3" />
<ChptRate :model-value="4" readonly />
<ChptRate v-model="score" allow-half />                    <!-- 0.5、1、1.5 … -->
<ChptRate :model-value="4.3" readonly allow-half />      <!-- 畫成 4.5 顆 -->`
const rateProps = [
  { name: 'modelValue', type: 'number', def: '0', desc: '分數（v-model；0 = 未評分）' },
  { name: 'count', type: 'number', def: '5', desc: '總數' },
  { name: 'icon', type: 'string', def: "'star'", desc: 'Material Symbols 圖示' },
  { name: 'texts / showText', type: 'string[] / boolean', def: '[] / false', desc: '每個分數的文字（也是每顆星的名稱）／顯示在旁邊' },
  { name: 'allowClear', type: 'boolean', def: 'true', desc: '再點一次目前分數清成 0' },
  { name: 'readonly / disabled', type: 'boolean', def: 'false', desc: '唯讀（role=img）／禁用' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '16 / 20 / 28px' },
  { name: 'color', type: "'warning' | 'danger' | 'accent'", def: "'warning'", desc: '填滿色' },
  { name: 'ariaLabel', type: 'string', def: "'評分'", desc: '群組名稱（在有標籤的 ChptFormItem 裡自動用標籤）' },
  { name: 'allowHalf', type: 'boolean', def: 'false', desc: '半顆星：點星星左半邊 = 半顆，方向鍵每次 0.5；唯讀時四捨五入到 0.5 顯示。可操作時改為 role=slider' },
]
const rateEvents = [
  { name: 'update:modelValue', params: '(value: number)', desc: '分數變更' },
  { name: 'change', params: '(value: number)', desc: '同上' },
]

// ---- TimePicker ----
const timeSample = `<ChptTimePicker v-model="start" label="早班開始" />
<ChptTimePicker v-model="meeting" :minute-step="15" min="08:00" max="18:00" />
<ChptTimePicker v-model="stamp" show-seconds />`
const timeProps = [
  { name: 'modelValue', type: 'string | null', def: 'null', desc: "'HH:mm'（showSeconds 時 'HH:mm:ss'）" },
  { name: 'showSeconds', type: 'boolean', def: 'false', desc: '顯示秒' },
  { name: 'minuteStep / secondStep', type: 'number', def: '1', desc: '面板的間隔（打字不受限）' },
  { name: 'min / max', type: 'string', def: "''", desc: '可選範圍；範圍外的選項停用、打字超出會還原' },
  { name: 'label / placeholder / errorText', type: 'string', def: "''", desc: '文字' },
  { name: 'ariaLabel', type: 'string', def: "''", desc: '沒有可見標籤時的無障礙名稱（同時用於時鐘鈕與面板）' },
  { name: 'clearable / disabled / fullWidth', type: 'boolean', def: 'true / false / false', desc: '狀態' },
  { name: 'size', type: "'xs'…'xl'", def: "'sm'", desc: '尺寸' },
]
const timeEvents = [
  { name: 'update:modelValue', params: '(value: string | null)', desc: '時間變更' },
  { name: 'change', params: '(value: string | null)', desc: '同上' },
]

// ---- TimeRangePicker ----
const timeRangeSample = `<ChptTimeRangePicker v-model="dayShift" label="日班" :minute-step="15" />

<!-- 夜班：結束早於開始時標「隔日」，時長跨日計算 -->
<ChptTimeRangePicker v-model="nightShift" label="夜班" allow-overnight @change="save" />

// const nightShift = ref<TimeRange>(['22:00', '06:00'])`
const timeRangeProps = [
  { name: 'modelValue', type: 'TimeRange | null', def: 'null', desc: "[開始, 結束]，每一邊 'HH:mm'（或 'HH:mm:ss'）或 null" },
  { name: 'allowOvernight', type: 'boolean', def: 'false', desc: '允許跨午夜；否則結束不能早於開始' },
  { name: 'showDuration', type: 'boolean', def: 'true', desc: '兩邊都有值時在右側顯示時長' },
  { name: 'showSeconds / minuteStep / secondStep', type: 'boolean / number', def: 'false / 1 / 1', desc: '同 ChptTimePicker' },
  { name: 'min / max', type: 'string', def: "''", desc: '兩邊共同的可選範圍' },
  { name: 'label / startPlaceholder / endPlaceholder / errorText', type: 'string', def: "''", desc: '文字' },
  { name: 'clearable / disabled / fullWidth', type: 'boolean', def: 'true / false / false', desc: '狀態' },
  { name: 'size', type: "'xs'…'xl'", def: "'sm'", desc: '尺寸' },
]
const timeRangeEvents = [
  { name: 'update:modelValue', params: '(value: TimeRange)', desc: '任一邊變更' },
  { name: 'change', params: '(value: TimeRange)', desc: '同上' },
]

// ---- TreeSelect ----
const deptTree = [
  {
    key: 'mfg',
    label: '製造處',
    children: [
      { key: 'smt', label: 'SMT 課', children: [{ key: 'smt-a', label: 'A 班' }, { key: 'smt-b', label: 'B 班' }] },
      { key: 'test', label: '測試課' },
    ],
  },
  { key: 'qa', label: '品保處', children: [{ key: 'iqc', label: 'IQC' }, { key: 'oqc', label: 'OQC' }] },
  { key: 'it', label: '資訊處', disabled: true },
]
const treeSelectSample = `<ChptTreeSelect v-model="dept" label="部門" :data="tree" filterable show-path />

<!-- 多選：v-model 是勾選的 key；整組勾了只顯示父節點（displayStrategy="parent"） -->
<ChptTreeSelect v-model="depts" :data="tree" multiple filterable />

<!-- 懶載入：既有值在還沒載入的節點裡，用 cacheData 先給文字 -->
<ChptTreeSelect v-model="line" :data="plants" :load="(n) => api.children(n.key)" :cache-data="[{ key: 'tn', label: '台南廠', children: [{ key: 'tn-l2', label: 'Line 2' }] }]" show-path />`
// 懶載入示範：模擬後端延遲 500ms；預設值 tn-l2 還沒載入，靠 cacheData 顯示「台南廠 / Line 2」
const lazyPlants = [
  { key: 'hc', label: '新竹廠' },
  { key: 'tn', label: '台南廠' },
]
const lazyCache = [{ key: 'tn', label: '台南廠', children: [{ key: 'tn-l2', label: 'Line 2' }] }]
function loadLines(node) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(['Line 1', 'Line 2', 'Line 3'].map((l, i) => ({ key: `${node.key}-l${i + 1}`, label: l, isLeaf: true }))), 500)
  })
}
const treeSelectProps = [
  { name: 'data', type: 'TreeNode[]', def: '—', desc: '{ key, label, children?, disabled?, icon? }' },
  { name: 'modelValue', type: 'Key | Key[] | null', def: 'null', desc: '單選是 key；multiple 時是 key 陣列' },
  { name: 'multiple', type: 'boolean', def: 'false', desc: '多選（勾選框、父子三態）' },
  { name: 'displayStrategy', type: "'parent' | 'child' | 'all'", def: "'parent'", desc: '多選時欄位上顯示哪些標籤' },
  { name: 'maxTagCount', type: 'number', def: '3', desc: '欄位上最多顯示幾個標籤，其餘以 +N 表示' },
  { name: 'showPath / separator', type: 'boolean / string', def: "false / ' / '", desc: '單選時顯示整條路徑' },
  { name: 'filterable / filterPlaceholder', type: 'boolean / string', def: "false / '搜尋'", desc: '面板上方的搜尋框' },
  { name: 'defaultExpandAll / panelHeight', type: 'boolean / string', def: "false / '18rem'", desc: '展開與面板高度' },
  { name: 'label / placeholder / errorText', type: 'string', def: "'' / '請選擇'", desc: '文字' },
  { name: 'load', type: '(node) => Promise<TreeNode[]>', def: '—', desc: '懶載入（同 ChptTree）；結果留在 TreeSelect，關掉再打開不重新載入' },
  { name: 'cacheData', type: 'TreeNode[]', def: '[]', desc: '已選值所在、但還沒載入的節點，只用來顯示欄位文字' },
  { name: 'clearable / disabled / fullWidth', type: 'boolean', def: 'false', desc: '狀態' },
]
const treeSelectEvents = [
  { name: 'update:modelValue', params: '(value)', desc: '選取變更' },
  { name: 'change', params: '(value)', desc: '同上' },
  { name: 'load / load-error', params: '(node, children) / (node, error)', desc: '懶載入完成／失敗' },
]

// ---- PeriodPicker ----
const period = reactive({ start: new Date(), unit: 'week', month: new Date(2026, 5, 1), range: null })
function onPeriod(r) {
  period.range = r
}
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const periodQuery = computed(() => {
  if (!period.range) return '（切換期間後顯示）'
  return `date >= ${isoDay(period.range.start)} AND date < ${isoDay(period.range.nextStart)}`
})
const periodSample = `<ChptPeriodPicker
  v-model="start"
  v-model:unit="unit"
  :units="['day', 'week', 'month', 'quarter', 'year']"
  @change="({ start, nextStart }) => load(start, nextStart)"
/>

// 不用元件也能算
import { periodRange, shiftPeriod } from '@/components/library'
const { start, end } = periodRange(new Date(), 'month')`
const periodProps = [
  { name: 'modelValue', type: 'Date | string | number', def: '今天', desc: '期間內任一天（v-model；送出的是期間開始日）' },
  { name: 'unit', type: "'day' | 'week' | 'month' | 'quarter' | 'year'", def: "'week'", desc: '單位（v-model:unit）；不綁時預設週（units 沒有週時取第一個）' },
  { name: 'units', type: 'PeriodUnit[]', def: "['day','week','month']", desc: '可選單位；只有一個時不顯示切換' },
  { name: 'weekStartsOn', type: 'number', def: '1', desc: '一週從星期幾開始（0 = 週日）；週一時週次用 ISO 8601' },
  { name: 'min / max', type: 'Date | string | number', def: '—', desc: '可切換的範圍；超出時上一期 / 下一期停用' },
  { name: 'showCurrent', type: 'boolean', def: 'true', desc: '顯示「本週 / 本月…」按鈕（已在本期時停用）' },
  { name: 'format', type: '(range) => string | { main, sub? }', def: '—', desc: '自訂期間文字' },
  { name: 'label', type: 'string', def: "'期間'", desc: '群組名稱' },
  { name: 'size', type: "'sm' | 'md'", def: "'md'", desc: '尺寸' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
  { name: 'today', type: 'Date', def: 'new Date()', desc: '「今天」（測試、示範用）' },
  { name: 'change', type: 'event ({ unit, start, end, nextStart })', def: '—', desc: '使用者切換後送出；end 是最後一毫秒、nextStart 是下一期開始' },
  { name: '#default', type: 'slot { range, unit }', def: '—', desc: '放在後面的額外內容（匯出鈕、比較期間）' },
]

// ---- Calendar ----
const pad = (n) => String(n).padStart(2, '0')
const now = new Date()
const ym = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
const events = {
  [`${ym}-03`]: [{ text: 'SMT-02 保養' }],
  [`${ym}-10`]: [{ text: '客戶稽核', tone: 'danger' }, { text: '週會' }],
  [`${ym}-17`]: [{ text: '週會' }],
  [`${ym}-21`]: [{ text: '新機台進廠' }],
  [`${ym}-24`]: [{ text: '週會' }, { text: '盤點', tone: 'danger' }],
}
const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6
const calendarSample = `<ChptCalendar v-model="day" :first-day-of-week="1">
  <template #date-cell="{ dateString }">
    <span v-for="e in events[dateString]" :key="e">{{ e }}</span>
  </template>
</ChptCalendar>

<ChptCalendar v-model="day" compact :disabled-date="d => d.getDay() === 0" />`
const calendarProps = [
  { name: 'modelValue', type: 'string | Date | null', def: 'null', desc: "選取的日期（v-model；'YYYY-MM-DD'）" },
  { name: 'month', type: 'string', def: '—', desc: "顯示的月份 'YYYY-MM'（v-model:month）" },
  { name: 'firstDayOfWeek', type: '0 ~ 6', def: '0', desc: '一週從星期幾開始' },
  { name: 'disabledDate', type: '(date: Date) => boolean', def: '—', desc: '不能選的日期' },
  { name: 'compact', type: 'boolean', def: 'false', desc: '小月曆（不顯示 date-cell 插槽）' },
  { name: 'showToday', type: 'boolean', def: 'true', desc: '顯示「今天」按鈕' },
  { name: 'valueType', type: "'string' | 'date'", def: "'string'", desc: 'v-model 送出的型別' },
]
const calendarEvents = [
  { name: 'update:modelValue', params: '(value: string | Date)', desc: '選取日期' },
  { name: 'update:month', params: "(month: 'YYYY-MM')", desc: '切換月份' },
  { name: 'select', params: '(date: Date, dateString: string)', desc: '選取日期' },
]
const calendarSlots = [
  { name: 'date-cell', params: '{ date, dateString, day, isToday, isSelected, inMonth }', desc: '每一天的內容（大格子模式）' },
  { name: 'header', params: '{ year, month }', desc: '自訂年月標題' },
]

const importSample = `import { ChptAutocomplete, ChptCascader, ChptTransfer, ChptColorPicker, ChptRate, ChptCalendar, ChptTimePicker, ChptTreeSelect } from '@/components/library'`

// ===== ChptInputTag =====
const checkSerial = (v) => (/^SN-\d+$/.test(v) ? true : '格式應為 SN-數字')
const inputTagSample = `<ChptInputTag
  v-model="serials"
  label="序號"
  :max="5"
  :validate="v => /^SN-\\d+$/.test(v) || '格式應為 SN-數字'"
/>`
const inputTagProps = [
  { name: 'modelValue', type: 'string[]', def: '[]', desc: '標籤（v-model）；沒綁時元件自己記著' },
  { name: 'max', type: 'number', def: '—', desc: '最多幾個；到上限時輸入框唯讀，並顯示「n / max」' },
  { name: 'separators', type: 'string[]', def: "[',', '，', ';', '；', '\\n']", desc: '輸入或貼上時遇到就切開' },
  { name: 'validate', type: '(value) => true | string', def: '—', desc: '回傳字串表示拒絕（該字串就是原因）' },
  { name: 'allowDuplicates / addOnBlur', type: 'boolean', def: 'false / true', desc: '允許重複；失焦時把打到一半的也加入' },
  { name: 'label / placeholder / errorText / disabled / readonly / size / fullWidth', type: '—', def: '—', desc: '與 ChptInput 相同；放在 ChptFormItem 內自動接上標籤與驗證' },
]
const inputTagEvents = [
  { name: 'update:modelValue', params: '(value: string[])', desc: '新增或移除後' },
  { name: 'add / remove', params: '(value: string)', desc: '單一標籤加入 / 移除' },
  { name: 'reject', params: '(value, reason)', desc: '沒有加入的值與原因' },
]
</script>
