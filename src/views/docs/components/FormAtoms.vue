<template>
  <div class="w-full px-6 py-8 lg:px-10">
    <!-- 頁首 -->
    <div class="mb-8">
      <div class="flex items-center space-x-4">
        <div class="w-14 h-14 bg-gradient-to-br from-primary-600 to-secondary-600 rounded-xl flex items-center justify-center">
          <span class="text-3xl">🧩</span>
        </div>
        <div>
          <h1 class="text-3xl font-bold text-content-primary">基礎表單元件</h1>
          <p class="text-content-secondary mt-1">一個元件一個區塊：使用時機＋即時示範＋用法＋Props/Events。</p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2 mt-5">
        <span class="px-3 py-1 bg-success-subtle text-success-on-subtle rounded-full text-sm font-medium">✓ 完成</span>
        <span class="px-3 py-1 bg-accent-subtle text-accent-on-subtle rounded-full text-sm font-medium">Vue 3 + TS</span>
        <span class="px-3 py-1 bg-surface-tertiary text-content-secondary rounded-full text-sm font-medium">設計 Token</span>
      </div>
    </div>

    <!-- 行動版：頂部錨點橫列 -->
    <div class="flex flex-wrap gap-2 mb-6 lg:hidden">
      <button type="button"
        v-for="c in comps"
        :key="c.id"
        class="px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
        :class="active === c.id ? 'bg-primary-600 text-white' : 'bg-surface-tertiary text-content-secondary hover:bg-surface-muted'"
        @click="go(c.id)"
      >
        {{ c.label }}
      </button>
    </div>

    <!-- 內容：一元件一區塊（左側 DocLayout 側欄可展開子元件跳轉） -->
    <div class="space-y-10">
        <!-- ============ ChptInput ============ -->
        <section id="chpt-input" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <h2 class="text-2xl font-bold text-content-primary mb-1">ChptInput 輸入框</h2>
          <p class="text-content-secondary text-sm mb-4">
            <strong>使用時機：</strong>單行文字輸入（帳號／料號／搜尋）。支援前後綴（圖示或插槽）、可清除、顯示密碼、字數、錯誤訊息與 v-model。
          </p>
          <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
            <ChptInput v-model="form.keyword" code label="關鍵字" placeholder="請輸入料號或站點" prefix-icon="search" clearable full-width />
            <p class="text-sm text-content-secondary mt-2">目前值：<span class="font-mono">{{ form.keyword || '(空)' }}</span></p>
            <ChptInput v-model="form.inputErr" label="必填欄位" placeholder="請輸入" error-text="此欄為必填" full-width />
            <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ChptInput v-model="form.password" type="password" label="密碼" show-password full-width :input-attrs="{ autocomplete: 'current-password' }" />
              <ChptInput v-model="form.remark" label="備註" placeholder="最多 20 字" show-count :maxlength="20" clearable full-width />
              <ChptInput v-model="form.thickness" label="板厚" full-width :input-attrs="{ inputmode: 'decimal' }">
                <template #suffix><span class="text-xs">mm</span></template>
              </ChptInput>
            </div>
          </div>
          <ChptCodeBlock :code="inputSample" />
          <ApiTable of="ChptInput" title="Props" :rows="inputProps" />
          <ApiTable of="ChptInput" title="Events" :rows="inputEvents" />
          <ApiTable of="ChptInput" title="Slots / 方法" :rows="inputSlots" />
          <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>料號、序號、工號這類照打的編號加 <code>code</code>：沒加的話，手機的鍵盤會把第一個字母改成大寫、把不認得的字換成字典裡的。有 errorText 時呈現 danger 樣式；clearable 需有值（0 也算）才出現 ✕，唯讀時不出現。
            前後綴內容多寬都可以，輸入框左右留白會依實際寬度調整。<code>name</code>、<code>autocomplete</code>、<code>inputmode</code> 這類要放在原生 input 上的屬性請用
            <code>inputAttrs</code>（直接寫在元件上的 attrs 仍在外框，維持原本行為）。</p>
        </section>

        <!-- ============ ChptSearchInput ============ -->
        <section id="chpt-search-input" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptSearchInput 搜尋框</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>清單頁、表格上方、頁首的關鍵字搜尋。和 ChptInput 的差別是搜尋該有的行為都內建：
              打字時延遲送出（不會每打一個字就打一次 API）、Enter 立刻搜尋、✕ 與 Esc 清除、按 <ChptKbd hotkey="/" /> 從任何地方聚焦、
              記住最近搜尋（↑↓ 選、Delete 移除）、搜尋完報讀「找到 N 筆」。
            </p>
            <p class="text-sm text-content-secondary mb-4">
              <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSearchInput } from '@/components/library'</code>
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <ChptSearchInput
                v-model="searchQ"
                label="搜尋料號或品名"
                placeholder="搜尋料號、品名…（試試 PCB、電容）"
                recent-key="docs-search-recent"
                :loading="searchLoading"
                :result-count="searchCount"
                full-width
                @search="runSearch"
              />
              <p class="mt-2 text-xs text-content-secondary">
                search 事件：<code>{{ searchLog.length ? searchLog.join(' → ') : '（還沒送出）' }}</code>
              </p>
              <ul class="mt-3 divide-y divide-stroke-light rounded-md border border-stroke-light bg-surface-primary" :aria-busy="searchLoading || undefined" aria-label="搜尋結果">
                <li v-for="p in searchResults" :key="p.no" class="grid grid-cols-[auto_1fr] gap-3 px-3 py-2 text-sm">
                  <ChptHighlight class="font-mono text-content-primary" :text="p.no" :query="searchDone" />
                  <ChptHighlight class="truncate text-content-secondary" :text="p.name" :query="searchDone" />
                </li>
                <li v-if="!searchResults.length" class="px-3 py-4 text-center text-sm text-content-tertiary">沒有符合「{{ searchDone }}」的料號</li>
              </ul>
            </div>
            <ChptCodeBlock :code="searchSample" />
            <ApiTable of="ChptSearchInput" title="Props" :rows="searchProps" />
            <ApiTable of="ChptSearchInput" title="Events" :rows="searchEvents" />
            <ApiTable of="-" title="方法（ref）" :rows="searchExpose" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>快捷鍵只在焦點不在其他輸入框時觸發（打字時按 / 不會被攔）；同一頁只給一個搜尋框快捷鍵，其他設 <code>hotkey=""</code>。
              最近搜尋只在按 Enter 或選取紀錄時記錄（打到一半的字不會留下）。選項裡的 ✕ 是給滑鼠用的，鍵盤用 Delete 移除。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptSelect ============ -->
        <section id="chpt-select" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptSelect 下拉選單</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>從固定清單裡選值；options 可為字串/數字陣列或 { label, value, disabled, group?, description? } 物件陣列。
              只用基本功能時是原生 &lt;select&gt;（手機上是系統選單）；用到 <code>multiple</code>、<code>filterable</code>、<code>clearable</code>、<code>remote</code>
              任一個時，自動改成可搜尋、可多選的下拉清單（鍵盤：↓ / ↑ / Home / End 移動、Enter 選取、Escape 關閉、多選時 Backspace 刪最後一個、按住 Shift 選從上一次選的到這一個；不能搜尋時直接打字跳到開頭相符的選項）。選單會跟著目前項目捲動，欄位在視窗底部時往上開。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <ChptSelect v-model="form.site" label="廠區" :options="siteOptions" placeholder="請選擇廠區" full-width />
              <p class="text-sm text-content-secondary mt-2">目前值：<span class="font-mono">{{ form.site || '(未選擇)' }}</span></p>
            </div>
            <div class="grid gap-4 grid-cols-1 md:grid-cols-3 mb-4">
              <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light" data-demo="select-multiple">
                <ChptSelect v-model="selMulti" label="出貨廠區（多選、分組）" :options="plantOptions" multiple clearable :max-tag-count="2" placeholder="選擇廠區" full-width />
                <p class="text-xs text-content-secondary mt-2">值：<span class="font-mono">{{ JSON.stringify(selMulti) }}</span></p>
              </div>
              <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light" data-demo="select-filterable">
                <ChptSelect v-model="selLine" label="產線（可搜尋、可清除）" :options="lineOptions" filterable clearable placeholder="輸入代碼或名稱" full-width />
                <p class="text-xs text-content-secondary mt-2">值：<span class="font-mono">{{ selLine || '(未選擇)' }}</span></p>
              </div>
              <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light" data-demo="select-remote">
                <ChptSelect v-model="selParts" label="料號（遠端搜尋）" :options="partOptions" :loading="partLoading" remote multiple placeholder="輸入料號查詢" full-width @search="searchParts" />
                <p class="text-xs text-content-secondary mt-2">模擬 400ms 的查詢；選過的料號在結果換掉後仍顯示原本的名稱。</p>
              </div>
              <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light" data-demo="select-long">
                <ChptSelect v-model="selMany" label="料號（5,000 筆）" :options="manyParts" filterable clearable placeholder="捲動或輸入搜尋" full-width />
                <p class="text-xs text-content-secondary mt-2">清單只畫看得到的附近幾十列；End 跳到最後一筆、搜尋都照常。值：<span class="font-mono">{{ selMany || '(未選擇)' }}</span></p>
              </div>
            </div>
            <ChptCodeBlock :code="selectSample" />
            <ApiTable of="ChptSelect" title="Props" :rows="selectProps" />
            <ApiTable of="ChptSelect" title="Events" :rows="selectEvents" />
            <ApiTable of="ChptSelect" title="Slots" :rows="selectSlots" />
            <ApiTable of="ChptSelect" title="方法（ref）" :rows="selectMethods" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>物件選項可用 valueKey/labelKey 對映；numberValue 會把值轉數字（原生模式）。
              自訂模式的選項超過 100 個時，清單只畫看得到的附近，不用設定，見<RouterLink class="text-accent underline" to="/docs/guide/best-practices#long-lists">最佳實踐：清單、選單很長時</RouterLink>；<code>virtual</code> 是每列固定高度（<code>itemHeight</code>）的版本，option 插槽的內容要放得進去。
              選項多到不適合一次給（上萬筆、要查資料庫）時仍建議用 remote 只回傳符合的部分。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptRadio ============ -->
        <section id="chpt-radio" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptRadio 單選群組</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>少量互斥選項（優先級／狀態）；值支援 String | Number | Boolean。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <ChptRadio v-model="form.priority" :items="priorityOptions" color="primary" aria-label="優先順序" />
              <p class="text-sm text-content-secondary mt-2">目前值：<span class="font-mono">{{ form.priority }}</span></p>
            </div>
            <ChptCodeBlock :code="radioSample" />
            <ApiTable of="ChptRadio" title="Props" :rows="radioProps" />
            <ApiTable of="ChptRadio" title="Events" :rows="radioEvents" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>欄位禁用由 item.disabled 控制；錯誤以 errors[] 顯示於下方。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptSwitch ============ -->
        <section id="chpt-switch" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptSwitch 開關</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>布林開關（啟用／停用、通知、權限）。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="flex items-center gap-4">
                <ChptSwitch v-model="form.notify" label="啟用通知" color="success" />
                <span class="text-sm text-content-secondary">{{ form.notify ? 'On' : 'Off' }}</span>
              </div>
              <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <ChptSwitch :model-value="lineRunning" label="產線運轉" @update:model-value="toggleLine" />
                <span class="text-sm text-content-secondary">先問過再切換，按取消就停在原本的位置</span>
              </div>
            </div>
            <ChptConfirmHost />
            <ChptCodeBlock :code="switchSample" />
            <ApiTable of="ChptSwitch" title="Props" :rows="switchProps" />
            <ApiTable of="ChptSwitch" title="Events" :rows="switchEvents" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>color 語意色；disabled 時不觸發 change。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptDatePicker ============ -->
        <section id="chpt-datepicker" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptDatePicker 日期選擇</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>單日／日期區間／時間選擇；封裝 @vuepic/vue-datepicker。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ChptDatePicker v-model="form.date" label="單日" placeholder="選擇日期" full-width />
                <ChptDatePicker v-model="form.range" label="區間" :range="true" :enable-time-picker="true" format="yyyy-MM-dd HH:mm" full-width />
              </div>
              <p class="text-sm text-content-secondary mt-2 break-all">單日：<span class="font-mono">{{ form.date ? String(form.date) : '(未選擇)' }}</span></p>
            </div>

            <h3 class="mt-6 mb-2 text-lg font-semibold text-content-primary">快捷選項</h3>
            <p class="text-content-secondary text-sm mb-3">
              <code>presets</code>：日曆左側一排快捷按鈕。<code>true</code> 為今天、昨天、本週、近 7 天、本月、上月；
              也可以挑內建的 key（另有上週、近 30 天、本季、今年、本班、上一班）或自訂 <code>{ label, value }</code>。
              區間在<strong>點下去的那一刻</strong>才計算（頁面開著過了午夜也正確）；「本週」依 <code>week-start</code>（預設週一）。
              班別用 <code>shifts</code> 設定，夜班跨午夜也算得對 —— 凌晨 2 點的「本班」是前一天 20:00 開始的晚班。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ChptDatePicker v-model="form.presetRange" label="報表期間" range presets full-width />
                <ChptDatePicker
                  v-model="form.shiftRange"
                  label="班別區間"
                  range
                  enable-time-picker
                  format="yyyy-MM-dd HH:mm"
                  :presets="['currentShift', 'previousShift', 'today', fiscalMonth]"
                  :shifts="[{ name: '早班', start: '08:00' }, { name: '晚班', start: '20:00' }]"
                  full-width
                />
              </div>
              <p class="text-sm text-content-secondary mt-2 break-all">報表期間：<span class="font-mono">{{ fmtRange(form.presetRange) }}</span></p>
              <p class="text-sm text-content-secondary mt-1 break-all">班別區間：<span class="font-mono">{{ fmtRange(form.shiftRange) }}</span></p>
            </div>
            <ChptCodeBlock :code="dateSample" />
            <ApiTable of="ChptDatePicker" title="Props" :rows="dateProps" />
            <ApiTable of="ChptDatePicker" title="Events" :rows="dateEvents" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>range=true 回傳區間陣列；format 例：yyyy-MM-dd 或含時間 HH:mm。
              鍵盤：Enter 開啟選單、方向鍵選日期、Escape 關閉（在對話框裡只收選單，不會連對話框一起關）；在選單裡關閉後焦點回到輸入框。選單按鈕的名稱（上個月、選擇年份…）跟著語系。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptInputNumber ============ -->
        <section id="chpt-inputnumber" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptInputNumber 數字輸入框</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>數量、門檻值、百分比這類有上下限的數字欄位。打字途中不夾限（離開欄位才驗證），
              ↑↓ 加減一步、PageUp／PageDown 十步、Home／End 到上下限；小數步進沒有浮點誤差。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="flex flex-wrap items-end gap-4">
                <ChptInputNumber v-model="form.qty" label="投入數量" :min="0" :max="5000" :step="10" unit="pcs" />
                <ChptInputNumber v-model="form.threshold" label="良率門檻" :min="0" :max="100" :step="0.5" :precision="1" unit="%" />
                <ChptInputNumber v-model="form.lot" label="批號（無按鈕）" :controls="false" placeholder="選填" />
              </div>
              <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ form.qty }} / {{ form.threshold }} / {{ form.lot ?? 'null' }}</span></p>
            </div>
            <ChptCodeBlock :code="inputNumberSample" />
            <ApiTable of="ChptInputNumber" title="Props" :rows="inputNumberProps" />
            <ApiTable of="ChptInputNumber" title="Events" :rows="inputNumberEvents" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>清空欄位時值是 null（不是 0）；打錯字會還原成原本的值。
              − / + 按鈕不佔 Tab 停駐點，鍵盤使用者用方向鍵。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptNumberRange ============ -->
        <section id="chpt-number-range" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptNumberRange 數值區間</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>篩選列的「數量 10 – 50」「重量 1.2 – 1.5 kg」。v-model 是 <code class="bg-surface-tertiary px-1 py-0.5 rounded">[最小, 最大]</code>，
              任一邊留空就是不設限；最小大於最大時自動對調。要拖拉選範圍、而且範圍固定時改用 ChptSlider 的 range。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="flex flex-wrap items-end gap-6">
                <ChptNumberRange v-model="rangeDemo.qty" label="投入數量" :min="0" unit="pcs" />
                <ChptNumberRange v-model="rangeDemo.weight" label="重量" :min="0" :step="0.1" :precision="1" unit="kg" controls />
              </div>
              <p class="text-sm text-content-secondary mt-3" data-number-range-demo>
                符合數量條件的工單：<span class="font-mono text-content-primary">{{ rangeMatches.length ? rangeMatches.join('、') : '（無）' }}</span>
              </p>
            </div>
            <ChptCodeBlock :code="numberRangeSample" />
            <ApiTable of="ChptNumberRange" title="Props / Events" :rows="numberRangeProps" />
          </DocLazy>
        </section>

        <!-- ============ ChptDurationInput ============ -->
        <section id="chpt-duration-input" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptDurationInput 時長輸入</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>停機時間、標準工時、保養週期、逾時設定。一格就好，不用拆成「時」「分」兩個數字框：
              打 <code>1h30m</code>、<code>1:30</code>、<code>90</code>（純數字依 <code>numberUnit</code>）、<code>1.5h</code> 或「1 小時 30 分」都可以，
              離開欄位或按 Enter 時換成統一的寫法。v-model 是數字（預設秒），空白是 null。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="flex flex-wrap items-start gap-6">
                <ChptDurationInput v-model="durationDemo.downtime" label="停機時間" prefix-icon="timer" :max="8 * 3600" :presets="[900, 1800, 3600]" clearable />
                <ChptDurationInput
                  v-model="durationDemo.cycle"
                  label="標準工時（分:秒）"
                  display="clock"
                  largest-unit="min"
                  smallest-unit="s"
                  :step="5"
                  :min="1"
                />
              </div>
              <p class="text-sm text-content-secondary mt-3" data-duration-demo>
                v-model：停機 <span class="font-mono text-content-primary">{{ durationDemo.downtime ?? 'null' }}</span> 秒、
                工時 <span class="font-mono text-content-primary">{{ durationDemo.cycle ?? 'null' }}</span> 秒
              </p>
            </div>
            <ChptCodeBlock :code="durationSample" />
            <ApiTable of="ChptDurationInput" title="Props / Events" :rows="durationProps" />
            <ApiTable of="-" title="parseDuration / formatDuration" :rows="durationFns" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>兩段的時鐘格式預設是「時:分」，<code>largestUnit="min"</code> 時是「分:秒」（工時、週期時間）。
              ↑ / ↓ 加減 <code>step</code>，PageUp / PageDown 加減大一級的單位，Esc 還原。超出 min / max 時夾到範圍內，輸入中的預覽會先說明。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptUnitInput ============ -->
        <section id="chpt-unit-input" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptUnitInput 數值＋單位</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>重量、長度、溫度、壓力這類有多種單位的數值 —— 供應商給 lb、圖面寫 in、設備顯示 °F。
              右邊選單位，切換時數字自動換算；v-model <strong>一律存基準單位</strong>（g、mm、°C、kPa…），來回切換不會累積誤差。
              <code>v-model:unit</code> 是顯示的單位，可以存到使用者偏好。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="flex flex-wrap items-start gap-6">
                <ChptUnitInput v-model="unitDemo.weight" v-model:unit="unitDemo.weightUnit" label="來料淨重" units="mass" :min="0" :step="0.1" show-base />
                <ChptUnitInput v-model="unitDemo.temp" v-model:unit="unitDemo.tempUnit" label="模溫" units="temperature" :min="-50" :max="400" controls />
                <ChptUnitInput v-model="unitDemo.qty" label="包裝數量" :units="unitDemoPack" default-unit="box" :min="0" />
              </div>
              <p class="text-sm text-content-secondary mt-3" data-unit-demo>
                v-model：淨重 <span class="font-mono text-content-primary">{{ unitDemo.weight ?? 'null' }}</span> g、
                模溫 <span class="font-mono text-content-primary">{{ unitDemo.temp ?? 'null' }}</span> °C、
                數量 <span class="font-mono text-content-primary">{{ unitDemo.qty ?? 'null' }}</span> pcs
              </p>
            </div>
            <ChptCodeBlock :code="unitSample" />
            <ApiTable of="ChptUnitInput" title="Props / Events" :rows="unitProps" />
            <ApiTable of="-" title="內建單位組與工具函式" :rows="unitFns" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong><code>min</code> / <code>max</code> 用基準單位寫，會換算成顯示單位再限制輸入。
              <code>step</code> 與 <code>precision</code> 是顯示單位的（個別單位可在 UnitDef 設 <code>precision</code>）。後端要的單位不是基準單位時，用 <code>convertUnit()</code> 換算。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptNumpad ============ -->
        <section id="chpt-numpad" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptNumpad 數字鍵盤</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>產線平板、觸控工作站輸入數量、重量、溫度 —— 沒有實體鍵盤，或戴手套點不準系統鍵盤。
              按鍵大（<code>size="lg"</code> 72px）；原本的值是選取狀態，直接按數字就取代。按「確定」才更新 v-model 並檢查範圍，
              超出範圍時顯示原因、<strong>不會偷偷夾到上下限</strong>。按 ± 再打數字是新的負數（± 2 0 → −20），按 ± 直接確定是變號。聚焦後實體鍵盤也能用（數字、小數點、Backspace、Delete、Enter、Esc）。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="flex flex-wrap items-start gap-6">
                <div class="space-y-2">
                  <ChptNumpad
                    v-model="form.reportQty"
                    label="報工數量"
                    unit="pcs"
                    :min="1"
                    :max="500"
                    :precision="0"
                    :quick-values="[50, 100, 200]"
                    @confirm="(v) => (numpadLog = `已報工 ${v} pcs`)"
                  />
                  <p class="text-sm text-content-secondary" aria-live="polite">{{ numpadLog || '按確定送出' }}</p>
                </div>
                <div class="space-y-2">
                  <p class="text-sm text-content-secondary">搭配 ChptPopover：點欄位打開鍵盤，確定後關閉</p>
                  <ChptPopover v-model:open="ovenOpen" placement="bottom-start" :padded="false" aria-label="爐溫設定">
                    <ChptButton is-outline icon="thermostat">爐溫 {{ form.ovenTemp }} °C</ChptButton>
                    <template #content="{ close }">
                      <ChptNumpad
                        v-model="form.ovenTemp"
                        label="爐溫設定"
                        unit="°C"
                        :min="-40"
                        :max="250"
                        :precision="1"
                        size="sm"
                        autofocus
                        class="border-0"
                        @confirm="close"
                      />
                    </template>
                  </ChptPopover>
                </div>
              </div>
            </div>
            <ChptCodeBlock :code="numpadSample" />
            <ApiTable of="ChptNumpad" title="Props" :rows="numpadProps" />
            <ApiTable of="ChptNumpad" title="Events" :rows="numpadEvents" />
            <ApiTable of="ChptNumpad" title="方法（ref）" :rows="numpadMethods" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>整組只佔一個 Tab 停駐點，點按鍵時焦點留在整組上（接著用實體鍵盤也可以）。
              Esc 只有在改過值時才攔下（還原）；沒改過時照常往外傳，放在 Modal / Popover 裡可以直接關閉。
              要做「打開就輸入」的欄位時，把它放進 ChptPopover 或 ChptDrawer，<code>@confirm</code> 時關閉即可。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptPinInput ============ -->
        <section id="chpt-pin-input" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptPinInput 驗證碼輸入</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>簡訊驗證碼、設備解鎖 PIN、主管授權碼這類固定長度、一格一個字的輸入。
              打一個字自動跳下一格；貼上整串（或手機簡訊自動填入）會拆到各格；Backspace 在空格時刪前一個字並回到前一格。
              只能從前往後填，值不會有洞；全部填滿時送出 <code>complete</code>。
              按 Tab 只停一次（下一個要填的那一格），再按就到下一個欄位；填好的格子用 ← → 移過去改。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="flex flex-wrap items-start gap-8">
                <div class="space-y-2">
                  <ChptPinInput
                    v-model="form.otp"
                    label="簡訊驗證碼"
                    :group-size="3"
                    :error-text="otpError"
                    @complete="checkOtp"
                    @update:model-value="otpError = ''"
                  />
                  <p class="text-sm text-content-secondary" aria-live="polite">{{ otpStatus }}</p>
                </div>
                <ChptPinInput v-model="form.pin" label="主管 PIN" :length="4" mask size="lg" />
                <ChptPinInput v-model="form.authCode" label="授權碼（英數）" :length="5" type="alphanumeric" size="sm" />
              </div>
              <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ JSON.stringify([form.otp, form.pin, form.authCode]) }}</span></p>
            </div>
            <ChptCodeBlock :code="pinSample" />
            <ApiTable of="ChptPinInput" title="Props" :rows="pinProps" />
            <ApiTable of="ChptPinInput" title="Events" :rows="pinEvents" />
            <ApiTable of="ChptPinInput" title="方法（ref）" :rows="pinMethods" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>每一格的名稱是「標籤 第 N 位，共 M 位」，外層群組以標籤命名、錯誤訊息以 aria-describedby 連上；
              第一格有 <code>autocomplete="one-time-code"</code>，手機會建議簡訊裡的驗證碼。mask 用密碼框顯示圓點。
              驗證失敗時傳 <code>errorText</code>，使用者改字時清掉。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptPasswordStrength ============ -->
        <section id="chpt-password-strength" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptPasswordStrength 密碼強度</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>註冊、重設密碼、首次登入改密碼。放在密碼欄位下方，邊打邊顯示強度（太弱／弱／普通／強／很強）、還差哪些規則，
              並提醒常見密碼、連續字元（1234、qwer）、重複字元（aaa）。<code>v-model:valid</code> 可直接控制送出按鈕。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
                <form class="space-y-3" @submit.prevent="pwSubmitted = true">
                  <ChptInput
                    v-model="form.newPassword"
                    type="password"
                    label="新密碼"
                    show-password
                    full-width
                    :input-attrs="{ autocomplete: 'new-password', 'aria-describedby': 'pw-strength-demo' }"
                    @update:model-value="pwSubmitted = false"
                  />
                  <ChptPasswordStrength id="pw-strength-demo" v-model:valid="pwValid" :value="form.newPassword" :blocklist="['chpt', 'chipmos']" />
                  <div class="flex flex-wrap items-center gap-3">
                    <ChptButton type="submit" :disabled="!pwValid">更新密碼</ChptButton>
                    <span class="text-sm text-content-secondary" aria-live="polite">{{ pwSubmitted ? '已送出（示範）' : pwValid ? '可以送出' : '還不符合規則' }}</span>
                  </div>
                </form>
                <div class="space-y-3">
                  <ChptInput v-model="form.pwAccount" label="帳號" full-width :input-attrs="{ autocomplete: 'username' }" />
                  <ChptInput
                    v-model="form.adminPassword"
                    type="password"
                    label="管理員密碼（12 字以上、含符號、不可包含帳號）"
                    show-password
                    full-width
                    :input-attrs="{ autocomplete: 'new-password', 'aria-describedby': 'pw-strength-admin' }"
                  />
                  <ChptPasswordStrength
                    id="pw-strength-admin"
                    :value="form.adminPassword"
                    :min-length="12"
                    :requirements="['lower', 'upper', 'digit', 'symbol']"
                    :rules="adminRules"
                    :min-score="3"
                  />
                </div>
              </div>
            </div>
            <ChptCodeBlock :code="pwSample" />
            <ApiTable of="ChptPasswordStrength" title="Props" :rows="pwProps" />
            <ApiTable of="ChptPasswordStrength" title="Events / 方法" :rows="pwEvents" />
            <ApiTable of="-" title="passwordStrength(value, options) 純函式" :rows="pwFn" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>請在輸入框用 <code>inputAttrs</code> 的 <code>aria-describedby</code> 指向本元件的 <code>id</code>，
              報讀器聚焦時就會讀到規則；強度只在「等級改變」時播報一次，不會每打一個字就念。規則的 ✓／✗ 另有「已符合／未符合」文字，不只靠顏色。
              分數是依字元種類與長度粗估、再扣掉常見密碼與連續／重複字元，只是即時回饋，<strong>伺服器端仍要檢查</strong>（例如比對外洩密碼清單）。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptSlider ============ -->
        <section id="chpt-editable-text" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptEditableText 行內文字編輯</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>不用另外開對話框就能改名：產線名稱、看板標題、配方名稱、備註。
              平常是普通文字，點一下（或 Tab 到上面按 Enter）變成輸入框；Enter 儲存、Esc 取消，點到外面預設儲存。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 space-y-4">
              <ChptEditableText v-model="form.etTitle" tag="h3" size="xl" label="看板標題" required @change="onEditableChange" />
              <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                <dt class="text-content-secondary">產線名稱</dt>
                <dd class="min-w-0">
                  <ChptEditableText v-model="form.etLine" label="產線名稱" :maxlength="12" :validate="validateLineName" @change="onEditableChange" />
                </dd>
                <dt class="text-content-secondary">負責人</dt>
                <dd class="min-w-0"><ChptEditableText v-model="form.etOwner" label="負責人" placeholder="尚未指派" blur-action="cancel" @change="onEditableChange" /></dd>
                <dt class="text-content-secondary">備註</dt>
                <dd class="min-w-0"><ChptEditableText v-model="form.etRemark" label="備註" multiline @change="onEditableChange" /></dd>
                <dt class="text-content-secondary">機台編號</dt>
                <dd class="min-w-0"><ChptEditableText model-value="M-0231" label="機台編號" disabled /></dd>
              </dl>
              <p class="text-sm text-content-secondary" aria-live="polite">{{ editableLog || '還沒有修改' }}</p>
            </div>
            <ChptCodeBlock :code="editableSample" />
            <ApiTable of="ChptEditableText" title="Props" :rows="editableProps" />
            <ApiTable of="ChptEditableText" title="Events" :rows="editableEvents" />
            <ApiTable of="ChptEditableText" title="方法（ref）" :rows="editableMethods" />
            <p class="text-sm text-content-secondary mt-4"><strong>無障礙：</strong>顯示時文字本身是按鈕，名稱是「文字，編輯 ○○」（以畫面上的文字開頭）；
              輸入框名稱是「編輯 ○○」，驗證錯誤以 <code>aria-describedby</code> 連上。✓ / ✕ 按鈕可用 Tab 走到（焦點移到它們不算離開）。
              Enter、Esc、✓、✕ 結束後焦點回到文字；點到外面結束時不搶焦點，驗證不過也不把焦點拉回來，只保留輸入與錯誤訊息。
              多行時 Enter 換行、Ctrl / ⌘ + Enter 儲存；注音、倉頡選字中的 Enter 不會誤存。在 Modal 裡按 Esc 只取消編輯，不會連 Modal 一起關。</p>
          </DocLazy>
        </section>

        <section id="chpt-slider" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptSlider 滑桿</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>在範圍內挑一個「大概位置」比精確數字重要的值（透明度、靈敏度）。需要精確輸入時搭配 ChptInputNumber。
              以原生 range 為基礎，鍵盤、觸控與螢幕閱讀器都由瀏覽器處理。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                <ChptSlider v-model="form.opacity" label="透明度" show-value :formatter="(v) => v + '%'" full-width />
                <ChptSlider v-model="form.level" label="靈敏度" :min="1" :max="5" :marks="{ 1: '低', 3: '中', 5: '高' }" full-width />
                <ChptSlider
                  v-model="form.tempRange"
                  range
                  label="迴焊溫度上下限"
                  :min="150"
                  :max="260"
                  :step="5"
                  :min-gap="10"
                  show-value
                  :formatter="(v) => v + '°C'"
                  :marks="{ 150: '150', 200: '200', 260: '260' }"
                  full-width
                  class="md:col-span-2"
                />
              </div>
            </div>
            <ChptCodeBlock :code="sliderSample" />
            <ApiTable of="ChptSlider" title="Props" :rows="sliderProps" />
            <ApiTable of="ChptSlider" title="Events" :rows="sliderEvents" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>update:modelValue 在拖曳中持續觸發，要打 API 請聽 change（放開時一次）。
              formatter 也會成為螢幕閱讀器唸出的 aria-valuetext。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptSegmented ============ -->
        <section id="chpt-segmented" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptSegmented 分段控制器</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>2~5 個互斥的「檢視方式」（日／週／月、清單／卡片）。選項少、希望一直看得到時比下拉直覺；
              要切換整塊內容請用 ChptTabs。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <div class="flex flex-wrap items-center gap-4">
                <ChptSegmented v-model="form.period" :options="['日', '週', '月', '季']" aria-label="統計期間" />
                <ChptSegmented v-model="form.view" :options="viewOptions" aria-label="檢視方式" size="xs" />
              </div>
              <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ form.period }} / {{ form.view }}</span></p>
            </div>
            <ChptCodeBlock :code="segmentedSample" />
            <ApiTable of="ChptSegmented" title="Props" :rows="segmentedProps" />
            <ApiTable of="ChptSegmented" title="Events" :rows="segmentedEvents" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>整組只佔一個 Tab 停駐點，←→ 直接切換並略過停用項（WAI-ARIA radiogroup）。
              畫面上沒有標籤時務必給 aria-label。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptCheckbox ============ -->
        <section id="chpt-checkbox" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptCheckbox 核取方塊群組</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>可複選的少量選項（5 個以內）直接攤開；選項多時改用 ChptSelect 多選或 ChptTransfer。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4">
              <ChptCheckbox v-model="form.stations" :items="stationItems" aria-label="站別" />
              <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ form.stations.join(', ') || '—' }}</span></p>
            </div>
            <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light mb-4" data-demo="checkbox-all">
              <p class="text-sm font-medium text-content-primary mb-2">全選 + 最多 3 個（比較的機台）</p>
              <ChptCheckbox v-model="compareMachines" :items="machineItems" check-all :max="3" aria-label="比較的機台" />
              <p class="text-sm text-content-secondary mt-3">目前值：<span class="font-mono">{{ compareMachines.join(', ') || '—' }}</span></p>
            </div>
            <ChptCodeBlock :code="checkboxSample" />
            <ApiTable of="ChptCheckbox" title="Props" :rows="checkboxProps" />
            <ApiTable of="ChptCheckbox" title="Events" :rows="checkboxEvents" />
            <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>停用但已勾選的項目仍顯示勾勾（只變淡）；
              原生 input 視覺上隱藏，Tab 到時焦點框畫在方框上。全選只會動到沒有停用的選項，部分勾選時是半選（螢幕閱讀器會唸「部分勾選」）；按住 Shift 勾，從上一次勾的到這一個一起改，一樣不會超過 <code>max</code>。
              顏色預設跟著主題，建議不要再傳 <code>bgColor</code>：原本的預設值 <code>primary-500</code> 並沒有對應的樣式，勾選時方框是透明的。</p>
          </DocLazy>
        </section>

        <!-- ============ ChptTextarea ============ -->
        <section id="chpt-check-card" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptCheckCard 選擇卡片</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>選項需要多一點說明時，用卡片取代一排小圓點：選方案、選產線、選報表範本、選出貨方式。
              選項只有幾個字、或超過七、八個時，用 ChptRadio / ChptCheckbox / ChptSelect 比較省空間。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 space-y-6">
              <ChptCheckCard v-model="checkCardPlan" label="訂閱方案" :options="checkCardPlans" :error-text="checkCardPlan ? '' : '請選擇方案'" />
              <ChptCheckCard v-model="checkCardLines" label="要同步的產線" :options="checkCardLineOptions" multiple :max="2" size="sm" min-width="11rem" />
              <p class="text-sm text-content-secondary">目前值：<span class="font-mono">{{ JSON.stringify([checkCardPlan, checkCardLines]) }}</span></p>
            </div>
            <ChptCodeBlock :code="checkCardSample" />
            <ApiTable of="ChptCheckCard" title="Props" :rows="checkCardProps" />
            <ApiTable of="-" title="CheckCardOption" :rows="checkCardOptionRows" />
            <ApiTable of="ChptCheckCard" title="Events" :rows="checkCardEvents" />
            <p class="text-sm text-content-secondary mt-4"><strong>無障礙：</strong>每張卡片裡是真正的 radio（單選）或 checkbox（多選），
              所以單選用方向鍵切換、多選用 Tab + 空白鍵（按住 Shift 從上一次勾的到這一張一起勾），表單送出與螢幕閱讀器行為都是瀏覽器原生的。名稱是卡片標題，
              標籤（例如「推薦」）與說明以 <code>aria-describedby</code> 補充；外層是 <code>fieldset</code> + <code>legend</code>，
              放在 ChptFormItem 裡、沒給 <code>label</code> 時改以 FormItem 的標籤命名。<code>max</code> 選滿時其他卡片暫時停用，
              「最多選 N 項，已選 M 項」連到群組說明。焦點框畫在整張卡片外圍。</p>
          </DocLazy>
        </section>

        <section id="chpt-textarea" class="bg-surface-primary rounded-xl shadow-md p-4 sm:p-6 lg:p-8 border border-stroke-light scroll-mt-24">
          <DocLazy>
            <h2 class="text-2xl font-bold text-content-primary mb-1">ChptTextarea 多行文字</h2>
            <p class="text-content-secondary text-sm mb-4">
              <strong>使用時機：</strong>備註、異常描述等多行輸入。<code>autosize</code> 讓高度跟著內容長，<code>showCount</code> 顯示字數。
            </p>
            <div class="bg-gradient-to-br from-surface-secondary to-surface-tertiary rounded-lg p-4 border border-stroke-light mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <ChptTextarea v-model="form.note" label="異常描述" placeholder="發生了什麼？" show-count :maxlength="200" autosize full-width />
              <ChptTextarea v-model="form.memo" label="交接備註" show-count :error-text="form.memo ? '' : '交接備註必填'" full-width />
            </div>
            <ChptCodeBlock :code="textareaSample" />
            <ApiTable of="ChptTextarea" title="Props" :rows="textareaProps" />
            <ApiTable of="ChptTextarea" title="Events" :rows="textareaEvents" />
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
import { revealAndScroll, lazyDemo } from './docLazy.js'
import { computed, reactive, ref } from 'vue'
import { ChptInput, ChptSwitch, ChptSelect, ChptButton, ChptSegmented, ChptTextarea, ChptCodeBlock, useConfirm } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import { numberInRange } from '@/components/library'

// 只在下方段落用到的元件：段落渲染時才下載
const ChptRadio = lazyDemo(() => import('@/components/library/ui/ChptRadio.vue'))
const ChptConfirmHost = lazyDemo(() => import('@/components/library/ui/ChptConfirmHost.vue'))
const ChptDatePicker = lazyDemo(() => import('@/components/library/ui/ChptDatePicker.vue'))
const ChptInputNumber = lazyDemo(() => import('@/components/library/ui/ChptInputNumber.vue'))
const ChptNumpad = lazyDemo(() => import('@/components/library/ui/ChptNumpad.vue'))
const ChptNumberRange = lazyDemo(() => import('@/components/library/ui/ChptNumberRange.vue'))
const ChptDurationInput = lazyDemo(() => import('@/components/library/ui/ChptDurationInput.vue'))
const ChptUnitInput = lazyDemo(() => import('@/components/library/ui/ChptUnitInput.vue'))
const ChptPinInput = lazyDemo(() => import('@/components/library/ui/ChptPinInput.vue'))
const ChptPasswordStrength = lazyDemo(() => import('@/components/library/ui/ChptPasswordStrength.vue'))
const ChptEditableText = lazyDemo(() => import('@/components/library/ui/ChptEditableText.vue'))
const ChptPopover = lazyDemo(() => import('@/components/library/ui/ChptPopover.vue'))
const ChptSlider = lazyDemo(() => import('@/components/library/ui/ChptSlider.vue'))
const ChptCheckbox = lazyDemo(() => import('@/components/library/ui/ChptCheckbox.vue'))
const ChptCheckCard = lazyDemo(() => import('@/components/library/ui/ChptCheckCard.vue'))

const comps = [
  { id: 'chpt-input', label: 'ChptInput' },
  { id: 'chpt-search-input', label: 'ChptSearchInput' },
  { id: 'chpt-select', label: 'ChptSelect' },
  { id: 'chpt-radio', label: 'ChptRadio' },
  { id: 'chpt-switch', label: 'ChptSwitch' },
  { id: 'chpt-datepicker', label: 'ChptDatePicker' },
  { id: 'chpt-inputnumber', label: 'ChptInputNumber' },
  { id: 'chpt-numpad', label: 'ChptNumpad' },
  { id: 'chpt-pin-input', label: 'ChptPinInput' },
  { id: 'chpt-password-strength', label: 'ChptPasswordStrength' },
  { id: 'chpt-editable-text', label: 'ChptEditableText' },
  { id: 'chpt-slider', label: 'ChptSlider' },
  { id: 'chpt-segmented', label: 'ChptSegmented' },
  { id: 'chpt-checkbox', label: 'ChptCheckbox' },
  { id: 'chpt-check-card', label: 'ChptCheckCard' },
  { id: 'chpt-textarea', label: 'ChptTextarea' },
]

const active = ref('chpt-input')
function go(id) {
  active.value = id
  void revealAndScroll(id)
}

const form = reactive({
  etTitle: 'SMT 一廠 即時看板',
  etLine: 'SMT-01',
  etOwner: '',
  etRemark: '換線後首件需品保確認',
  keyword: '',
  inputErr: '',
  password: 'chpt-2026',
  newPassword: '',
  pwAccount: 'johnny',
  adminPassword: '',
  remark: '',
  thickness: '1.6',
  site: '',
  priority: 'high',
  notify: true,
  date: null,
  range: null,
  presetRange: null,
  shiftRange: null,
  qty: 1200,
  threshold: 98.5,
  lot: null,
  reportQty: null,
  otp: '',
  pin: '',
  authCode: '',
  ovenTemp: 185.5,
  opacity: 80,
  level: 3,
  tempRange: [210, 245],
  period: '週',
  stations: ['smt', 'test'],
  note: '',
  memo: '',
  view: 'list',
})

const viewOptions = [
  { label: '清單', value: 'list', icon: 'list' },
  { label: '卡片', value: 'grid', icon: 'grid_view' },
  { label: '圖表', value: 'chart', icon: 'bar_chart', disabled: true },
]

const siteOptions = ['FAB-A', 'FAB-B', 'FAB-C']
const plantOptions = [
  { value: 'tpe', label: '台北廠', group: '北區' },
  { value: 'hsc', label: '新竹廠', group: '北區' },
  { value: 'tcg', label: '台中廠', group: '中區' },
  { value: 'cyi', label: '嘉義廠', group: '南區', disabled: true },
  { value: 'tnn', label: '台南廠', group: '南區' },
  { value: 'khh', label: '高雄廠', group: '南區' },
]
const selMulti = ref(['tpe', 'tcg', 'khh'])
const lineOptions = ['SMT-01', 'SMT-02', 'SMT-03', 'DIP-01', 'DIP-02', 'TEST-01', 'TEST-02', 'PACK-01'].map((v) => ({ value: v, label: v, description: v.startsWith('SMT') ? '表面黏著' : v.startsWith('DIP') ? '插件' : v.startsWith('TEST') ? '測試' : '包裝' }))
const selLine = ref('')
const PARTS = Array.from({ length: 300 }, (_, i) => ({ value: `P-${String(i + 1).padStart(4, '0')}`, label: `P-${String(i + 1).padStart(4, '0')} ${['電阻', '電容', '電感', '二極體', 'IC'][i % 5]}` }))
const partOptions = ref(PARTS.slice(0, 8))
const partLoading = ref(false)
const selParts = ref([])
const selMany = ref('')
const manyParts = Array.from({ length: 5000 }, (_, i) => ({ value: `P-${String(i + 1).padStart(5, '0')}`, label: `P-${String(i + 1).padStart(5, '0')} 電阻 ${(i % 97) + 1}kΩ` }))
let partTimer = null
function searchParts(q) {
  partLoading.value = true
  clearTimeout(partTimer)
  partTimer = setTimeout(() => {
    const k = q.trim().toLowerCase()
    partOptions.value = PARTS.filter((p) => p.label.toLowerCase().includes(k)).slice(0, 20)
    partLoading.value = false
  }, 400)
}
const priorityOptions = [
  { label: '高', value: 'high' },
  { label: '中', value: 'medium' },
  { label: '低', value: 'low' },
]

const importSample = `import { ChptInput, ChptSelect, ChptRadio, ChptSwitch, ChptDatePicker, ChptInputNumber, ChptSlider, ChptSegmented } from '@/components/library'`

const inputNumberSample = `<ChptInputNumber v-model="qty" label="投入數量" :min="0" :max="5000" :step="10" unit="pcs" />
<ChptInputNumber v-model="rate" :step="0.5" :precision="1" unit="%" @change="(v, old) => save(v)" />

<!-- 會有負數：iPhone 才打得出負號 -->
<ChptInputNumber v-model="temperature" signed :precision="1" unit="℃" label="冷凍庫溫度" />`

const inputNumberProps = [
  { name: 'modelValue', type: 'number | null', def: 'null', desc: '值（v-model）；清空時為 null。沒綁時元件自己記著' },
  { name: 'min / max', type: 'number', def: '-Infinity / Infinity', desc: '上下限（離開欄位或按 Enter 時夾到範圍內）' },
  { name: 'step', type: 'number', def: '1', desc: '每一步的增減量（PageUp／PageDown 是十步）' },
  { name: 'precision', type: 'number', def: '—', desc: '固定小數位數（四捨五入，遠離零）；0 時手機的數字鍵盤沒有小數點' },
  { name: 'signed', type: 'boolean', def: 'false', desc: '會有負數（溫度、偏差）、又沒有設 min 時加上：iPhone 的數字鍵盤沒有負號，要換成打得出來的。min 是負的不用加' },
  { name: 'unit', type: 'string', def: "''", desc: '顯示在數字右側的單位' },
  { name: 'controls', type: 'boolean', def: 'true', desc: '是否顯示 − / + 按鈕' },
  { name: 'size', type: "'xs'…'xl'", def: "'sm'", desc: '尺寸（control token）' },
  { name: 'label / placeholder / errorText', type: 'string', def: "''", desc: '標籤／佔位符／錯誤訊息' },
  { name: 'disabled / readonly / fullWidth', type: 'boolean', def: 'false', desc: '禁用／唯讀／全寬' },
  { name: 'ariaLabel', type: 'string', def: "''", desc: '輸入框本身的名稱（沒有可見標籤時用）' },
  { name: 'invalid', type: 'boolean', def: 'false', desc: '強制顯示錯誤狀態（外層元件自己顯示錯誤訊息時）' },
]
// ---- ChptSearchInput ----
const ChptSearchInput = lazyDemo(() => import('@/components/library/ui/ChptSearchInput.vue'))
const ChptHighlight = lazyDemo(() => import('@/components/library/ui/ChptHighlight.vue'))
const ChptKbd = lazyDemo(() => import('@/components/library/ui/ChptKbd.vue'))
const searchCatalog = [
  { no: 'PCB-A3-1020', name: 'PCB 主機板 A3 四層' },
  { no: 'PCB-B1-0410', name: 'PCB 電源板 B1 雙層' },
  { no: 'CAP-0402-104', name: '積層陶瓷電容 0.1µF 0402' },
  { no: 'CAP-0603-106', name: '積層陶瓷電容 10µF 0603' },
  { no: 'RES-0402-10K', name: '晶片電阻 10kΩ 0402' },
  { no: 'IC-MCU-M2', name: '微控制器 M2 QFN-48' },
  { no: 'CON-USB-C', name: 'USB-C 連接器 母座' },
  { no: 'PWR-07-DCDC', name: 'DC-DC 降壓模組 5V' },
]
const searchQ = ref('')
const searchDone = ref('')
const searchLoading = ref(false)
const searchCount = ref(null)
const searchLog = ref([])
const searchResults = computed(() => {
  const q = searchDone.value.toLowerCase()
  return q ? searchCatalog.filter((p) => p.no.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)) : searchCatalog
})
let searchTimer = 0
function runSearch(q) {
  searchLog.value = [...searchLog.value, q === '' ? "''" : q].slice(-4)
  clearTimeout(searchTimer)
  searchLoading.value = true
  // 模擬 API 延遲
  searchTimer = setTimeout(() => {
    searchDone.value = q
    searchLoading.value = false
    searchCount.value = q ? searchResults.value.length : null
  }, 450)
}
const searchSample = `<ChptSearchInput
  v-model="keyword"
  recent-key="parts-search"   <!-- 記住最近搜尋 -->
  :loading="loading"
  :result-count="total"       <!-- 搜尋完報讀「找到 N 筆」 -->
  @search="fetchParts"        <!-- 停止打字 300ms 後、Enter、清除時觸發 -->
/>`
const searchProps = [
  { name: 'modelValue', type: 'string', def: "''", desc: '輸入框文字（v-model，每打一個字就更新；用注音、拼音時選好字才更新）。只要 @search 時可以不綁' },
  { name: 'debounce', type: 'number', def: '300', desc: '停止打字多久後送出 search（毫秒）；0 為每次輸入都送' },
  { name: 'minLength', type: 'number', def: '0', desc: '至少幾個字才送出 search；清空時一律送出' },
  { name: 'loading', type: 'boolean', def: 'false', desc: '搜尋中：放大鏡換成轉圈，輸入框 aria-busy' },
  { name: 'resultCount', type: 'number | null', def: '—', desc: '結果筆數；改變時禮貌報讀「找到 N 筆」' },
  { name: 'recentKey', type: 'string', def: "''", desc: '最近搜尋存在 localStorage 的鍵名；不給就不記錄' },
  { name: 'recentMax', type: 'number', def: '8', desc: '最近搜尋最多幾筆' },
  { name: 'hotkey', type: 'string', def: "'/'", desc: "聚焦的快捷鍵（'mod+k' 等，與 useHotkey 同寫法）；空字串停用" },
  { name: 'clearable', type: 'boolean', def: 'true', desc: '有值時顯示 ✕' },
  { name: 'placeholder', type: 'string', def: "'搜尋…'", desc: '預留文字' },
  { name: 'label', type: 'string', def: "'搜尋'", desc: '無障礙名稱（aria-label）' },
  { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg' | 'xl'", def: "'sm'", desc: '尺寸（高度與按鈕一致）' },
  { name: 'disabled / fullWidth', type: 'boolean', def: 'false', desc: '停用 / 撐滿寬度' },
]
const searchEvents = [
  { name: 'update:modelValue', params: '(value: string)', desc: '輸入框文字改變' },
  { name: 'search', params: '(value: string)', desc: '該搜尋了（已去頭尾空白）：debounce 後、Enter、選了最近搜尋、清除' },
  { name: 'clear', params: '()', desc: '按 ✕ 或 Esc 清除' },
]
const searchExpose = [
  { name: 'focus()', type: '() => void', def: '—', desc: '聚焦輸入框' },
  { name: 'clear()', type: '() => void', def: '—', desc: '清空並送出 search(\'\')' },
  { name: 'addRecent(term)', type: '(term: string) => void', def: '—', desc: '手動加入最近搜尋' },
  { name: 'input', type: 'Ref<HTMLInputElement>', def: '—', desc: '原生 input' },
]

// ---- NumberRange ----
const rangeDemo = reactive({ qty: [100, 500], weight: [null, null] })
const rangeOrders = [
  { no: 'WO-0901', qty: 80 },
  { no: 'WO-0902', qty: 240 },
  { no: 'WO-0903', qty: 500 },
  { no: 'WO-0904', qty: 1200 },
]
const rangeMatches = computed(() => rangeOrders.filter((o) => numberInRange(o.qty, rangeDemo.qty)).map((o) => `${o.no}（${o.qty}）`))
const numberRangeSample = `<ChptNumberRange v-model="qty" label="投入數量" :min="0" unit="pcs" />

// 篩選：null 端不設限
import { numberInRange } from '@/components/library'
rows.filter((r) => numberInRange(r.qty, qty.value))`
const numberRangeProps = [
  { name: 'modelValue', type: '[number | null, number | null]', def: 'null', desc: '[最小, 最大]（v-model）；null 表示該端不設限' },
  { name: 'min / max / step / precision', type: 'number', def: '-Infinity / Infinity / 1 / —', desc: '兩格共用的範圍、步進與小數位數' },
  { name: 'unit', type: 'string', def: "''", desc: '單位（兩格都顯示）' },
  { name: 'label', type: 'string', def: "''", desc: '可見標籤；放在 ChptFormItem 裡時用 FormItem 的標籤' },
  { name: 'startLabel / endLabel', type: 'string', def: "'最小值' / '最大值'", desc: '兩格的名稱（螢幕閱讀器）' },
  { name: 'placeholder', type: '[string, string]', def: "['最小', '最大']", desc: '預留文字' },
  { name: 'separator', type: 'string', def: "'–'", desc: '中間的分隔符號' },
  { name: 'autoSwap', type: 'boolean', def: 'true', desc: '兩邊都有值且最小 > 最大時自動對調' },
  { name: 'controls', type: 'boolean', def: 'false', desc: '顯示 − / + 按鈕（區間通常空間有限，預設不顯示）' },
  { name: 'size / disabled / readonly / fullWidth / errorText', type: '—', def: '—', desc: '同 ChptInputNumber' },
  { name: 'change', type: 'event (value, oldValue)', def: '—', desc: '值確定改變（含自動對調後的結果）' },
  { name: 'blur', type: 'event (FocusEvent)', def: '—', desc: '焦點離開整組時（在兩格之間移動不算）' },
]
// ---- DurationInput ----
const durationDemo = reactive({ downtime: 2700, cycle: 95 })
const durationSample = `<!-- v-model 是秒 -->
<ChptDurationInput v-model="downtime" label="停機時間" :max="8 * 3600" :presets="[900, 1800, 3600]" clearable />

<!-- 工時：分:秒，純數字是秒 -->
<ChptDurationInput v-model="cycle" label="標準工時" display="clock" largest-unit="min" smallest-unit="s" />

// 單獨使用
import { parseDuration, formatDuration } from '@/components/library'
parseDuration('1h30m') // 5400（秒）；看不懂是 NaN、空白是 null
formatDuration(5400) // '1h 30m'`
const durationProps = [
  { name: 'modelValue', type: 'number | null', def: 'null', desc: '時長（v-model），單位見 unit；空白是 null' },
  { name: 'unit', type: "'ms' | 's' | 'min' | 'h'", def: "'s'", desc: 'v-model、min、max、step、presets 的單位' },
  { name: 'smallestUnit / largestUnit', type: "'d' | 'h' | 'min' | 's'", def: "'min' / 'h'", desc: '顯示與取整的最小單位 / 顯示到的最大單位（26 小時預設顯示「26 小時」）' },
  { name: 'numberUnit', type: "'d' | 'h' | 'min' | 's'", def: '同 smallestUnit', desc: '只打數字時的單位（「90」是 90 分鐘還是 90 秒）' },
  { name: 'display', type: "'units' | 'clock'", def: "'units'", desc: '「1 小時 30 分鐘」或「1:30」' },
  { name: 'min / max', type: 'number', def: '0 / Infinity', desc: '範圍（unit 單位）；超出時夾到範圍內' },
  { name: 'step', type: 'number', def: '一個 smallestUnit', desc: '↑ / ↓ 每次加減（unit 單位）' },
  { name: 'presets', type: 'number[]', def: '[]', desc: '常用時長的快選按鈕（unit 單位）' },
  { name: 'label / placeholder / size / disabled / readonly / clearable / fullWidth / prefixIcon / errorText', type: '—', def: '—', desc: '同 ChptInput' },
  { name: 'change', type: 'event (value, oldValue)', def: '—', desc: '值確定改變（離開欄位、Enter、方向鍵、快選）' },
  { name: 'blur', type: 'event (FocusEvent)', def: '—', desc: '離開欄位' },
]
const durationFns = [
  { name: 'parseDuration(text, options)', type: 'number | null', def: '—', desc: '解析成秒；空白 null、看不懂 NaN。options：numberUnit、clockPair（hm / ms）、aliases' },
  { name: 'formatDuration(seconds, options)', type: 'string', def: '—', desc: "options：style（units / clock）、largestUnit、smallestUnit、part(n, unit)、separator" },
  { name: 'roundDuration(seconds, unit)', type: 'number', def: '—', desc: '依最小單位四捨五入' },
]
// ---- UnitInput ----
const unitDemo = reactive({ weight: 2267.96, weightUnit: 'lb', temp: 60, tempUnit: '°C', qty: 600 })
const unitDemoPack = [
  { value: 'pcs', label: 'pcs', factor: 1 },
  { value: 'box', label: '箱（50 pcs）', factor: 50 },
  { value: 'pallet', label: '棧板（40 箱）', factor: 2000 },
]
const unitSample = `<!-- v-model 存 g；畫面可切 kg / lb -->
<ChptUnitInput v-model="weight" v-model:unit="prefs.weightUnit" label="來料淨重" units="mass" :min="0" show-base />

<!-- 自訂單位：1 箱 = 50 pcs -->
<ChptUnitInput v-model="qty" :units="[
  { value: 'pcs', factor: 1 },
  { value: 'box', label: '箱（50 pcs）', factor: 50 },
]" default-unit="box" />

// 單獨換算
import { convertUnit } from '@/components/library'
convertUnit(212, '°F', '°C', 'temperature') // 100`
const unitProps = [
  { name: 'modelValue', type: 'number | null', def: 'null', desc: '基準單位的值（v-model）' },
  { name: 'unit', type: 'string', def: '—', desc: '顯示的單位（v-model:unit）；不給時用 defaultUnit 或基準單位' },
  { name: 'defaultUnit', type: 'string', def: '基準單位', desc: '非受控時一開始的顯示單位' },
  { name: 'units', type: "UnitDef[] | 'mass' | 'length' | 'temperature' | 'pressure' | 'volume' | 'time'", def: "'mass'", desc: '單位組（UnitDef：value、label、factor、offset、precision）' },
  { name: 'min / max', type: 'number', def: '-Infinity / Infinity', desc: '基準單位的範圍' },
  { name: 'step / precision', type: 'number', def: '1 / —', desc: '顯示單位的增減量與小數位數' },
  { name: 'showBase', type: 'boolean', def: 'false', desc: '顯示單位不是基準單位時，下方顯示「= 1500 g」' },
  { name: 'label / placeholder / size / controls / disabled / readonly / fullWidth / errorText', type: '—', def: '—', desc: '同 ChptInputNumber' },
  { name: 'change', type: 'event (value, oldValue)', def: '—', desc: '值確定改變（基準單位）' },
  { name: 'update:unit', type: 'event (unit)', def: '—', desc: '切換單位' },
  { name: 'blur', type: 'event (FocusEvent)', def: '—', desc: '數字輸入框失去焦點' },
]
const unitFns = [
  { name: 'UNIT_PRESETS', type: 'Record<名稱, UnitDef[]>', def: '—', desc: 'mass（g）、length（mm）、temperature（°C）、pressure（kPa）、volume（mL）、time（s），括號內是基準單位' },
  { name: 'convertUnit(value, from, to, units)', type: 'number', def: '—', desc: '換算；找不到單位時 NaN' },
  { name: 'toBaseUnit / fromBaseUnit(value, unitDef)', type: 'number', def: '—', desc: '單位值 ↔ 基準值（去掉浮點誤差）' },
]
const numpadLog = ref('')
const ovenOpen = ref(false)
const numpadSample = `<ChptNumpad v-model="qty" label="報工數量" unit="pcs" :min="1" :max="500" :precision="0"
  :quick-values="[50, 100, 200]" size="lg" @confirm="report" />

<!-- 點欄位打開鍵盤，確定後關閉 -->
<ChptPopover v-model:open="open" :padded="false" aria-label="爐溫設定">
  <ChptButton is-outline>爐溫 {{ temp }} °C</ChptButton>
  <template #content="{ close }">
    <ChptNumpad v-model="temp" unit="°C" :min="-40" :max="250" :precision="1"
      size="sm" autofocus @confirm="close" />
  </template>
</ChptPopover>`
const numpadProps = [
  { name: 'modelValue', type: 'number | null', def: 'null', desc: '值（v-model）；按確定才更新' },
  { name: 'min / max', type: 'number', def: '-Infinity / Infinity', desc: '範圍；按確定時檢查，超出時顯示原因、不送出（不夾限）' },
  { name: 'precision', type: 'number', def: '—', desc: '最多幾位小數；0 = 只能整數（不顯示小數點鍵）' },
  { name: 'allowNegative', type: 'boolean', def: '—', desc: '顯示 ± 鍵；不設定時有設 min 且 min < 0 才顯示' },
  { name: 'maxDigits', type: 'number', def: '15', desc: '最多幾位數字（不含負號與小數點）' },
  { name: 'allowEmpty', type: 'boolean', def: 'false', desc: '可以確定空白（送出 null）' },
  { name: 'quickValues', type: 'number[]', def: '[]', desc: '常用值按鈕（填入、不直接確定）' },
  { name: 'layout', type: "'calculator' | 'phone'", def: "'calculator'", desc: '789 在上（同實體數字鍵盤）或 123 在上' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '按鍵高度 48 / 56 / 72px（lg 適合戴手套）' },
  { name: 'showConfirm', type: 'boolean', def: 'true', desc: '顯示確定鍵；不顯示時用 Enter 或 ref 的 confirm()' },
  { name: 'confirmText', type: 'string', def: '語系', desc: '確定鍵文字' },
  { name: 'label / unit / placeholder', type: 'string', def: "''", desc: '標籤（也是 aria-label）／單位／空白時顯示' },
  { name: 'disabled / readonly / fullWidth', type: 'boolean', def: 'false', desc: '禁用／唯讀／全寬' },
  { name: 'autofocus', type: 'boolean', def: 'false', desc: '掛載時聚焦（放在 Popover / Drawer 裡打開就能用實體鍵盤）' },
]
const numpadEvents = [
  { name: 'update:modelValue', params: '(value: number | null)', desc: '按確定且通過檢查、值有改變時' },
  { name: 'confirm', params: '(value: number | null)', desc: '按確定且通過檢查時（值沒變也會送）' },
  { name: 'input', params: '(value: number | null)', desc: '輸入中的值改變時（還沒確定）' },
  { name: 'cancel', params: '()', desc: '按 Esc 還原時' },
]
// ---- PinInput ----
const otpError = ref('')
const otpStatus = ref('輸入 6 位數（示範：123456 正確）')
function checkOtp(code) {
  if (code === '123456') {
    otpStatus.value = '驗證成功'
  } else {
    otpError.value = '驗證碼錯誤，請重新輸入'
    otpStatus.value = ''
  }
}
const pinSample = `<ChptPinInput v-model="otp" label="簡訊驗證碼" :group-size="3" :error-text="error" @complete="verify" />
<ChptPinInput v-model="pin" label="主管 PIN" :length="4" mask />
<ChptPinInput v-model="code" label="授權碼" :length="5" type="alphanumeric" />`
const pinProps = [
  { name: 'modelValue', type: 'string', def: "''", desc: '已填的字（v-model）；只要 @complete 時可以不綁' },
  { name: 'length', type: 'number', def: '6', desc: '格數' },
  { name: 'type', type: "'numeric' | 'alphanumeric'", def: "'numeric'", desc: '只收數字（手機叫出數字鍵盤）或英數（自動轉大寫）' },
  { name: 'mask', type: 'boolean', def: 'false', desc: '以密碼框顯示圓點' },
  { name: 'groupSize', type: 'number', def: '0', desc: '每幾格加一條分隔線（3 → 123–456）' },
  { name: 'label / errorText', type: 'string', def: "''", desc: '標籤、錯誤訊息' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '格子大小' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '禁用' },
]
const pinEvents = [
  { name: 'update:modelValue', params: '(value: string)', desc: '值改變' },
  { name: 'complete', params: '(value: string)', desc: '使用者把全部格子填滿時（貼上整串也算）' },
]
const pinMethods = [
  { name: 'focus()', params: '—', desc: '聚焦第一個空格' },
  { name: 'clear()', params: '—', desc: '清空並回到第一格' },
]

// ---- ChptPasswordStrength ----
const pwValid = ref(false)
const pwSubmitted = ref(false)
const adminRules = [
  { key: 'noAccount', label: '不可包含帳號', test: (v) => !form.pwAccount || !v.toLowerCase().includes(form.pwAccount.toLowerCase()) },
]
const pwSample = `<ChptInput
  v-model="password"
  type="password"
  label="新密碼"
  show-password
  :input-attrs="{ autocomplete: 'new-password', 'aria-describedby': 'pw-strength' }"
/>
<ChptPasswordStrength id="pw-strength" v-model:valid="valid" :value="password" :blocklist="['公司名稱']" />
<ChptButton type="submit" :disabled="!valid">更新密碼</ChptButton>

<!-- 自訂規則 -->
<ChptPasswordStrength
  :value="password"
  :min-length="12"
  :requirements="['lower', 'upper', 'digit', 'symbol']"
  :rules="[{ key: 'noAccount', label: '不可包含帳號', test: (v) => !v.includes(account) }]"
  :min-score="3"
/>`
const pwProps = [
  { name: 'value', type: 'string', def: "''", desc: '要評估的密碼（通常就是輸入框的 v-model）' },
  { name: 'id', type: 'string', def: '自動產生', desc: '根元素 id，給輸入框的 aria-describedby 用' },
  { name: 'minLength', type: 'number', def: '8', desc: '最短長度；未達時強度最多「弱」' },
  { name: 'requirements', type: "('lower' | 'upper' | 'digit' | 'symbol')[]", def: "['lower', 'upper', 'digit']", desc: '必須包含的字元種類' },
  { name: 'rules', type: 'PasswordRule[]', def: '[]', desc: '額外規則 { key, label, test(value) }，例如不可包含帳號' },
  { name: 'minScore', type: 'number', def: '2', desc: 'valid 需要的最低強度（0 太弱 … 4 很強）' },
  { name: 'blocklist', type: 'string[]', def: '[]', desc: '禁用字（公司名稱、帳號…），不分大小寫，包含就視為常見密碼' },
  { name: 'showChecklist', type: 'boolean', def: 'true', desc: '顯示規則清單' },
  { name: 'showWarnings', type: 'boolean', def: 'true', desc: '顯示提醒（常見密碼、連續、重複字元）' },
]
const pwEvents = [
  { name: 'update:valid', params: '(valid: boolean)', desc: '規則全部符合且強度 ≥ minScore（v-model:valid），掛載時也會送一次' },
  { name: 'change', params: '(result: PasswordStrengthResult)', desc: '評估結果改變' },
  { name: 'result（ref）', params: 'PasswordStrengthResult', desc: '目前結果 { score, bits, checks, warnings, valid }' },
]
const pwFn = [
  { name: 'score', type: '0 | 1 | 2 | 3 | 4', desc: '強度：太弱／弱／普通／強／很強' },
  { name: 'bits', type: 'number', desc: '估算的位元數（字元集大小 × 長度，扣掉連續與重複的部分）' },
  { name: 'checks', type: 'PasswordCheck[]', desc: '長度、字元種類、自訂規則各自是否符合' },
  { name: 'warnings', type: "('common' | 'sequence' | 'repeat' | 'short')[]", desc: '常見密碼、連續字元、重複字元、太短' },
  { name: 'valid', type: 'boolean', desc: '規則全部符合且 score ≥ minScore' },
]

// ---- ChptEditableText ----
const editableLog = ref('')
function onEditableChange(value, oldValue) {
  editableLog.value = `已修改：「${oldValue || '（空白）'}」→「${value || '（空白）'}」`
}
function validateLineName(v) {
  return /^[A-Z]{2,4}-\d{2}$/.test(v) ? true : '格式：英文大寫 2–4 碼 + 連字號 + 2 位數字（例如 SMT-02）'
}
const editableSample = `<ChptEditableText v-model="title" tag="h3" size="xl" label="看板標題" required />

<ChptEditableText
  v-model="lineName"
  label="產線名稱"
  :validate="(v) => /^[A-Z]{2,4}-\\d{2}$/.test(v) || '格式：SMT-02'"
  @change="(value, oldValue) => save(value)"
/>

<!-- 點到外面時取消、多行備註（Ctrl / ⌘ + Enter 儲存） -->
<ChptEditableText v-model="owner" label="負責人" placeholder="尚未指派" blur-action="cancel" />
<ChptEditableText v-model="remark" label="備註" multiline />`
const editableProps = [
  { name: 'modelValue', type: 'string', def: "''", desc: '文字（v-model）' },
  { name: 'label', type: 'string', def: "''", desc: '這段文字是什麼；顯示時名稱「文字，編輯 ○○」、輸入框名稱「編輯 ○○」' },
  { name: 'placeholder', type: 'string', def: '語系「（未填寫）」', desc: '空白時顯示的提示' },
  { name: 'tag', type: "'span' | 'div' | 'p' | 'h1' | 'h2' | 'h3' | 'h4'", def: "'span'", desc: '外層標籤；當標題時用 h1–h4' },
  { name: 'size', type: "'sm' | 'md' | 'lg' | 'xl' | 'inherit'", def: "'inherit'", desc: '字級（預設沿用外層）' },
  { name: 'multiline', type: 'boolean', def: 'false', desc: '多行（textarea）；Enter 換行，Ctrl / ⌘ + Enter 儲存' },
  { name: 'required', type: 'boolean', def: 'false', desc: '不可空白' },
  { name: 'validate', type: '(value: string) => string | true | null | undefined', def: '—', desc: '自訂驗證；回傳字串就是錯誤訊息' },
  { name: 'maxlength', type: 'number', def: '—', desc: '最大長度' },
  { name: 'trim', type: 'boolean', def: 'true', desc: '儲存前去掉頭尾空白' },
  { name: 'blurAction', type: "'save' | 'cancel'", def: "'save'", desc: '點到外面時儲存或取消' },
  { name: 'showActions', type: 'boolean', def: 'true', desc: '顯示 ✓ / ✕ 按鈕（觸控使用者需要）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const editableEvents = [
  { name: 'update:modelValue', params: '(value: string)', desc: '確定修改後更新' },
  { name: 'change', params: '(value: string, oldValue: string)', desc: '確定修改（值有變才送），適合在這裡呼叫 API' },
  { name: 'edit', params: '()', desc: '進入編輯' },
  { name: 'cancel', params: '()', desc: '取消編輯' },
]
const editableMethods = [
  { name: 'edit()', params: '—', desc: '進入編輯並全選' },
  { name: 'save()', params: '—', desc: '儲存；回傳是否通過驗證' },
  { name: 'cancel()', params: '—', desc: '取消編輯' },
]

const numpadMethods = [
  { name: 'focus()', type: '() => void', desc: '聚焦（之後可用實體鍵盤）' },
  { name: 'confirm()', type: '() => boolean', desc: '確定；回傳是否通過檢查並送出' },
  { name: 'clear()', type: '() => void', desc: '清除輸入中的值' },
  { name: 'cancel()', type: '() => void', desc: '還原成目前的 v-model 值' },
]

const inputNumberEvents = [
  { name: 'update:modelValue', params: '(value: number | null)', desc: '值確定改變時（不是每打一個字）' },
  { name: 'change', params: '(value, oldValue)', desc: '同上，帶舊值' },
  { name: 'focus / blur', params: '(event: FocusEvent)', desc: '焦點進出' },
]

const sliderSample = `<ChptSlider v-model="opacity" label="透明度" show-value :formatter="v => v + '%'" />
<ChptSlider v-model="level" :min="1" :max="5" :marks="{ 1: '低', 3: '中', 5: '高' }" @change="save" />

<!-- 區間：v-model 是 [下限, 上限]，兩個把手至少差 10 -->
<ChptSlider v-model="tempRange" range label="迴焊溫度上下限" :min="150" :max="260" :step="5" :min-gap="10" show-value />`

const sliderProps = [
  { name: 'modelValue', type: 'number | [number, number]', def: '0', desc: '值（v-model）；range 時是 [下限, 上限]' },
  { name: 'range', type: 'boolean', def: 'false', desc: '區間模式：兩個把手，不會交叉；點軌道移動較近的把手' },
  { name: 'minGap', type: 'number', def: '0', desc: '區間模式下兩個把手至少相差多少' },
  { name: 'min / max / step', type: 'number', def: '0 / 100 / 1', desc: '範圍與步長' },
  { name: 'label', type: 'string', def: "''", desc: '標籤' },
  { name: 'showValue', type: 'boolean', def: 'false', desc: '在右上角顯示目前值' },
  { name: 'formatter', type: '(v: number) => string', def: '—', desc: '顯示格式；同時作為 aria-valuetext' },
  { name: 'marks', type: 'SliderMark[] | Record<number, string>', def: '—', desc: '刻度' },
  { name: 'disabled / fullWidth', type: 'boolean', def: 'false', desc: '禁用／全寬（預設寬 16rem）' },
]
const sliderEvents = [
  { name: 'update:modelValue', params: '(value: number | [number, number])', desc: '拖曳中持續觸發' },
  { name: 'change', params: '(value: number | [number, number])', desc: '放開或鍵盤操作完成時觸發一次' },
]

const machineItems = ['SMT-01', 'SMT-02', 'SMT-03', 'SMT-04', 'SMT-05'].map((m) => ({ label: m, value: m }))
const compareMachines = ref(['SMT-01'])
const stationItems = [
  { label: 'SMT', value: 'smt' },
  { label: 'DIP', value: 'dip' },
  { label: '組裝', value: 'assy' },
  { label: '測試（已鎖定）', value: 'test', disabled: true },
]
const checkboxSample = `<ChptCheckbox
  v-model="stations"
  :items="[
    { label: 'SMT', value: 'smt' },
    { label: '測試', value: 'test', disabled: true },
  ]"
  direction="row"
/>`
const checkboxEvents = [
  { name: 'update:modelValue', params: '(values: Array<string | number | boolean>)', desc: '勾選變更（v-model）' },
  { name: 'click', params: '(item)', desc: '使用者切換某個選項時，帶出該選項；停用的選項不會觸發' },
  { name: 'change', params: '(value, item | null)', desc: '使用者勾選 / 取消後的值；按全選時 item 為 null（程式改 v-model 不會觸發）' },
]

const checkboxProps = [
  { name: 'modelValue', type: 'Array<string | number | boolean>', def: '[]', desc: '已勾選的值（v-model）' },
  { name: 'items', type: '{ label, value, disabled? }[]', def: '[]', desc: '選項' },
  { name: 'direction', type: "'row' | 'column'", def: "'row'", desc: '排列方向' },
  { name: 'isLabelShow', type: 'boolean', def: 'true', desc: '顯示選項文字（隱藏時仍保留 aria-label）' },
  { name: 'errors', type: 'string[]', def: '[]', desc: '驗證錯誤（顯示第一則）' },
  { name: 'size', type: 'string', def: "'4'", desc: '方框尺寸（Tailwind 尺寸級距，4 = 16px）' },
  { name: 'bgColor / borderColor', type: 'string', def: "''（主題 accent）", desc: '勾選時的背景色與邊框色（Tailwind 色名）；沒給時跟著主題' },
  { name: 'checkAll', type: 'boolean', def: 'false', desc: '最前面加「全選」，部分勾選時半選' },
  { name: 'checkAllLabel', type: 'string', def: '語系（全選）', desc: '全選的文字' },
  { name: 'min / max', type: 'number', def: '0', desc: '最少 / 最多勾幾個（0 = 不限）；到上限時其餘選項停用' },
  { name: 'ariaLabel', type: 'string', def: "''", desc: '群組的無障礙名稱' },
  { name: 'labelSize / labelColor', type: 'string', def: "'text-sm' / 'text-content-primary'", desc: '選項文字的尺寸與顏色 class' },
]
const textareaSample = `<ChptTextarea
  v-model="note"
  label="異常描述"
  :maxlength="200"
  show-count
  autosize
/>`
const textareaProps = [
  { name: 'modelValue / label / placeholder', type: 'string', def: "''", desc: '值（v-model，沒綁時元件自己記著）、標籤（以 for/id 綁定）、提示' },
  { name: 'rows', type: 'number', def: '3', desc: '初始行數' },
  { name: 'autosize', type: 'boolean', def: 'false', desc: '高度跟著內容長' },
  { name: 'maxlength / showCount', type: 'number / boolean', def: '— / false', desc: '字數上限與計數（沒有上限時只顯示字數）' },
  { name: 'errorText', type: 'string', def: "''", desc: '錯誤訊息：設 aria-invalid 並以 aria-describedby 連結；放在 ChptFormItem 內時自動接上' },
  { name: 'disabled / readonly / size / fullWidth', type: '—', def: '—', desc: '狀態與尺寸' },
]
const textareaEvents = [
  { name: 'update:modelValue', params: '(value: string)', desc: '輸入時' },
  { name: 'focus / blur', params: '(event: FocusEvent)', desc: '聚焦 / 失焦' },
]

const segmentedSample = `<ChptSegmented v-model="period" :options="['日', '週', '月']" aria-label="統計期間" />
<ChptSegmented
  v-model="view"
  :options="[{ label: '清單', value: 'list', icon: 'list' }, { label: '卡片', value: 'grid', icon: 'grid_view' }]"
/>`

const segmentedProps = [
  { name: 'modelValue', type: 'string | number', def: '—', desc: '目前選取的值（v-model）' },
  { name: 'options', type: '(SegmentOption | string | number)[]', def: '—', desc: '選項：{ label, value, icon?, disabled? } 或字串' },
  { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg'", def: "'sm'", desc: '尺寸；整組外高與同尺寸按鈕一致' },
  { name: 'block', type: 'boolean', def: 'false', desc: '撐滿寬度、選項平均分配' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '整組禁用' },
  { name: 'ariaLabel', type: 'string', def: "''", desc: '群組名稱（沒有可見標籤時必填）' },
]
const segmentedEvents = [
  { name: 'update:modelValue', params: '(value)', desc: '選取變更' },
  { name: 'change', params: '(value)', desc: '同上（值真的改變時才觸發）' },
]

const inputSample = `<ChptInput v-model="v" label="備註" clearable />
<ChptInput v-model="v" error-text="此欄必填" />

<!-- 編號、代碼：手機鍵盤不自動改字 -->
<ChptInput v-model="partNo" code label="料號" prefix-icon="search" @keydown.enter="search" />

<!-- 密碼：顯示 / 隱藏切換；原生屬性用 inputAttrs -->
<ChptInput v-model="pwd" type="password" show-password :input-attrs="{ autocomplete: 'current-password' }" />

<!-- 字數、單位後綴 -->
<ChptInput v-model="remark" show-count :maxlength="20" />
<ChptInput v-model="thickness"><template #suffix>mm</template></ChptInput>`
const selectSample = `<ChptSelect v-model="v" :options="['A','B','C']" label="廠區" />

<!-- 多選、分組（選項物件帶 group）、可清除 -->
<ChptSelect v-model="plants" :options="plantOptions" multiple clearable :max-tag-count="2" />

<!-- 遠端搜尋：自己查，換掉 options -->
<ChptSelect v-model="parts" :options="results" :loading="loading" remote multiple @search="query" />

<!-- 上千筆選項：照樣給就好，清單只畫看得到的附近 -->
<ChptSelect v-model="part" :options="allParts" filterable />`
const radioSample = `<ChptRadio v-model="v" :items="[{label:'高',value:'high'}]" color="primary" aria-label="優先順序" />`
const { confirm } = useConfirm()
const lineRunning = ref(true)
async function toggleLine(running) {
  const ok = await confirm({
    title: running ? '啟動產線？' : '停止產線？',
    message: running ? '啟動前請確認現場人員已離開設備。' : '停止後，目前在線上的板子要先收完。',
    type: running ? 'info' : 'danger',
    confirmText: running ? '啟動' : '停止',
  })
  if (ok) lineRunning.value = running
}
const switchSample = `<ChptSwitch v-model="on" label="啟用通知" color="success" />

<!-- 先問過再切換 -->
<ChptSwitch :model-value="running" label="產線運轉" @update:model-value="toggle" />

const { confirm } = useConfirm()

async function toggle(next) {
  const ok = await confirm({ title: next ? '啟動產線？' : '停止產線？' })
  if (ok) running.value = next // 按取消就不改，開關停在原本的位置
}`
const dateSample = `<ChptDatePicker v-model="d" label="單日" />
<ChptDatePicker v-model="r" label="區間" range enable-time-picker format="yyyy-MM-dd HH:mm" />

<!-- 快捷選項：true 為預設六個；也可以挑內建 key、班別或自訂 -->
<ChptDatePicker v-model="r" range presets />
<ChptDatePicker
  v-model="r"
  range
  enable-time-picker
  :presets="['currentShift', 'previousShift', 'today', { label: '會計月', value: (now) => fiscalMonthOf(now) }]"
  :shifts="[{ name: '早班', start: '08:00' }, { name: '晚班', start: '20:00' }]"
/>

// 不用元件，直接算區間
import { resolveDatePreset } from '@/components/library'
const [from, to] = resolveDatePreset('last7Days')`

/** 自訂快捷：會計月（上月 26 日 ～ 本月 25 日） */
const fiscalMonth = {
  label: '會計月',
  value: (now) => {
    const y = now.getFullYear()
    const m = now.getDate() > 25 ? now.getMonth() + 1 : now.getMonth()
    return [new Date(y, m - 1, 26), new Date(y, m, 25, 23, 59, 59, 999)]
  },
}
function fmtRange(r) {
  if (!Array.isArray(r) || !r[0]) return '(未選擇)'
  const f = (d) => new Date(d).toLocaleString('zh-TW', { hour12: false })
  return `${f(r[0])} ～ ${f(r[1])}`
}

const inputProps = [
  { name: 'modelValue', type: 'string | number', def: "''", desc: '值（v-model）；沒綁時元件自己記著，內容用 @update:modelValue 收' },
  { name: 'label / placeholder', type: 'string', def: "''", desc: '標籤／佔位符' },
  { name: 'type', type: 'InputNativeType', def: "'text'", desc: '原生 type' },
  { name: 'code', type: 'boolean', def: 'false', desc: '編號、代碼（料號、序號、工號、批號）：手機鍵盤打什麼就是什麼，不自動大寫、不換成字典裡的字、不記住打過的。type="search" 不用加' },
  { name: 'size', type: "'xs'…'xl'", def: "'sm'", desc: '尺寸' },
  { name: 'disabled / readonly', type: 'boolean', def: 'false', desc: '禁用／唯讀' },
  { name: 'clearable', type: 'boolean', def: 'false', desc: '可清除' },
  { name: 'prefixIcon', type: 'string', def: "''", desc: '前綴 Material Symbols 圖示' },
  { name: 'maxlength', type: 'number', def: 'undefined', desc: '最大長度' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '全寬' },
  { name: 'errorText', type: 'string', def: "''", desc: '錯誤訊息' },
  { name: 'showPassword', type: 'boolean', def: 'false', desc: 'type="password" 時顯示「顯示／隱藏密碼」鈕' },
  { name: 'showCount', type: 'boolean', def: 'false', desc: '顯示字數（有 maxlength 時「n / max」，超過變紅）' },
  { name: 'suffixIcon', type: 'string', def: "''", desc: '後綴 Material Symbols 圖示' },
  { name: 'inputAttrs', type: 'Record<string, unknown>', def: '{}', desc: '加在原生 input 上的屬性（name、autocomplete、inputmode…）' },
]
const inputSlots = [
  { name: '#prefix / #suffix', params: '—', desc: '輸入框內的前後綴（取代 prefixIcon / suffixIcon），例如網址前綴、單位' },
  { name: 'focus / blur / select', params: '()', desc: '聚焦／失焦／全選文字（ref 方法）；input 是原生元素' },
]
const inputEvents = [
  { name: 'update:modelValue', params: '(value)', desc: '輸入變更' },
  { name: 'clear', params: '—', desc: '點清除' },
  { name: 'blur / focus', params: '(FocusEvent)', desc: '失焦／聚焦' },
]

const selectProps = [
  { name: 'modelValue', type: 'string | number | Array | null', def: "''", desc: '值（v-model）；多選時是陣列' },
  { name: 'options', type: 'Array', def: '[]', desc: '字串/數字 或 { label, value, disabled?, group?, description? }' },
  { name: 'multiple', type: 'boolean', def: 'false', desc: '多選：值是陣列，選取的值顯示成標籤' },
  { name: 'filterable', type: 'boolean', def: 'false', desc: '可輸入文字過濾（比對顯示文字與值，不分大小寫）' },
  { name: 'clearable', type: 'boolean', def: 'false', desc: '有值時顯示清除鈕' },
  { name: 'remote', type: 'boolean', def: 'false', desc: '遠端搜尋：不在本地過濾，輸入時發 search 事件，由使用端換 options' },
  { name: 'searchDelay', type: 'number', def: '300', desc: 'remote 時 search 事件的防抖（毫秒）' },
  { name: 'loading', type: 'boolean', def: 'false', desc: '清單顯示載入中' },
  { name: 'maxTagCount', type: 'number', def: '3', desc: '多選時最多顯示幾個標籤，其餘收合成 +N；0 表示全部顯示' },
  { name: 'maxCount', type: 'number', def: '0', desc: '多選時最多可選幾個；0 表示不限' },
  { name: 'groupKey', type: 'string', def: "'group'", desc: '物件選項的分組欄位' },
  { name: 'emptyText / noMatchText', type: 'string', def: '語系', desc: '沒有選項／搜尋沒有結果時的文字' },
  { name: 'virtual', type: 'boolean', def: 'false', desc: '虛擬捲動：清單只渲染看得到的列，每列固定高度（自訂模式才有作用）。平常不用開，超過 100 列時本來就只畫看得到的附近，每列高度可以不同' },
  { name: 'itemHeight', type: 'number', def: '0', desc: '虛擬捲動時每列高度（px）；0 = 自動（有 description 時 48，否則 32）' },
  { name: 'label / placeholder', type: 'string', def: "''", desc: '標籤／佔位符' },
  { name: 'size', type: "'xs'…'xl'", def: "'sm'", desc: '尺寸' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '禁用' },
  { name: 'valueKey / labelKey / disabledKey', type: 'string', def: "''", desc: '物件選項對映鍵' },
  { name: 'numberValue', type: 'boolean', def: 'false', desc: '值轉數字' },
  { name: 'errorText', type: 'string', def: "''", desc: '錯誤訊息' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '撐滿容器寬度' },
]
const selectEvents = [
  { name: 'update:modelValue', params: '(value)', desc: '選項變更' },
  { name: 'change', params: '(value)', desc: '選取改變' },
  { name: 'search', params: '(query)', desc: '輸入搜尋文字（remote 時已防抖）' },
  { name: 'clear', params: '()', desc: '按下清除鈕' },
  { name: 'visible-change', params: '(open)', desc: '清單打開／關閉' },
]
const selectSlots = [{ name: 'option', params: '{ option, selected }', desc: '自訂清單裡每個選項的內容（下拉清單模式）' }]
const selectMethods = [
  { name: 'open()', type: '() => void', desc: '聚焦並打開清單' },
  { name: 'close()', type: '() => void', desc: '關閉清單' },
  { name: 'focus()', type: '() => void', desc: '聚焦' },
]

const radioProps = [
  { name: 'modelValue', type: '…', def: 'null', desc: '目前選中值（v-model）' },
  { name: 'items', type: 'ChptRadioItem[]', def: '[]', desc: '{ label, value, disabled? }' },
  { name: 'color', type: 'ColorVariant', def: "'primary'", desc: '語意色' },
  { name: 'size', type: "'3'|'4'|'5'|'6'", def: "'4'", desc: '圓點大小(px)' },
  { name: 'direction', type: "'row'|'col'", def: "'row'", desc: '排列' },
  { name: 'errors', type: 'string[]', def: '[]', desc: '錯誤訊息' },
  { name: 'name', type: 'string', def: '自動產生', desc: '這組 radio 的 name；沒給時自動產生不重複的值' },
  { name: 'isLabelShow', type: 'boolean', def: 'true', desc: '顯示選項文字' },
  { name: 'labelSize / labelColor', type: 'string', def: "'text-sm' / 'text-content-primary'", desc: '選項文字的尺寸與顏色 class' },
  { name: 'ariaLabel', type: 'string', def: "''", desc: '群組（radiogroup）的無障礙名稱；畫面上沒有標題時請給' },
]
const radioEvents = [
  { name: 'update:modelValue', params: '(value)', desc: '選擇變更' },
  { name: 'change', params: '(value, item)', desc: '使用者選了某個選項（程式改 v-model 不觸發）' },
]

const switchProps = [
  { name: 'modelValue', type: 'boolean', def: 'false', desc: '開關狀態（v-model）' },
  { name: 'label', type: 'string', def: "''", desc: '右側文字' },
  { name: 'size', type: "'sm'|'md'|'lg'", def: "'md'", desc: '尺寸' },
  { name: 'color', type: 'ColorVariant', def: "'primary'", desc: '開啟語意色' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '禁用' },
  { name: 'ariaLabel', type: 'string', def: "''", desc: '沒有 label 時的無障礙名稱' },
]
const switchEvents = [
  { name: 'update:modelValue', params: '(value)', desc: '狀態變更' },
  { name: 'change', params: '(value)', desc: '切換（非禁用）' },
]

const dateProps = [
  { name: 'modelValue', type: 'ChptDatePickerValue', def: 'null', desc: '值（v-model）' },
  { name: 'label / placeholder', type: 'string', def: "''", desc: '標籤（以 for 關聯輸入框，也是輸入框的無障礙名稱）／佔位符（沒有 label 時當名稱）' },
  { name: 'range', type: 'boolean', def: 'false', desc: '日期區間' },
  { name: 'enableTimePicker', type: 'boolean', def: 'false', desc: '時間選擇' },
  { name: 'format', type: 'string', def: "'yyyy-MM-dd'", desc: '顯示格式' },
  { name: 'minDate / maxDate', type: '…', def: 'undefined', desc: '範圍限制' },
  { name: 'size', type: "'xs'…'xl'", def: "'sm'", desc: '尺寸' },
  { name: 'disabled / clearable / autoApply', type: 'boolean', def: '…', desc: '禁用／可清／自動套用' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '全寬' },
  { name: 'errorText', type: 'string', def: "''", desc: '錯誤訊息：輸入框紅框、aria-invalid，並以 aria-describedby 關聯；放在 ChptFormItem 內時由 FormItem 處理' },
  { name: 'presets', type: 'boolean | (DatePresetKey | { label, value })[]', def: 'false', desc: "快捷選項；true 為今天、昨天、本週、近 7 天、本月、上月。內建 key 另有 lastWeek、last30Days、thisQuarter、thisYear、currentShift、previousShift；value 可為 [開始, 結束] 或 (now) => [開始, 結束]。單日模式取開始日" },
  { name: 'weekStart', type: '0 | 1 | … | 6', def: '1', desc: '一週的第一天（0 = 週日、1 = 週一）；影響日曆與本週 / 上週' },
  { name: 'shifts', type: '{ name, start: "HH:mm" }[]', def: '早班 08:00、晚班 20:00', desc: '班別（本班 / 上一班用）；最後一班延續到隔天第一班開始' },
]
const dateEvents = [
  { name: 'update:modelValue', params: '(value)', desc: '日期變更' },
  { name: 'clear', params: '—', desc: '清除' },
]
// ---- ChptCheckCard ----
const checkCardPlan = ref('pro')
const checkCardLines = ref(['smt1'])
const checkCardPlans = [
  { value: 'std', title: '標準', description: '單一廠區、每日結算報表', icon: 'factory' },
  { value: 'pro', title: '進階', description: '即時看板、警報推播與 OEE 分析', icon: 'monitoring', tag: '推薦' },
  { value: 'ent', title: '企業', description: '多廠區整合、SSO 與稽核紀錄', icon: 'domain' },
  { value: 'legacy', title: '舊版方案', description: '已停止新申請', icon: 'history', disabled: true },
]
const checkCardLineOptions = [
  { value: 'smt1', title: 'SMT-01', description: '貼片一線' },
  { value: 'smt2', title: 'SMT-02', description: '貼片二線' },
  { value: 'dip1', title: 'DIP-01', description: '插件線' },
  { value: 'asm1', title: 'ASM-01', description: '組裝線' },
]
const checkCardSample = `<ChptCheckCard
  v-model="plan"
  label="訂閱方案"
  :options="[
    { value: 'std', title: '標準', description: '單一廠區、每日結算報表', icon: 'factory' },
    { value: 'pro', title: '進階', description: '即時看板與警報', icon: 'monitoring', tag: '推薦' },
  ]"
/>

<!-- 多選、最多 2 項 -->
<ChptCheckCard v-model="lines" label="要同步的產線" :options="lineOptions" multiple :max="2" size="sm" min-width="11rem" />`
const checkCardProps = [
  { name: 'modelValue', type: 'string | number | null | (string | number)[]', def: 'null', desc: '單選時是一個值；multiple 時是陣列（照選項順序）' },
  { name: 'options', type: 'CheckCardOption[]', def: '—', desc: '選項（見下表）' },
  { name: 'multiple', type: 'boolean', def: 'false', desc: '多選（checkbox）' },
  { name: 'max', type: 'number', def: '0', desc: '多選上限；選滿時其他卡片暫時停用（0 不限）' },
  { name: 'label', type: 'string', def: "''", desc: '群組標籤（legend）；沒給時用所在 ChptFormItem 的標籤' },
  { name: 'minWidth', type: 'string', def: "'14rem'", desc: '每張卡片的最小寬度；容器夠寬時自動排成多欄' },
  { name: 'size', type: "'sm' | 'md'", def: "'md'", desc: '卡片內距與字級' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '整組停用' },
  { name: 'errorText', type: 'string', def: "''", desc: '錯誤訊息；每個選項 aria-invalid 並以 aria-describedby 連上' },
]
const checkCardOptionRows = [
  { name: 'value', type: 'string | number', def: '—', desc: '值' },
  { name: 'title', type: 'string', def: '—', desc: '標題（也是選項的名稱）' },
  { name: 'description', type: 'string', def: '—', desc: '說明' },
  { name: 'icon', type: 'string', def: '—', desc: '左側圖示（Material Symbols）' },
  { name: 'tag', type: 'string', def: '—', desc: '標題旁的小標籤，例如「推薦」' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用這一項' },
]
const checkCardEvents = [
  { name: 'update:modelValue', params: '(value)', desc: '選擇改變' },
  { name: 'change', params: '(value)', desc: '使用者改變選擇' },
]
</script>
