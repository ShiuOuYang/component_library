<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">AttributeAgreementChart 屬性一致性分析</h1>
        <p class="text-lg text-content-secondary">
          目視檢查、外觀判定這類「良 / 不良」或分級的量測系統分析（MSA 的屬性版 Gage R&amp;R）。幾位檢驗員各自把同一批零件判定兩、三次，看
          <strong>自己前後一致嗎</strong>（評估者內）、<strong>判得對嗎</strong>（評估者 vs 標準）、<strong>彼此一致嗎</strong>（評估者之間）。
          每個比例附 95% 精確信賴區間；Kappa 扣掉碰巧猜對的部分（≥ 0.9 很好、≥ 0.7 可接受）。下方有誤判明細與零件明細，方便找出要再訓練的人與難判的樣品。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="visual" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">外觀檢查：良 / 不良，3 人 × 2 次 × 20 片</h2>
        <p class="text-sm text-content-secondary mb-4">
          20 片樣品（其中 8 片是不良）由品保主管先判定標準答案，三位檢驗員各自盲測兩次（順序打亂）。
          王小明幾乎都對；李大同在幾片邊界樣品上前後不一；陳志豪的判定很穩定，但有兩片不良品一直判成良品——
          這種「穩定的誤判」在評估者內看不出來，要看 vs 標準與誤判明細。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          互動：滑過一欄看該評估者的一致率、Kappa 與誤判次數；點一下（或摘要表裡的名字）選取，兩張圖與三張表會同步標示，
          零件明細可勾選「只看他有問題的零件」。鍵盤 Tab 進圖後 ←→ 切換評估者、Enter 選取、Esc 先關提示再清除選取。
          選取以 <code>v-model:selected</code> 同步。
        </p>
        <div class="mb-3 flex flex-wrap items-center gap-2 text-sm text-content-secondary">
          試試：
          <ChptButton v-for="n in ['王小明', '李大同', '陳志豪']" :key="n" size="sm" :class="picked === n ? '' : 'is-outline'" @click="picked = picked === n ? null : n">{{ n }}</ChptButton>
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <AttributeAgreementChart v-model:selected="picked" :data="visual" :categories="['OK', 'NG']" title="焊點外觀檢查" :auto-resize="true" />
        </div>
        <p class="mt-2 min-w-0 break-words text-xs text-content-secondary" data-doc-picked>目前選取：{{ picked ?? '無' }}</p>
        <ChptCodeBlock class="mt-4" :code="visualCode" />
      </section>

      <section id="grades" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">沒有標準答案：色差分級 A / B / C</h2>
          <p class="text-sm text-content-secondary mb-4">
            沒有標準答案時只能看評估者內與評估者之間。欄位名稱不同時用 <code>part</code>、<code>appraiser</code>、<code>rating</code> 指定。
            三個等級用 <code>categories</code> 固定順序；目標設為 80%。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <AttributeAgreementChart :data="grades" part="sample" appraiser="inspector" rating="grade" :categories="['A', 'B', 'C']" :target="0.8" title="外殼色差分級" :auto-resize="true" />
          </div>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="AttributeAgreementChart" title="Props" :rows="aaProps" />
          <ApiTable of="AttributeAgreementChart" title="Events" :rows="aaEvents" />
          <ApiTable of="AttributeAgreementChart" title="Slots" :rows="aaSlots" />
          <ApiTable of="AttributeAgreementChart" title="方法（ref）" :rows="aaMethods" />
          <ApiTable of="-" title="計算函式" :rows="aaFns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>評估者內需要每人對同一零件至少判定兩次；評估者之間只計入所有評估者都判定過的零件。
            一致率是「零件」層級（該零件的所有判定都一樣才算一致），Kappa 則用每一次判定計算。
            樣品至少要涵蓋良品、不良品與接近界線的邊界樣品，否則一致率會偏高、看不出問題。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, AttributeAgreementChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 標準答案：20 片，8 片不良
const std = ['OK', 'NG', 'OK', 'OK', 'NG', 'OK', 'NG', 'OK', 'OK', 'NG', 'OK', 'OK', 'NG', 'OK', 'NG', 'OK', 'OK', 'NG', 'OK', 'NG']
// 例外：[評估者, 零件序號, 第幾次] → 判定
const flips = {
  '王小明|6|1': 'OK',
  '李大同|3|0': 'NG',
  '李大同|9|1': 'OK',
  '李大同|14|0': 'OK',
  '李大同|16|1': 'NG',
  '陳志豪|4|0': 'OK',
  '陳志豪|4|1': 'OK',
  '陳志豪|12|0': 'OK',
  '陳志豪|12|1': 'OK',
}
const picked = ref('陳志豪')
const visual = []
for (const appraiser of ['王小明', '李大同', '陳志豪'])
  for (let trial = 0; trial < 2; trial++)
    std.forEach((s, i) => visual.push({ part: `P${String(i + 1).padStart(2, '0')}`, appraiser, trial: trial + 1, rating: flips[`${appraiser}|${i}|${trial}`] ?? s, standard: s }))

// 分級：12 片、3 人 × 3 次，沒有標準
const gradeBase = ['A', 'A', 'B', 'C', 'B', 'A', 'C', 'B', 'B', 'A', 'C', 'B']
const gradeFlips = { 'Amy|2|1': 'A', 'Amy|7|2': 'C', 'Ben|4|0': 'C', 'Ben|8|1': 'A', 'Ben|8|2': 'A', 'Cora|11|0': 'C' }
const grades = []
for (const inspector of ['Amy', 'Ben', 'Cora'])
  for (let trial = 0; trial < 3; trial++)
    gradeBase.forEach((g, i) => grades.push({ sample: `S${i + 1}`, inspector, grade: gradeFlips[`${inspector}|${i}|${trial}`] ?? g }))

const visualCode = `<AttributeAgreementChart
  :data="ratings"          // [{ part: 'P01', appraiser: '王小明', rating: 'OK', standard: 'OK' }, …]
  :categories="['OK', 'NG']"
  :target="0.9"            // 低於目標的點以紅色標示
  title="焊點外觀檢查"
  :auto-resize="true"
/>`

const aaProps = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每一列是一次判定（同一零件、同一評估者可以有多列）' },
  { name: 'part', type: 'string', def: "'part'", desc: '零件欄位' },
  { name: 'appraiser', type: 'string', def: "'appraiser'", desc: '評估者欄位' },
  { name: 'rating', type: 'string', def: "'rating'", desc: '判定結果欄位' },
  { name: 'standard', type: 'string', def: "'standard'", desc: '標準答案欄位；沒有值時只分析評估者內與之間' },
  { name: 'categories', type: 'string[]', def: '出現順序', desc: '類別順序（例如 OK、NG）' },
  { name: 'target', type: 'number', def: '0.9', desc: '一致率目標（0 ~ 1）' },
  { name: 'showDetails', type: 'boolean', def: 'true', desc: '顯示零件明細（可收合）' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '已選的評估者（v-model:selected）；兩張圖與表格同步標示' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '滑過時顯示提示' },
  { name: 'width', type: 'number', def: '760', desc: '寬度（autoResize 時忽略）' },
  { name: 'height', type: 'number', def: '260', desc: '圖的高度' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const aaEvents = [
  { name: 'appraiser-hover', params: '(row: AppraiserAgreement | null)', desc: '滑過（或鍵盤移到）某位評估者；離開時為 null' },
  { name: 'appraiser-click', params: '(row: AppraiserAgreement)', desc: '點某位評估者（圖上整欄或摘要表的名字）' },
  { name: 'update:selected', params: '(appraiser: string | null)', desc: '選取改變（再點一次或清除時為 null）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const aaSlots = [{ name: 'tooltip', params: '{ tooltipData: AttributeAgreementTooltip | null, tooltipVisible: boolean }', desc: '自訂提示；tooltipData 有 panel、row、rate、misTotal' }]
const aaMethods = [
  { name: 'analysis()', type: '() => AgreementAnalysis', desc: '完整的分析結果（各評估者、之間、vs 標準、Kappa、零件明細）' },
  { name: 'appraiser(name)', type: '(name: string) => AppraiserAgreement | null', desc: '某位評估者的結果' },
]
const aaFns = [
  { name: 'analyzeAgreement(records, categories?)', type: '({ part, appraiser, rating, standard? }[]) => AgreementAnalysis', def: '—', desc: '四種一致率、Kappa、誤判次數與零件明細' },
  { name: 'clopperPearson(x, n, confidence?)', type: '→ [lo, hi]', def: '—', desc: '比例的精確信賴區間' },
  { name: 'fleissKappa(counts)', type: '(number[][]) => number', def: '—', desc: '每列一個對象、每欄一個類別的次數；無法計算時為 NaN' },
  { name: 'cohenKappa(pairs, categories)', type: '([string, string][], string[]) => number', def: '—', desc: '兩組判定的 Kappa' },
  { name: 'kappaLevel(k)', type: "→ 'excellent' | 'acceptable' | 'poor' | null", def: '—', desc: '≥ 0.9 很好、≥ 0.7 可接受、其餘需改善' },
]
</script>
