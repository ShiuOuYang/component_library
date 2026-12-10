<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-lot-split-demo>
    <div class="flex flex-wrap items-end gap-3">
      <div class="w-36"><ChptInputNumber v-model="total" full-width size="sm" label="母批總量" unit="pcs" :min="1" :controls="false" /></div>
      <div class="w-44"><ChptInput v-model="parent" full-width size="sm" label="母批號" /></div>
      <div class="w-36"><ChptInputNumber v-model="maxQty" full-width size="sm" label="單批上限" unit="pcs" :min="0" :controls="false" placeholder="不限" /></div>
      <ChptSwitch v-model="partial" label="可以只拆一部分" />
    </div>
    <ChptLotSplit
      v-model="rows"
      :total="total || 0"
      :parent-lot="parent"
      unit="pcs"
      :pack-size="300"
      :max-qty="maxQty || null"
      :allow-partial="partial"
      label="拆批"
      @change="last = $event"
    />
    <div class="flex flex-wrap items-center gap-3 border-t border-stroke-light pt-3">
      <ChptButton size="sm" icon="print" :disabled="!ok" data-demo-lot-confirm @click="confirm">確認拆批並列印標籤</ChptButton>
      <span class="text-sm" :class="ok ? 'text-content-secondary' : 'text-warning'">{{ ok ? `共 ${rows.length} 批，可以送出` : '數量還沒對上，無法送出' }}</span>
    </div>
    <pre v-if="result" class="max-h-40 overflow-auto rounded bg-surface-tertiary p-2 text-xs text-content-primary" data-demo-lot-result>{{ result }}</pre>
  </div>
</template>

<script setup>
/* 文件示範：一個棧板 1,250 pcs 拆成每箱 300 */
import { computed, ref } from 'vue'
import { ChptButton, ChptInput, ChptInputNumber, ChptLotSplit, ChptSwitch, checkLotSplit } from '@/components/library'

const total = ref(1250)
const parent = ref('L2412-001')
const maxQty = ref(null)
const partial = ref(false)
const rows = ref([])
const last = ref(null)
const result = ref('')

const ok = computed(
  () => checkLotSplit(total.value || 0, rows.value.map((r) => r.qty), { allowPartial: partial.value, ...(maxQty.value ? { maxQty: maxQty.value } : {}) }).ok,
)

function confirm() {
  result.value = JSON.stringify(
    rows.value.map((r) => ({ lot: r.lotId, qty: r.qty })),
    null,
    1,
  )
}
</script>
