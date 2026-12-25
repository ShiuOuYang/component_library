<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">RadialBarChart 環形長條圖</h1>
        <p class="text-lg text-content-secondary">
          每個項目一圈，圈的長度代表數值，適合少量（3～8 項）有目標值的指標：各線產量達成、各部門訓練完成率、各廠能耗預算使用率。
          有目標值時畫出目標刻度，並依達成率上色（達標綠、接近黃、落後紅）。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="attain" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">各線本日產量達成</h2>
        <p class="text-sm text-content-secondary mb-4">
          每筆資料給 <code>target</code>，圈上會畫目標刻度；達成率 ≥ 100% 綠色、介於 <code>warn-ratio</code>（預設 0.9）與 100% 黃色、更低紅色。
          中間顯示達標數量，滑過或選取某圈時改顯示那一圈的數值。<strong>點圈或它的名稱選取</strong>（<code>v-model:selected</code>），
          Tab 進圖後 ↑ ↓ 逐圈、Enter 選取，Esc 先關閉提示、再清除選取。
        </p>
        <div class="grid gap-4 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <RadialBarChart
              ref="chartRef"
              v-model:selected="picked"
              :data="lines"
              title="本日產量達成"
              unit="pcs"
              :sort="sorted ? 'desc' : 'none'"
              :auto-resize="true"
            />
          </div>
          <div class="text-sm text-content-secondary space-y-2">
            <p>已選：<strong class="text-content-primary">{{ picked || '（無）' }}</strong></p>
            <div class="flex flex-wrap gap-2">
              <ChptButton size="sm" is-outline @click="sorted = !sorted">{{ sorted ? '依原順序' : '依數值排序' }}</ChptButton>
              <ChptButton size="sm" is-outline @click="chartRef?.replay()">重播動畫</ChptButton>
              <ChptButton size="sm" is-outline :disabled="!picked" @click="picked = null">清除</ChptButton>
            </div>
          </div>
        </div>
        <ChptCodeBlock class="mt-4" :code="aCode" />
      </section>

      <section id="pace" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">班中看進度：現在該做到哪裡</h2>
          <p class="text-sm text-content-secondary mb-4">
            班還沒結束時拿產量跟全班目標比，每條線都是紅的，看不出誰真的落後。給 <code>pace</code>（這一班過了幾成）後，
            圈上多一條虛線刻度代表<strong>此刻應有</strong>的數量，顏色改成有沒有跟上進度。
            <code>filterable</code> 加上狀態篩選，<code>detail</code> 在下方列出選取那一圈的差距與預估。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-3">
            <ChptSegmented v-model="pace" :options="paceOptions" aria-label="時間進度" size="xs" />
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <RadialBarChart
              v-model:selected="pacePicked"
              v-model:status-filter="paceStatus"
              :data="midShift"
              :pace="pace"
              title="早班產量"
              unit="pcs"
              detail
              filterable
              :auto-resize="true"
            />
          </div>
          <ChptCodeBlock class="mt-4" :code="pCode" />
        </DocLazy>
      </section>

      <section id="training" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">各部門訓練完成率（滿圈、依項目上色）</h2>
          <p class="text-sm text-content-secondary mb-4">
            百分比指標設 <code>:max="100"</code>；<code>:sweep="360"</code> 畫成整圈，<code>color-mode="category"</code> 每圈不同顏色（沒有目標值時也是）。
            整圈或起點不在正上方時，項目名稱改放在下方圖例。
          </p>
          <div class="grid gap-4 grid-cols-1 md:grid-cols-2">
            <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
              <RadialBarChart
                :data="training"
                title="訓練完成率"
                unit="%"
                :max="100"
                :sweep="360"
                color-mode="category"
                :inner-ratio="0.45"
                :auto-resize="true"
                @item-click="(it) => (log = `${it.name}：${it.value}%`)"
              />
            </div>
            <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
              <RadialBarChart
                :data="training"
                title="訓練完成率（半圓）"
                unit="%"
                :max="100"
                :start-angle="-90"
                :sweep="180"
                color-mode="category"
                :auto-resize="true"
              />
            </div>
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ log || '（點一圈）' }}</p>
          <ChptCodeBlock class="mt-4" :code="tCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="RadialBarChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="RadialBarChart" title="Events" :rows="events" />
          <ApiTable of="RadialBarChart" title="Slots" :rows="slots" />
          <ApiTable of="RadialBarChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>項目少、想要醒目的儀表板視覺時。外圈比內圈長，同樣的數值看起來會比較大，
            需要精準比較請用 HorizontalBarChart 或 BulletChart；只有一個指標請用 GaugeChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, ChptSegmented, RadialBarChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const lines = [
  { name: 'SMT-1', value: 4820, target: 4600 },
  { name: 'SMT-2', value: 4310, target: 4600 },
  { name: 'DIP-1', value: 2650, target: 3200 },
  { name: '組裝-1', value: 1980, target: 2000 },
  { name: '包裝', value: 5120, target: 5000 },
]
const picked = ref(null)
const sorted = ref(false)
const chartRef = ref(null)
const aCode = `<RadialBarChart
  ref="chartRef"
  v-model:selected="picked"   // 點圈選取
  :data="[{ name: 'SMT-1', value: 4820, target: 4600 }, …]"
  unit="pcs"
  :warn-ratio="0.9"           // 達成率 < 90% 紅色
  sort="desc"                 // 由外到內大到小
/>
chartRef.value.replay()       // 重播動畫`

const midShift = [
  { name: 'SMT-1', value: 2890, target: 4600 },
  { name: 'SMT-2', value: 2610, target: 4600 },
  { name: 'DIP-1', value: 1480, target: 3200 },
  { name: '組裝-1', value: 1230, target: 2000 },
  { name: '包裝', value: 2750, target: 5000 },
]
const pace = ref(0.6)
const paceOptions = [
  { label: '過了 60%', value: 0.6 },
  { label: '過了 75%', value: 0.75 },
  { label: '不看進度', value: 0 },
]
const pacePicked = ref('DIP-1')
const paceStatus = ref(null)
const pCode = `<RadialBarChart
  :data="lines"
  :pace="0.6"                          // 這一班過了 60%；0 或 null 照全班目標判定
  detail                               // 選取後列出差距與預估
  filterable v-model:status-filter="status"   // 'good' | 'warning' | 'critical' | null
  v-model:selected="picked" unit="pcs"
/>`

const training = [
  { name: '製造部', value: 92 },
  { name: '品保部', value: 100 },
  { name: '工程部', value: 78 },
  { name: '倉儲', value: 64 },
]
const log = ref('')
const tCode = `<RadialBarChart :data="training" unit="%" :max="100"
  :sweep="360" color-mode="category" :inner-ratio="0.45" />
<RadialBarChart :data="training" unit="%" :max="100"
  :start-angle="-90" :sweep="180" color-mode="category" />`

const props = [
  { name: 'data', type: 'RadialBarDatum[]', def: '—', desc: '{ name, value, target?, color? }；第一筆在最外圈；負值當 0' },
  { name: 'max', type: 'number | null', def: 'null', desc: '滿圈代表的數值；不給時取數值與目標的最大值。都沒有目標值時，中央在指定 max 時顯示平均、否則顯示合計' },
  { name: 'startAngle / sweep', type: 'number', def: '0 / 270', desc: '起點角度（0 是正上方，順時針）／圈的總角度（最大 360）' },
  { name: 'innerRatio', type: 'number', def: '0.35', desc: '最內圈半徑占外半徑的比例，中間留給摘要文字' },
  { name: 'ringGap', type: 'number', def: '4', desc: '圈與圈之間的距離（px）' },
  { name: 'sort', type: "'none' | 'desc'", def: "'none'", desc: 'desc 時由外到內依數值大到小' },
  { name: 'warnRatio', type: 'number', def: '0.9', desc: '達成率低於這個值算落後（紅），介於它與 1 之間算接近（黃）' },
  { name: 'colorMode', type: "'status' | 'category'", def: "'status'", desc: 'status 依達成狀態上色（沒有目標值的項目用主色）；category 每項不同顏色' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的項目名稱（v-model:selected）；沒有綁定時由元件自己記住' },
  { name: 'detail', type: 'boolean', def: 'false', desc: '在圖下方列出選取項目與目標的差距；有 pace 時加上此刻應有的數值與結束時的預估' },
  { name: 'pace', type: 'number | null', def: 'null', desc: '時間進度（0～1）；給了就用「目標 × 進度」判定狀態並畫虛線刻度。null 或 0 時照目標判定，大於 1 當作 1' },
  { name: 'filterable', type: 'boolean', def: 'false', desc: '顯示狀態篩選按鈕（只列出有項目的狀態）；篩選時方向鍵只走符合的圈' },
  { name: 'statusFilter', type: "'good' | 'warning' | 'critical' | null", def: 'null', desc: '篩選的狀態（v-model:status-filter）；沒有任何項目是這個狀態時不套用' },
  { name: 'size / width', type: 'number', def: '320 / 360', desc: '圖的最大直徑／容器寬度' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'duration', type: 'number', def: '600', desc: '長出來的動畫毫秒；0 或系統設定減少動態時不播' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／數值單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'RadialBarDatum', type: '{ name, value, target?, color? }', def: '—', desc: 'color 指定這一圈的顏色，優先於 colorMode' },
  { name: 'RadialBarItem', type: '{ index, name, value, target, ratio, status, color?, expected?, forecast? }', def: '—', desc: 'ratio 為 value / target（沒有目標時 null）；status 為 good / warning / critical / none；expected（此刻應有）與 forecast（結束時預估）只有給了 pace 且有目標時才有' },
]
const events = [
  { name: 'item-click', params: '(item: RadialBarItem)', desc: '點圈或鍵盤 Enter（同時切換選取）' },
  { name: 'item-hover', params: '(item: RadialBarItem | null)', desc: '滑過或鍵盤移到的項目；離開時為 null' },
  { name: 'update:selected', params: '(name: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:statusFilter', params: "(status: 'good' | 'warning' | 'critical' | null)", desc: '篩選改變（v-model）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: RadialBarItem | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'items()', type: '() => RadialBarItem[]', desc: '整理後的項目（含達成率與狀態）' },
  { name: 'replay()', type: '() => void', desc: '重新播放長出來的動畫' },
  { name: 'setSelected(name)', type: '(name: string | null) => void', desc: '選取某一項；null 清除' },
  { name: 'setStatusFilter(status)', type: '(status) => void', desc: '依狀態篩選；null 取消' },
]
const fns = [
  { name: 'radialItems(data, options?)', type: '→ RadialBarItem[]', def: '—', desc: '計算達成率與狀態（options：warnRatio、sort、pace）' },
  { name: 'radialPace(pace)', type: '→ number | null', def: '—', desc: '時間進度整理成 0～1；沒給、不是數字或小於等於 0 時為 null' },
  { name: 'radialStatus(value, target, warnRatio?)', type: '→ RadialBarStatus', def: '—', desc: '依達成率判斷狀態' },
  { name: 'ringLayout(count, radius, innerRatio?, gap?)', type: '→ RingGeometry[]', def: '—', desc: '每一圈的內外半徑，第 0 圈在最外' },
  { name: 'radialMax(items, max?) / valueAngle(value, max, start, sweep)', type: '→ number', def: '—', desc: '滿圈數值／數值對應的角度' },
  { name: 'radialSummary(items)', type: '→ { withTarget, met, meanRatio }', def: '—', desc: '有目標的項目數、達標數、平均達成率' },
]
</script>
