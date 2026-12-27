<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">ReliabilityGrowthChart 可靠度成長圖</h1>
        <p class="text-lg text-content-secondary">
          樣機測試或新機導入時，一邊跑一邊修，故障應該越來越少。Crow-AMSAA 模型假設累積故障數 N(t) = λt<sup>β</sup>，
          畫在 log-log 座標上是一條直線，斜率 β 小於 1 就表示可靠度在成長。標上改善點（設計變更、對策導入），可以看出改善前後的 β 有沒有變小；
          給了目標 MTBF，就能推估還要測多久。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="prototype" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">樣機測試：900 小時導入設計變更</h2>
        <p class="text-sm text-content-secondary mb-4">
          測試到 3,000 小時共 21 次故障。900 小時更換了散熱設計，之後的斜率明顯變緩（β 從約 0.75 降到約 0.4）。
          目標 MTBF 500 小時：用改善後的趨勢推估，虛線延伸到達成的時間點。點一下圖面或用下方輸入框可以加入改善點，表格裡可以移除；
          試著把改善點移除，看看只用一條線估計時 β 與推估時間差多少。
          <strong>滑過故障點</strong>看第幾次故障、累計與瞬時 MTBF，<strong>點故障點</strong>選取（<code>v-model:selected</code>），滑過或點表格的區段可強調那一段。
          Tab 進圖後 ← → 逐次故障、Enter 選取、C 在這次故障設或取消改善點、Esc 依序關閉提示、清選取、清強調。
        </p>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <ReliabilityGrowthChart
            v-model:change-points="changes"
            v-model:selected="picked"
            :failures="proto"
            :end-time="3000"
            :mtbf-target="500"
            title="樣機 B2 可靠度測試"
            :auto-resize="true"
          />
          <p class="mt-2 text-xs text-content-secondary">
            改善點：{{ changes.length ? changes.join('、') : '無' }}<span class="ml-3">選取：{{ picked === null ? '無' : `第 ${picked + 1} 次故障` }}</span>
          </p>
        </div>
        <ChptCodeBlock class="mt-4" :code="sample" />
      </section>

      <section id="field" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">現場故障：β 大於 1（唯讀）</h2>
          <p class="text-sm text-content-secondary mb-4">
            同樣的方法也能用在現場設備：把一台（或一群同型）設備的故障依累積運轉時間排列。這組資料的 β 大於 1，故障越來越頻繁，
            表示設備在老化，該檢討保養週期或汰換，而不是等它自己變好。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <ReliabilityGrowthChart :failures="field" :end-time="20000" unit="h" :height="300" title="空壓機 AC-3（現場）" readonly :auto-resize="true" />
          </div>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="ReliabilityGrowthChart" title="Props" :rows="props" />
          <ApiTable of="ReliabilityGrowthChart" title="Events" :rows="events" />
          <ApiTable of="ReliabilityGrowthChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>β、λ 用最大概似法估計；每段至少要 2 次故障才會估計。分段模型用絕對時間（區段 (a, b] 的期望故障數 = λ(b<sup>β</sup> − a<sup>β</sup>)），
            所以改善後的 λ 不能直接和改善前比較，請看 β 與瞬時 MTBF。β 介於 0.95 與 1.05 之間顯示為「持平」。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, ReliabilityGrowthChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 固定的小擾動，讓範例資料每次都一樣
const jitter = (i) => ((i * 7919) % 11) / 11 - 0.45
// 改善前：N(t) = 0.08 t^0.75；改善後（900 小時起）：β = 0.4、λ = 0.85
const before = Array.from({ length: 13 }, (_, i) => Math.round(((i + 0.5 + jitter(i) * 0.6) / 0.08) ** (1 / 0.75)))
const after = Array.from({ length: 8 }, (_, k) => Math.round(((k + 0.5 + jitter(k + 20) * 0.6) / 0.85 + 900 ** 0.4) ** (1 / 0.4)))
const proto = [...before, ...after]
const changes = ref([900])
const picked = ref(null)
// 現場：N(t) = 0.0002 t^1.15，β > 1
const field = Array.from({ length: 17 }, (_, i) => Math.round(((i + 0.5 + jitter(i + 40) * 0.6) / 0.0002) ** (1 / 1.15)))

const sample = `<ReliabilityGrowthChart
  :failures="[18, 45, 96, …]"         // 各次故障的累積運轉時間
  :end-time="3000"                     // 測試結束時間（定時截尾）
  v-model:change-points="changes"      // 改善點，例如 [900]
  v-model:selected="picked"            // 選取的故障（從 0 起算）
  :mtbf-target="500"
/>`
const props = [
  { name: 'failures', type: 'number[]', def: '—', desc: '各次故障發生時的累積運轉時間（會自動排序、略過 0 與非數值）' },
  { name: 'endTime', type: 'number | null', def: 'null', desc: '觀測結束時間；沒給時用最後一次故障' },
  { name: 'changePoints', type: 'number[]', def: '[]', desc: '改善點（v-model:changePoints），前後分段各自估計；沒綁時自己記著' },
  { name: 'mtbfTarget', type: 'number | null', def: 'null', desc: '目標 MTBF；用最後一段推估達成時間' },
  { name: 'unit', type: 'string', def: '語系（小時）', desc: '時間單位' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '不能新增或移除改善點' },
  { name: 'selected', type: 'number | null', def: 'null', desc: '選取的故障（依時間排序後的序號，從 0 起算，v-model:selected）' },
  { name: 'width', type: 'number', def: '760', desc: '寬度（autoResize 時忽略）' },
  { name: 'height', type: 'number', def: '360', desc: '圖的高度' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有故障資料時的文字' },
]
const events = [
  { name: 'update:changePoints', params: '(points)', desc: '新增或移除改善點（已排序）' },
  { name: 'point-hover', params: '(point: ReliabilityGrowthPoint | null)', desc: '滑過或鍵盤移到的故障；離開時為 null' },
  { name: 'point-click', params: '(point: ReliabilityGrowthPoint)', desc: '點故障點或 Enter' },
  { name: 'update:selected', params: '(index: number | null)', desc: '選取改變（v-model）；資料更新後這一筆換了位置時送出新的位置，不在了送出 null' },
  { name: 'segment-click', params: '(index: number)', desc: '點表格的區段按鈕' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const methods = [
  { name: 'segments()', type: '() => GrowthSegment[]', desc: '各區段：起訖、故障時間、之前的累積故障數、估計結果' },
  { name: 'current()', type: '() => CrowFit | null', desc: '最後一段的估計結果' },
  { name: 'point(k)', type: '(k: number) => ReliabilityGrowthPoint | null', desc: '第 k 個故障（從 0 起算）：{ index, count, time, cumMtbf, segment, instMtbf }' },
]
const fns = [
  { name: 'crowAmsaa(times, end?, start?)', type: '→ CrowFit | null', def: '—', desc: '區段 (start, end] 的 β、λ 最大概似估計' },
  { name: 'crowExpected(fit, t)', type: '→ number', def: '—', desc: '區段起點到 t 的期望故障數' },
  { name: 'instantMtbf(fit, t?)', type: '→ number', def: '—', desc: '瞬時 MTBF = 1 / (λβt^(β−1))，t 預設區段終點' },
  { name: 'timeToMtbf(fit, target)', type: '→ number | null', def: '—', desc: '達到目標 MTBF 的累積時間；β ≥ 1 時為 null' },
  { name: 'growthSegments(times, changePoints?, end?)', type: '→ GrowthSegment[]', def: '—', desc: '依改善點分段並各自估計' },
]
</script>
