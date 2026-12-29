<!--
  模板：元件的文件。例子是 ChptComponent.template.vue 的 ChptXxx，API 表已經跟它對過一次（npm run check:doc-api）。

  - 加進現有的頁面（多數情況）：只複製 <section> 那一段和它用到的資料；頁面第二段起，裡面再包一層 <DocLazy>，捲到才畫
  - 新的一頁：整份複製成 src/views/docs/components/你的名稱Docs.vue，再加路由與側邊欄（SKILL.md 的「文件」）
  - 圖表是一張圖一頁：照 src/views/docs/DotPlotChartDoc.vue
-->
<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="mb-4 flex items-center space-x-4">
        <span class="text-3xl" aria-hidden="true">🧩</span>
        <h1 class="text-4xl font-bold text-content-primary">這一頁的名稱</h1>
      </div>
      <p class="max-w-4xl text-lg text-content-secondary">這一頁有哪些元件，各自用在哪裡。</p>
    </div>

    <!-- 模板：id 是側邊欄、搜尋、網址 # 要跳到的地方 -->
    <section id="chpt-xxx" class="mb-12 scroll-mt-24 rounded-xl border border-stroke-light bg-surface-primary p-4 shadow-md sm:p-8">
      <h2 class="mb-2 text-2xl font-bold text-content-primary">ChptXxx 中文名稱</h2>
      <p class="mb-4 text-sm text-content-secondary"><strong>使用時機：</strong>什麼情況用它，跟相近的元件怎麼選。</p>
      <p class="mb-4 text-sm text-content-secondary">
        <strong>引入：</strong><code class="rounded bg-surface-tertiary px-1 py-0.5">import { ChptXxx } from '@/components/library'</code>
      </p>

      <!-- 模板：放真的能操作的範例，旁邊看得到現在的值 -->
      <div class="flex flex-wrap items-start gap-6 rounded-lg border border-stroke-light bg-surface-secondary p-4">
        <ChptXxx v-model="orderNo" label="工單號" placeholder="WO-2026-0001" icon="search" :error-text="error" @submit="search">查詢</ChptXxx>
        <ChptXxx model-value="WO-2026-0001" label="停用" disabled />
      </div>
      <p class="mt-2 text-sm text-content-secondary">目前的內容：{{ orderNo || '（空白）' }}；查詢了：{{ searched || '（還沒）' }}</p>

      <ChptCodeBlock class="mt-6" :code="sample" />
      <ApiTable of="ChptXxx" title="Props" :rows="propRows" />
      <ApiTable of="ChptXxx" title="Events" :rows="eventRows" />
      <ApiTable of="ChptXxx" title="Slots" :rows="slotRows" />
      <ApiTable of="ChptXxx" title="方法（ref）" :rows="methodRows" />
    </section>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { ChptCodeBlock, ChptXxx } from '@/components/library'
import ApiTable from './_ApiTable.vue'

const orderNo = ref('')
const searched = ref('')
const error = ref('')
function search(text) {
  error.value = text.startsWith('WO-') ? '' : '工單號要以 WO- 開頭'
  if (!error.value) searched.value = text
}

const sample = `<ChptXxx v-model="orderNo" label="工單號" icon="search" :error-text="error" @submit="search">查詢</ChptXxx>`

// 模板：每個 prop、事件、插槽、方法都要有一列，少寫、寫錯名稱 check:doc-api 會失敗。
// 說明寫「會怎樣、什麼時候用」，不要只把名稱翻成中文
const propRows = [
  { name: 'modelValue', type: 'string', def: "''", desc: '目前的內容（v-model）；不寫也能用' },
  { name: 'label / placeholder', type: 'string', def: "'' / —", desc: '標籤（點標籤會聚焦到欄位）與提示文字' },
  { name: 'icon', type: 'string', def: "''", desc: '按鈕的圖示（Material Symbols 的名稱）' },
  { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg' | 'xl'", def: '—', desc: '尺寸；沒給時照 ChptConfigProvider 的設定，都沒有就是 md' },
  { name: 'color', type: "'primary' | 'secondary' | 'success' | 'warning' | 'danger'", def: "'primary'", desc: '按鈕的顏色' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用；看得到內容，不能改也不能按' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '撐滿外層的寬度' },
  { name: 'errorText', type: 'string', def: "''", desc: '錯誤訊息；欄位變紅框，並唸給螢幕閱讀器聽。放在 ChptFormItem 裡時由它顯示，不用給' },
]
const eventRows = [
  { name: '@update:modelValue', params: '(value: string)', desc: '內容改變' },
  { name: '@submit', params: '(value: string)', desc: '按了按鈕，或在欄位裡按 Enter（選字的 Enter 不算）；空白時不會送出' },
]
const slotRows = [{ name: '#default', type: '—', desc: '按鈕的文字；預設是「確定」' }]
const methodRows = [{ name: 'focus()', params: '() => void', desc: '把游標放進欄位' }]
</script>
