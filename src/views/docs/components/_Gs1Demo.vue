<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-gs1-demo>
    <div class="flex flex-wrap gap-2">
      <ChptButton v-for="s in samples" :key="s.label" size="sm" is-outline :data-gs1-sample="s.id" @click="text = s.value">{{ s.label }}</ChptButton>
    </div>
    <label class="flex flex-col gap-1 text-sm text-content-secondary">
      條碼內容（GS 分隔字元以 ~ 代替）
      <input
        v-model="text"
        class="h-control-md rounded border border-stroke-default bg-surface-primary px-3 font-mono text-content-primary"
        spellcheck="false"
        autocomplete="off"
        data-gs1-input
      />
    </label>

    <div v-if="result.elements.length || result.errors.length" class="space-y-3">
      <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]" data-gs1-summary>
        <template v-for="f in summary" :key="f.label">
          <dt class="text-content-secondary">{{ f.label }}</dt>
          <dd class="min-w-0 break-all font-mono text-content-primary">
            {{ f.value }}
            <span v-if="f.note" class="ml-1 font-sans text-xs" :class="f.noteClass">{{ f.note }}</span>
          </dd>
        </template>
      </dl>

      <div class="overflow-x-auto" tabindex="0" role="region" aria-label="解析結果">
        <table class="w-full min-w-[28rem] text-left text-sm" data-gs1-table>
          <thead class="text-content-secondary">
            <tr>
              <th class="py-1 pr-3 font-medium">AI</th>
              <th class="py-1 pr-3 font-medium">欄位</th>
              <th class="py-1 pr-3 font-medium">值</th>
              <th class="py-1 font-medium">檢查</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in result.elements" :key="e.ai" class="border-t border-stroke-light">
              <td class="py-1 pr-3 font-mono">{{ e.ai }}</td>
              <td class="py-1 pr-3">{{ e.title }}</td>
              <td class="py-1 pr-3 font-mono break-all">{{ e.value }}{{ e.unit ? ` ${e.unit}` : '' }}</td>
              <td class="py-1" :class="e.valid ? 'text-success-on-subtle' : 'text-danger-on-subtle'">{{ e.valid ? '正確' : '檢查碼錯' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <ul v-if="result.errors.length" class="space-y-0.5 text-sm text-danger-on-subtle" data-gs1-errors>
        <li v-for="(err, i) in result.errors" :key="i">{{ errorText(err) }}</li>
      </ul>
      <p v-else class="text-sm text-success-on-subtle" data-gs1-ok>格式正確</p>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：貼上或點範例，解析 GS1 條碼 */
import { computed, ref } from 'vue'
import { ChptButton, parseGs1 } from '@/components/library'

const samples = [
  { id: 'pharma', label: '藥品（DataMatrix）', value: ']d2010471234567890017271130' + '10B2611-07~21SN00042' },
  { id: 'pallet', label: '棧板標籤（SSCC）', value: '(00)347123456000012349(3103)012500(37)48(11)261201' },
  { id: 'bad', label: '檢查碼錯誤', value: '(01)04712345678903(17)261331(10)LOT-9' },
]
const text = ref(samples[0].value)
const result = computed(() => parseGs1(text.value, { separator: '~' }))

const today = new Date()
function expiryNote(date) {
  const [y, m, d] = date.split('-').map(Number)
  const days = Math.round((new Date(y, m - 1, d) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000)
  if (days < 0) return { note: '已過期', noteClass: 'text-danger-on-subtle' }
  if (days <= 90) return { note: `剩 ${days} 天`, noteClass: 'text-warning-on-subtle' }
  return { note: `剩 ${days} 天`, noteClass: 'text-content-secondary' }
}

const summary = computed(() => {
  const r = result.value
  const rows = []
  if (r.gtin) rows.push({ label: 'GTIN', value: r.gtin })
  if (r.sscc) rows.push({ label: 'SSCC', value: r.sscc })
  if (r.lot) rows.push({ label: '批號', value: r.lot })
  if (r.serial) rows.push({ label: '序號', value: r.serial })
  if (r.expiry) rows.push({ label: '效期', value: r.expiry, ...expiryNote(r.expiry) })
  if (r.productionDate) rows.push({ label: '製造日', value: r.productionDate })
  if (r.quantity !== undefined) rows.push({ label: '數量', value: r.quantity })
  return rows
})

const MESSAGES = {
  empty: '沒有內容',
  'unknown-ai': '不認得的 AI',
  'too-short': '長度不足',
  'too-long': '長度超過',
  'invalid-format': '格式不符',
  'invalid-date': '日期不合法',
  'check-digit': '檢查碼錯誤',
  'duplicate-ai': 'AI 重複',
}
const errorText = (err) => `${err.ai ? `(${err.ai}) ` : ''}${MESSAGES[err.code] ?? err.code}`
</script>
