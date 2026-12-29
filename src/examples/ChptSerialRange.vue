<template>
  <section class="serial-range flex flex-col gap-3 text-sm sr-only-parent" :aria-labelledby="`${uid}-title`">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h3 :id="`${uid}-title`" class="text-base font-semibold text-content-primary">{{ props.title || t.title }}</h3>
      <dl class="flex flex-wrap gap-x-4 gap-y-1 text-xs" data-summary>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.allocated }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ num(totals.allocated) }}</dd></div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.used }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ num(totals.used) }}</dd></div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.gaps }}</dt><dd class="font-semibold tabular-nums" :class="totals.gaps ? 'text-warning-on-subtle' : 'text-content-primary'">{{ num(totals.gaps) }}</dd></div>
      </dl>
      <span class="ml-auto text-xs font-semibold" :class="issueCount ? 'text-danger' : 'text-success'" data-issue-count>{{ issueCount ? t.issueCount(issueCount) : t.noIssues }}</span>
    </div>

    <!-- 問題 -->
    <!-- role="status" 放在外層：放在 <ul> 上會蓋掉 list 語意，<li> 變成沒有清單的孤兒（axe listitem） -->
    <div v-if="issueCount" role="status">
    <ul class="flex flex-col gap-1 rounded-lg border border-danger bg-danger-subtle p-3 text-xs text-danger-on-subtle" data-issues>
      <li v-for="o in check.overlaps" :key="`${o.a}-${o.b}`" data-overlap>{{ t.overlap(label(o.a), label(o.b), rangeText(byId(o.a).prefix, o.from, o.to, byId(o.a).width)) }}</li>
      <li v-for="id in check.invalid" :key="id" data-invalid>{{ t.invalid(byId(id).prefix || '—', byId(id).start, byId(id).end) }}</li>
      <li v-if="check.duplicates.length" data-duplicates>{{ t.duplicates(check.duplicates.length, preview(check.duplicates)) }}</li>
      <li v-if="check.outOfRange.length" data-out-of-range>{{ t.outOfRange(check.outOfRange.length, preview(check.outOfRange)) }}</li>
      <li v-if="check.unparsable.length" data-unparsable>{{ t.unparsable(check.unparsable.length, preview(check.unparsable)) }}</li>
    </ul>
    </div>

    <p v-if="!props.allocations.length" class="rounded-lg border border-dashed border-stroke-default p-6 text-center text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <ul v-else class="flex flex-col gap-2">
      <li v-for="(a, i) in props.allocations" :key="a.id" class="flex flex-col gap-1.5 rounded-lg border border-stroke-light bg-surface-primary p-3" :data-range="a.id">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span class="font-semibold tabular-nums text-content-primary">{{ rangeText(a.prefix, a.start, a.end, a.width) }}</span>
          <span v-if="a.workOrder" class="text-xs text-content-secondary">{{ a.workOrder }}</span>
          <span class="ml-auto text-xs tabular-nums text-content-secondary" data-range-stat>{{ statText(stats[i]) }}</span>
        </div>
        <svg class="block h-3 w-full overflow-visible" :viewBox="`0 0 ${Math.max(1, stats[i].allocated)} 10`" preserveAspectRatio="none" role="img" :aria-label="statText(stats[i])" data-bar>
          <rect x="0" y="0" :width="Math.max(1, stats[i].allocated)" height="10" rx="0" :style="{ fill: chartTheme.surfaceMuted }" />
          <rect v-if="stats[i].maxUsed !== null" x="0" y="0" :width="stats[i].maxUsed! - a.start + 1" height="10" :style="{ fill: chartTheme.accent }" data-used-bar />
          <rect
            v-for="g in stats[i].gaps.slice(0, 400)"
            :key="g"
            :x="g - a.start"
            y="0"
            :width="Math.max(1, stats[i].allocated / 300)"
            height="10"
            :style="{ fill: chartPalette.critical }"
            data-gap-mark
          />
        </svg>
        <p v-if="stats[i].gaps.length" class="text-xs text-warning-on-subtle" data-gap-list>
          {{ t.gapList(preview(stats[i].gaps.map((n) => formatSerial(a.prefix, n, a.width ?? 0)))) }}
        </p>
      </li>
    </ul>

    <!-- 配發下一段 -->
    <div v-if="!props.readonly" class="flex flex-wrap items-end gap-2 rounded-lg border border-stroke-light bg-surface-secondary p-3" data-allocate>
      <div class="w-28"><ChptInput v-model="draft.prefix" code size="sm" :label="t.prefix" full-width data-new-prefix /></div>
      <div class="w-32"><ChptInputNumber v-model="draft.size" size="sm" :label="t.size" :min="1" :step="100" full-width data-new-size /></div>
      <div class="w-36"><ChptInput v-model="draft.workOrder" code size="sm" :label="t.workOrder" full-width data-new-wo /></div>
      <span class="pb-2 text-xs tabular-nums text-content-secondary" data-preview>{{ t.preview(rangeText(draft.prefix, next.start, next.end, widthFor(draft.prefix))) }}</span>
      <ChptButton class="ml-auto" size="sm" color="primary" icon="add" :disabled="!draft.size" data-allocate-btn @click="allocate">{{ t.allocate }}</ChptButton>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useId } from 'vue'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import { chartPalette, chartTheme } from '@/components/library/charts/chartTheme'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { checkRanges, formatSerial, nextFreeRange, type RangeStat, type SerialAllocation } from '@/examples/utils/serialRange'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { localeNumber } from '@/components/library/shared/intl'

/**
 * ChptSerialRange —— 序號區間管理
 *
 * 每個配發區間一條橫條：已用（藍）、跳號（紅）、剩餘（灰）。上方列出區間重疊、重複使用、超出區間、無法解析的序號。
 * 號碼以數值比較（A0099 與 A00100 是 99 與 100）。下方可以配發同前綴的下一段區間（v-model:allocations）。
 */
export interface ChptSerialRangeProps {
  /** 配發區間（v-model:allocations） */
  allocations: SerialAllocation[]
  /** 已使用的序號 */
  used?: string[]
  /** 配發下一段的預設數量 */
  defaultSize?: number
  /** 問題清單每項最多列出幾個序號 */
  previewLimit?: number
  readonly?: boolean
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.serialRange)
const uid = useId()

const props = withDefaults(defineProps<ChptSerialRangeProps>(), {
  used: () => [],
  defaultSize: 1000,
  previewLimit: 6,
  readonly: false,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:allocations', allocations: SerialAllocation[]): void
  /** 配發新區間 */
  (e: 'allocate', allocation: SerialAllocation): void
}>()
useKeepFocus()

const check = computed(() => checkRanges(props.allocations, props.used))
const stats = computed(() => check.value.ranges)
const totals = computed(() => ({
  allocated: stats.value.reduce((s, r) => s + r.allocated, 0),
  used: stats.value.reduce((s, r) => s + r.used, 0),
  gaps: stats.value.reduce((s, r) => s + r.gaps.length, 0),
}))
const issueCount = computed(
  () => check.value.overlaps.length + check.value.invalid.length + check.value.duplicates.length + check.value.outOfRange.length + check.value.unparsable.length,
)

const num = (v: number) => localeNumber(v, i18n.value.code)
const byId = (id: string) => props.allocations.find((a) => a.id === id)!
const rangeText = (prefix: string, start: number, end: number, width = 0) => t.value.range(formatSerial(prefix, start, width), formatSerial(prefix, end, width))
const label = (id: string) => {
  const a = byId(id)
  return a.workOrder ?? rangeText(a.prefix, a.start, a.end, a.width)
}
const preview = (list: string[]) => (list.length > props.previewLimit ? `${list.slice(0, props.previewLimit).join(t.value.listSep)}${t.value.more}` : list.join(t.value.listSep))
const statText = (s: RangeStat) => t.value.stat(num(s.used), num(s.allocated), num(s.gaps.length), num(s.remaining))

// ---- 配發 ----
const firstPrefix = props.allocations[0]?.prefix ?? ''
const draft = reactive({ prefix: firstPrefix, size: props.defaultSize as number | null, workOrder: '' })
const next = computed(() => nextFreeRange(props.allocations, draft.prefix, draft.size ?? 1))
const widthFor = (prefix: string) => props.allocations.find((a) => a.prefix === prefix)?.width ?? 0
let seq = 0
const announcement = ref('')
function allocate() {
  if (props.readonly || !draft.size) return
  const a: SerialAllocation = {
    id: `${uid}-${++seq}`,
    prefix: draft.prefix,
    start: next.value.start,
    end: next.value.end,
    ...(widthFor(draft.prefix) ? { width: widthFor(draft.prefix) } : {}),
    ...(draft.workOrder.trim() ? { workOrder: draft.workOrder.trim() } : {}),
  }
  emit('update:allocations', [...props.allocations, a])
  emit('allocate', a)
  announcement.value = t.value.allocated2(rangeText(a.prefix, a.start, a.end, a.width))
  draft.workOrder = ''
}

defineExpose({
  /** 檢查結果 */
  check: () => check.value,
})
</script>
