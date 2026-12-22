<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">DivergingBarChart 發散長條圖</h1>
        <p class="text-lg text-content-secondary">
          問卷（李克特量表）的標準畫法：負面的級往左、正面的往右，每一列都從同一條中線出發。
          哪題正面多、哪題負面多、哪題意見分歧，一眼看出來 —— 比 100% 堆疊長條好比較。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="survey" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">員工滿意度調查</h2>
        <p class="text-sm text-content-secondary mb-4">
          五級量表、每題約 180 人回覆。中立預設跨在中線兩側各一半；改成「另欄」時中立畫在右側，主圖只比正面與負面。
          <strong>點圖例</strong>依那一級的比例由高到低排序（再點一次還原），列會平移到新位置；滑過圖例只亮那一級。
          滑過色段看人數與整列合計（含淨分 = 正面 − 負面）；Tab 進圖後 ↑ ↓ 換題、← → 換級，Enter 選取。
          <strong>點題目名稱或色段選取</strong>，選兩題時下方列出後選的相對先選的正面、負面與淨分差（百分點），沒選的題目會淡化；Esc 先收 tooltip、再清除選取。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSegmented v-model="sort" :options="sortOptions" aria-label="排序" size="xs" />
          <ChptSegmented v-model="neutral" :options="neutralOptions" aria-label="中立的畫法" size="xs" />
          <ChptButton size="xs" class="is-outline" @click="selected = ['加班安排合理', '同事之間合作順利']">比較加班與合作</ChptButton>
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <DivergingBarChart
            :data="survey"
            :levels="likert"
            :sort="sort"
            :neutral="neutral"
            title="2026 下半年員工滿意度"
            unit="人"
            :auto-resize="true"
            v-model:selected="selected"
            @segment-click="(s) => (log = `${s.label}／${s.levelLabel}：${s.count} 人（${Math.round(s.share * 100)}%）`)"
            @sort-change="(lv) => (sortLog = lv === null ? '' : `依「${likert[lv]}」排序`)"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ log || '（點一個色段）' }}<span v-if="sortLog"> · {{ sortLog }}</span> · v-model:selected = {{ JSON.stringify(selected) }}</p>
        </div>
        <ChptCodeBlock class="mt-4" :code="sCode" />
      </section>

      <section id="audit" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">供應商稽核（數量模式）</h2>
          <p class="text-sm text-content-secondary mb-4">
            四級評等沒有中立。<code>mode="count"</code> 時長度是件數而不是比例：稽核項目多的供應商長條比較長，
            看得出「缺失數量」而不只是比例。<code>colors</code> 可以自己指定各級顏色。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <DivergingBarChart
              :data="audit"
              :levels="grades"
              mode="count"
              sort="negative"
              :colors="gradeColors"
              :row-height="26"
              title="供應商稽核項目評等"
              unit="項"
              :auto-resize="true"
            />
          </div>
          <ChptCodeBlock class="mt-4" :code="aCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="DivergingBarChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="DivergingBarChart" title="Events" :rows="events" />
          <ApiTable of="DivergingBarChart" title="Slots" :rows="slots" />
          <ApiTable of="DivergingBarChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>預設配色負面紅、正面藍（越極端越深），色盲也分得出左右兩側；各級名稱與比例也寫在圖例、tooltip 與隱藏資料表，
            不只靠顏色。級數建議 4～7 級。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, ChptSegmented, DivergingBarChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const likert = ['非常不同意', '不同意', '普通', '同意', '非常同意']
const survey = [
  { label: '工作環境安全', counts: [3, 9, 24, 88, 58] },
  { label: '主管願意聽意見', counts: [12, 26, 41, 70, 33] },
  { label: '教育訓練足夠', counts: [21, 44, 52, 49, 16] },
  { label: '加班安排合理', counts: [38, 52, 37, 40, 15] },
  { label: '薪資福利符合期待', counts: [29, 48, 55, 39, 11] },
  { label: '同事之間合作順利', counts: [4, 12, 35, 91, 40] },
  { label: '升遷制度公平', counts: [25, 41, 63, 40, 13] },
  { label: '會推薦朋友來上班', counts: [14, 27, 58, 60, 23] },
]
const sort = ref('none')
const sortOptions = [
  { label: '原始順序', value: 'none' },
  { label: '正面多的在前', value: 'positive' },
  { label: '負面多的在前', value: 'negative' },
]
const neutral = ref('split')
const neutralOptions = [
  { label: '中立跨中線', value: 'split' },
  { label: '中立另欄', value: 'side' },
]
const log = ref('')
const sortLog = ref('')
const selected = ref([])
const sCode = `<DivergingBarChart
  :data="[{ label: '工作環境安全', counts: [3, 9, 24, 88, 58] }, …]"   // 依 levels 的順序
  :levels="['非常不同意', '不同意', '普通', '同意', '非常同意']"
  sort="positive" neutral="split" unit="人" auto-resize
  @segment-click="(s) => …"   // s = { label, index, level, levelLabel, count, share, total, negative, neutral, positive }
  @sort-change="(level) => …" // 點圖例排序；null = 還原
  v-model:selected="selected" // 最多兩題，例如 ['加班安排合理', '同事之間合作順利']
/>

// 只要數字：compareDivergingRows(a, b) → { a, b, positiveDiff, negativeDiff, neutralDiff, netDiff }（比例的差）`

const grades = ['不合格', '待改善', '合格', '優良']
const audit = [
  { label: '板廠 A', counts: [1, 4, 28, 12] },
  { label: '板廠 B', counts: [5, 9, 22, 4] },
  { label: '連接器 C', counts: [0, 2, 15, 9] },
  { label: '塑膠件 D', counts: [3, 11, 30, 6] },
  { label: '包材 E', counts: [0, 3, 12, 3] },
  { label: '五金 F', counts: [2, 6, 19, 8] },
]
const gradeColors = ['rgb(var(--t-danger-solid))', 'rgb(var(--t-warning-solid))', 'rgb(var(--t-chart-1))', 'rgb(var(--t-success-solid))']
const aCode = `<DivergingBarChart :data="audit" :levels="['不合格', '待改善', '合格', '優良']"
  mode="count" sort="negative" :colors="[…]" unit="項" />`

const props = [
  { name: 'data', type: 'DivergingBarDatum[]', def: '—', desc: '{ label, counts }；counts 依 levels 的順序，非數值與負數視為 0' },
  { name: 'levels', type: 'string[]', def: '—', desc: '各級名稱，最負面 → 最正面；奇數級時中間那級是中立' },
  { name: 'neutral', type: "'split' | 'side'", def: "'split'", desc: '中立跨在中線兩側各一半，或另外畫在右側一欄' },
  { name: 'mode', type: "'percent' | 'count'", def: "'percent'", desc: '長度用比例（每列等長）或數量' },
  { name: 'sort', type: "'none' | 'positive' | 'negative'", def: "'none'", desc: '列的排序；點圖例排序時優先' },
  { name: 'colors', type: 'string[]', def: '[]', desc: '各級顏色（與 levels 同長）；預設負面紅、正面藍、中立灰' },
  { name: 'rowHeight', type: 'number', def: '30', desc: '每列高度（px）；沒給時在 ChptChartFrame 裡配合外框加高（最多兩倍）或縮一點' },
  { name: 'showSideTotals', type: 'boolean', def: 'true', desc: '列的左右兩端顯示負面、正面合計' },
  { name: 'width', type: 'number', def: '640', desc: '寬度（autoResize 時忽略）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數量格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建 tooltip（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
  { name: 'selected', type: 'string[]', def: '[]', desc: 'v-model:selected：選取的列（label），最多兩列；第三列會換掉最早選的，選兩列時列出差異' },
  { name: 'selectable', type: 'boolean', def: 'true', desc: '點列名或色段（或 Enter）時切換選取' },
]
const dataRows = [
  { name: 'DivergingBarDatum', type: '{ label, counts: (number | null)[] }', def: '—', desc: '一列（一題或一個部門）' },
  { name: 'DivergingComparison', type: '{ a, b, positiveDiff, negativeDiff, neutralDiff, netDiff }', def: '—', desc: 'b 相對 a 的比例差（乘 100 為百分點）' },
  { name: 'DivergingSegmentEvent', type: '{ label, index, level, levelLabel, count, share, total, negative, neutral, positive }', def: '—', desc: 'index 是原始順序；share 與 negative / neutral / positive 是 0～1 的比例' },
]
const events = [
  { name: 'segment-click', params: '(s: DivergingSegmentEvent)', desc: '點色段或鍵盤 Enter' },
  { name: 'segment-hover', params: '(s: DivergingSegmentEvent | null)', desc: '滑過色段或鍵盤移動；離開時為 null' },
  { name: 'sort-change', params: '(level: number | null)', desc: '點圖例排序；再點同一級還原為 null' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
  { name: 'update:selected', params: '(labels: string[])', desc: '選取的列改變' },
]
const slots = [
  { name: 'tooltip', params: '{ tooltipData: DivergingSegmentEvent | null, tooltipVisible: boolean }', desc: '自訂 tooltip' },
]
const methods = [
  { name: 'rows()', type: '() => DivergingRow[]', desc: '目前顯示順序的各列（含各段位置與比例）' },
  { name: 'sortLevel()', type: '() => number | null', desc: '依哪一級排序' },
  { name: 'resetSort()', type: '() => void', desc: '取消圖例排序' },
  { name: 'select(labels)', type: '(labels: string[]) => void', desc: '用程式設定選取（最多兩列，略過不存在的列）' },
  { name: 'selection()', type: '() => DivergingRow[]', desc: '目前選取的列（依選取順序）' },
  { name: 'comparison()', type: '() => DivergingComparison | null', desc: '選兩列時的差異（b 為後選）' },
]
const fns = [
  { name: 'divergingRows(data, levels, { neutral?, mode? })', type: '→ DivergingRow[]', def: '—', desc: '各列各段的起訖與比例' },
  { name: 'sortDivergingRows(rows, sort, sortLevel?)', type: '→ DivergingRow[]', def: '—', desc: '穩定排序' },
  { name: 'divergingExtent(rows)', type: '→ number', def: '—', desc: '主圖左右各要畫多寬' },
  { name: 'divergingNet(row)', type: '→ number', def: '—', desc: '淨分：正面比例 − 負面比例' },
  { name: 'compareDivergingRows(a, b)', type: '→ DivergingComparison', def: '—', desc: '兩列的比例差（b − a）' },
  { name: 'neutralLevel(levels) / levelSide(level, levels)', type: '→ number', def: '—', desc: '中立是第幾級（沒有為 −1）／某級在負面、中立或正面' },
]
</script>
