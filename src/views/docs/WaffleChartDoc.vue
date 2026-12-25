<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">WaffleChart 格子圖</h1>
        <p class="text-lg text-content-secondary">
          一張 10 × 10 的格子 = 100%，每一類佔幾格就塗幾格。比圓餅圖容易數、小比例也看得清楚（100 件裡 3 件報廢就是 3 格）；
          給 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">total</code> 時代表目標，沒塗滿的格子就是還沒達成的部分。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="quality" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">良品與不良</h2>
        <p class="text-sm text-content-secondary mb-4">
          今天 1,240 件的判定結果。格數用最大餘數法分配，加起來剛好 100 格；「報廢」不到 1% 也至少給 1 格，圖例仍是真實比例。
          滑過圖例或用 Tab 移到圖例時，格子裡只亮那一類；滑過格子看 tooltip（含排名）；點圖例或格子會觸發 <code>item-click</code>，並切換選取（<code>v-model:selected</code>，可複選），
          選取後圖例下方列出合計與比例。鍵盤：先 Tab 到格子區，←→↑↓ 逐格移動、Home／End 跳到頭尾、Enter 選取那一類、Esc 先收 tooltip 再清除選取。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSegmented v-model="qDir" :options="dirOptions" aria-label="填格順序" size="xs" />
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <WaffleChart
            :data="quality"
            title="今日判定結果（1,240 件）"
            unit="件"
            :direction="qDir"
            v-model:selected="qSel"
            :auto-resize="true"
            @item-click="(it) => (qLog = `${it.label}：${it.value} 件，佔 ${(it.share * 100).toFixed(1)}%`)"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ qLog || '（點一類）' }}</p>
          <p class="mt-1 text-xs text-content-secondary">已選：{{ qSel.length ? qSel.join('、') : '（無）' }}</p>
        </div>
        <ChptCodeBlock class="mt-4" :code="qCode" />
      </section>

      <section id="progress" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">產量達成率</h2>
          <p class="text-sm text-content-secondary mb-4">
            給 <code>total</code>（目標 800 件）時，沒塗滿的格子是「未完成」。<code>show-headline</code> 在圖例上方用大字顯示第一類的比例。
            這裡是三條線各自的進度，用 <code>:rows="5" :cols="20"</code> 改成扁長的格子。
          </p>
          <div class="grid gap-4 grid-cols-1 md:grid-cols-3">
            <div v-for="line in lines" :key="line.name" class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
              <WaffleChart
                :data="[{ label: '已完成', value: line.done }]"
                :total="800"
                remainder-label="未完成"
                :title="line.name"
                unit="件"
                :rows="5"
                :cols="20"
                :size="240"
                show-headline
                legend-below
                :auto-resize="true"
              />
            </div>
          </div>
          <ChptCodeBlock class="mt-4" :code="pCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="WaffleChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="WaffleChart" title="Events" :rows="events" />
          <ApiTable of="WaffleChart" title="Slots" :rows="slots" />
          <ApiTable of="WaffleChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>格子圖適合 2～6 類；類別太多時顏色難分，改用水平長條圖。資料加總超過 <code>total</code> 時以加總為準並顯示提示。
            比例不只靠顏色：圖例列出數值與百分比，隱藏資料表給螢幕閱讀器。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, ChptSegmented, WaffleChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const quality = [
  { label: '良品', value: 1148 },
  { label: '重工後良品', value: 61 },
  { label: '待判', value: 22 },
  { label: '報廢', value: 9 },
]
const qDir = ref('row')
const dirOptions = [
  { label: '逐列', value: 'row' },
  { label: '逐欄', value: 'column' },
]
const qLog = ref('')
const qSel = ref(['待判', '報廢'])
const qCode = `<WaffleChart
  :data="[{ label: '良品', value: 1148 }, { label: '重工後良品', value: 61 }, { label: '待判', value: 22 }, { label: '報廢', value: 9 }]"
  unit="件" direction="row" auto-resize
  v-model:selected="picked"
  @item-click="(item) => …"
/>`

const lines = [
  { name: 'SMT 1', done: 712 },
  { name: 'SMT 2', done: 534 },
  { name: '組裝 A', done: 805 },
]
const pCode = `<WaffleChart :data="[{ label: '已完成', value: 712 }]" :total="800" remainder-label="未完成"
  :rows="5" :cols="20" show-headline legend-below unit="件" />`

const props = [
  { name: 'data', type: 'WaffleDatum[]', def: '—', desc: '{ label, value, color? }；非數值與負數視為 0' },
  { name: 'total', type: 'number | null', def: 'null', desc: '目標總數；大於資料加總時，多出來的格子是剩餘' },
  { name: 'remainderLabel', type: 'string', def: '語系（其餘）', desc: '剩餘那一類的名稱' },
  { name: 'rows / cols', type: 'number', def: '10 / 10', desc: '格子的列數與欄數' },
  { name: 'direction', type: "'row' | 'column'", def: "'row'", desc: '填格順序：逐列（左到右）或逐欄（上到下）' },
  { name: 'size', type: 'number', def: '220', desc: '格子區的邊長上限（px）；不超過容器寬度' },
  { name: 'cellGap / cellRadius', type: 'number', def: '3 / 2', desc: '格子間距與圓角' },
  { name: 'showHeadline', type: 'boolean', def: 'false', desc: '圖例上方用大字顯示第一類的比例（達成率）' },
  { name: 'legendBelow', type: 'boolean', def: 'false', desc: '圖例放在格子下方；預設在右側、寬度不夠時自動換到下方' },
  { name: 'width', type: 'number', def: '480', desc: '寬度（autoResize 時忽略）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'selected', type: 'string[]', def: '[]', desc: '已選的類別名稱（v-model:selected，可複選）；剩餘那一類不能選' },
  { name: 'selectable', type: 'boolean', def: 'true', desc: '點圖例／格子或按 Enter 時切換選取；false 時只觸發 item-click' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '滑過格子時的內建 tooltip（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'WaffleDatum', type: '{ label, value, color? }', def: '—', desc: 'color 覆蓋這一類的顏色' },
  { name: 'WaffleItem', type: '{ index, label, value, share, cells, color?, remainder }', def: '—', desc: 'share 是 0～1 的比例；剩餘那一類 index 為 −1、remainder 為 true' },
]
const events = [
  { name: 'item-click', params: '(item: WaffleItem)', desc: '點圖例（或 Enter）或點格子' },
  { name: 'item-hover', params: '(item: WaffleItem | null)', desc: '滑過或 Tab 到圖例、滑過格子；離開時為 null' },
  { name: 'update:selected', params: '(labels: string[])', desc: '選取改變（點擊、Enter、Esc 或清除按鈕）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [
  { name: 'tooltip', params: '{ tooltipData: WaffleItem | null, tooltipVisible: boolean }', desc: '自訂 tooltip' },
]
const methods = [
  { name: 'items()', type: '() => WaffleItem[]', desc: '各類的格數與比例（含剩餘）' },
  { name: 'total()', type: '() => number', desc: '計算比例用的總數' },
  { name: 'select(labels)', type: '(labels: string[]) => void', desc: '用程式設定選取（略過剩餘與不存在的類別）' },
  { name: 'selection()', type: '() => WaffleItem[]', desc: '目前選取的類別' },
]
const fns = [
  { name: 'allocateCells(values, cells, minOne?)', type: '→ number[]', def: '—', desc: '最大餘數法分配格數；minOne（預設 true）讓有值的類別至少 1 格' },
  { name: 'waffleItems(data, { total?, cells?, remainderLabel? })', type: '→ WaffleResult', def: '—', desc: '{ items, total, overflow }' },
  { name: 'waffleCellPosition(k, rows, cols, direction?)', type: '→ { row, col }', def: '—', desc: '第 k 格的位置' },
  { name: 'waffleCellOwners(items, cells)', type: '→ number[]', def: '—', desc: '每一格屬於哪一類（沒分到為 −1）' },
]
</script>
