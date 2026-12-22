<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">CapabilitySummaryChart 多特性製程能力總覽</h1>
        <p class="text-lg text-content-secondary">
          一個零件常有幾十個管制尺寸，一張一張看直方圖太慢。這張圖每列一個特性：<strong>點是 Cpk（或 Ppk）、橫線是信賴區間、空心菱形是另一個指標</strong>；
          底色依門檻分成不足（&lt; 1.0）、勉強、可接受（≥ 1.33）、充足（≥ 1.67），預設能力最差的排最前面。點選一列在下方看分布與 PPM。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="cmm" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">外殼 CMM 量測：18 個尺寸</h2>
        <p class="text-sm text-content-secondary mb-4">
          每個尺寸量了 50 件。排在最前面的「螺柱外徑」平均偏向下限，Cpk 不到 1.0；點選中的「孔距 B」Cp 有 1.87，但平均偏向上限，Cpk 只剩 1.16——把中心調回來就夠了。「平面度」是單邊規格，只算上限那一邊。
          信賴區間很寬的特性（例如樣本只有 15 件的「卡勾高度」）即使點落在可接受區，也還不能下結論。切到「依分組」可以按部位看。
          <strong>點上方的等級</strong>只看那一級（可複選，<code>v-model:levels</code>），或搜尋名稱與分組；座標軸不會跟著變，前後好比較。
          點選一列時，下方會說明離 1.33 還差多少：把平均移到中心就夠，還是標準差要再降多少。
        </p>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <CapabilitySummaryChart v-model:selected="cmmSelected" v-model:levels="cmmLevels" v-model:query="cmmQuery" :characteristics="cmm" title="A1024 外殼 — 製程能力" :auto-resize="true" />
        </div>
        <ChptCodeBlock class="mt-4" :code="cmmCode" />
      </section>

      <section id="drift" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">Cpk 與 Ppk 差很多：製程有漂移</h2>
          <p class="text-sm text-content-secondary mb-4">
            每小時抽 5 件（<code>subgroupSize: 5</code>）。Cpk 用組內變異（短期），Ppk 用整體變異（長期）；兩者差距大，代表組與組之間有漂移
            （換刀、溫度、換料），改善方向是穩定製程，而不是縮小機台本身的變異。這裡用 Ppk 為主、空心菱形是 Cpk。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <CapabilitySummaryChart :characteristics="drift" index="ppk" title="CNC 加工 — 長期能力" :auto-resize="true" />
          </div>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="CapabilitySummaryChart" title="Props" :rows="csProps" />
          <ApiTable of="CapabilitySummaryChart" title="Events" :rows="csEvents" />
          <ApiTable of="CapabilitySummaryChart" title="方法（ref）" :rows="csMethods" />
          <ApiTable of="-" title="CapabilityChar 與計算函式" :rows="csFns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>Cpk / Ppk 假設資料近似常態；偏態明顯的特性（例如真圓度、平面度這類下限為 0 的單邊特性）請搭配
            <code>ProbabilityPlot</code> 檢查。信賴區間用 Bissell 近似，樣本少於 30 件時區間很寬，判讀要保守。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, CapabilitySummaryChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

/** 可重現的雜訊（線性同餘 + Box–Muller） */
function noiseGen(seed) {
  let s = seed >>> 0
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return (s + 0.5) / 4294967296
  }
  return (sd) => sd * Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand())
}
const nz = noiseGen(31)
const sample = (mean, sd, n = 50) => Array.from({ length: n }, () => +(mean + nz(sd)).toFixed(4))

// [id, 名稱, 分組, 標準值, 公差, 平均偏移, 標準差, 樣本數]
const spec = [
  ['L1', '總長', '外形', 120, 0.1, 0.005, 0.012],
  ['W1', '總寬', '外形', 80, 0.1, -0.01, 0.015],
  ['H1', '總高', '外形', 25, 0.08, 0.0, 0.01],
  ['HA', '孔距 A', '孔位', 50, 0.05, 0.004, 0.009],
  ['HB', '孔距 B', '孔位', 60, 0.05, 0.02, 0.011],
  ['HC', '孔距 C', '孔位', 35, 0.05, -0.006, 0.008],
  ['D1', '孔徑 ⌀6.5', '孔位', 6.5, 0.03, 0.002, 0.004],
  ['D2', '孔徑 ⌀3.2', '孔位', 3.2, 0.03, -0.004, 0.007],
  ['T1', '壁厚 前', '肉厚', 2, 0.1, 0.03, 0.02],
  ['T2', '壁厚 後', '肉厚', 2, 0.1, 0.0, 0.012],
  ['T3', '肋厚', '肉厚', 1.2, 0.05, -0.01, 0.009],
  ['B1', '卡勾高度', '卡勾', 3.5, 0.05, 0.006, 0.01, 15],
  ['B2', '卡勾寬度', '卡勾', 2.0, 0.05, 0.0, 0.005],
  ['S1', '螺柱外徑', '螺柱', 5, 0.05, -0.012, 0.012],
  ['S2', '螺柱高度', '螺柱', 8, 0.1, 0.0, 0.009],
  ['S3', '螺柱位置', '螺柱', 40, 0.08, 0.025, 0.014],
  ['R1', 'R 角', '外形', 1.5, 0.1, 0.0, 0.02],
]
const cmm = [
  ...spec.map(([id, label, group, nom, tol, shift, sd, n]) => ({ id, label, group, lsl: +(nom - tol).toFixed(4), usl: +(nom + tol).toFixed(4), values: sample(nom + shift, sd, n ?? 50), unit: 'mm' })),
  { id: 'F1', label: '平面度', group: '外形', usl: 0.05, values: Array.from({ length: 50 }, () => +Math.abs(0.018 + nz(0.007)).toFixed(4)), unit: 'mm' },
]
const cmmSelected = ref('HB')
const cmmLevels = ref([])
const cmmQuery = ref('')

// 漂移：每組 5 件，組平均隨時間漂移
const driftSample = (nom, sdWithin, drift, groups = 20) => {
  const out = []
  for (let g = 0; g < groups; g++) {
    const m = nom + Math.sin(g / 3) * drift
    for (let i = 0; i < 5; i++) out.push(+(m + nz(sdWithin)).toFixed(4))
  }
  return out
}
const drift = [
  { id: 'od', label: '外徑 ⌀20', lsl: 19.97, usl: 20.03, subgroupSize: 5, values: driftSample(20, 0.004, 0.009) },
  { id: 'len', label: '長度 45', lsl: 44.95, usl: 45.05, subgroupSize: 5, values: driftSample(45, 0.006, 0.004) },
  { id: 'id', label: '內徑 ⌀12', lsl: 11.985, usl: 12.015, subgroupSize: 5, values: driftSample(12, 0.002, 0.006) },
  { id: 'ra', label: '同心度', usl: 0.02, subgroupSize: 5, values: driftSample(0.008, 0.0015, 0.001).map((v) => Math.abs(v)) },
]

const cmmCode = `<CapabilitySummaryChart
  v-model:selected="selected"
  v-model:levels="levels"         // ['incapable', 'marginal']：只看不夠好的
  v-model:query="keyword"         // 搜尋名稱、代號或分組
  :characteristics="[
    { id: 'HB', label: '孔距 B', group: '孔位', lsl: 59.95, usl: 60.05, values: [60.02, 60.01, …] },
    { id: 'F1', label: '平面度', usl: 0.05, values: […] },          // 單邊規格
    { id: 'od', label: '外徑', lsl: 19.97, usl: 20.03, subgroupSize: 5, values: […] },
  ]"
  index="cpk"                     // 或 'ppk'
  :thresholds="[1, 1.33, 1.67]"
  :auto-resize="true"
/>`

const csProps = [
  { name: 'characteristics', type: 'CapabilityChar[]', def: '—', desc: '量測特性：數據、規格（可單邊）、子組大小、分組' },
  { name: 'index', type: "'cpk' | 'ppk'", def: "'cpk'", desc: '主要指標（v-model:index）' },
  { name: 'sort', type: "'worst' | 'name' | 'group'", def: "'worst'", desc: '排序（v-model:sort）' },
  { name: 'thresholds', type: '[number, number, number]', def: '[1, 1.33, 1.67]', desc: '分級門檻：不足 / 勉強 / 可接受 / 充足' },
  { name: 'confidence', type: 'number', def: '0.95', desc: '信賴區間的信心水準' },
  { name: 'showOther', type: 'boolean', def: 'true', desc: '同時畫出另一個指標（空心菱形）' },
  { name: 'selected', type: 'string | null', def: 'undefined', desc: '點選的特性（v-model:selected），下方顯示分布，以及離第二個門檻（預設 1.33）還差多少' },
  { name: 'levels', type: 'CapabilityLevel[]', def: '[]', desc: "只看這些等級（v-model:levels）：'incapable' | 'marginal' | 'acceptable' | 'capable' | 'na'；空陣列為全部，沒有任何特性的等級不套用" },
  { name: 'searchable', type: 'boolean', def: 'true', desc: '顯示搜尋框' },
  { name: 'query', type: 'string', def: "''", desc: '搜尋名稱、代號或分組（v-model:query），只留下符合的列' },
  { name: 'width', type: 'number', def: '760', desc: '寬度（autoResize 時忽略）；高度依特性數決定' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有特性時的文字' },
]
const csEvents = [
  { name: 'update:index', params: "('cpk' | 'ppk')", desc: '切換指標' },
  { name: 'update:sort', params: '(sort)', desc: '切換排序' },
  { name: 'update:selected', params: '(id | null)', desc: '點選 / 取消點選特性' },
  { name: 'update:levels', params: '(levels: CapabilityLevel[])', desc: '等級篩選改變' },
  { name: 'update:query', params: '(query: string)', desc: '搜尋的文字改變' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const csMethods = [
  { name: 'rows()', type: '() => CapabilityRow[]', desc: '每個特性的計算結果（Cp、Cpk、Pp、Ppk、PPM、信賴區間、等級）' },
  { name: 'counts()', type: '() => Record<level, number>', desc: '各等級的特性數（不受篩選影響）' },
  { name: 'setLevels(levels)', type: '(levels: CapabilityLevel[]) => void', desc: '只看這些等級；空陣列為全部' },
  { name: 'clearFilter()', type: '() => void', desc: '清除等級篩選與搜尋' },
]
const csFns = [
  { name: 'CapabilityChar', type: '{ id, label, values, lsl?, usl?, subgroupSize?, group?, unit? }', def: '—', desc: 'subgroupSize 1 用移動全距估組內標準差' },
  { name: 'summarizeCapability(chars, options?)', type: '→ CapabilityRow[]', def: '—', desc: "options：index（'cpk' | 'ppk'）、confidence、thresholds" },
  { name: 'capabilityInterval(index, n, confidence?)', type: '→ { lo, hi } | null', def: '—', desc: 'Bissell 近似的信賴區間' },
  { name: 'capabilityLevel(value, thresholds?)', type: "→ 'capable' | 'acceptable' | 'marginal' | 'incapable' | 'na'", def: '—', desc: '分級' },
  { name: 'capabilityGap(row, target, index?)', type: '→ CapabilityGap | null', def: '—', desc: "離目標還差多少：{ action, target, sigma, shift, centered, sigmaNeeded }，action 為 'met' | 'center' | 'both' | 'sigma' | 'outside'" },
]
</script>
