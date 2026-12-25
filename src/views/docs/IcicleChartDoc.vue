<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">IcicleChart 冰柱圖</h1>
        <p class="text-lg text-content-secondary">
          有層級的分解（廠 → 線 → 停機原因、事業部 → 產品 → 料號）一層一欄、由左往右拆開，矩形高度和數值成正比。
          點一塊就放大到那一層往下看，麵包屑隨時回到上層。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="downtime" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">本週停機分鐘（廠區 → 線別 → 原因 → 細項）</h2>
        <p class="text-sm text-content-secondary mb-4">
          第一層各一個顏色，越深的層級越淡。資料有四層，但一次只顯示 3 欄（<code>levels</code>），
          <strong>點一塊</strong>放大後更深的細項才出現（<code>v-model:focus-path</code>）；點最左欄或麵包屑回上層。
          滑過時強調它的上層與下層。Tab 進圖後 ← → 換層、↑ ↓ 同欄移動、Enter 放大、Esc 回上一層。
          右上的搜尋框（<code>v-model:highlight</code>）在整棵樹裡找名稱，例如「馬達」：還沒放大到的深層細項也找得到，點一筆結果就放大到它的上一層。
        </p>
        <div class="grid gap-4 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <IcicleChart
              v-model:focus-path="focus"
              v-model:highlight="query"
              :data="downtime"
              title="本週停機"
              unit="分"
              :height="380"
              :auto-resize="true"
              @node-click="(n) => (log = `${n.path.join(' › ') || '全廠'}：${n.value} 分（佔全部 ${(n.rootShare * 100).toFixed(1)}%）`)"
            />
          </div>
          <div class="text-sm text-content-secondary space-y-2">
            <p>搜尋：<code>{{ JSON.stringify(query) }}</code></p>
            <p>目前層級：<strong class="text-content-primary">{{ focus.length ? focus.join(' › ') : '全廠' }}</strong></p>
            <div class="flex flex-wrap gap-2">
              <ChptButton size="sm" is-outline @click="focus = ['二廠', 'SMT-3']">跳到 二廠 › SMT-3</ChptButton>
              <ChptButton size="sm" is-outline :disabled="!focus.length" @click="focus = []">回到全廠</ChptButton>
            </div>
            <p aria-live="polite">{{ log || '（點一塊）' }}</p>
          </div>
        </div>
        <ChptCodeBlock class="mt-4" :code="dCode" />
      </section>

      <section id="revenue" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">營收結構（自訂顏色、兩欄）</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>colors</code> 依第一層順序取色；<code>:levels="2"</code> 只看兩層，往下一層要點進去；
            <code>value-format</code> 把金額換成「百萬」。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <IcicleChart
              :data="revenue"
              title="本季營收"
              :levels="2"
              :colors="['rgb(var(--t-chart-2))', 'rgb(var(--t-chart-4))', 'rgb(var(--t-chart-6))']"
              :value-format="(v) => `${(v / 1e6).toFixed(1)} 百萬`"
              :height="300"
              :auto-resize="true"
            />
          </div>
          <ChptCodeBlock class="mt-4" :code="rCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="IcicleChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="IcicleChart" title="Events" :rows="events" />
          <ApiTable of="IcicleChart" title="Slots" :rows="slots" />
          <ApiTable of="IcicleChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>層級多、要一層一層往下鑽、名稱又長時。
            同樣的資料用旭日圖（SunburstChart）比較好看但角度難比較；只看一層的大小請用矩形樹圖（TreemapChart）；
            強調「裝在裡面」的感覺請用圓堆積圖（CirclePackChart）。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, IcicleChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const CAUSES = {
  設備故障: ['馬達', '感測器', '氣壓'],
  換線: ['換料', '換治具'],
  待料: ['來料延遲', '備料不足'],
  品質異常: ['首件不合格', '製程調整'],
}
const causeData = (seed) =>
  Object.entries(CAUSES).map(([c, subs], ci) => ({
    name: c,
    children: subs.map((s, si) => ({ name: s, value: ((seed * (ci + 2) * (si + 3)) % 47) + 8 })),
  }))
const downtime = {
  name: '全廠',
  children: [
    { name: '一廠', children: [{ name: 'SMT-1', children: causeData(5) }, { name: 'SMT-2', children: causeData(7) }, { name: 'DIP-1', children: causeData(3) }] },
    { name: '二廠', children: [{ name: 'SMT-3', children: causeData(11) }, { name: 'SMT-4', children: causeData(13) }] },
    { name: '三廠', children: [{ name: '組裝-1', children: causeData(2) }, { name: '組裝-2', children: causeData(9) }] },
  ],
}
const focus = ref([])
const query = ref('')
const log = ref('')
const dCode = `<IcicleChart
  v-model:focus-path="focus"   // [] = 全部；['二廠', 'SMT-3'] = 放大到那一層
  v-model:highlight="query"    // 搜尋名稱；符合的加框，點結果跳到它所在的那一層
  :data="{ name: '全廠', children: [{ name: '一廠', children: [{ name: 'SMT-1', children: [{ name: '設備故障', children: [{ name: '馬達', value: 30 }, …] }] }] }, …] }"
  unit="分"
  :levels="3"                  // 一次最多 3 欄
  @node-click="(n) => …"       // n = { name, path, value, share, rootShare, … }
/>`

const products = (names, base) => names.map((n, i) => ({ name: n, value: Math.round(base * (1 + ((i * 7) % 5) / 3)) }))
const revenue = {
  name: '全公司',
  children: [
    { name: '工控事業部', children: [{ name: '控制器', children: products(['PLC-A', 'PLC-B', 'PLC-C'], 8e6) }, { name: '人機介面', children: products(['HMI-7', 'HMI-10'], 5e6) }] },
    { name: '電源事業部', children: [{ name: '電源模組', children: products(['PM-1', 'PM-2', 'PM-3', 'PM-4'], 4e6) }, { name: '變壓器', children: products(['TR-S', 'TR-L'], 3e6) }] },
    { name: '服務', children: [{ name: '保固', value: 6e6 }, { name: '維修', value: 4.5e6 }] },
  ],
}
const rCode = `<IcicleChart :data="revenue" :levels="2"
  :colors="['rgb(var(--t-chart-2))', 'rgb(var(--t-chart-4))', 'rgb(var(--t-chart-6))']"
  :value-format="(v) => \`\${(v / 1e6).toFixed(1)} 百萬\`" />`

const props = [
  { name: 'data', type: 'IcicleDatum | null', def: '—', desc: '{ name, value?, children? } 樹狀資料；有 children 時數值由子節點加總' },
  { name: 'focusPath', type: 'string[]', def: '[]', desc: '放大到的節點路徑（v-model:focus-path）；路徑不存在時退回最近的祖先，資料更新後又有了就回到那一層' },
  { name: 'levels', type: 'number', def: '3', desc: '一次最多顯示幾欄（含最左的焦點欄，焦點欄只佔半欄寬）；寬度小於 420px 時最多 2 欄' },
  { name: 'colors', type: 'string[] | null', def: 'null', desc: '第一層的顏色（依數值由大到小的順序）；不給時用圖表預設色' },
  { name: 'highlight', type: 'string', def: "''", desc: '搜尋關鍵字：符合的節點加框、其他淡化，圖下方列出結果（v-model:highlight）' },
  { name: 'searchable', type: 'boolean', def: 'true', desc: '顯示搜尋框' },
  { name: 'duration', type: 'number', def: '450', desc: '放大動畫毫秒（使用者設定減少動態時不播）' },
  { name: 'width / height', type: 'number', def: '640 / 360', desc: '寬高（autoResize 時寬度跟著容器）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／數值單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'IcicleDatum', type: '{ name, value?, children? }', def: '—', desc: '數值 0 或負數的節點不畫' },
  { name: 'IcicleNode', type: '{ id, name, path, depth, value, v0, v1, share, rootShare, childIds, height }', def: '—', desc: 'share 佔上一層、rootShare 佔全部；v0～v1 是在數值軸上的範圍（0～1）' },
]
const events = [
  { name: 'node-click', params: '(node: IcicleNode)', desc: '點任一塊或鍵盤 Enter（有子層的會放大、點最左欄回上一層）' },
  { name: 'node-hover', params: '(node: IcicleNode | null)', desc: '滑過或鍵盤移到的節點；離開時為 null' },
  { name: 'update:focusPath', params: '(path: string[])', desc: '放大或回上一層（v-model）' },
  { name: 'update:highlight', params: '(query: string)', desc: '輸入或清除搜尋' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: IcicleNode | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'zoomTo(path)', type: '(path: string[]) => void', desc: '放大到某個路徑；[] 回到全部' },
  { name: 'zoomOut()', type: '() => boolean', desc: '回上一層；已在最上層時回傳 false' },
  { name: 'focusPath()', type: '() => string[]', desc: '目前放大到的路徑' },
  { name: 'nodes()', type: '() => IcicleNode[]', desc: '所有節點（含版面位置）' },
  { name: 'search(query) / clearSearch()', type: '(query: string) => void / () => void', desc: '搜尋／清除搜尋' },
  { name: 'matches()', type: '() => IcicleNode[]', desc: '符合搜尋的節點（依數值由大到小）' },
]
const fns = [
  { name: 'icicleLayout(data)', type: '→ IcicleNode[]', def: '—', desc: '分層版面、加總與佔比（先根後子，同層依數值排序）' },
  { name: 'findIcicleNode(nodes, path)', type: '→ IcicleNode | undefined', def: '—', desc: '依路徑找節點，不存在時退回祖先' },
  { name: 'icicleView(node, levels) / lerpView(a, b, p)', type: '→ IcicleView', def: '—', desc: '放大到某節點的視窗／兩個視窗之間內插（動畫）' },
  { name: 'icicleStep(nodes, cur, move, within?)', type: '→ IcicleNode', def: '—', desc: "鍵盤移動：'parent' | 'child' | 'prev' | 'next'" },
  { name: 'searchIcicle(nodes, query)', type: '→ IcicleNode[]', def: '—', desc: '名稱包含關鍵字的節點（不分大小寫、不含根），依數值由大到小' },
]
</script>
