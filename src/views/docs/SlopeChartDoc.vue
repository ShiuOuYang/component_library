<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">SlopeChart 斜率圖</h1>
        <p class="text-lg text-content-secondary">
          比較兩個時間點：上月與本月各線良率、改善前後各站工時、去年與今年各廠能耗。
          每個項目連成一條線，往上、往下一眼就看得出來，排名怎麼換也看得到。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="yield" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">各線良率：上月 → 本月</h2>
        <p class="text-sm text-content-secondary mb-4">
          良率越高越好（<code>higher-is-better</code> 預設 true）：上升是綠色「改善」、下降是紅色「惡化」，
          變化在 <code>flat-threshold</code>（這裡 0.1 個百分點）以內算持平。標籤擠在一起時會自動推開並畫引線。
          上方圖例可隱藏某一類（<code>v-model:hidden-directions</code>）；<strong>點線選取</strong>（可複選，<code>v-model:selected</code>），選兩條以上會顯示它們的前後平均。
          <code>show-movers</code> 在圖下方列出改善與惡化最多的線，點一筆就選取。Tab 進圖後 ↑ ↓ 逐項、Enter 選取，Esc 先關閉 tooltip 再清除選取。
        </p>
        <div class="mb-3 flex flex-wrap gap-2">
          <ChptButton size="sm" is-outline @click="picked = worst">選出惡化的線</ChptButton>
          <ChptButton size="sm" is-outline :disabled="!picked.length" @click="picked = []">清除</ChptButton>
        </div>
        <div class="grid gap-4 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <SlopeChart
              v-model:selected="picked"
              v-model:hidden-directions="hiddenDirs"
              show-movers
              :data="yieldData"
              title="各線良率"
              from-label="11 月"
              to-label="12 月"
              unit="%"
              :flat-threshold="0.1"
              delta-label="abs"
              :value-format="(v) => v.toFixed(1)"
              :auto-resize="true"
            />
          </div>
          <div class="text-sm text-content-secondary space-y-2">
            <p>隱藏的方向：<code>{{ JSON.stringify(hiddenDirs) }}</code></p>
            <p>已選：<strong class="text-content-primary">{{ picked.length ? picked.join('、') : '（無）' }}</strong></p>
          </div>
        </div>
        <ChptCodeBlock class="mt-4" :code="yCode" />
      </section>

      <section id="kaizen" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">改善前後的工時（越低越好）</h2>
          <p class="text-sm text-content-secondary mb-4">
            工時、不良率這類「越低越好」的指標設 <code>:higher-is-better="false"</code>，下降才是綠色。
            右側標籤附上變化比例（<code>delta-label="pct"</code>）。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <SlopeChart
              :data="cycleData"
              title="各站 Cycle Time"
              from-label="改善前"
              to-label="改善後"
              unit="秒"
              :higher-is-better="false"
              delta-label="pct"
              :auto-resize="true"
              @item-click="(it) => (log = `${it.name}：${it.from} → ${it.to} 秒`)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ log || '（點一條線）' }}</p>
          <ChptCodeBlock class="mt-4" :code="kCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="SlopeChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="SlopeChart" title="Events" :rows="events" />
          <ApiTable of="SlopeChart" title="Slots" :rows="slots" />
          <ApiTable of="SlopeChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>只有兩個時間點、要看每個項目的方向與排名變化時。
            三個以上的時間點請用 BumpChart（排名）或折線圖；只看差距大小、不在意起點請用 DumbbellChart 或 DivergingBarChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { computed, ref } from 'vue'
import { ChptButton, ChptCodeBlock, SlopeChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const yieldData = [
  { name: 'SMT-1', from: 98.2, to: 98.9 },
  { name: 'SMT-2', from: 97.6, to: 96.8 },
  { name: 'SMT-3', from: 99.1, to: 99.15 },
  { name: 'SMT-4', from: 96.4, to: 97.9 },
  { name: 'DIP-1', from: 95.8, to: 95.1 },
  { name: 'DIP-2', from: 96.9, to: 97.2 },
  { name: '組裝-1', from: 98.8, to: 98.4 },
  { name: '組裝-2', from: 97.3, to: 98.6 },
  { name: '測試-1', from: 99.4, to: 99.5 },
]
const worst = computed(() => yieldData.filter((d) => d.to - d.from < -0.1).map((d) => d.name))
const picked = ref([])
const hiddenDirs = ref([])
const yCode = `<SlopeChart
  v-model:selected="picked"         // 點線選取，可複選；選兩條以上顯示前後平均
  v-model:hidden-directions="hidden" // 圖例隱藏的方向，例如 ['flat']
  show-movers                       // 圖下方列出改善／惡化最多的線
  :data="[{ name: 'SMT-1', from: 98.2, to: 98.9 }, …]"
  from-label="11 月" to-label="12 月" unit="%"
  :flat-threshold="0.1"             // 變化 ≤ 0.1 算持平
  delta-label="abs"                 // 右側標籤附上變化量
/>`

const cycleData = [
  { name: '上料', from: 42, to: 35 },
  { name: '鎖附', from: 58, to: 41 },
  { name: '點膠', from: 36, to: 37 },
  { name: '視覺檢查', from: 22, to: 14 },
  { name: '功能測試', from: 75, to: 63 },
  { name: '包裝', from: 31, to: 31 },
]
const log = ref('')
const kCode = `<SlopeChart :data="cycle" from-label="改善前" to-label="改善後" unit="秒"
  :higher-is-better="false"   // 越低越好：下降是改善
  delta-label="pct" @item-click="(it) => …" />`

const props = [
  { name: 'data', type: 'SlopeDatum[]', def: '—', desc: '{ name, from, to, color? }；from 或 to 不是數字的項目略過' },
  { name: 'fromLabel / toLabel', type: 'string', def: "'' / ''", desc: '左右兩欄的名稱；不給時用「前期」「本期」' },
  { name: 'higherIsBetter', type: 'boolean | null', def: 'true', desc: 'true 上升是改善、false 下降是改善、null 不分好壞（依項目顏色）' },
  { name: 'flatThreshold', type: 'number', def: '0', desc: '變化量絕對值小於等於這個值算持平（灰色）' },
  { name: 'deltaLabel', type: "'pct' | 'abs' | 'none'", def: "'none'", desc: '右側標籤後面附上變化比例或變化量；寬度小於 480px 時不附（左側也只放值），tooltip 裡都有' },
  { name: 'domain', type: '[number, number] | null', def: 'null', desc: '數值範圍；不給時依資料' },
  { name: 'labelGap', type: 'number', def: '16', desc: '標籤之間最小的垂直距離（px）；高度自動時也依此決定' },
  { name: 'selected', type: 'string[]', def: '[]', desc: '選取的項目名稱（v-model:selected）；選兩項以上時顯示前後平均；沒綁時自己記著。寫 :selected="[]" 則只送事件、圖上不標' },
  { name: 'hiddenDirections', type: "('up' | 'down' | 'flat')[]", def: '[]', desc: '圖例隱藏的變化方向（v-model:hiddenDirections）' },
  { name: 'showMovers', type: 'boolean', def: 'false', desc: '圖下方列出改善／惡化（不分好壞時為上升／下降）最多的項目，點一筆選取' },
  { name: 'moverCount', type: 'number', def: '3', desc: '每一組列出幾項' },
  { name: 'width / height', type: 'number', def: '560 / 0', desc: '寬高；高度 0 時依項目數自動' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／數值單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'SlopeDatum', type: '{ name, from, to, color? }', def: '—', desc: 'color 只在 higherIsBetter 為 null 時使用' },
  { name: 'SlopeItem', type: '{ index, name, from, to, delta, pct, direction, tone }', def: '—', desc: "direction 為 up / down / flat；tone 為 better / worse / neutral；from 為 0 時 pct 為 null" },
]
const events = [
  { name: 'item-click', params: '(item: SlopeItem)', desc: '點線或鍵盤 Enter（同時切換選取）' },
  { name: 'item-hover', params: '(item: SlopeItem | null)', desc: '滑過或鍵盤移到的項目；離開時為 null' },
  { name: 'update:selected', params: '(names: string[])', desc: '選取改變（v-model）' },
  { name: 'update:hiddenDirections', params: "(directions: ('up' | 'down' | 'flat')[])", desc: '點圖例隱藏或顯示一類' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: SlopeItem | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'items()', type: '() => SlopeItem[]', desc: '整理後的項目（含變化量、方向、好壞）' },
  { name: 'summary()', type: '() => SlopeSummary', desc: '{ up, down, flat, better, worse, maxUp, maxDown }' },
  { name: 'movers()', type: '() => { gains, losses }', desc: '改善／惡化最多的項目（依目前顯示的方向）' },
  { name: 'selectionStats()', type: '() => SlopeSelectionStats | null', desc: '選取項目的前後平均：{ count, fromMean, toMean, delta, pct }' },
]
const fns = [
  { name: 'slopeItems(data, options?)', type: '→ SlopeItem[]', def: '—', desc: '計算變化量、比例、方向與好壞（options：higherIsBetter、flatThreshold）' },
  { name: 'spreadLabels(targets, gap, lo, hi)', type: '→ number[]', def: '—', desc: '標籤避讓：重疊的合成一群、以原位置平均為中心排開，並夾在範圍內' },
  { name: 'slopeMovers(items, n?)', type: '→ { gains, losses }', def: '—', desc: '改善（或上升）與惡化（或下降）最多的項目，依變化量絕對值排序' },
  { name: 'slopeSelectionStats(items, names)', type: '→ SlopeSelectionStats | null', def: '—', desc: '選取項目的前後平均與變化' },
  { name: 'slopeDomain(items) / slopeSummary(items)', type: '→ [min, max] / SlopeSummary', def: '—', desc: '數值範圍／各方向數量與變化最大的項目' },
]
</script>
