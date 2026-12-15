<!--
  加在對應分類的 src/views/docs/components/*Docs.vue。
  下面的 template 與 script 分別貼進該頁現有的區塊，不要另外建立新頁。
  id 要和 DocLayout.vue navSections 裡的 id 相同。
-->
<template>
  <section id="chpt-xxx" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
    <DocLazy>
      <h2 class="text-2xl font-bold text-content-primary mb-2">ChptXxx 中文名稱</h2>
      <p class="text-sm text-content-secondary mb-2">
        <strong>使用時機：</strong>什麼情況用它；相近的需求改用哪個元件。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptXxx } from '@/components/library'</code>
      </p>
      <ChptXxx v-model="xxxValue" title="示範" />
      <ChptCodeBlock class="mt-6" :code="xxxSample" />
      <ApiTable of="ChptXxx" title="Props" :rows="xxxProps" />
      <ApiTable of="ChptXxx" title="Events" :rows="xxxEvents" />
    </DocLazy>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import { ChptCodeBlock, ChptXxx } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import DocLazy from './_DocLazy.vue'

// 每個 prop 與 event 都要列，check:doc-api 會雙向比對
const xxxValue = ref(false)
const xxxSample = `<ChptXxx v-model="enabled" title="示範" @change="save" />`
const xxxProps = [
  { name: 'v-model', type: 'boolean', def: 'false', desc: '是否啟用' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '尺寸' },
  { name: 'tone', type: "'primary' | 'danger'", def: "'primary'", desc: '語意色' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const xxxEvents = [{ name: 'change', type: '(value: boolean)', def: '—', desc: '使用者切換後' }]
</script>
