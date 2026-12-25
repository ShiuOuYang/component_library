<template>
  <div ref="rootRef" class="pick-list flex flex-col gap-3 text-sm">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 v-if="props.title" class="text-base font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="summary.complete" :class="[BADGE, 'bg-success-subtle text-success-on-subtle']" data-complete>
        <span class="material-symbols-outlined mr-0.5 text-sm" aria-hidden="true">task_alt</span>{{ t.complete }}
      </span>
      <div class="flex min-w-40 flex-1 items-center gap-2 sm:max-w-72">
        <span class="h-2 flex-1 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <span class="block h-full rounded-full bg-success-solid transition-[width]" :style="{ width: `${summary.progress * 100}%` }"></span>
        </span>
        <span class="whitespace-nowrap text-xs tabular-nums text-content-secondary" data-progress>{{ t.progress(summary.done, summary.total) }}</span>
      </div>
      <span v-if="summary.short" class="text-xs font-semibold text-danger" data-short-count>{{ t.shortCount(summary.short) }}</span>
    </div>

    <!-- 掃描 -->
    <div v-if="!props.readonly" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-secondary p-3">
      <ChptScanInput
        :label="t.scanLabel"
        :placeholder="t.scanPlaceholder"
        transform="upper"
        :autofocus="props.autofocus"
        :sound="props.sound"
        show-submit
        full-width
        data-scan
        @scan="(r) => onScan(r.value)"
      />
      <div v-if="feedback" role="status" class="flex flex-wrap items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium" :class="FEEDBACK_CLASS[feedback.kind]" data-feedback>
        <span class="material-symbols-outlined text-base" aria-hidden="true">{{ FEEDBACK_ICON[feedback.kind] }}</span>
        <span class="min-w-40 flex-1">{{ feedback.text }}</span>
        <template v-if="pendingSub">
          <ChptButton size="xs" color="warning" data-confirm-sub @click="confirmSub()">{{ t.confirmSubstitute }}</ChptButton>
          <ChptButton size="xs" color="secondary" is-outline data-cancel-sub @click="cancelSub()">{{ t.cancel }}</ChptButton>
        </template>
      </div>
      <p v-else-if="nextLine" class="text-xs text-content-secondary" data-next>{{ t.next(nextLine.partNo, nextLine.location ?? '') }}</p>
    </div>

    <!-- 工具列 -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.sortLabel">
        <button
          v-for="s in SORTS"
          :key="s"
          type="button"
          class="h-7 px-2.5 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
          :class="sort === s ? 'bg-accent-subtle text-accent-on-subtle' : 'bg-surface-primary text-content-secondary hover:bg-surface-secondary'"
          :aria-pressed="sort === s"
          :data-sort="s"
          @click="setSort(s)"
        >
          {{ t.sort[s] }}
        </button>
      </div>
      <label class="touch-target inline-flex items-center gap-1.5 text-xs text-content-primary">
        <input v-model="hideDone" type="checkbox" class="size-4 accent-[rgb(var(--t-accent-solid))]" data-hide-done />
        {{ t.hideDone }}
      </label>
      <ChptButton v-if="!props.readonly" class="ml-auto" size="xs" color="secondary" is-outline icon="undo" :disabled="!history.length" data-undo @click="undo()">{{ t.undo }}</ChptButton>
    </div>

    <!-- 清單 -->
    <p v-if="!props.modelValue.length" class="py-6 text-center text-content-tertiary">{{ t.empty }}</p>
    <ul v-else class="flex flex-col gap-1.5">
      <li
        v-for="l in shown"
        :key="l.id"
        class="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 transition-colors sm:grid-cols-[5.5rem_minmax(0,1fr)_10rem_auto]"
        :class="[l.id === lastId ? 'border-accent ring-2 ring-accent/30' : 'border-stroke-light', statusOf(l) === 'done' ? 'bg-surface-secondary' : 'bg-surface-primary']"
        :data-line="l.id"
        :data-status="statusOf(l)"
      >
        <span class="font-mono text-xs font-semibold tabular-nums text-content-primary" :title="t.location">{{ l.location ?? '—' }}</span>
        <div class="min-w-0">
          <p class="truncate font-mono font-medium text-content-primary">{{ l.partNo }}</p>
          <p v-if="l.description" class="truncate text-xs text-content-secondary">{{ l.description }}</p>
          <p v-if="l.substitutes?.length" class="truncate text-xs text-content-tertiary">{{ t.substitutes(l.substitutes.join(t.listSep)) }}</p>
          <p v-if="l.lots?.some((x) => x.lot || x.partNo)" class="truncate text-xs text-content-secondary" data-lots>
            {{ t.lotList(l.lots!.map((x) => `${x.lot || '—'}×${x.qty}${x.partNo ? ` (${t.viaSubstitute(x.partNo)})` : ''}`).join(t.listSep)) }}
          </p>
        </div>
        <div class="col-span-3 flex items-center gap-2 sm:col-span-1">
          <span class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
            <span class="block h-full rounded-full" :class="statusOf(l) === 'short' ? 'bg-danger-solid' : 'bg-success-solid'" :style="{ width: `${Math.min(100, ((l.picked ?? 0) / (l.required || 1)) * 100)}%` }"></span>
          </span>
          <span class="whitespace-nowrap text-xs tabular-nums text-content-primary" data-qty>
            {{ t.qtyProgress(num(l.picked ?? 0), num(l.required)) + (l.unit ? ` ${l.unit}` : '') }}
          </span>
        </div>
        <div class="col-start-3 row-start-1 flex flex-col items-end gap-0.5 sm:col-start-auto sm:row-start-auto">
          <span :class="[BADGE, STATUS_CLASS[statusOf(l)]]" data-badge>{{ t.status[statusOf(l)] }}</span>
          <span v-if="typeof l.onHand === 'number' && statusOf(l) !== 'done'" class="text-xs tabular-nums" :class="statusOf(l) === 'short' ? 'text-danger' : 'text-content-tertiary'">{{ t.onHand(num(l.onHand)) }}</span>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptPickList 揀料清單 —— 依工單從儲位揀料，掃碼核對料號與數量。
 *
 * 掃「料號」、「料號*數量」或「料號*數量*批號」；料號不在單上、超過需求、已揀完都會擋下並說明，
 * 掃到替代料時先詢問。清單可依儲位排序（揀料動線最短）並隱藏已完成；給了庫存數會標出缺料。可撤銷上一筆。
 */
import { computed, nextTick, ref } from 'vue'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import ChptScanInput from '@/components/library/ui/ChptScanInput.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { applyPickScan, compareLocation, pickLineStatus, summarizePick, type PickLine, type PickLineStatus, type PickScanResult, type PickSummary } from '@/examples/utils/pickList'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'

export interface ChptPickListProps {
  /** 揀料項目（v-model） */
  modelValue?: PickLine[]
  /** 排序（v-model:sort） */
  sort?: 'location' | 'order'
  /** 允許超揀 */
  allowOver?: boolean
  /** 掃描框自動聚焦 */
  autofocus?: boolean
  /** 掃描的嗶聲回饋 */
  sound?: boolean
  readonly?: boolean
  title?: string
}

const props = withDefaults(defineProps<ChptPickListProps>(), {
  modelValue: () => [],
  sort: undefined,
  allowOver: false,
  autofocus: false,
  sound: false,
  readonly: false,
  title: '',
})

const emit = defineEmits<{
  'update:modelValue': [lines: PickLine[]]
  'update:sort': [sort: 'location' | 'order']
  /** 每一次掃碼的結果（含被擋下的） */
  scan: [result: PickScanResult]
  /** 全部揀完的那一刻 */
  complete: [summary: PickSummary]
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.pickList)
useKeepFocus()
const BADGE = 'inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-xs font-medium'
const STATUS_CLASS: Record<PickLineStatus, string> = {
  done: 'bg-success-subtle text-success-on-subtle',
  partial: 'bg-accent-subtle text-accent-on-subtle',
  pending: 'bg-surface-tertiary text-content-secondary',
  short: 'bg-danger-subtle text-danger-on-subtle',
}
type FeedbackKind = 'ok' | 'warn' | 'error'
const FEEDBACK_CLASS: Record<FeedbackKind, string> = {
  ok: 'bg-success-subtle text-success-on-subtle',
  warn: 'bg-warning-subtle text-warning-on-subtle',
  error: 'bg-danger-subtle text-danger-on-subtle',
}
const FEEDBACK_ICON: Record<FeedbackKind, string> = { ok: 'check_circle', warn: 'help', error: 'error' }
const SORTS = ['location', 'order'] as const

const lines = computed(() => props.modelValue ?? [])
const summary = computed(() => summarizePick(lines.value))
const statusOf = (l: PickLine) => pickLineStatus(l)
const num = (n: number) => n.toLocaleString()

const innerSort = ref<'location' | 'order'>('location')
const sort = computed(() => props.sort ?? innerSort.value)
function setSort(s: 'location' | 'order') {
  innerSort.value = s
  emit('update:sort', s)
}
const hideDone = ref(false)
const sorted = computed(() => {
  const list = lines.value.map((l, i) => ({ l, i }))
  if (sort.value === 'location') list.sort((a, b) => compareLocation(a.l.location, b.l.location) || a.i - b.i)
  return list.map((x) => x.l)
})
const shown = computed(() => (hideDone.value ? sorted.value.filter((l) => statusOf(l) !== 'done') : sorted.value))
const nextLine = computed(() => sorted.value.find((l) => statusOf(l) !== 'done') ?? null)

// ---- 掃碼 ----
const feedback = ref<{ kind: FeedbackKind; text: string } | null>(null)
const lastId = ref<string | null>(null)
const pendingSub = ref<string | null>(null)
const history = ref<{ lines: PickLine[]; partNo: string; qty: number }[]>([])
const rootRef = ref<HTMLElement | null>(null)

function commit(next: PickLine[], partNo: string, qty: number) {
  const wasComplete = summary.value.complete
  history.value = [...history.value.slice(-19), { lines: lines.value, partNo, qty }]
  emit('update:modelValue', next)
  const s = summarizePick(next)
  if (s.complete && !wasComplete) emit('complete', s)
}

function handle(res: PickScanResult, raw: string) {
  emit('scan', res)
  pendingSub.value = null
  switch (res.status) {
    case 'ok':
      commit(res.lines, res.scan.partNo, res.scan.qty)
      lastId.value = res.line.id
      feedback.value = { kind: 'ok', text: t.value.results.ok(res.scan.partNo, num(res.scan.qty), res.line.location ?? '') }
      void nextTick(() => rootRef.value?.querySelector(`[data-line="${CSS.escape(res.line.id)}"]`)?.scrollIntoView?.({ block: 'nearest' }))
      break
    case 'substitute':
      pendingSub.value = raw
      lastId.value = res.line.id
      feedback.value = { kind: 'warn', text: t.value.results.substitute(res.scan.partNo, res.line.partNo) }
      break
    case 'over':
      feedback.value = { kind: 'error', text: t.value.results.over(res.scan.partNo, num(res.remaining)) }
      break
    case 'done':
      feedback.value = { kind: 'error', text: t.value.results.done(res.scan.partNo) }
      break
    case 'unknown':
      feedback.value = { kind: 'error', text: t.value.results.unknown(res.scan.partNo) }
      break
    default:
      feedback.value = { kind: 'error', text: t.value.results.invalid }
  }
}
function onScan(raw: string): PickScanResult | null {
  if (props.readonly) return null
  const res = applyPickScan(lines.value, raw, { allowOver: props.allowOver })
  handle(res, raw)
  return res
}
function confirmSub() {
  if (!pendingSub.value) return
  handle(applyPickScan(lines.value, pendingSub.value, { allowOver: props.allowOver, confirmSubstitute: true }), pendingSub.value)
}
function cancelSub() {
  pendingSub.value = null
  feedback.value = null
}
function undo() {
  const last = history.value[history.value.length - 1]
  if (!last) return
  history.value = history.value.slice(0, -1)
  emit('update:modelValue', last.lines)
  feedback.value = { kind: 'warn', text: t.value.results.undone(last.partNo, num(last.qty)) }
  lastId.value = null
}

defineExpose({
  /** 用程式送入一筆掃碼（例如從其他掃描來源） */
  scan: onScan,
  undo,
  summary: () => summary.value,
})
</script>
