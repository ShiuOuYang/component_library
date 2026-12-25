<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2">KPI：ChptKpiCard、SparklineChart、GaugeChart</h1>
        <p class="text-lg text-content-secondary">
          儀表板最上面那一排數字。單一數值不需要畫成圖表 —— 用 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">ChptStatistic</code> 顯示數字與漲跌，
          旁邊加一條迷你趨勢線（SparklineChart）交代走勢；要對照目標或紅黃綠區間時用儀表（GaugeChart）。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入；型別
          <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">SparklinePoint</code>、<code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">SparklineTooltip</code>、<code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">GaugeBand</code> 也從同一個入口取得。
        </p>
      </div>

      <section id="cards" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">KPI 卡片：ChptKpiCard</h2>
        <p class="text-sm text-content-secondary mb-4">
          數字、與前期比較、趨勢線、是否達標，一個元件做完。給 <code>previous</code> 自動算出變化；給 <code>target</code>（與 <code>thresholds</code>）
          自動判定達標 / 接近 / 未達標 —— 左側色條、圖示與文字一起表示（不只靠顏色），目標也畫成趨勢線上的虛線。
          好壞跟著 <code>higher-is-better</code>：不良率、停機時數下降才是綠色。
        </p>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ChptKpiCard
            v-for="k in kpiCards"
            :key="k.title"
            v-bind="k"
            comparison-label="較上週"
            trend-label="近 12 週"
          />
        </div>

        <h3 class="mt-8 mb-2 text-lg font-semibold text-content-primary">小尺寸、可點、載入中</h3>
        <p class="text-sm text-content-secondary mb-4">
          <code>clickable</code> 時整張卡片可點（送出 <code>click</code>，例如切到明細），鍵盤 Tab 到卡片按 Enter 也可以；
          讀螢幕會念出「標題、數值、變化、狀態、目標」。<code>actions</code> 插槽的按鈕仍可單獨操作。
        </p>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ChptKpiCard
            v-for="k in kpiCards"
            :key="`sm-${k.title}`"
            v-bind="k"
            size="sm"
            clickable
            comparison-label="較上週"
            @click="lastClicked = k.title"
          />
        </div>
        <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ChptKpiCard title="今日產量" :value="null" loading size="sm" />
          <ChptKpiCard title="在線人數" :value="38" suffix="人" :previous="41" delta-mode="absolute" :delta-precision="0" comparison-label="較昨日" size="sm">
            <template #actions>
              <ChptButton size="xs" is-outline @click="lastClicked = '在線人數：重新整理'">重新整理</ChptButton>
            </template>
          </ChptKpiCard>
        </div>
        <p class="mt-2 text-xs text-content-tertiary" aria-live="polite">{{ lastClicked ? `點了：${lastClicked}` : '點任一張小卡片' }}</p>
        <ChptCodeBlock class="mt-4" :code="cardCode" />

        <h3 class="mt-8 mb-2 text-lg font-semibold text-content-primary">期間進度、多個比較基準、趨勢選取、資料新鮮度</h3>
        <p class="text-sm text-content-secondary mb-4">
          今日產量在早上十點當然還沒到全天的目標。給 <code>elapsed</code>（期間過了多少）就改用「到現在應該有多少」判定，並推估照這個速度會到多少；
          停機時數這類越低越好的也適用。<code>comparisons</code> 同時和好幾個基準比，點一個看當時的數字，趨勢線的虛線也換成它。
          <code>trend-selectable</code> 可點趨勢線上的一期和現在比；<code>show-streak</code> 寫出連續幾期達標；
          <code>updated-at</code> 顯示多久前更新，超過 <code>stale-after</code> 分鐘就提醒。
        </p>
        <div class="mb-3 flex items-center gap-3 text-sm text-content-secondary">
          <label for="kpi-elapsed">今天過了</label>
          <input id="kpi-elapsed" v-model.number="dayElapsed" type="range" min="5" max="100" class="w-48" />
          <span class="tabular-nums">{{ dayElapsed }}%</span>
        </div>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" data-doc-kpi-pace>
          <ChptKpiCard
            title="今日產量"
            :value="31250"
            :precision="0"
            suffix="pcs"
            :target="55000"
            :elapsed="dayElapsed / 100"
            :comparisons="outputCompare"
            :trend="[50100, 51800, 49700, 53200, 55400, 56100, 31250]"
            trend-type="bar"
            show-streak
            trend-unit="天"
            :updated-at="minutesAgo(3)"
          />
          <ChptKpiCard
            title="不良率"
            :value="0.92"
            :precision="2"
            suffix="%"
            :higher-is-better="false"
            :target="1.2"
            :previous="0.88"
            delta-mode="absolute"
            delta-suffix=" pt"
            :delta-precision="2"
            comparison-label="較上週"
            :trend="sparkWeeks"
            trend-value-field="rate"
            trend-label-field="week"
            trend-selectable
            :trend-index="5"
            show-streak
            trend-unit="週"
          />
          <ChptKpiCard
            title="本月停機時數"
            :value="9.5"
            :precision="1"
            suffix="h"
            :higher-is-better="false"
            :target="15"
            :elapsed="0.7"
            :updated-at="minutesAgo(12)"
            :stale-after="60"
          />
          <ChptKpiCard
            title="OEE"
            :value="72.4"
            :precision="1"
            suffix="%"
            :target="75"
            :thresholds="[70, 75]"
            :trend="[76, 75.4, 74.1, 73.8, 73, 72.4]"
            show-streak
            trend-unit="班"
            :updated-at="minutesAgo(95)"
            :stale-after="60"
          />
        </div>
        <ChptCodeBlock class="mt-4" :code="paceCode" />
        <p class="mt-3 text-sm text-content-secondary">
          需要更自由的版面時，也可以自己組合：<code>ChptStatistic</code> 的 <code>footer</code> 插槽放 <code>SparklineChart</code>（ChptKpiCard 就是這樣組成的）。
        </p>
      </section>

      <section id="sparkline" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">迷你趨勢線</h2>
          <p class="text-sm text-content-secondary mb-4">
            線、面積、長條三種。<code>show-min-max</code> 標出最高最低點，<code>reference-value</code> 畫目標線；資料可以是數字陣列，
            或物件陣列（<code>value-field</code>／<code>label-field</code>，滑過時顯示標籤）。<code>null</code> 會斷開線段。
          </p>
          <div class="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div v-for="s in sparkDemos" :key="s.label" class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <p class="mb-2 text-xs text-content-secondary">{{ s.label }}</p>
              <SparklineChart v-bind="s.props" :width="200" :height="48" />
            </div>
          </div>
          <h3 class="text-lg font-semibold text-content-primary mt-6 mb-2">差異、選取比較與鍵盤</h3>
          <p class="text-sm text-content-secondary mb-4">
            提示框附上與前一點的差異（<code>higher-is-better</code> 決定紅綠）。開啟 <code>selectable</code> 後點一下選取某一週（<code>v-model:selected</code>），
            再滑過其他週就顯示與選取週的差異，兩點之間淡淡標出區間。<code>keyboard</code> 開啟後可用 Tab 聚焦：←→ 逐點、Home / End、Enter 選取、Esc 清除。
          </p>
          <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4" data-doc-spark-select>
            <p class="mb-2 text-xs text-content-secondary">每週不良率（%，越低越好）</p>
            <SparklineChart
              v-model:selected="sparkPicked"
              class="max-w-xs"
              :data="sparkWeeks"
              value-field="rate"
              label-field="week"
              :value-format="(v) => `${v.toFixed(2)}%`"
              :higher-is-better="false"
              :selectable="true"
              :keyboard="true"
              :show-min-max="true"
              :auto-resize="true"
              :height="56"
            />
            <p class="mt-2 text-xs text-content-secondary">
              selected：<code>{{ sparkPicked ?? 'null' }}</code>
              <template v-if="sparkPicked !== null">（{{ sparkWeeks[sparkPicked].week }}：{{ sparkWeeks[sparkPicked].rate.toFixed(2) }}%）</template>
            </p>
          </div>
        </DocLazy>
      </section>

      <section id="gauge" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">儀表</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>bands</code> 定義區間（例如未達標／注意／達標）：填色代表目前落在哪一區，軌道是同色的淡色，
            狀態一定同時有圖示與文字。<code>target</code> 畫目標刻度；<code>sweep</code> 調整角度（180 是半圓）。
            右邊的產量儀表開了 <code>draggable-target</code>：<strong>拖曳目標刻度</strong>（或 Tab 到刻度後用方向鍵）調整目標（<code>v-model:target</code>），
            <code>show-gap</code> 顯示與目標的差；<code>previous</code> 在弧外畫小三角，數值下方顯示「較前次」。
          </p>
          <div class="mb-4 flex items-center gap-3 text-sm">
            <label for="gauge-value" class="text-content-secondary">良率</label>
            <input id="gauge-value" v-model.number="yieldValue" type="range" min="85" max="100" step="0.1" class="w-60" />
            <span class="tabular-nums text-content-primary">{{ yieldValue.toFixed(1) }}%</span>
          </div>
          <div class="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <GaugeChart
                :value="yieldValue"
                :min="85"
                :max="100"
                :bands="yieldBands"
                :target="97"
                unit="%"
                title="今日良率"
                :value-format="(v) => v.toFixed(1)"
                :auto-resize="true"
              />
            </div>
            <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <GaugeChart :value="oee" :bands="oeeBands" unit="%" title="OEE" :sweep="180" :auto-resize="true" />
            </div>
            <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <GaugeChart
                v-model:target="prodTarget"
                :value="1840"
                :min="0"
                :max="2400"
                :previous="1720"
                :target-step="50"
                draggable-target
                show-gap
                title="今日產量（pcs）"
                :auto-resize="true"
              />
            </div>
          </div>
          <p class="mt-2 text-xs text-content-secondary">v-model:target = {{ prodTarget }}</p>
          <ChptCodeBlock class="mt-4" :code="gaugeCode" />
        </DocLazy>
      </section>

      <section id="bullet" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">BulletChart 子彈圖</h2>
          <p class="text-sm text-content-secondary mb-4">
            一列一個指標：底色是區間（差 / 普通 / 好）、中間細長條是實際值、直線是目標、淡色細線是前期值。
            比儀表省空間，好幾個指標上下排在一起就能比較。區間格式與 GaugeChart 相同；有 <code>label</code> 時右側顯示狀態（圖示 + 文字）。
            綁 <code>@item-click</code> 後每一列可以點。滑過或用 Tab 進入後 ↑ ↓ 逐列，提示框顯示數值、目標、達成率、狀態與前期差。
          </p>
          <div class="grid gap-4 grid-cols-1 lg:grid-cols-2">
            <div class="min-w-0 rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <BulletChart :items="lineOee" :bands="oeeBands" :max="100" title="各線 OEE（今日）" auto-resize @item-click="(i) => (pickedLine = i.label)" />
              <p class="mt-2 text-xs text-content-tertiary" aria-live="polite">{{ pickedLine ? `已選取：${pickedLine}` : '點一列查看明細' }}</p>
            </div>
            <div class="min-w-0 rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <BulletChart
                v-model:selected-keys="followLines"
                :items="lineOee"
                :bands="oeeBands"
                :max="100"
                title="依達成率排序（最差在上）、可複選"
                sort="ratio-asc"
                selectable="multiple"
                auto-resize
              />
              <p class="mt-2 text-xs text-content-tertiary">追蹤：{{ followLines.length ? followLines.map((k) => lineOee.find((l) => l.key === k)?.label ?? k).join('、') : '（點列選取）' }}</p>
            </div>
          </div>
          <ChptCodeBlock class="mt-4" :code="bulletCode" />
        </DocLazy>
      </section>

      <section id="funnel" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">YieldFunnel 良率漏斗</h2>
          <p class="text-sm text-content-secondary mb-4">
            依製程順序列出每一站通過後的數量：兩站之間標出站良率與損失，標題列是直通率（RTY = 最後一站 / 投入）。
            損失最多的那一站以紅字與「最大損失」標出 —— 改善先從那一站下手。<code>align="center"</code> 是漏斗外觀。
            <strong>滑過一站</strong>看站良率、累計、損失佔總損失多少，以及「這站做到 100% 時直通率會到多少」。
          </p>
          <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <YieldFunnel :steps="pcbaSteps" unit="pcs" title="PCBA 工單 WO-2611-0042" auto-resize />
            </div>
            <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <YieldFunnel :steps="pcbaSteps" align="center" title="漏斗外觀" :label-width="64" auto-resize />
            </div>
          </div>
          <ChptCodeBlock class="mt-4" :code="funnelCode" />
          <h3 class="text-lg font-semibold text-content-primary mt-6 mb-2">選站試算：改善哪幾站最划算</h3>
          <p class="text-sm text-content-secondary mb-4">
            <code>selectable="multiple"</code> 後點站選取（<code>v-model:selected-keys</code>），下方即時算出「選取的站都改善到 100%」後的直通率。
            整張圖只有一個 Tab 停點，↑ ↓ / Home / End 逐站、Enter 選取、Esc 關閉。
          </p>
          <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
            <YieldFunnel
              v-model:selected-keys="funnelPicked"
              :steps="pcbaSteps"
              selectable="multiple"
              unit="pcs"
              title="改善試算"
              auto-resize
              @step-hover="(step, row) => (funnelHover = step && row ? `${step.label}：損失 ${row.loss} pcs，佔總損失 ${Math.round(row.lossShare * 100)}%` : funnelHover)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary">
            已選：<strong class="text-content-primary">{{ funnelPicked.length ? funnelPicked.map((k) => pcbaSteps[Number(k)].label).join('、') : '（無）' }}</strong>
            <span class="ml-2" aria-live="polite">{{ funnelHover }}</span>
          </p>
          <ChptCodeBlock class="mt-4" :code="funnelSelectCode" />
        </DocLazy>
      </section>

      <section id="calendar" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">CalendarHeatmap 日曆熱圖</h2>
          <p class="text-sm text-content-secondary mb-4">
            每天一格、顏色深淺代表數值：一欄一週、一列一個星期幾，「每週一特別多」這種規律一眼就看得出來（折線圖看不出來）。
            預設把最小～最大值等分成 5 級；<code>thresholds</code> + <code>colors</code> 可以改成門檻分級（例如良率紅黃綠）。
            沒有資料的日子只畫外框（和 0 不同），今天加粗外框；範圍比容器寬時可水平捲動，一開始捲到最近的日子。鍵盤：Tab 進入後 ↑↓ 前後一天、←→ 前後一週、Enter 等同點擊。
          </p>
          <p class="text-sm text-content-secondary mb-4">
            區間選取：在格子上拖曳、Shift + 點擊，或 Shift + 方向鍵選一段日子；點月份選整個月。圖下方顯示天數、合計、日均與最高的一天，
            區間外的日子淡化（<code>v-model:selected</code>、<code>range-select</code> 事件）。圖例的色塊可以點：只亮出該級距的日子並顯示天數。
            Tooltip 附「比前 7 天平均」的變化。Esc 依序關閉提示、清除區間、取消級距篩選。
          </p>
          <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <CalendarHeatmap
                v-model:selected="defectRange"
                :data="defectDays"
                title="SMT 每日異常件數（週日停線）"
                unit="件"
                end="2026-11-20"
                @cell-click="(c) => (pickedDay = c)"
              />
              <p class="mt-2 text-sm text-content-secondary" data-doc-range>選取區間：{{ defectRange ? defectRange.join(' ～ ') : '無（拖曳或點月份）' }}</p>
              <p class="mt-2 text-sm text-content-secondary" aria-live="polite">
                {{ pickedDay ? `${pickedDay.date}：${pickedDay.value ?? '無資料'}${pickedDay.value === null ? '' : ' 件'}` : '點一下某一天' }}
              </p>
            </div>
            <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <CalendarHeatmap
                :data="yieldDays"
                title="每日良率（門檻分級）"
                unit="%"
                :thresholds="[95, 98]"
                :colors="['rgb(var(--t-danger-solid))', 'rgb(var(--t-warning-solid))', 'rgb(var(--t-success-solid))']"
                :week-start="0"
                :cell-size="16"
              />
            </div>
          </div>
          <ChptCodeBlock class="mt-4" :code="calendarCode" />
        </DocLazy>
      </section>

      <section id="radar" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">RadarChart 雷達圖</h2>
          <p class="text-sm text-content-secondary mb-4">
            同時比較幾個對象在多個指標上的表現：一個對象一個多邊形，「哪一項特別弱」一眼看出來。每一軸有自己的範圍；
            <code>lowerIsBetter</code> 的指標（不良率、交期天數）反轉方向 —— 越好越靠外圈，整張圖「越大越好」才一致，軸名稱標 ↓。
            <code>target</code> 把每一軸的目標畫成虛線多邊形，沒達標的值標「未達目標」。滑過點看該系列的值；滑過軸附近（或軸名稱）看所有系列在這一軸的比較、點擊發
            <code>axis-click</code>。鍵盤 Tab 進圖後 ← → 逐軸、↑ ↓ 切換系列、Enter 選取。滑過圖例突顯、點圖例顯示 / 隱藏（<code>v-model:hidden-series</code>）。
            指標超過 8 個或系列超過 4 個時建議改用長條圖。
          </p>
          <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <div style="height: 360px">
                <RadarChart
                  v-model:hidden-series="supplierHidden"
                  :axes="supplierAxes"
                  :series="supplierSeries"
                  :target="supplierTarget"
                  target-label="合格標準"
                  title="供應商評分（2026 Q3）"
                  auto-resize
                  @axis-click="(ev) => (radarLog = `${ev.axis.label}：${ev.values.map((v) => `${v.series} ${v.value ?? '—'}${v.belowTarget ? '（未達）' : ''}`).join('、')}`)"
                  @point-click="(ev) => (radarLog = `${ev.series} 的 ${ev.axis.label}：${ev.value ?? '—'}`)"
                />
              </div>
              <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ radarLog || '（點軸名稱、軸附近或點）' }}<span v-if="supplierHidden.length"> · 隱藏：{{ supplierHidden.join('、') }}</span></p>
            </div>
            <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
              <div style="height: 360px">
                <RadarChart :axes="oeeAxes" :series="oeeSeries" :max="100" :levels="5" title="各線 OEE 三率（%）" auto-resize />
              </div>
            </div>
          </div>
          <ChptCodeBlock class="mt-4" :code="radarCode" />
        </DocLazy>
      </section>

      <section id="oee" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">OeeChart OEE 損失瀑布</h2>
          <p class="text-sm text-content-secondary mb-4">
            從<strong>計畫生產時間</strong>依序扣掉六大損失：設備故障、換線調整（稼動損失）→ 小停機、速度降低（性能損失）→ 啟動不良、製程不良（品質損失），
            剩下的就是<strong>有效時間</strong>。上方列出 OEE = 稼動率 × 性能稼動率 × 良率，與世界級水準（OEE 85%、稼動 90%、性能 95%、良率 99.9%）比較，
            並指出最大的單項損失。多台設備時下方並排比較（綠色是有效時間），點一台看它的瀑布圖。
            現場資料若是「停機分鐘 + 理想週期時間 + 生產數 + 良品數」，用 <code>oeeFromCounts</code> 換算成六大損失。
            <strong>改善模擬</strong>：點損失長條（或聚焦後按 Enter）選擇要減少 10%／25%／50%／100%，下方顯示模擬後的 OEE 與多出的有效時間，
            瀑布圖用綠色標出會減少的那一截與模擬後的有效時間（<code>v-model:improvements</code>，切換設備時沿用）；Esc 先關面板、再清除模擬。
          </p>
          <div class="rounded-xl border border-stroke-light bg-surface-secondary p-4">
            <OeeChart v-model:selected="oeeSelected" v-model:improvements="oeeImprovements" :items="oeeItems" title="SMT 線 OEE（11/26 早班，480 分）" auto-resize />
            <p class="mt-2 text-xs text-content-secondary" data-oee-improvements>improvements = {{ JSON.stringify(oeeImprovements) }}</p>
          </div>
          <ChptCodeBlock class="mt-4" :code="oeeCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <h3 class="text-lg font-semibold text-content-primary mt-4">ChptKpiCard</h3>
          <ApiTable of="ChptKpiCard" title="ChptKpiCard Props / Events" :rows="kpiCardProps" />
          <ApiTable of="ChptKpiCard" title="ChptKpiCard Slots" :rows="kpiCardSlots" />
          <ApiTable of="ChptKpiCard" title="ChptKpiCard 方法（ref）" :rows="kpiCardExpose" />
          <h3 class="text-lg font-semibold text-content-primary mt-4">SparklineChart</h3>
          <ApiTable of="SparklineChart" title="Props" :rows="sparkProps" />
          <ApiTable of="SparklineChart" title="Events" :rows="sparkEvents" />
          <ApiTable of="SparklineChart" title="Slots" :rows="sparkSlots" />
          <ApiTable of="SparklineChart" title="方法（ref）" :rows="sparkMethods" />
          <h3 class="text-lg font-semibold text-content-primary mt-6">GaugeChart</h3>
          <ApiTable of="GaugeChart" title="Props" :rows="gaugeProps" />
          <ApiTable of="GaugeChart" title="Events" :rows="gaugeEvents" />
          <ApiTable of="GaugeChart" title="方法（ref）" :rows="gaugeMethods" />
          <h3 class="text-lg font-semibold text-content-primary mt-6">BulletChart</h3>
          <ApiTable of="BulletChart" title="Props" :rows="bulletProps" />
          <ApiTable of="-" title="BulletItem（items 的每一筆）" :rows="bulletItemRows" />
          <ApiTable of="BulletChart" title="Events" :rows="bulletEvents" />
          <ApiTable of="BulletChart" title="Slots" :rows="bulletSlots" />
          <h3 class="text-lg font-semibold text-content-primary mt-6">YieldFunnel</h3>
          <ApiTable of="YieldFunnel" title="Props" :rows="funnelProps" />
          <ApiTable of="YieldFunnel" title="Events" :rows="funnelEvents" />
          <ApiTable of="YieldFunnel" title="Slots" :rows="funnelSlots" />
          <h3 class="text-lg font-semibold text-content-primary mt-6">CalendarHeatmap</h3>
          <ApiTable of="CalendarHeatmap" title="Props" :rows="calendarProps" />
          <ApiTable of="CalendarHeatmap" title="Events" :rows="calendarEvents" />
          <ApiTable of="CalendarHeatmap" title="Slots" :rows="calendarSlots" />
          <ApiTable of="CalendarHeatmap" title="方法（ref）" :rows="calendarMethods" />
          <h3 class="text-lg font-semibold text-content-primary mt-6">RadarChart</h3>
          <ApiTable of="RadarChart" title="Props" :rows="radarProps" />
          <ApiTable of="-" title="RadarAxis / RadarSeries" :rows="radarDataRows" />
          <ApiTable of="RadarChart" title="Events" :rows="radarEvents" />
          <ApiTable of="RadarChart" title="Slots" :rows="radarSlots" />
          <h3 class="text-lg font-semibold text-content-primary mt-6">OeeChart</h3>
          <ApiTable of="OeeChart" title="Props" :rows="oeeProps" />
          <ApiTable of="-" title="OeeInput / oeeFromCounts" :rows="oeeDataRows" />
          <ApiTable of="OeeChart" title="Events" :rows="oeeEvents" />
          <ApiTable of="OeeChart" title="方法（ref）" :rows="oeeMethods" />
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, ChptKpiCard, oeeFromCounts } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'
import { lazyDemo } from './components/docLazy.js'

// 只在下方段落用到的元件：段落渲染時才下載
const BulletChart = lazyDemo(() => import('@/components/library/charts/BulletChart.vue'))
const CalendarHeatmap = lazyDemo(() => import('@/components/library/charts/CalendarHeatmap.vue'))
const RadarChart = lazyDemo(() => import('@/components/library/charts/RadarChart.vue'))
const GaugeChart = lazyDemo(() => import('@/components/library/charts/GaugeChart.vue'))
const OeeChart = lazyDemo(() => import('@/components/library/charts/OeeChart.vue'))
const SparklineChart = lazyDemo(() => import('@/components/library/charts/SparklineChart.vue'))
const YieldFunnel = lazyDemo(() => import('@/components/library/charts/YieldFunnel.vue'))

// ---- CalendarHeatmap：固定種子的示範資料（每次重新整理都一樣） ----
function seeded(seed) {
  let x = seed
  return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648)
}
function dayList(endKey, days) {
  const [y, m, d] = endKey.split('-').map(Number)
  return Array.from({ length: days }, (_, i) => new Date(y, m - 1, d - days + 1 + i))
}
const keyOf = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
const rnd1 = seeded(7)
const defectDays = dayList('2026-11-20', 182)
  .filter((dt) => dt.getDay() !== 0)
  .map((dt) => ({ date: keyOf(dt), value: Math.round((dt.getDay() === 1 ? 14 : 5) + rnd1() * 8 + (dt.getMonth() === 8 ? 6 : 0)) }))
const rnd2 = seeded(42)
const yieldDays = dayList('2026-11-20', 120).map((dt) => ({ date: keyOf(dt), value: Math.round((99.2 - rnd2() ** 3 * 7) * 10) / 10 }))
const pickedDay = ref(null)
const defectRange = ref(null)

// ---- RadarChart ----
const supplierAxes = [
  { key: 'quality', label: '品質分數', max: 100 },
  { key: 'otd', label: '準時交貨率', max: 100, unit: '%' },
  { key: 'price', label: '價格競爭力', max: 100 },
  { key: 'service', label: '服務', max: 100 },
  { key: 'ppm', label: '不良率', max: 1500, unit: 'ppm', lowerIsBetter: true },
  { key: 'lead', label: '交期', max: 30, unit: '天', lowerIsBetter: true },
]
const supplierSeries = [
  { name: '板廠 A', values: { quality: 92, otd: 96, price: 70, service: 85, ppm: 320, lead: 12 } },
  { name: '板廠 B', values: { quality: 78, otd: 88, price: 92, service: 70, ppm: 900, lead: 9 } },
  { name: '板廠 C', values: { quality: 85, otd: 72, price: 80, service: 90, ppm: 540, lead: 21 } },
]
const supplierTarget = { quality: 85, otd: 90, price: 75, service: 80, ppm: 600, lead: 14 }
const supplierHidden = ref([])
const radarLog = ref('')
const oeeAxes = [
  { key: 'avail', label: '稼動率', unit: '%' },
  { key: 'perf', label: '性能稼動率', unit: '%' },
  { key: 'quality', label: '良品率', unit: '%' },
  { key: 'oee', label: 'OEE', unit: '%' },
]
const oeeSeries = [
  { name: 'SMT 一線', values: { avail: 92, perf: 88, quality: 99.1, oee: 80.2 } },
  { name: 'SMT 二線', values: { avail: 78, perf: 91, quality: 98.4, oee: 69.9 } },
]
const radarCode = `<RadarChart
  :axes="[
    { key: 'quality', label: '品質分數', max: 100 },
    { key: 'ppm', label: '不良率', max: 1500, unit: 'ppm', lowerIsBetter: true },   // 越小越好：反轉方向
    …
  ]"
  :series="[{ name: '板廠 A', values: { quality: 92, ppm: 320, … } }, …]"
  :target="{ quality: 85, ppm: 600, … }" target-label="合格標準"
  v-model:hidden-series="hidden"
  title="供應商評分" auto-resize
  @axis-click="(ev) => …"   // ev.values：每個系列在這一軸的值與是否未達標
/>

<!-- 同一單位的指標：max 讓所有軸刻度一致 -->
<RadarChart :axes="oeeAxes" :series="lines" :max="100" :levels="5" />`
const radarProps = [
  { name: 'axes', type: 'RadarAxis[]', def: '—', desc: '指標（每一軸）' },
  { name: 'series', type: 'RadarSeries[]', def: '—', desc: '比較的對象（每個一個多邊形）' },
  { name: 'width / height', type: 'number', def: '480 / 400', desc: '尺寸（autoResize 時跟著容器）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器大小（容器沒有固定高度時用 height）／防抖毫秒' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'levels', type: 'number', def: '4', desc: '網格圈數' },
  { name: 'max', type: 'number | null', def: 'null', desc: '所有軸共用的最大值（軸自己的 max 優先）' },
  { name: 'fillOpacity', type: 'number', def: '0.18', desc: '填色透明度' },
  { name: 'showLegend', type: 'boolean', def: 'true', desc: '圖例（點選顯示 / 隱藏、滑過突顯）' },
  { name: 'valueFormat', type: '(v, axis) => string', def: '千分位', desc: 'tooltip 與資料表的數值格式' },
  { name: 'target', type: 'Record<key, number | null> | null', def: 'null', desc: '每一軸的目標值，畫成虛線多邊形；沒達標的值標「未達目標」（越小越好的軸也正確判斷）' },
  { name: 'targetLabel', type: 'string', def: '語系（目標）', desc: '目標在圖例、tooltip 與資料表的名稱' },
  { name: 'hiddenSeries', type: 'string[]', def: '[]', desc: '隱藏的系列（v-model:hidden-series）' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建 tooltip（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const radarDataRows = [
  { name: 'RadarAxis', type: '{ key, label, min?, max?, unit?, lowerIsBetter? }', def: '—', desc: '沒給 max 時取所有系列的最大值再取整；lowerIsBetter 反轉方向' },
  { name: 'RadarSeries', type: '{ name, values: Record<key, number | null>, color? }', def: '—', desc: '沒有值的軸畫在中心、資料表顯示 —' },
]
const radarEvents = [
  { name: 'visibility-change', params: '(visible: string[])', desc: '點圖例後目前顯示的系列' },
  { name: 'update:hiddenSeries', params: '(hidden: string[])', desc: '點圖例後隱藏的系列（v-model）' },
  { name: 'axis-click', params: '(ev: RadarAxisEvent)', desc: '點軸名稱或軸附近的扇形、鍵盤 Enter（沒選系列時）；ev = { axis, index, values, target }' },
  { name: 'axis-hover', params: '(ev: RadarAxisEvent | null)', desc: '滑過軸、軸上的點或鍵盤移動；離開時為 null' },
  { name: 'point-click', params: '(ev: RadarPointEvent)', desc: '點系列上的點、鍵盤 Enter（選了系列時）；ev = { series, color, value, belowTarget, axis }' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const radarSlots = [
  { name: 'tooltip', params: '{ tooltipData: RadarAxisEvent | null, tooltipVisible: boolean }', desc: '自訂 tooltip；滑過單一點時 values 只有那個系列' },
]
const calendarCode = `<CalendarHeatmap :data="rows" title="SMT 每日異常件數" unit="件" @cell-click="openDay" />
<!-- rows：[{ date: '2026-11-20', value: 12 }, ...]（同一天多筆會加總） -->

<!-- 門檻分級：< 95 紅、95–98 黃、>= 98 綠 -->
<CalendarHeatmap :data="yieldRows" unit="%" :thresholds="[95, 98]"
  :colors="['rgb(var(--t-danger-solid))', 'rgb(var(--t-warning-solid))', 'rgb(var(--t-success-solid))']" />`
const calendarProps = [
  { name: 'data', type: 'CalendarDatum[]', def: '—', desc: "{ date: 'YYYY-MM-DD' | Date, value: number | null }；同一天多筆加總" },
  { name: 'start / end', type: 'string | Date | null', def: '資料的最早 / 最晚', desc: '顯示範圍；都沒有資料時為今天往前 12 週' },
  { name: 'weekStart', type: '0 | 1', def: '1', desc: '一週從週一（1）或週日（0）開始' },
  { name: 'cellSize / cellGap', type: 'number', def: '14 / 3', desc: '格子大小與間距（px）；範圍很長時外層可水平捲動。沒給 cellSize 時在 ChptChartFrame 裡放大到放得下（最多三倍）' },
  { name: 'levels', type: 'number', def: '5', desc: '自動分級的級數（最小～最大值等分）' },
  { name: 'thresholds', type: 'number[] | null', def: 'null', desc: '指定分級門檻（共 thresholds.length + 1 級）' },
  { name: 'colors', type: 'string[] | null', def: '主色由淺到深', desc: '各級顏色（由少到多）' },
  { name: 'domain', type: '[number, number] | null', def: '資料範圍', desc: '自動分級的範圍（固定刻度，跨期比較時用）' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位（tooltip 與念出的數值後面）' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'showLegend / showMonths / showWeekdays', type: 'boolean', def: 'true', desc: '圖例／月份／星期標籤' },
  { name: 'markToday', type: 'boolean', def: 'true', desc: '今天加外框' },
  { name: 'selected', type: "['YYYY-MM-DD', 'YYYY-MM-DD'] | null", def: 'null', desc: '已選的日期區間（v-model:selected）；下方顯示摘要、區間外淡化' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '滑過時顯示提示（含比前 7 天平均）' },
]
const calendarEvents = [
  { name: 'cell-click', params: "({ date: 'YYYY-MM-DD', value: number | null })", desc: '點擊或按 Enter 某一天（拖曳選取結束時不送）' },
  { name: 'cell-hover', params: "({ date, value } | null)", desc: '滑過或鍵盤移到某一天；離開時為 null' },
  { name: 'update:selected', params: "(range: ['YYYY-MM-DD', 'YYYY-MM-DD'] | null)", desc: '選取區間改變' },
  { name: 'range-select', params: '(summary: CalendarRangeSummary | null)', desc: '選取後的摘要：{ start, end, days, dataDays, total, mean, max, min }' },
]
const calendarSlots = [{ name: 'tooltip', params: '{ tooltipData: CalendarHeatmapTooltip | null, tooltipVisible: boolean }', desc: '自訂提示：{ cell, prevMean, change }' }]
const calendarMethods = [
  { name: 'focusDate(date)', type: "(date: 'YYYY-MM-DD') => boolean", desc: '把游標移到某一天並聚焦；不在範圍內時回傳 false' },
  { name: 'selectRange(start, end?)', type: "(start: string | null, end?: string) => void", desc: '選取區間（只給 start 時選一天；null 清除）' },
  { name: 'rangeSummary()', type: '() => CalendarRangeSummary | null', desc: '目前選取區間的摘要' },
]

const kpis = [
  {
    title: '良率',
    value: 98.6,
    precision: 1,
    suffix: '%',
    delta: 0.4,
    higherIsBetter: true,
    type: 'line',
    format: (v) => `${v.toFixed(1)}%`,
    trend: [97.2, 97.8, 97.5, 98.1, 97.9, 98.3, 98.0, 98.4, 98.2, 98.5, 98.2, 98.6],
  },
  {
    title: '產量',
    value: 52840,
    precision: 0,
    suffix: 'pcs',
    delta: 3.1,
    higherIsBetter: true,
    type: 'bar',
    format: (v) => v.toLocaleString(),
    trend: [46100, 47800, 45200, 49900, 48300, 50100, 47600, 51200, 49800, 50600, 51300, 52840],
  },
  {
    title: '不良率',
    value: 1.4,
    precision: 1,
    suffix: '%',
    delta: -0.4,
    higherIsBetter: false,
    type: 'area',
    format: (v) => `${v.toFixed(1)}%`,
    trend: [2.8, 2.2, 2.5, 1.9, 2.1, 1.7, 2.0, 1.6, 1.8, 1.5, 1.8, 1.4],
  },
  {
    title: '停機時數',
    value: 6.5,
    precision: 1,
    suffix: 'h',
    delta: 12.0,
    higherIsBetter: false,
    type: 'line',
    format: (v) => `${v} h`,
    trend: [4.2, 5.1, 3.8, 4.6, 5.9, 4.4, 5.2, 4.8, 6.1, 5.5, 5.8, 6.5],
  },
]

// ChptKpiCard：前期數值、目標、門檻
const kpiCards = [
  {
    title: '良率',
    value: 98.6,
    previous: 98.2,
    deltaMode: 'absolute',
    deltaSuffix: ' pt',
    precision: 1,
    suffix: '%',
    target: 98.5,
    thresholds: [97.5, 98.5],
    trend: kpis[0].trend,
    trendFormat: kpis[0].format,
  },
  {
    title: '產量',
    value: 52840,
    previous: 51300,
    precision: 0,
    suffix: 'pcs',
    target: 55000,
    thresholds: [50000, 55000],
    trend: kpis[1].trend,
    trendType: 'bar',
    trendFormat: kpis[1].format,
  },
  {
    title: '不良率',
    value: 1.4,
    previous: 1.8,
    deltaMode: 'absolute',
    deltaSuffix: ' pt',
    precision: 1,
    suffix: '%',
    higherIsBetter: false,
    target: 1.5,
    trend: kpis[2].trend,
    trendType: 'area',
    trendFormat: kpis[2].format,
  },
  {
    title: '停機時數',
    value: 6.5,
    previous: 5.8,
    precision: 1,
    suffix: 'h',
    higherIsBetter: false,
    target: 5,
    thresholds: [6, 5],
    trend: kpis[3].trend,
    trendFormat: kpis[3].format,
  },
]
const lastClicked = ref('')

// 期間進度與多個比較基準
const dayElapsed = ref(62)
const outputCompare = [
  { key: 'day', label: '較昨日同時', value: 32600 },
  { key: 'week', label: '較上週同日', value: 30400 },
  { key: 'plan', label: '較排程', value: 34100 },
]
const loadedAt = Date.now()
const minutesAgo = (n) => loadedAt - n * 60000
const paceCode = `<ChptKpiCard
  title="今日產量"
  :value="31250"
  :target="55000"
  :elapsed="0.62"             // 今天過了 62%：應到 34,100，照這個速度會到 50,403
  :comparisons="[
    { key: 'day', label: '較昨日同時', value: 32600 },
    { key: 'week', label: '較上週同日', value: 30400 },
  ]"
  v-model:comparison="basis"  // 點一個看當時的數字
  :trend="last7Days"
  trend-selectable            // 點趨勢線上的一天和現在比（v-model:trend-index）
  show-streak                 // 連續 2 天達標
  trend-unit="天"
  :updated-at="lastFetchedAt" // 3 分鐘前更新
  :stale-after="60"           // 超過 60 分鐘提醒
/>`

const weekly = ['W31', 'W32', 'W33', 'W34', 'W35', 'W36', 'W37', 'W38', 'W39', 'W40', 'W41', 'W42']
const sparkPicked = ref(null)
const sparkWeeks = [1.82, 1.65, 1.9, 1.48, 1.52, 1.21, 1.35, 1.08, 0.96, 1.12, 0.88, 0.92].map((rate, i) => ({ week: `W${i + 1}`, rate }))
const sparkDemos = [
  {
    label: '線 + 最高最低點（物件資料，滑過顯示週次）',
    props: {
      data: weekly.map((w, i) => ({ week: w, yield: kpis[0].trend[i] })),
      valueField: 'yield',
      labelField: 'week',
      showMinMax: true,
      title: '良率',
      valueFormat: (v) => `${v.toFixed(1)}%`,
    },
  },
  {
    label: '面積 + 目標線（目標 2.0%）',
    props: { data: kpis[2].trend, type: 'area', referenceValue: 2, title: '不良率', valueFormat: (v) => `${v}%` },
  },
  {
    label: '長條，中間缺一筆（null）',
    props: { data: [12, 18, 9, null, 22, 17, 25, 21], type: 'bar', title: '每日異常件數' },
  },
]

const yieldValue = ref(96.4)
const prodTarget = ref(2000)
const yieldBands = [
  { to: 95, status: 'critical', label: '未達標' },
  { to: 97, status: 'warning', label: '注意' },
  { to: 100, status: 'good', label: '達標' },
]
const oee = 72
const oeeBands = [
  { to: 60, status: 'critical', label: '偏低' },
  { to: 85, status: 'warning', label: '一般' },
  { to: 100, status: 'good', label: '世界級' },
]

const cardCode = `<!-- thresholds = [接近, 達標]：≥ 98.5 達標、≥ 97.5 接近、其餘未達標 -->
<ChptKpiCard
  title="良率"
  :value="98.6"
  :previous="98.2"
  delta-mode="absolute"
  delta-suffix=" pt"
  :precision="1"
  suffix="%"
  :target="98.5"
  :thresholds="[97.5, 98.5]"
  :trend="weeklyYield"
  trend-label="近 12 週"
  comparison-label="較上週"
  clickable
  @click="openDetail('yield')"
/>

<!-- 越低越好：不良率 1.4%（目標 ≤ 1.5%）是達標、綠色 -->
<ChptKpiCard title="不良率" :value="1.4" :previous="1.8" :target="1.5" :higher-is-better="false" suffix="%" />`

const gaugeCode = `<GaugeChart
  :value="96.4"
  :min="85" :max="100"
  :bands="[
    { to: 95, status: 'critical', label: '未達標' },
    { to: 97, status: 'warning', label: '注意' },
    { to: 100, status: 'good', label: '達標' },
  ]"
  :target="97"
  unit="%"
  title="今日良率"
/>

<!-- 可拖曳目標、顯示差距與前次 -->
<GaugeChart :value="1840" :max="2400" v-model:target="target" draggable-target :target-step="50" show-gap :previous="1720" />`

const sparkProps = [
  { name: 'data', type: '(number | null | object)[]', def: '—', desc: '數字陣列，或物件陣列（用 valueField / labelField 取值）；null 斷開線段' },
  { name: 'valueField / labelField', type: 'string', def: "'value' / 'label'", desc: '物件資料的數值與標籤欄位（標籤顯示在提示框，例如日期）' },
  { name: 'type', type: "'line' | 'area' | 'bar'", def: "'line'", desc: '線、面積（同色淡淡一層）、長條（從 0 長出來）' },
  { name: 'yDomain', type: '[min, max] | null', def: 'null', desc: '數值範圍；未指定時依資料（長條一定含 0）' },
  { name: 'color / accentColor', type: 'string | null', def: 'null / null', desc: '走勢的顏色（預設淡化色）與最新一點的顏色（預設類別色第 1 號）' },
  { name: 'showLastPoint / showMinMax', type: 'boolean', def: 'true / false', desc: '最新一點（或最後一根長條）用強調色；標出最高最低點' },
  { name: 'referenceValue', type: 'number | null', def: 'null', desc: '參考線（例如目標值）' },
  { name: 'valueFormat', type: '(v) => string', def: '千分位、最多 6 位小數', desc: '提示框與摘要的數值格式' },
  { name: 'title', type: 'string', def: "''", desc: '讀螢幕的摘要名稱（畫面上不顯示）；摘要會念出筆數、首尾、最高最低' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '滑鼠移動時，垂直線對到最近的一點並顯示數值、與前一點的差異' },
  { name: 'selected', type: 'number | null', def: 'null', desc: '選取的點（索引；v-model:selected）；有選取時滑過其他點顯示與它的差異' },
  { name: 'selectable', type: 'boolean', def: 'false', desc: '點擊（或 keyboard 時按 Enter）選取點；關閉時點擊只送出 point-click' },
  { name: 'keyboard', type: 'boolean', def: 'false', desc: '可用 Tab 聚焦，←→ 逐點、Home / End、Enter 選取、Esc 清除（KPI 卡片裡一排迷你圖時預設關閉，避免一堆停駐點）' },
  { name: 'higherIsBetter', type: 'boolean | null', def: 'null', desc: '差異的紅綠：true 增加為綠、false 增加為紅；null 不上色' },
  { name: 'width / height / autoResize', type: 'number / boolean', def: '120 / 32 / false', desc: 'autoResize 時跟著容器寬高（容器沒有固定高度時用 height）' },
  { name: 'margin / debounceDelay', type: '{ top, right, bottom, left } / number', def: '{ 6, 6, 6, 2 } / 150', desc: '預留給端點圓點的空間、autoResize 的重畫延遲（ms）' },
]

const sparkEvents = [
  { name: 'point-hover', type: 'SparklinePoint', desc: '{ index, value, label, datum }' },
  { name: 'point-click', type: 'SparklinePoint', desc: '點擊（或 keyboard 時按 Enter）某一點' },
  { name: 'update:selected', type: 'number | null', desc: '選取改變（v-model:selected）；資料往前推時選的點換了位置，會送出新的位置，推出去了送出 null' },
  { name: 'tooltip-show / tooltip-hide', type: 'SparklineTooltip / —', desc: '提示框顯示與隱藏' },
  { name: 'chart-ready / chart-resize', type: '{ width, height }', desc: '掛載完成、autoResize 尺寸改變' },
]

const sparkSlots = [{ name: 'tooltip', type: '{ tooltipData, tooltipVisible }', desc: '完全自訂提示框；tooltipData 含 valueText、delta / deltaPct（與前一點）、compare（與選取點）' }]
const sparkMethods = [
  { name: 'select(index)', type: '(index: number | null) => void', desc: '選取某一點（沒有值的點視為清除）' },
  { name: 'containerRef', type: 'Ref<HTMLDivElement>', desc: '外層容器' },
]

const gaugeProps = [
  { name: 'value', type: 'number | null', def: '—', desc: '數值；null 顯示「—」' },
  { name: 'min / max', type: 'number', def: '0 / 100', desc: '範圍；超出範圍的值畫在端點，但中央顯示實際數值' },
  { name: 'bands', type: 'GaugeBand[] | null', def: 'null', desc: '由小到大的區間 { to, color?, label?, status? }；status 為 good / warning / critical 時用狀態色與對應圖示' },
  { name: 'draggableTarget', type: 'boolean', def: 'false', desc: '目標刻度可拖曳，或 Tab 聚焦後用方向鍵（Shift ×10）、Home／End 調整；搭配 v-model:target' },
  { name: 'targetStep', type: 'number | null', def: 'null', desc: '調整目標的步距；不給時為範圍的 1%' },
  { name: 'previous', type: 'number | null', def: 'null', desc: '前一次的數值：弧外畫小三角，數值下方顯示「較前次 ±…」' },
  { name: 'showGap', type: 'boolean', def: 'false', desc: '目標文字後面加上數值與目標的差' },
  { name: 'target / targetLabel', type: 'number | null / string', def: "null / '目標'", desc: '目標刻度' },
  { name: 'sweep', type: 'number', def: '240', desc: '掃描角度（度，90～300）；180 是半圓' },
  { name: 'thickness', type: 'number', def: '14', desc: '弧的粗細（以 200 寬為基準）' },
  { name: 'title / unit', type: 'string', def: "'' / ''", desc: '數值下方的名稱（也是讀螢幕的名稱）、數值後的單位' },
  { name: 'valueFormat', type: '(v) => string', def: '千分位、最多 6 位小數', desc: '數值格式' },
  { name: 'showMinMax / showBands', type: 'boolean', def: 'true / true', desc: '兩端的最小最大值、外圈的區間細環' },
  { name: 'width / autoResize', type: 'number / boolean', def: '200 / false', desc: '寬度（高度依角度算）；autoResize 時寬度跟著容器' },
]

const kpiCardProps = [
  { name: 'title', type: 'string', def: '—', desc: '標題（必填）' },
  { name: 'value / precision / groupSeparator / prefix / suffix', type: 'number | string | null / number / boolean / string', def: "null / — / true / ''", desc: '數值與格式（同 ChptStatistic）' },
  { name: 'higherIsBetter', type: 'boolean', def: 'true', desc: '數值越高越好；不良率、停機時間設 false（變化與狀態的好壞都跟著反過來）' },
  { name: 'previous / deltaMode', type: "number | null / 'percent' | 'absolute'", def: "null / 'percent'", desc: '前期數值；自動算出相對變化（%）或差值。前期為 0 時不顯示百分比' },
  { name: 'delta / deltaSuffix / deltaPrecision', type: 'number | null / string / number', def: "— / 依 deltaMode / 1", desc: '直接指定變化量（優先於 previous）與其單位、小數位數' },
  { name: 'comparisonLabel', type: 'string', def: "''", desc: '比較基準（例如「較上週」）；有變化量時才顯示' },
  { name: 'target / showTargetLine / targetFormat', type: 'number | null / boolean / (v) => string', def: 'null / true / —', desc: '目標：顯示「目標 …」、畫在趨勢線上，並用來判定狀態' },
  { name: 'thresholds', type: '[接近, 達標] | null', def: 'null', desc: '狀態門檻；不給時只看 target（達到為達標，否則未達標）' },
  { name: 'status', type: "'good' | 'warning' | 'critical' | null", def: '—', desc: '直接指定狀態（優先於 target / thresholds）；null 不顯示' },
  { name: 'trend / trendType', type: "(number | object)[] / 'line' | 'area' | 'bar'", def: "[] / 'line'", desc: '趨勢資料與圖形；物件陣列用 trendValueField / trendLabelField 取值' },
  { name: 'trendValueField / trendLabelField / trendLabel / trendFormat', type: 'string / string / string / (v) => string', def: "'value' / 'label' / '' / —", desc: '趨勢的欄位、讀螢幕說明（例如「近 12 週」）與提示框格式' },
  { name: 'size', type: "'sm' | 'md'", def: "'md'", desc: '尺寸' },
  { name: 'loading', type: 'boolean', def: 'false', desc: '載入中（數值顯示骨架、隱藏趨勢與狀態）' },
  { name: 'elapsed / paceTolerance', type: 'number | null / number', def: 'null / 0.05', desc: '期間過了多少（0–1）：累計值改用「目標 × 已過的比例」判定，並推估期末。差 5% 以內為「略微落後」；有 thresholds 時改用門檻 × 已過的比例' },
  { name: 'comparisons / comparison', type: 'KpiComparison[] / string | null', def: '[] / null', desc: '同時和好幾個基準比：{ key, label, value }，取代 previous；點一個（v-model:comparison）寫出當時的數字，趨勢線的虛線也換成它' },
  { name: 'trendSelectable / trendIndex', type: 'boolean / number | null', def: 'false / null', desc: '點趨勢線上的一期（v-model:trendIndex），寫出那一期的數字和現在差多少；鍵盤 ← → 逐期、Enter 選取、Esc 取消' },
  { name: 'showStreak / trendUnit', type: 'boolean / string', def: "false / ''", desc: '最近連續幾期達標或未達標（2 期以上才寫）；一期叫什麼，例如「週」。還在進行中的最後一期不算' },
  { name: 'updatedAt / staleAfter', type: 'Date | number | string | null / number | null', def: 'null / null', desc: '資料更新時間（「3 分鐘前更新」）；超過幾分鐘提醒可能過時' },
  { name: 'clickable', type: 'boolean', def: 'false', desc: '整張卡片可點（送出 click）；鍵盤可操作。比較基準與趨勢線仍可單獨點' },
  { name: '@click', type: '(event: MouseEvent)', def: '—', desc: 'clickable 時點了卡片' },
  { name: '@update:comparison / @update:trendIndex', type: '(key: string | null) / (index: number | null)', def: '—', desc: '選取的比較基準、選取的那一期改變（v-model）；資料更新後那一期換了位置時送出新的位置，不在了送出 null' },
]
const kpiCardSlots = [
  { name: 'title', type: '—', desc: '自訂標題內容' },
  { name: 'actions', type: '—', desc: '右上角的小動作（可單獨點，不會觸發卡片的 click）' },
  { name: 'footer', type: '—', desc: '趨勢線與目標下方的補充內容' },
]
const kpiCardExpose = [
  { name: 'status', type: "Ref<'good' | 'warning' | 'critical' | null>", desc: '目前判定的狀態' },
  { name: 'delta', type: 'Ref<number | null>', desc: '實際顯示的變化量；有 comparisons 時為選取的那一個（沒選時第一個）' },
  { name: 'pace', type: 'Ref<KpiPace | null>', desc: '期間進度：{ expected, projected, status, settled }' },
  { name: 'streak', type: 'Ref<KpiStreak | null>', desc: '連續幾期：{ hit, count }' },
]

const gaugeEvents = [
  { name: 'chart-ready', type: '{ width, height }', desc: '掛載完成' },
  { name: 'update:target', type: 'number', desc: '拖曳目標刻度放開，或方向鍵、Home／End 調整時送出（已對齊步距）' },
]
const gaugeMethods = [
  { name: 'target()', type: '() => number | null', desc: '目前的目標（拖曳中為即時值）' },
  { name: 'setTarget(v)', type: '(v: number) => void', desc: '用程式調整目標（對齊步距並送出 update:target）' },
]

// ---- BulletChart ----
const pickedLine = ref('')
const followLines = ref([])
const lineOee = [
  { key: 'smt1', label: 'SMT-1', value: 91.2, target: 85, previous: 88.4, unit: '%' },
  { key: 'smt2', label: 'SMT-2', value: 83.5, target: 85, previous: 86.1, unit: '%' },
  { key: 'smt3', label: 'SMT-3', sublabel: '換線中', value: 52.8, target: 85, previous: 79.0, unit: '%' },
  { key: 'dip', label: 'DIP', value: 87.9, target: 85, previous: 84.2, unit: '%' },
  { key: 'assy', label: '組裝', value: 94.6, target: 90, previous: 93.8, unit: '%' },
]
const bulletCode = `<BulletChart :items="lines" :bands="bands" :max="100" title="各線 OEE（今日）" @item-click="open" />
<BulletChart v-model:selected-keys="follow" :items="lines" :bands="bands" :max="100"
  sort="ratio-asc" selectable="multiple" />   // 最差的排最上面，點列選取

const bands = [
  { to: 60, label: '未達標', status: 'critical' },
  { to: 85, label: '注意', status: 'warning' },
  { to: 100, label: '達標', status: 'good' },
]
const lines = [
  { label: 'SMT-1', value: 91.2, target: 85, previous: 88.4, unit: '%' },
  { label: 'SMT-3', sublabel: '換線中', value: 52.8, target: 85, unit: '%' },
]`
const bulletProps = [
  { name: 'items', type: 'BulletItem[]', def: '—', desc: '一列一個指標（見下表）' },
  { name: 'bands', type: 'GaugeBand[] | null', def: 'null', desc: '所有列共用的區間（各列的 bands 優先）；格式同 GaugeChart' },
  { name: 'max', type: 'number | null', def: 'null', desc: '所有列共用的上限（各列的 max 優先）；不給時依數值、目標與區間自動取整' },
  { name: 'width / autoResize', type: 'number / boolean', def: '480 / false', desc: '寬度；autoResize 時跟著容器' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'labelWidth / barHeight / rowGap', type: 'number', def: '112 / 22 / 12', desc: '左側名稱欄寬、長條高度、列距（px）；沒給 barHeight 時在 ChptChartFrame 裡有剩就加高（最多兩倍）' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '滑過或聚焦一列時顯示提示框（tooltip 插槽不受影響）；整張圖只有一個 Tab 停點，↑ ↓ / Home / End 逐列' },
  { name: 'selectable', type: "'none' | 'single' | 'multiple'", def: "'none'", desc: '點列選取：選取的列加框、其他變淡；列會變成按鈕' },
  { name: 'selectedKeys', type: 'string[]', def: '[]', desc: '選取的列（key，沒給 key 時是位置），可 v-model:selected-keys' },
  { name: 'sort', type: "'none' | 'ratio-asc' | 'ratio-desc'", def: "'none'", desc: '依達成率（實際 / 目標）排序；沒有目標的排最後' },
]
const bulletItemRows = [
  { name: 'label / sublabel', type: 'string', def: '—', desc: '名稱；第二行小字' },
  { name: 'value', type: 'number | null', def: '—', desc: '實際值' },
  { name: 'target / previous', type: 'number | null', def: '—', desc: '目標（直線）；前期值（淡色細線）' },
  { name: 'min / max', type: 'number', def: '0 / 自動', desc: '軌道範圍' },
  { name: 'bands / unit / key', type: 'GaugeBand[] / string / string | number', def: '—', desc: '這一列的區間；單位；鍵' },
]
const bulletEvents = [
  { name: 'item-click', params: '(item: BulletItem)', desc: '點擊一列（有綁才會變成按鈕）' },
  { name: 'item-hover', params: '(item: BulletItem | null)', desc: '滑過或聚焦的列；離開時為 null' },
  { name: 'update:selectedKeys', params: '(keys: string[])', desc: '選取改變（v-model）；沒給 key 時記的是位置，資料更新後換了位置時送出新的位置，不在了的從清單拿掉' },
]
const bulletSlots = [{ name: 'tooltip', params: '{ tooltipData: BulletTooltip | null, tooltipVisible: boolean }', desc: '自訂提示：{ item, ofTarget, delta, band }' }]

// ---- YieldFunnel ----
const pcbaSteps = [
  { label: '投入', count: 1200 },
  { label: 'SMT', count: 1184 },
  { label: 'AOI', count: 1151 },
  { label: 'ICT', count: 1142 },
  { label: 'FCT', count: 1097 },
  { label: '包裝', count: 1095 },
]
const funnelCode = `<YieldFunnel :steps="steps" unit="pcs" title="PCBA 工單 WO-2611-0042" @step-click="openDefects" />

// 依製程順序；第一站的 count 是投入數，之後是通過該站的數量
const steps = [
  { label: '投入', count: 1200 },
  { label: 'SMT', count: 1184 },
  { label: 'AOI', count: 1151 },
  { label: 'FCT', count: 1097 },
]`
const funnelProps = [
  { name: 'steps', type: 'FunnelStep[]', def: '—', desc: '{ label, count, key? }；依製程順序，第一站是投入數' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題；數量單位' },
  { name: 'align', type: "'left' | 'center'", def: "'left'", desc: '長條靠左（好比較長度）或置中（漏斗外觀）' },
  { name: 'highlightWorst', type: 'boolean', def: 'true', desc: '標出損失最多的站（同數量時取良率較低的）' },
  { name: 'color', type: 'string', def: '主色', desc: '長條顏色' },
  { name: 'width / autoResize', type: 'number / boolean', def: '520 / false', desc: '寬度；autoResize 時跟著容器' },
  { name: 'labelWidth / barHeight', type: 'number', def: '96 / 24', desc: '名稱欄寬、長條高度（px）；沒給 barHeight 時在 ChptChartFrame 裡有剩就加高（最多兩倍）' },
  { name: 'percentDigits', type: 'number', def: '1', desc: '百分比小數位數' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數量格式' },
  { name: 'emptyText', type: 'string', def: '語系（繁中「沒有資料」）', desc: '沒有資料時的文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '滑過或聚焦一站時顯示提示框（tooltip 插槽不受影響）' },
  { name: 'selectable', type: "'none' | 'single' | 'multiple'", def: "'none'", desc: '點站選取；下方顯示選取的站都改善到 100% 後的直通率' },
  { name: 'selectedKeys', type: 'string[]', def: '[]', desc: '選取的站（step.key，沒給時是位置；v-model:selected-keys）' },
]
const funnelEvents = [
  { name: 'step-click', params: '(step: FunnelStep, row: FunnelRow)', desc: '點擊一站（有綁或可選取時變成按鈕）；row 帶 stepYield、cumulative、loss、lossShare' },
  { name: 'step-hover', params: '(step: FunnelStep | null, row: FunnelRow | null)', desc: '滑過或鍵盤移到的站；離開時為 null' },
  { name: 'update:selectedKeys', params: '(keys: string[])', desc: '選取改變（v-model）；沒給 key 時記的是位置，資料更新後換了位置時送出新的位置，不在了的從清單拿掉' },
]
const funnelSlots = [{ name: 'tooltip', params: '{ tooltipData: YieldFunnelTooltip | null, tooltipVisible: boolean }', desc: '自訂提示：{ step, row, index, rtyIfFixed }' }]
const funnelPicked = ref([])
const funnelHover = ref('')
const funnelSelectCode = `<YieldFunnel
  v-model:selected-keys="picked"     // 選取的站
  :steps="steps"
  selectable="multiple"              // 'none' | 'single' | 'multiple'
  @step-hover="(step, row) => …"
/>
// 另有 funnelWhatIf(computeFunnel(steps), [2, 4]) 可直接算試算結果`
// ---- OeeChart ----
const oeeSelected = ref('smt2')
const oeeImprovements = ref({ setup: 0.5 })
const oeeItems = [
  { id: 'smt1', name: 'SMT-1', plannedTime: 480, losses: { breakdown: 12, setup: 35, minorStops: 18, reducedSpeed: 14, startupRejects: 2, productionRejects: 4 } },
  { id: 'smt2', name: 'SMT-2', plannedTime: 480, losses: { breakdown: 46, setup: 52, minorStops: 22, reducedSpeed: 25, startupRejects: 5, productionRejects: 9 } },
  { id: 'smt3', name: 'SMT-3', plannedTime: 480, losses: { breakdown: 5, setup: 20, minorStops: 8, reducedSpeed: 6, startupRejects: 0.5, productionRejects: 1 } },
  // 用生產數量換算：理想週期 24 秒、生產 1000 片、良品 985 片
  { id: 'smt4', name: 'SMT-4（數量換算）', ...oeeFromCounts({ plannedTime: 480, breakdown: 30, setup: 25, minorStops: 15, idealCycleTime: 24, totalCount: 1000, goodCount: 985, startupRejects: 5 }) },
]
const oeeCode = `<OeeChart v-model:selected="selected" v-model:improvements="improvements" :items="items" title="SMT 線 OEE" auto-resize />

// 改善模擬：{ setup: 0.5 } = 換線調整減少 50%
const improvements = ref({ setup: 0.5 })

const items = [
  { id: 'smt1', name: 'SMT-1', plannedTime: 480,   // 分鐘（已扣休息、計畫保養）
    losses: { breakdown: 12, setup: 35, minorStops: 18, reducedSpeed: 14, startupRejects: 2, productionRejects: 4 } },
  // 現場只有停機時間與數量：換算成六大損失
  { id: 'smt4', name: 'SMT-4', ...oeeFromCounts({
      plannedTime: 480, breakdown: 30, setup: 25, minorStops: 15,
      idealCycleTime: 24, totalCount: 1000, goodCount: 985, startupRejects: 5 }) },
]

// 只要數字：computeOee(item) → { oee, availability, performance, quality, losses, steps, biggestLoss }`
const oeeProps = [
  { name: 'items', type: 'OeeInput[]', def: '—', desc: '設備 / 產線 / 班別；多筆時下方並排比較' },
  { name: 'selected', type: 'string | null', def: '第一筆', desc: '顯示哪一筆（v-model:selected）' },
  { name: 'unit', type: 'string', def: '「分」', desc: '時間單位的顯示文字' },
  { name: 'benchmark', type: '{ oee?, availability?, performance?, quality? } | false', def: '世界級水準', desc: '目標值（0～1）；false 不比較' },
  { name: 'width / height', type: 'number', def: '760 / 300', desc: '寬度 / 瀑布圖高度' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器寬度調整' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'valueFormat', type: '(v: number) => string', def: 'null', desc: '時間的數字格式' },
  { name: 'emptyText', type: 'string', def: '「沒有資料」', desc: '沒有資料時的文字' },
  { name: 'improvements', type: 'Partial<Record<OeeLossKey, number>>', def: '{}', desc: '改善模擬：各項損失減少的比例 0～1（v-model:improvements）；切換設備時沿用' },
  { name: 'simulatable', type: 'boolean', def: 'true', desc: '點損失長條或用鍵盤（Enter／空白鍵）打開改善模擬面板' },
]
const oeeDataRows = [
  { name: 'OeeInput', type: '{ id, name, plannedTime, losses }', def: '—', desc: 'losses：{ breakdown, setup, minorStops, reducedSpeed, startupRejects, productionRejects }（與 plannedTime 同單位）' },
  { name: 'simulateOeeImprovement(input, improvements)', type: '(OeeInput, OeeImprovements) => OeeSimulation', def: '—', desc: '回傳 { base, simulated, deltaOee, recovered }：改善前後的結果、OEE 增加的比例與多出的有效時間' },
  { name: 'oeeFromCounts(c)', type: '{ plannedTime, breakdown?, setup?, minorStops?, idealCycleTime, totalCount, goodCount, startupRejects? }', def: '—', desc: 'idealCycleTime 秒 / 件；回傳 { plannedTime, losses }（分鐘）' },
]
const oeeEvents = [
  { name: 'update:selected', params: '(id: string)', desc: '在比較清單點選設備' },
  { name: 'select', params: '(item: OeeInput)', desc: '同上，帶完整資料' },
  { name: 'update:improvements', params: '(improvements: OeeImprovements)', desc: '改善模擬變更（v-model:improvements）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const oeeMethods = [
  { name: 'result()', type: '() => OeeResult | null', desc: '目前設備的計算結果' },
  { name: 'simulate(key, fraction)', type: '(OeeLossKey, number) => void', desc: '設定某項損失減少的比例（0 = 不改善）' },
  { name: 'clearImprovements()', type: '() => void', desc: '清除所有改善模擬' },
  { name: 'simulation()', type: '() => OeeSimulation | null', desc: '目前設備的模擬結果' },
]
</script>
