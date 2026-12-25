<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">CirclePackChart 圓堆積圖</h1>
        <p class="text-lg text-content-secondary">
          有層級的組成（廠 → 線 → 站、倉庫 → 類別 → 料號）每個節點一個圓，子節點裝在父節點裡。
          點一個圓就放大進去看細節，麵包屑隨時回到上層。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="defects" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">本月不良（廠區 → 線別 → 不良類別）</h2>
        <p class="text-sm text-content-secondary mb-4">
          第一層各一個顏色，最內層的圓面積和件數成正比。<strong>點一個圓</strong>放大進去（<code>v-model:focus-path</code>），
          點空白處或麵包屑回到上層；點最內層的圓發 <code>node-click</code>。
          Tab 進圖後 ← → 在同層切換、Enter 放大或選取、Esc 回上一層。
          右上的搜尋框（<code>v-model:highlight</code>）在整棵樹裡找名稱，例如「空焊」：符合的圓加粗框、其他淡化（還在更深層沒畫出來的，用虛線框標出它在哪個圓裡），點一筆結果就放大到它所在的那一層。
        </p>
        <div class="grid gap-4 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <CirclePackChart
              v-model:focus-path="focus"
              v-model:highlight="query"
              :data="defects"
              title="本月不良"
              unit="件"
              :size="520"
              :auto-resize="true"
              @node-click="(n) => (log = `${n.path.join(' › ')}：${n.value} 件（佔該線 ${(n.share * 100).toFixed(1)}%）`)"
            />
          </div>
          <div class="text-sm text-content-secondary space-y-2">
            <p>搜尋：<code>{{ JSON.stringify(query) }}</code></p>
            <p>目前層級：<strong class="text-content-primary">{{ focus.length ? focus.join(' › ') : '全廠' }}</strong></p>
            <div class="flex flex-wrap gap-2">
              <ChptButton size="sm" is-outline @click="focus = ['二廠', 'SMT-3']">跳到 二廠 › SMT-3</ChptButton>
              <ChptButton size="sm" is-outline :disabled="!focus.length" @click="focus = []">回到全廠</ChptButton>
            </div>
            <p aria-live="polite">{{ log || '（點最內層的圓）' }}</p>
          </div>
        </div>
        <ChptCodeBlock class="mt-4" :code="dCode" />
      </section>

      <section id="stock" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">庫存金額（自訂顏色、數值格式）</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>colors</code> 依第一層名稱指定顏色；<code>value-format</code> 把金額換成「萬」。
            小的圓不寫標籤（<code>label-min-radius</code>），放大進去就看得到。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <CirclePackChart
              :data="stock"
              title="各倉庫存金額"
              :colors="{ 原料倉: 'rgb(var(--t-chart-2))', 成品倉: 'rgb(var(--t-chart-4))', 備品倉: 'rgb(var(--t-chart-6))' }"
              :value-format="(v) => `${(v / 10000).toFixed(1)} 萬`"
              :size="420"
              :auto-resize="true"
            />
          </div>
          <ChptCodeBlock class="mt-4" :code="sCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="CirclePackChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="CirclePackChart" title="Events" :rows="events" />
          <ApiTable of="CirclePackChart" title="Slots" :rows="slots" />
          <ApiTable of="CirclePackChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>要強調「層級」與「點進去看細節」時。要精確比較大小請用矩形樹圖（TreemapChart），空間利用率較高；
            一層一層往外看比例請用旭日圖（SunburstChart）。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, CirclePackChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const KINDS = ['空焊', '短路', '偏移', '少件', '異物']
const lineData = (seed, scale) =>
  KINDS.map((k, i) => ({ name: k, value: Math.round(((seed * (i + 3)) % 17 + 3) * scale * (i === 0 ? 2.2 : 1)) }))
const defects = {
  name: '全廠',
  children: [
    { name: '一廠', children: [{ name: 'SMT-1', children: lineData(5, 4) }, { name: 'SMT-2', children: lineData(7, 3) }, { name: 'DIP-1', children: lineData(3, 2) }] },
    { name: '二廠', children: [{ name: 'SMT-3', children: lineData(11, 5) }, { name: 'SMT-4', children: lineData(13, 2) }] },
    { name: '三廠', children: [{ name: '組裝-1', children: lineData(2, 3) }, { name: '組裝-2', children: lineData(9, 2) }] },
  ],
}
const focus = ref([])
const query = ref('')
const log = ref('')
const dCode = `<CirclePackChart
  v-model:focus-path="focus"     // [] = 全部；['二廠', 'SMT-3'] = 放大到那一層
  v-model:highlight="query"      // 搜尋名稱；符合的加框，點結果跳到它所在的那一層
  :data="{ name: '全廠', children: [{ name: '一廠', children: [{ name: 'SMT-1', children: [{ name: '空焊', value: 40 }, …] }] }, …] }"
  unit="件"
  @node-click="(n) => …"         // n = { name, path, value, share, rootShare, … }
/>`

const items = (prefix, n, base) => Array.from({ length: n }, (_, i) => ({ name: `${prefix}-${String(i + 1).padStart(3, '0')}`, value: Math.round(base * (1 + ((i * 37) % 11) / 4)) }))
const stock = {
  name: '全部倉庫',
  children: [
    { name: '原料倉', children: [{ name: 'PCB', children: items('PCB', 6, 180000) }, { name: 'IC', children: items('IC', 9, 260000) }, { name: '被動元件', children: items('RC', 12, 30000) }] },
    { name: '成品倉', children: [{ name: '控制板', children: items('CB', 5, 420000) }, { name: '電源模組', children: items('PM', 4, 310000) }] },
    { name: '備品倉', children: [{ name: '吸嘴', children: items('NZ', 8, 12000) }, { name: '飛達', children: items('FD', 5, 45000) }] },
  ],
}
const sCode = `<CirclePackChart :data="stock"
  :colors="{ 原料倉: 'rgb(var(--t-chart-2))', 成品倉: 'rgb(var(--t-chart-4))' }"
  :value-format="(v) => \`\${(v / 10000).toFixed(1)} 萬\`" />`

const props = [
  { name: 'data', type: 'CirclePackDatum | null', def: '—', desc: '{ name, value?, children? } 樹狀資料；有 children 時數值由子節點加總' },
  { name: 'focusPath', type: 'string[]', def: '[]', desc: '放大到的節點路徑（v-model:focus-path）；路徑不存在時退回最近的祖先，資料更新後又有了就回到那一層' },
  { name: 'colors', type: 'Record<string, string>', def: '{}', desc: '第一層顏色（依名稱）；沒給的用預設色盤' },
  { name: 'padding', type: 'number', def: '3', desc: '父圓與子圓之間的間隔（px）' },
  { name: 'size', type: 'number', def: '480', desc: '直徑上限（px）；autoResize 時不超過容器寬度' },
  { name: 'labelMinRadius', type: 'number', def: '16', desc: '半徑小於這個值不寫標籤' },
  { name: 'highlight', type: 'string', def: "''", desc: '搜尋關鍵字：符合的圓加粗框、其他淡化，圖下方列出結果（v-model:highlight）' },
  { name: 'searchable', type: 'boolean', def: 'true', desc: '顯示搜尋框' },
  { name: 'duration', type: 'number', def: '450', desc: '放大動畫毫秒（使用者設定減少動態時不播）' },
  { name: 'width', type: 'number', def: '520', desc: '寬度（autoResize 時跟著容器）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／數值單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'CirclePackDatum', type: '{ name, value?, children? }', def: '—', desc: '數值 0 或負數的節點不畫' },
  { name: 'CirclePackNodeEvent', type: '{ name, path, depth, value, share, rootShare, children }', def: '—', desc: 'share 佔上一層、rootShare 佔全部；children 是子節點數' },
]
const events = [
  { name: 'node-click', params: '(node: CirclePackNodeEvent)', desc: '點最內層的圓或鍵盤 Enter（有子節點的圓會放大，不發這個事件）' },
  { name: 'node-hover', params: '(node: CirclePackNodeEvent | null)', desc: '滑過或鍵盤移到的節點；離開時為 null' },
  { name: 'update:focusPath', params: '(path: string[])', desc: '放大或回上一層（v-model）' },
  { name: 'update:highlight', params: '(query: string)', desc: '輸入或清除搜尋' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: CirclePackNodeEvent | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'zoomTo(path)', type: '(path: string[]) => void', desc: '放大到某個路徑；[] 回到全部' },
  { name: 'zoomOut()', type: '() => void', desc: '回上一層' },
  { name: 'focusPath()', type: '() => string[]', desc: '目前放大到的路徑' },
  { name: 'nodes()', type: '() => PackNode[]', desc: '所有節點（版面座標以 1000 × 1000 計）' },
  { name: 'search(query) / clearSearch()', type: '(query: string) => void / () => void', desc: '搜尋／清除搜尋' },
  { name: 'matches()', type: '() => PackNode[]', desc: '符合搜尋的節點（依數值由大到小）' },
]
const fns = [
  { name: 'packLayout(data, size, padding?)', type: '→ PackNode[]', def: '—', desc: '圓堆積位置、加總與佔比（先根後子，同層依數值排序）' },
  { name: 'findPackNode(nodes, path)', type: '→ PackNode | undefined', def: '—', desc: '依路徑找節點，不存在時退回祖先' },
  { name: 'searchPack(nodes, query)', type: '→ PackNode[]', def: '—', desc: '名稱包含關鍵字的節點（不分大小寫、不含根），依數值由大到小' },
  { name: 'packView(node) / packLabelFit(text, r)', type: '→ [x, y, d] / string', def: '—', desc: '放大到某節點的視窗／依半徑裁切標籤' },
]
</script>
