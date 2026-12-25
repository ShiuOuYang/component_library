<template>
  <div class="route-card flex flex-col gap-3 text-sm sr-only-parent">
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h3 v-if="props.title" class="text-base font-semibold text-content-primary">{{ props.title }}</h3>
      <span class="text-xs text-content-secondary">{{ t.orderQty(num(props.orderQty)) }}</span>
      <span class="text-xs text-content-secondary" data-progress>{{ t.progress(summary.doneCount, summary.ops.length) }}</span>
    </div>

    <!-- KPI -->
    <dl class="grid grid-cols-2 gap-2 sm:grid-cols-5" data-kpi>
      <div v-for="k in kpis" :key="k.key" class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2" :data-kpi-item="k.key">
        <dt class="text-xs text-content-secondary" :title="k.hint">{{ k.label }}</dt>
        <dd class="text-lg font-semibold tabular-nums" :style="{ color: k.color ?? role('content-primary') }">{{ k.value }}</dd>
      </div>
    </dl>

    <p v-if="!props.ops.length" class="py-6 text-center text-content-tertiary">{{ t.empty }}</p>
    <ol v-else class="flex flex-col">
      <li v-for="(s, i) in summary.ops" :key="s.op.id" class="relative flex gap-3 pb-3 last:pb-0" :data-op="s.op.id" :data-status="s.status">
        <!-- 節點與連線 -->
        <div class="flex flex-col items-center">
          <span class="z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold tabular-nums" :class="NODE_CLASS[s.status]">
            <span v-if="s.status === 'done'" class="material-symbols-outlined text-base" aria-hidden="true">check</span>
            <template v-else>{{ s.op.seq }}</template>
          </span>
          <span v-if="i < summary.ops.length - 1" class="mt-0.5 w-0.5 flex-1" :class="s.status === 'done' ? 'bg-success-solid' : 'bg-stroke-default'" aria-hidden="true"></span>
        </div>
        <div
          class="min-w-0 flex-1 rounded-lg border px-3 py-2"
          :class="isCurrent(s) ? 'border-accent bg-accent-subtle/30' : 'border-stroke-light bg-surface-primary'"
          :aria-current="isCurrent(s) ? 'step' : undefined"
        >
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span class="font-mono text-xs tabular-nums text-content-secondary">{{ s.op.seq }}</span>
            <span class="font-semibold text-content-primary">{{ s.op.name }}</span>
            <span v-if="s.op.workCenter" class="text-xs text-content-secondary">{{ s.op.workCenter }}</span>
            <span :class="[BADGE, STATUS_CLASS[s.status]]" data-status-badge>{{ t.status[s.status] }}</span>
            <span v-if="isCurrent(s)" class="text-xs font-medium text-accent">{{ t.current }}</span>
            <ChptButton
              v-if="!props.readonly && s.wip > 0 && reportingId !== s.op.id"
              class="ml-auto"
              size="xs"
              color="primary"
              is-outline
              icon="edit_note"
              data-report
              @click="openReport(s)"
            >
              {{ t.report }}
            </ChptButton>
          </div>
          <!-- 數量 -->
          <div class="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
            <span class="relative h-2 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
              <span class="absolute inset-y-0 left-0 bg-success-solid" :style="{ width: pctOf(s.good, s.received) }"></span>
              <span class="absolute inset-y-0 bg-danger-solid" :style="{ left: pctOf(s.good, s.received), width: pctOf(s.scrap, s.received) }"></span>
            </span>
            <span class="text-xs tabular-nums text-content-secondary" data-yield>
              {{ t.yield }} <strong class="text-content-primary">{{ s.yield === null ? '—' : pct(s.yield) }}</strong>
            </span>
            <span class="col-span-2 flex flex-wrap gap-x-3 text-xs tabular-nums text-content-secondary" data-qty>
              <span>{{ t.received }} <strong class="text-content-primary">{{ num(s.received) }}</strong></span>
              <span>{{ t.good }} <strong class="text-success">{{ num(s.good) }}</strong></span>
              <span>{{ t.scrap }} <strong :class="s.scrap ? 'text-danger' : 'text-content-primary'">{{ num(s.scrap) }}</strong></span>
              <span>{{ t.wip }} <strong class="text-content-primary">{{ num(s.wip) }}</strong></span>
              <span v-if="s.op.operator">{{ t.operator(s.op.operator) }}</span>
            </span>
          </div>
          <p v-if="s.over" role="alert" class="mt-1 rounded bg-warning-subtle px-2 py-0.5 text-xs text-warning-on-subtle" data-over>{{ t.over(num(s.over)) }}</p>
          <!-- 報工 -->
          <form v-if="reportingId === s.op.id" class="mt-2 flex flex-wrap items-end gap-2 border-t border-stroke-light pt-2" :aria-label="t.reportFor(s.op.name)" data-report-form @submit.prevent="submitReport(s)">
            <label class="flex flex-col gap-0.5 text-xs text-content-secondary">
              {{ t.good }}
              <input v-model.number="draft.good" type="number" min="0" step="1" inputmode="numeric" :class="[CONTROL, 'w-24 text-right tabular-nums']" data-good />
            </label>
            <label class="flex flex-col gap-0.5 text-xs text-content-secondary">
              {{ t.scrap }}
              <input v-model.number="draft.scrap" type="number" min="0" step="1" inputmode="numeric" :class="[CONTROL, 'w-24 text-right tabular-nums']" data-scrap />
            </label>
            <span class="pb-1.5 text-xs text-content-tertiary">{{ t.available(num(s.wip)) }}</span>
            <ChptButton type="submit" size="xs" color="primary" icon="check" data-submit>{{ t.submit }}</ChptButton>
            <ChptButton size="xs" color="secondary" is-outline @click="reportingId = null">{{ t.cancel }}</ChptButton>
            <p v-if="error" role="alert" class="basis-full text-xs text-danger" data-error>{{ error }}</p>
          </form>
        </div>
      </li>
    </ol>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptRouteCard 製程途程卡 —— 一張工單依序經過的工序、各站報工與良率。
 *
 * 上一站的良品就是下一站的投入；每站顯示投入 / 良品 / 不良 / 在製與良率，進度條綠色是良品、紅色是不良。
 * 上方是完成數、累計良率、直通率（各站良率相乘）、不良與在製；目前在做的站會標出來。可以在有在製的站報工。
 */
import { computed, reactive, ref } from 'vue'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { reportRoute, summarizeRoute, type RouteOp, type RouteOpState, type RouteOpStatus, type RouteSummary } from '@/examples/utils/routeCard'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'

export interface ChptRouteCardProps {
  /** 工序（依順序；v-model:ops 寫回報工） */
  ops: RouteOp[]
  /** 工單投入數 */
  orderQty: number
  /** 報工時記錄的作業員 */
  operator?: string
  readonly?: boolean
  title?: string
}

const props = withDefaults(defineProps<ChptRouteCardProps>(), {
  operator: '',
  readonly: false,
  title: '',
})

const emit = defineEmits<{
  'update:ops': [ops: RouteOp[]]
  /** 報工 */
  report: [payload: { opId: string; good: number; scrap: number; summary: RouteSummary }]
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.routeCard)
useKeepFocus()
const role = (name: string) => `rgb(var(--t-${name}))`
const BADGE = 'inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-xs font-medium'
const CONTROL = 'h-control-sm rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const STATUS_CLASS: Record<RouteOpStatus, string> = {
  done: 'bg-success-subtle text-success-on-subtle',
  running: 'bg-accent-subtle text-accent-on-subtle',
  waiting: 'bg-warning-subtle text-warning-on-subtle',
  pending: 'bg-surface-tertiary text-content-secondary',
}
const NODE_CLASS: Record<RouteOpStatus, string> = {
  done: 'border-success-solid bg-success-solid text-white',
  running: 'border-accent bg-surface-primary text-accent',
  waiting: 'border-warning-solid bg-surface-primary text-warning',
  pending: 'border-stroke-default bg-surface-primary text-content-tertiary',
}

const summary = computed(() => summarizeRoute(props.ops, props.orderQty))
const isCurrent = (s: RouteOpState) => summary.value.currentIds.includes(s.op.id)

const num = (v: number) => v.toLocaleString()
const pct = (r: number) => `${(r * 100).toFixed(r === 1 ? 0 : 1)}%`
const pctOf = (part: number, whole: number) => `${whole > 0 ? Math.min(100, (part / whole) * 100) : 0}%`
const kpis = computed(() => {
  const s = summary.value
  const yieldColor = (y: number | null) => (y === null ? undefined : role(y >= 0.98 ? 'success' : y >= 0.95 ? 'warning' : 'danger'))
  return [
    { key: 'completed', label: t.value.completed, value: `${num(s.completed)} / ${num(s.orderQty)}` },
    { key: 'yield', label: t.value.cumulativeYield, value: s.cumulativeYield === null ? '—' : pct(s.cumulativeYield), color: yieldColor(s.cumulativeYield) },
    { key: 'rty', label: t.value.rty, hint: t.value.rtyHint, value: s.rty === null ? '—' : pct(s.rty), color: yieldColor(s.rty) },
    { key: 'scrap', label: t.value.scrap, value: num(s.scrap), color: s.scrap ? role('danger') : undefined },
    { key: 'wip', label: t.value.wip, value: num(s.wip) },
  ]
})

// ---- 報工 ----
const reportingId = ref<string | null>(null)
const draft = reactive<{ good: number | ''; scrap: number | '' }>({ good: '', scrap: 0 })
const error = ref('')
const announcement = ref('')
function openReport(s: RouteOpState) {
  reportingId.value = s.op.id
  draft.good = s.wip
  draft.scrap = 0
  error.value = ''
}
function submitReport(s: RouteOpState) {
  const good = draft.good === '' ? 0 : Number(draft.good)
  const scrap = draft.scrap === '' ? 0 : Number(draft.scrap)
  const res = reportRoute(props.ops, props.orderQty, s.op.id, good, scrap, { operator: props.operator || undefined })
  if (res === 'over') {
    error.value = t.value.errors.over(num(s.wip))
    return
  }
  if (res === 'invalid') {
    error.value = t.value.errors.invalid
    return
  }
  emit('update:ops', res)
  emit('report', { opId: s.op.id, good, scrap, summary: summarizeRoute(res, props.orderQty) })
  announcement.value = t.value.reported(s.op.name, num(good), num(scrap))
  reportingId.value = null
}

defineExpose({
  /** 目前的統計 */
  summary: () => summary.value,
})
</script>
