<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">ChordDiagram 和弦圖</h1>
        <p class="text-lg text-content-secondary">
          一組對象彼此之間的往來：外圈每段弧是一個對象（長度 = 總量），弧之間的帶子是流量。
          適合「互相往來」的關係 —— 部門之間的支援工時、「發現站 → 責任站」的不良轉嫁、倉庫之間的調撥。
          有先後階段的流程請改用流向圖（SankeyChart）。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="defects" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">不良轉嫁：發現站 → 責任站</h2>
        <p class="text-sm text-content-secondary mb-4">
          上個月各站發現、但責任在其他站的不良件數。帶子是箭頭，顏色跟著<strong>發現站</strong>；滑過弧只亮跟它有關的帶子，tooltip 列出流出、流入與主要往來站。
          <strong>點弧</strong>固定聚焦（<code>v-model:selected</code>，再點一次取消）；點帶子發 <code>link-click</code>。
          Tab 進圖後 ← → 換站、↑ ↓ 逐條看帶子，Enter 選取。
          選取後圖下方列出流出、流入、淨流量與往來站，點一個往來站會固定高亮兩站之間的帶子；拉「最小流量」滑桿（<code>v-model:min-value</code>）可以藏掉零星的轉嫁，只看主要的幾條。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSwitch v-model="directed" label="有方向（箭頭）" size="sm" />
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <ChordDiagram
            v-model:selected="selected"
            v-model:min-value="minValue"
            threshold-control
            :links="defects"
            :order="stations"
            :directed="directed"
            title="不良轉嫁（上月，件）"
            unit="件"
            :size="460"
            :auto-resize="true"
            @link-click="(l) => (log = `${l.source} → ${l.target}：${l.value} 件${l.reverse ? `（反向 ${l.reverse} 件）` : ''}`)"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ log || '（點一條帶子）' }}</p>
        </div>
        <p class="mt-2 flex min-w-0 flex-wrap gap-x-4 gap-y-1 break-words text-xs text-content-secondary">
          <span v-if="selected">聚焦：{{ selected }}</span>
          <span>最小流量：{{ minValue }} 件</span>
        </p>
        <ChptCodeBlock class="mt-4" :code="dCode" />
      </section>

      <section id="support" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">部門支援工時</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>:directed="false"</code> 時每對只畫一條帶子，兩端的寬度各代表一個方向（A 端寬 = A 給 B 的量）。
            <code>colors</code> 依名稱指定顏色；<code>include-self</code> 保留部門內部的工時（畫成同一段弧上的帶子）。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <ChordDiagram :links="support" :directed="false" include-self :colors="deptColors" title="跨部門支援（本季，小時）" unit="h" :size="380" :auto-resize="true" />
          </div>
          <ChptCodeBlock class="mt-4" :code="sCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="ChordDiagram" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="ChordDiagram" title="Events" :rows="events" />
          <ApiTable of="ChordDiagram" title="Slots" :rows="slots" />
          <ApiTable of="ChordDiagram" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>和弦圖適合 3～10 個對象；超過時帶子交錯難讀，請改用矩陣（熱圖）。精確數字在 tooltip 與隱藏的來源 × 去向資料表。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChordDiagram, ChptCodeBlock, ChptSwitch } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const stations = ['SMT', 'AOI', 'DIP', '組裝', 'ICT', 'FCT', '包裝']
const defects = [
  { source: 'AOI', target: 'SMT', value: 124 },
  { source: 'ICT', target: 'SMT', value: 46 },
  { source: 'ICT', target: 'DIP', value: 38 },
  { source: 'FCT', target: 'SMT', value: 21 },
  { source: 'FCT', target: '組裝', value: 33 },
  { source: 'FCT', target: 'DIP', value: 12 },
  { source: '包裝', target: '組裝', value: 18 },
  { source: '組裝', target: 'DIP', value: 27 },
  { source: 'DIP', target: 'SMT', value: 15 },
  { source: 'SMT', target: 'AOI', value: 6 },
  { source: '包裝', target: 'FCT', value: 9 },
  { source: 'ICT', target: '組裝', value: 8 },
]
const directed = ref(true)
const selected = ref(null)
const minValue = ref(0)
const log = ref('')
const dCode = `<ChordDiagram
  v-model:selected="selected"
  v-model:min-value="minValue"   // 隱藏小於它的往來
  threshold-control              // 顯示最小流量滑桿
  :links="[{ source: 'AOI', target: 'SMT', value: 124 }, …]"   // 同一對多筆會加總
  :order="['SMT', 'AOI', 'DIP', …]" unit="件" auto-resize
  @link-click="(l) => …"   // l = { source, target, value, reverse }
/>`

const support = [
  { source: '製造', target: '品保', value: 120 },
  { source: '品保', target: '製造', value: 210 },
  { source: '製造', target: '設備', value: 60 },
  { source: '設備', target: '製造', value: 340 },
  { source: '工程', target: '製造', value: 260 },
  { source: '製造', target: '工程', value: 40 },
  { source: '工程', target: '品保', value: 90 },
  { source: '設備', target: '工程', value: 70 },
  { source: '製造', target: '製造', value: 150 },
]
const deptColors = { 製造: 'rgb(var(--t-chart-1))', 品保: 'rgb(var(--t-chart-2))', 設備: 'rgb(var(--t-chart-3))', 工程: 'rgb(var(--t-chart-4))' }
const sCode = `<ChordDiagram :links="support" :directed="false" include-self
  :colors="{ 製造: 'rgb(var(--t-chart-1))', … }" unit="h" />`

const props = [
  { name: 'links', type: 'ChordLink[]', def: '—', desc: '{ source, target, value }；同一對多筆會加總，非數值與負數視為 0' },
  { name: 'order', type: 'string[]', def: '[]', desc: '對象順序（順時針）；沒列到的依出現順序接在後面' },
  { name: 'colors', type: 'Record<string, string>', def: '{}', desc: '依名稱指定顏色' },
  { name: 'directed', type: 'boolean', def: 'true', desc: '有方向：帶子是箭頭、顏色跟著來源；false 時每對一條帶子、兩端寬度各代表一個方向' },
  { name: 'includeSelf', type: 'boolean', def: 'false', desc: '保留自己到自己的量' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '固定聚焦的對象（v-model:selected）' },
  { name: 'padAngle', type: 'number', def: '0.04', desc: '弧之間的間隔（弧度）' },
  { name: 'size', type: 'number', def: '420', desc: '直徑上限（px）；不超過容器寬度' },
  { name: 'arcWidth', type: 'number', def: '14', desc: '弧的厚度（px）' },
  { name: 'detailPanel', type: 'boolean', def: 'true', desc: '選取對象後在圖下方列出流出、流入、淨流量與往來對象；點往來對象固定高亮兩者之間的帶子' },
  { name: 'minValue', type: 'number', def: '0', desc: '隱藏量小於它的往來（沒方向時一對兩邊都小於才隱藏）；外圈的弧不變（v-model:minValue）' },
  { name: 'thresholdControl', type: 'boolean', def: 'false', desc: '顯示最小流量滑桿與隱藏了幾條、佔多少' },
  { name: 'tooltipPartners', type: 'number', def: '4', desc: '滑過弧時 tooltip 列出幾個往來對象' },
  { name: 'width', type: 'number', def: '480', desc: '寬度（autoResize 時忽略）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建 tooltip（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'ChordLink', type: '{ source, target, value }', def: '—', desc: 'source → target 的量' },
  { name: 'ChordGroupStats', type: '{ name, index, out, in, self, partners }', def: '—', desc: 'partners = [{ name, index, out, in }]，依往來總量由大到小' },
  { name: 'ChordLinkEvent', type: '{ source, target, value, reverse }', def: '—', desc: 'reverse 是 target → source 的量（沒有為 0）' },
]
const events = [
  { name: 'group-click', params: '(g: ChordGroupStats)', desc: '點弧或標籤、鍵盤 Enter（同時切換聚焦）' },
  { name: 'group-hover', params: '(g: ChordGroupStats | null)', desc: '滑過弧或鍵盤移動；離開時為 null' },
  { name: 'link-click', params: '(l: ChordLinkEvent)', desc: '點帶子、鍵盤 Enter（選到帶子時），或在明細面板點往來對象' },
  { name: 'link-hover', params: '(l: ChordLinkEvent | null)', desc: '滑過帶子；離開時為 null' },
  { name: 'update:selected', params: '(name: string | null)', desc: '點弧後聚焦的對象（v-model）' },
  { name: 'update:minValue', params: '(value: number)', desc: '拉動最小流量滑桿' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [
  { name: 'tooltip', params: "{ tooltipData: { kind: 'group', group } | { kind: 'link', link } | null, tooltipVisible: boolean }", desc: '自訂 tooltip' },
]
const methods = [
  { name: 'matrix()', type: '() => ChordData', desc: '{ names, matrix }，matrix[i][j] = i → j' },
  { name: 'groupStats(name)', type: '(name: string) => ChordGroupStats | null', desc: '某個對象的流入、流出與往來對象' },
  { name: 'setMinValue(value)', type: '(value: number) => void', desc: '設定最小流量門檻' },
  { name: 'hiddenLinks()', type: '() => ChordHiddenLinks', desc: '門檻隱藏的往來：{ count, value }' },
  { name: 'clearSelection()', type: '() => void', desc: '取消選取' },
]
const fns = [
  { name: 'chordMatrix(links, { order?, includeSelf? })', type: '→ ChordData', def: '—', desc: '連結清單轉矩陣' },
  { name: 'chordGroupStats(data, i)', type: '→ ChordGroupStats', def: '—', desc: '第 i 個對象的統計' },
  { name: 'chordTotal(data) / chordNet(stats)', type: '→ number', def: '—', desc: '全部流量／淨流量（流入 − 流出）' },
  { name: 'chordLinksBelow(data, minValue, directed?)', type: '→ ChordHiddenLinks', def: '—', desc: '小於門檻的往來條數與合計量' },
  { name: 'chordMaxLink(data, directed?)', type: '→ number', def: '—', desc: '最大的一條往來' },
]
</script>
