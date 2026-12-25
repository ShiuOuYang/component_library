<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">BeeswarmChart 蜂群圖</h1>
        <p class="text-lg text-content-secondary">
          每一筆量測畫成一個點，沿數值軸放在真正的位置，太近的點往兩側推開、不會疊在一起。和直方圖、箱型圖不同的是每一筆都看得到，
          適合幾十到幾百筆、需要追到個別樣本的資料：各作業員的週期時間、各模穴的尺寸、各批的抽樣結果。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="operators" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">各作業員週期時間</h2>
        <p class="text-sm text-content-secondary mb-4">
          組裝站 5 位作業員各 30 筆週期時間。粗線是中位數、菱形是平均；紅線是 40 / 60 秒的上下限，超出的點改用警示色並加外框。
          新人「陳」明顯偏慢又分散，「林」有兩筆異常長的停頓。滑過一點看序號與數值；Tab 進入圖表後 ← → 在組內依數值移動、↑ ↓ 換人，Enter 選取。
          點點（或 Enter）可複選（<code>v-model:selected</code>），下方列出所選的筆數、平均與範圍；
          沿數值軸<strong>拖曳</strong>框出一段數值（<code>v-model:value-range</code>），範圍外的點淡化，下方列出範圍內共幾筆、每人幾筆；鍵盤是按住 Shift 再用 ← → 從目前的點選過去。
          Esc 依序收起 tooltip、清除選取、清除範圍。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSegmented v-model="opMean" :options="meanOptions" aria-label="平均" size="xs" />
          <ChptButton size="xs" class="is-outline" @click="opRange = [55, 80]">框選 55 秒以上</ChptButton>
          <ChptButton size="xs" class="is-outline" @click="opRange = null">清除範圍</ChptButton>
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <BeeswarmChart
            :data="operators"
            title="組裝站 A3 週期時間（每人 30 筆）"
            value-label="週期時間"
            unit="秒"
            :lsl="40"
            :usl="60"
            :target="50"
            :show-mean="opMean === 'on'"
            :auto-resize="true"
            v-model:selected="opSel"
            v-model:value-range="opRange"
            @point-click="(p) => (opLog = `${p.group} ${p.label}：${p.value} 秒`)"
            @group-click="(g) => (opLog = `${g.name}：中位數 ${g.stats.median} 秒，超規 ${g.stats.below + g.stats.above} 筆`)"
          />
          <div class="mt-2 flex flex-wrap items-center gap-2 text-xs text-content-secondary">
            <span aria-live="polite">{{ opLog || '（點一個點或作業員名稱）' }}</span>
          </div>
        </div>
        <ChptCodeBlock class="mt-4" :code="opCode" />
      </section>

      <section id="cavities" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">模穴尺寸（直式）</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>orientation="vertical"</code>：組是欄、數值軸在左側。8 穴模具（#1～#8）各 20 件的孔徑（mm），規格 12.00 ± 0.05。
            6 號穴整體偏大、有幾件超出上限 —— 只看平均不容易發現，一筆一筆畫出來就很清楚。鍵盤在直式時 ↑ ↓ 沿數值（加 Shift 選一段）、← → 換穴。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <BeeswarmChart
              :data="cavities"
              orientation="vertical"
              title="8 穴模具孔徑（#1～#8 為穴號）"
              value-label="孔徑"
              unit="mm"
              :lsl="11.95"
              :usl="12.05"
              :target="12"
              :value-format="(v) => v.toFixed(3)"
              :height="340"
              :auto-resize="true"
            />
          </div>
          <ChptCodeBlock class="mt-4" :code="cavCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="BeeswarmChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="BeeswarmChart" title="Events" :rows="events" />
          <ApiTable of="BeeswarmChart" title="Slots" :rows="slots" />
          <ApiTable of="BeeswarmChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>點太多（每組上百筆、帶子又窄）時點會自動縮小；縮到最小仍放不下會在標題列提示，這時改用直方圖、箱型圖或山脊圖比較合適。一組超過 1,500 筆又放不下時不再一點一點推開，改成依密度散開，看得出分布的形狀。
            超出規格不只靠顏色：點加外框，tooltip、摘要與隱藏統計表都寫出「低於下限 / 高於上限」。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { BeeswarmChart, ChptButton, ChptCodeBlock, ChptSegmented } from '@/components/library'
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
const rand = mulberry32(11)
const normal = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand())
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d

const people = [
  { name: '王', mean: 48, sd: 2.5 },
  { name: '李', mean: 50, sd: 3 },
  { name: '林', mean: 47, sd: 2, spikes: 2 },
  { name: '張', mean: 52, sd: 2.8 },
  { name: '陳', mean: 56, sd: 5 },
]
let serial = 1
const operators = people.flatMap((p) =>
  Array.from({ length: 30 }, (_, i) => ({
    group: p.name,
    label: `#${String(serial++).padStart(3, '0')}`,
    value: round(p.spikes && i < p.spikes ? p.mean + 16 + rand() * 4 : p.mean + normal() * p.sd),
  })),
)
const opMean = ref('off')
const meanOptions = [
  { label: '只看中位數', value: 'off' },
  { label: '加上平均', value: 'on' },
]
const opLog = ref('')
const opSel = ref([])
const opRange = ref(null)
const opCode = `<BeeswarmChart
  :data="[{ group: '王', label: '#001', value: 48.2 }, …]"
  value-label="週期時間" unit="秒"
  :lsl="40" :usl="60" :target="50" show-mean auto-resize
  @point-click="(p) => …" @group-click="(g) => …"
  v-model:selected="picked"         // 選取的點（data 的索引）
  v-model:value-range="range"       // [55, 80] 或 null；沿數值軸拖曳設定
/>`

const cavities = Array.from({ length: 8 }, (_, c) =>
  Array.from({ length: 20 }, (_, i) => ({
    group: `#${c + 1}`,
    label: `件 ${i + 1}`,
    value: round(12 + (c === 5 ? 0.035 : (c - 3.5) * 0.004) + normal() * 0.012, 3),
  })),
).flat()
const cavCode = `<BeeswarmChart :data="cavities" orientation="vertical"
  value-label="孔徑" unit="mm" :lsl="11.95" :usl="12.05" :target="12"
  :value-format="(v) => v.toFixed(3)" :height="340" auto-resize />`

const props = [
  { name: 'data', type: 'BeeswarmDatum[]', def: '—', desc: '{ value, group?, label?, id?, color? }；非數值略過' },
  { name: 'groups', type: 'string[]', def: '[]', desc: '組的順序（沒列到的接在後面）；可列出沒有資料的組' },
  { name: 'orientation', type: "'horizontal' | 'vertical'", def: "'horizontal'", desc: '橫式：組是列、數值軸在下方；直式：組是欄、數值軸在左側' },
  { name: 'radius', type: 'number', def: '4', desc: '點的半徑；放不下時自動縮小' },
  { name: 'lsl / usl / target', type: 'number | null', def: 'null', desc: '規格下限、上限與目標線；超出規格的點改用警示色並加外框' },
  { name: 'showMedian', type: 'boolean', def: 'true', desc: '每組的中位數線' },
  { name: 'showMean', type: 'boolean', def: 'false', desc: '每組的平均（菱形）' },
  { name: 'domain', type: '[number, number] | null', def: 'null', desc: '數值範圍；不給時依資料與規格線' },
  { name: 'bandSize', type: 'number', def: '56', desc: '每組帶子的寬度（橫式時是每列高度）' },
  { name: 'width / height', type: 'number', def: '720 / 0', desc: '尺寸；height 0 = 橫式依組數自動、直式 320' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / valueLabel / unit', type: 'string', def: "''", desc: '標題、數值軸名稱、單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式（刻度、tooltip、統計表）' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建 tooltip（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
  { name: 'selected', type: 'number[]', def: '[]', desc: '已選的點（data 的索引；v-model:selected）；點擊或 Enter 切換' },
  { name: 'selectable', type: 'boolean', def: 'true', desc: '點擊時切換選取；false 時只觸發 point-click' },
  { name: 'valueRange', type: '[number, number] | null', def: 'null', desc: '框選的數值範圍（v-model:value-range）；沿數值軸拖曳設定' },
  { name: 'enableRangeSelect', type: 'boolean', def: 'true', desc: '沿數值軸拖曳框選範圍；鍵盤是 Shift + 方向鍵' },
]
const dataRows = [
  { name: 'BeeswarmDatum', type: '{ value, group?, label?, id?, color? }', def: '—', desc: 'label 是這一筆的名稱（序號、批號）；color 覆蓋這一點的顏色' },
  { name: 'BeeswarmPoint', type: '{ index, group, value, label, id?, color?, status }', def: '—', desc: "index 是在 data 的位置；status：'ok' | 'low' | 'high'" },
  { name: 'BeeswarmRangeSummary', type: '{ lo, hi, count, total, share, groups }', def: '—', desc: 'groups：每組 { name, count, n }' },
  { name: 'BeeswarmSelectionStats', type: '{ count, mean, min, max, out }', def: '—', desc: 'out 是超出規格的筆數' },
  { name: 'BeeswarmGroup', type: '{ name, points, stats }', def: '—', desc: 'stats：{ n, mean, median, min, max, below, above }；沒有資料時為 null' },
]
const events = [
  { name: 'point-click', params: '(point: BeeswarmPoint)', desc: '點一個點，或鍵盤選到後按 Enter / 空白鍵（同時切換選取）' },
  { name: 'update:selected', params: '(indices: number[])', desc: '選取改變；資料更新後換了位置時送出新的位置，不在了的從清單拿掉' },
  { name: 'update:valueRange', params: '(range: [number, number] | null)', desc: '框選範圍改變' },
  { name: 'range-select', params: '(summary: BeeswarmRangeSummary)', desc: '拖曳框出範圍時；清除不觸發' },
  { name: 'point-hover', params: '(point: BeeswarmPoint | null)', desc: '滑過或鍵盤移到一點；離開時為 null' },
  { name: 'group-click', params: '(group: BeeswarmGroup)', desc: '點組名。有接這個事件時，鍵盤也能用 Tab 走到組名，方向鍵換組、Enter 點擊' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [
  { name: 'tooltip', params: '{ tooltipData: BeeswarmPoint | null, tooltipVisible: boolean }', desc: '自訂 tooltip' },
]
const methods = [
  { name: 'groups()', type: '() => BeeswarmGroup[]', desc: '分組後的資料（組內依數值排序，含統計）' },
  { name: 'layoutInfo()', type: '() => { radius, overflow }', desc: '點的實際半徑與是否放不下' },
  { name: 'select(indices)', type: '(indices: number[]) => void', desc: '用程式設定選取（略過不存在的索引）' },
  { name: 'selection()', type: '() => BeeswarmPoint[]', desc: '目前選取的點' },
  { name: 'range()', type: '() => BeeswarmRangeSummary | null', desc: '框選範圍的摘要' },
  { name: 'selectRange(lo, hi)', type: '(lo: number | null, hi?: number) => void', desc: '用程式框選範圍；lo 為 null 時清除' },
]
const fns = [
  { name: 'beeswarmGroups(data, { order?, spec?, fallbackGroup? })', type: '→ BeeswarmGroup[]', def: '—', desc: '分組、判斷超規、算統計' },
  { name: 'beeswarmStats(points)', type: '→ BeeswarmStats | null', def: '—', desc: '筆數、平均、中位數、範圍、超規筆數' },
  { name: 'beeswarmStatus(value, spec)', type: "→ 'ok' | 'low' | 'high'", def: '—', desc: '和規格比較' },
  { name: 'beeswarmDomain(groups, extra?)', type: '→ [number, number]', def: '—', desc: '含規格線的數值範圍；只有一個值時往兩側撐開' },
  { name: 'swarmOffsets(positions, radius, gap?)', type: '→ number[]', def: '—', desc: '每一點離中線的偏移（像素），互不重疊' },
  { name: 'beeswarmRangeSummary(groups, lo, hi)', type: '→ BeeswarmRangeSummary', def: '—', desc: '範圍內（含端點）的筆數，整體與各組' },
  { name: 'beeswarmSelectionStats(points)', type: '→ BeeswarmSelectionStats | null', def: '—', desc: '選取點的平均、範圍與超規筆數' },
  { name: 'fitSwarm(groupPositions, radius, maxOffset, minRadius?)', type: '→ { radius, offsets, overflow }', def: '—', desc: '放不下時縮小點；仍放不下回報 overflow，一組超過 1,500 筆時改成依密度散開' },
]
</script>
