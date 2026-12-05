<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">EnergyLoadChart 用電負載圖</h1>
        <p class="text-lg text-content-secondary">
          工廠用電的帳單取決於兩件事：<strong>什麼時段用電</strong>（時間電價的尖峰、半尖峰、離峰）與<strong>最高需量</strong>（15 分鐘平均需量的最大值，超過契約容量要罰）。
          這張圖用 15 分鐘需量曲線疊上時段底色與契約容量線，標出超約區間與最高需量，並彙總用電量、負載率與各時段電費。
        </p>
        <p class="mt-3 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/EnergyLoadChart.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。
          它帶有特定的業務假設，請複製到專案後依實際需求修改。
        </p>
      </div>

      <section id="week" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">一週需量：週三下午超約</h2>
        <p class="text-sm text-content-secondary mb-4">
          平日兩班生產，週六半天、週日只有基載。週三 14:00 空壓機與熱處理爐同時啟動，連續 3 個區間超過契約容量 900 kW；週四上午也有一次短暫超約。
          切到「每日疊圖」可以比較每天的負載形狀，點下方日期切換要強調的那一天（底色依那天的星期判斷時段）。
        </p>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <EnergyLoadChart v-model:view="view" :data="week" :contract-kw="900" title="一廠 11/23 – 11/29 需量" :auto-resize="true" />
          <p class="mt-2 text-xs text-content-secondary">目前檢視：{{ view === 'timeline' ? '時間軸' : '每日疊圖' }}</p>
        </div>
        <ChptCodeBlock class="mt-4" :code="sample" />
      </section>

      <section id="custom" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">單日、二段式電價、自訂電費格式</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>tou</code> 可以換成自己的電價表：這裡用二段式（07:30 – 22:30 尖峰、其餘離峰），契約容量 1,000 kW，所以同一天沒有超約。
            單日資料只有時間軸檢視。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <EnergyLoadChart :data="wednesday" :tou="twoPeriod" :contract-kw="1000" :cost-format="(v) => `NT$ ${Math.round(v).toLocaleString()}`" :height="260" title="週三（二段式電價）" :auto-resize="true" />
          </div>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="EnergyLoadChart" title="Props" :rows="props" />
          <ApiTable of="EnergyLoadChart" title="Events" :rows="events" />
          <ApiTable of="EnergyLoadChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="型別與計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>預設電價（DEFAULT_TOU）只是示意的三段式，費率與時段請換成實際適用的電價表；基本電費、功率因數調整與超約罰款不在計算範圍內。
            時段依瀏覽器的本地時間判斷，資料的時間請帶時區（例如 ISO 字串加 <code>+08:00</code>）。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock } from '@/components/library'
import { EnergyLoadChart } from '@/examples'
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
const rand = mulberry32(42)
function loadAt(day, h) {
  // day：0 = 週一 … 6 = 週日
  if (day === 6) return 300
  if (day === 5) return h >= 8 && h < 13 ? 520 : 330
  if (h >= 8 && h < 17) return h >= 12 && h < 13 ? 610 : 760
  if (h >= 17 && h < 22) return 560
  if (h >= 7 && h < 8) return 480
  return 320
}
const week = []
for (let day = 0; day < 7; day++) {
  for (let m = 0; m < 1440; m += 15) {
    const h = m / 60
    let kw = loadAt(day, h) + (rand() * 2 - 1) * 28
    if (day === 2 && h >= 14 && h < 14.75) kw += 175 // 週三：空壓機與熱處理爐同時啟動
    if (day === 3 && h === 10.25) kw += 165
    week.push({ t: new Date(2026, 10, 23 + day, 0, m), kw: Math.round(kw) })
  }
}
const view = ref('timeline')
const wednesday = week.slice(2 * 96, 3 * 96)
const twoPeriod = [
  { key: 'peak', label: '尖峰', rate: 5.2, ranges: [[7.5, 22.5]] },
  { key: 'off', label: '離峰', rate: 2.1, ranges: [[0, 24]] },
]

const sample = `<EnergyLoadChart
  :data="data"            // [{ t: Date | string | number, kw }]，15 分鐘一筆
  :contract-kw="900"      // 契約容量
  :tou="periods"          // 時間電價（預設 DEFAULT_TOU 三段式示意）
  v-model:view="view"     // 'timeline' | 'overlay'
/>`
const props = [
  { name: 'data', type: 'EnergyInterval[]', def: '—', desc: '每個區間的需量（kW），依時間排序' },
  { name: 'contractKw', type: 'number | null', def: 'null', desc: '契約容量；給了才畫容量線並計算超約' },
  { name: 'tou', type: 'TouPeriod[]', def: 'DEFAULT_TOU', desc: '時間電價時段；空陣列時不算電費、不畫底色' },
  { name: 'intervalMinutes', type: 'number', def: '15', desc: '區間長度（分鐘），用來換算度數' },
  { name: 'view', type: "'timeline' | 'overlay'", def: "'timeline'", desc: '時間軸或每日疊圖（v-model:view）；單日資料固定時間軸' },
  { name: 'costFormat', type: '(v: number) => string', def: '千分位整數', desc: '電費格式' },
  { name: 'width', type: 'number', def: '860', desc: '寬度（autoResize 時忽略）' },
  { name: 'height', type: 'number', def: '300', desc: '圖的高度' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const events = [
  { name: 'update:view', params: '(view)', desc: '切換檢視' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const methods = [
  { name: 'stats()', type: '() => DemandStats', desc: '用電量、最高需量與其索引、平均需量、負載率' },
  { name: 'cost()', type: '() => TouCost', desc: '各時段的度數、電費、最高需量與合計' },
  { name: 'over()', type: '() => OverContract', desc: '超約區間的索引、次數、最高需量、最多超出多少' },
]
const fns = [
  { name: 'EnergyInterval', type: '{ t: Date | string | number, kw }', def: '—', desc: 't 是區間開始時間' },
  { name: 'TouPeriod', type: '{ key, label?, rate, ranges: [start, end][], weekdays? }', def: '—', desc: 'ranges 是小時（可含小數）；依序比對，都不符合時歸最後一段' },
  { name: 'demandStats(data, intervalMinutes?)', type: '→ DemandStats', def: '—', desc: '負載率 = 平均需量 / 最高需量' },
  { name: 'touCost(data, tou?, intervalMinutes?)', type: '→ TouCost', def: '—', desc: '度數 = kW × 分鐘 / 60，電費 = 度數 × 費率' },
  { name: 'overContract(data, contractKw)', type: '→ OverContract', def: '—', desc: '需量大於契約容量的區間' },
  { name: 'touPeriodAt(t, tou?)', type: '→ TouPeriod | null', def: '—', desc: '某個時間點的時段' },
  { name: 'splitEnergyByDay(data)', type: '→ EnergyDay[]', def: '—', desc: '依本地日期分組（每日疊圖用）' },
]
</script>
