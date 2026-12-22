<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">AbcXyzChart ABC / XYZ 分析</h1>
        <p class="text-lg text-content-secondary">
          庫存分類的兩個維度：<strong>ABC</strong> 看金額（少數料號占了大部分金額），<strong>XYZ</strong> 看需求穩不穩（各期需求的變異係數 CV）。
          兩者交叉成 9 格，每格對應不同的補貨與安全庫存策略 —— AX 適合自動補貨，AZ 要依訂單、密切追蹤，CZ 可以考慮停用。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="inventory" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">備品庫存：120 個料號、12 個月需求</h2>
        <p class="text-sm text-content-secondary mb-4">
          左邊矩陣每格是料號數與金額占比，點一格在下方列出料號與建議策略；右邊柏拉圖依金額排序，曲線是累計占比，虛線是 A / B 門檻。
          上方可以直接調整門檻，例如把 A 類門檻從 80% 改成 70%，看看 A 類料號少了多少。
          <strong>搜尋料號</strong>（例如「馬達」）會列出它們各在哪一格、在柏拉圖上用三角形標出位置，點一筆就跳到那一格；
          明細可以依金額、平均需求或 CV 排序，點料號在柏拉圖上標出它。
        </p>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <AbcXyzChart v-model:thresholds="thresholds" v-model:selected="selected" v-model:highlight="keyword" :items="spares" title="備品庫存（年用金額，元）" :auto-resize="true" />
          <p class="mt-2 text-xs text-content-secondary">
            門檻：A ≤ {{ Math.round(thresholds.abc[0] * 100) }}%、B ≤ {{ Math.round(thresholds.abc[1] * 100) }}%、X ≤ {{ thresholds.xyz[0] }}、Y ≤ {{ thresholds.xyz[1] }}；
            選取：{{ selected ?? '無' }}；搜尋：{{ keyword || '無' }}
          </p>
        </div>
        <ChptCodeBlock class="mt-4" :code="sample" />
      </section>

      <section id="thresholds" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">成品：自訂門檻、直接給金額（唯讀）</h2>
          <p class="text-sm text-content-secondary mb-4">
            成品的需求比備品穩，所以 XYZ 門檻收緊到 0.25 / 0.6；金額直接用 <code>value</code> 給（不用需求 × 單價），並用 <code>valueFormat</code> 顯示成萬元。
            預設選取 AZ：高金額卻不規則的成品，是排程與庫存最需要盯的一群。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <AbcXyzChart :items="finished" :thresholds="{ abc: [0.7, 0.9], xyz: [0.25, 0.6] }" selected="AZ" :value-format="wan" title="成品（年營收）" readonly :auto-resize="true" />
          </div>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="AbcXyzChart" title="Props" :rows="props" />
          <ApiTable of="AbcXyzChart" title="Events" :rows="events" />
          <ApiTable of="AbcXyzChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="AbcXyzItem 與計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>ABC 依「不含自己的累計占比」分類，所以跨過 80% 的那一項仍算 A。CV 用母體標準差；平均需求為 0 的料號 CV 視為無限大，歸 Z 類。
            需求期數太少（例如只有 3 期）時 CV 不穩定，建議至少 12 期。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { AbcXyzChart, ChptCodeBlock } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 固定亂數種子，讓範例資料每次都一樣
function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(20261202)
const kinds = ['軸承', '皮帶', '濾網', '感測器', '馬達', '氣缸', '電磁閥', '保險絲', '油封', '刀具', '吸嘴', '接頭']
const spares = Array.from({ length: 120 }, (_, i) => {
  // 單價呈長尾：少數很貴
  const unitCost = Math.round(Math.exp(rand() * 7 + 2))
  const mean = Math.max(1, Math.round(Math.exp(rand() * 3)))
  // 約一半穩定、三成波動、兩成不規則
  const r = rand()
  const cv = r < 0.5 ? rand() * 0.4 : r < 0.8 ? 0.55 + rand() * 0.4 : 1.1 + rand() * 1.2
  const demand = Array.from({ length: 12 }, () => {
    if (cv > 1 && rand() < 0.55) return 0
    return Math.max(0, Math.round(mean * (1 + (rand() * 2 - 1) * cv * 1.7)))
  })
  return { id: `SP-${1001 + i}`, name: `SP-${1001 + i} ${kinds[i % kinds.length]}`, demand, unitCost }
})
const thresholds = ref({ abc: [0.8, 0.95], xyz: [0.5, 1] })
const selected = ref('AX')
const keyword = ref('')

const finished = [
  { id: 'F1', name: '控制器 C-100', value: 18_600_000, demand: [410, 395, 420, 405, 398, 412, 400, 418, 402, 409, 396, 415] },
  { id: 'F2', name: '控制器 C-200', value: 12_400_000, demand: [0, 420, 30, 510, 60, 0, 460, 20, 380, 0, 540, 90] },
  { id: 'F3', name: '電源模組 P-50', value: 9_800_000, demand: [800, 780, 820, 790, 805, 815, 798, 810, 792, 806, 801, 795] },
  { id: 'F4', name: '伺服驅動 S-7', value: 7_200_000, demand: [60, 95, 40, 110, 75, 50, 100, 65, 85, 45, 105, 70] },
  { id: 'F5', name: '專案機 PJ-1', value: 10_500_000, demand: [0, 0, 2, 0, 0, 0, 3, 0, 0, 1, 0, 0] },
  { id: 'F6', name: '感測模組 M-3', value: 3_100_000, demand: [250, 240, 262, 255, 248, 251, 259, 244, 253, 249, 257, 246] },
  { id: 'F7', name: '人機介面 H-10', value: 2_600_000, demand: [30, 55, 20, 60, 35, 25, 58, 33, 47, 22, 61, 38] },
  { id: 'F8', name: '線材組 W-1', value: 1_900_000, demand: [900, 910, 880, 905, 895, 915, 890, 902, 898, 907, 893, 909] },
  { id: 'F9', name: '客製治具 J-9', value: 1_400_000, demand: [0, 4, 0, 0, 7, 0, 0, 0, 5, 0, 0, 3] },
  { id: 'F10', name: '擴充卡 E-2', value: 900_000, demand: [40, 70, 25, 80, 45, 30, 75, 42, 60, 28, 78, 50] },
  { id: 'F11', name: '維修套件 K-1', value: 600_000, demand: [15, 16, 14, 15, 17, 15, 14, 16, 15, 15, 16, 14] },
  { id: 'F12', name: '舊型控制器 C-50', value: 300_000, demand: [0, 0, 5, 0, 0, 0, 0, 2, 0, 0, 0, 0] },
]
const wan = (v) => `${(v / 10000).toLocaleString('zh-TW', { maximumFractionDigits: 0 })} 萬`

const sample = `<AbcXyzChart
  :items="items"                     // [{ id, name?, demand: number[], unitCost? , value? }]
  v-model:thresholds="thresholds"    // { abc: [0.8, 0.95], xyz: [0.5, 1] }
  v-model:selected="selected"        // 'AX' | 'AY' | … | null
  v-model:highlight="keyword"        // 搜尋料號或名稱
  @item-click="(row) => …"           // { id, name, value, mean, cv, abc, xyz, … }
/>`
const props = [
  { name: 'items', type: 'AbcXyzItem[]', def: '—', desc: '料號與各期需求；金額 = 需求總量 × 單價，或直接給 value' },
  { name: 'thresholds', type: 'Partial<AbcXyzThresholds>', def: '{ abc: [0.8, 0.95], xyz: [0.5, 1] }', desc: '門檻（v-model:thresholds）；沒給的沿用預設' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的格子，例如 AX（v-model:selected）' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '金額格式' },
  { name: 'searchable', type: 'boolean', def: 'true', desc: '顯示搜尋框' },
  { name: 'highlight', type: 'string', def: "''", desc: '搜尋的文字（v-model:highlight）；比對料號與名稱，不分大小寫' },
  { name: 'listLimit', type: 'number', def: '50', desc: '選取格子後明細最多列幾項（依目前的排序取前幾項；點選的料號一定會列出）' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '不顯示門檻輸入（仍可選格子）' },
  { name: 'width', type: 'number', def: '860', desc: '寬度（autoResize 時忽略）；寬度不足時柏拉圖換到矩陣下方、矩陣的格子縮窄' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有料號時的文字' },
]
const events = [
  { name: 'update:thresholds', params: '(thresholds)', desc: '調整門檻（A 一定小於 B、X 一定小於 Y，調一邊會推另一邊）' },
  { name: 'update:selected', params: '(cell | null)', desc: '選取或取消選取格子' },
  { name: 'update:highlight', params: '(query: string)', desc: '搜尋的文字改變' },
  { name: 'item-click', params: '(row: AbcXyzRow)', desc: '點搜尋結果或明細的料號' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const methods = [
  { name: 'result()', type: '() => AbcXyzResult', desc: '分類結果：rows（依金額排序）、cells（9 格）、total' },
  { name: 'thresholds()', type: '() => AbcXyzThresholds', desc: '目前的門檻' },
  { name: 'search(q) / clearSearch()', type: '() => void', desc: '搜尋料號／清除搜尋' },
  { name: 'matches()', type: '() => AbcXyzRow[]', desc: '符合搜尋的料號（依金額由大到小）' },
]
const fns = [
  { name: 'AbcXyzItem', type: '{ id, name?, demand: number[], unitCost?, value? }', def: '—', desc: '沒給 unitCost 時當作 1' },
  { name: 'abcXyz(items, thresholds?)', type: '→ AbcXyzResult', def: '—', desc: '完整分類' },
  { name: 'abcClass(prevCumShare, [a, b])', type: "→ 'A' | 'B' | 'C'", def: '—', desc: '依不含自己的累計占比分類' },
  { name: 'xyzClass(cv, [x, y])', type: "→ 'X' | 'Y' | 'Z'", def: '—', desc: 'CV ≤ x 是 X、≤ y 是 Y' },
  { name: 'demandCv(demand)', type: '→ { mean, cv }', def: '—', desc: '平均與變異係數（母體標準差）' },
  { name: 'searchAbcXyz(rows, query)', type: '→ AbcXyzRow[]', def: '—', desc: '料號或名稱包含關鍵字的項目' },
  { name: 'sortAbcXyzRows(rows, { key, dir })', type: '→ AbcXyzRow[]', def: '—', desc: "key 為 'name' | 'value' | 'mean' | 'cv'；CV 無法計算的排最後" },
]
</script>
