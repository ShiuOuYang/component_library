<template>
  <section class="tool-life flex flex-col gap-3 text-sm sr-only-parent" :aria-labelledby="`${uid}-title`">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 :id="`${uid}-title`" class="text-base font-semibold text-content-primary">{{ props.title || t.title }}</h3>
      <ul class="flex flex-wrap gap-2 text-xs" data-summary>
        <li v-for="s in STATUSES" :key="s" :class="[BADGE, STATUS_BADGE[s]]" :data-count="s">{{ t.count(t.status[s], summary[s]) }}</li>
      </ul>
      <div class="ml-auto flex flex-wrap items-center gap-2">
        <div class="inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.filter">
          <button v-for="f in FILTERS" :key="f" type="button" :class="SEG" :aria-pressed="filter === f" :data-filter="f" @click="filter = f">{{ t.filters[f] }}</button>
        </div>
        <div class="inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.sort">
          <button v-for="s in SORTS" :key="s" type="button" :class="SEG" :aria-pressed="sortBy === s" :data-sort="s" @click="sortBy = s">{{ t.sorts[s] }}</button>
        </div>
      </div>
    </div>

    <p v-if="!props.tools.length" class="rounded-lg border border-dashed border-stroke-default p-6 text-center text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <p v-else-if="!shown.length" class="p-4 text-center text-xs text-content-tertiary" data-none>{{ t.noMatch }}</p>

    <ul v-else class="grid items-start gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
      <li
        v-for="tool in shown"
        :key="tool.id"
        class="flex flex-col gap-2 rounded-lg border bg-surface-primary p-3"
        :class="statusOf(tool) === 'expired' ? 'border-danger' : statusOf(tool) === 'warn' ? 'border-warning' : 'border-stroke-light'"
        :data-tool="tool.id"
        :data-status="statusOf(tool)"
      >
        <div class="flex flex-wrap items-start gap-2">
          <div class="min-w-0 flex-1">
            <p class="font-semibold text-content-primary">{{ tool.name }}</p>
            <p v-if="tool.station" class="text-xs text-content-secondary">{{ tool.station }}</p>
          </div>
          <span :class="[BADGE, STATUS_BADGE[statusOf(tool)]]">
            <span class="material-symbols-outlined mr-0.5 text-sm" aria-hidden="true">{{ STATUS_ICON[statusOf(tool)] }}</span>{{ t.status[statusOf(tool)] }}
          </span>
          <span v-if="props.lockExpired && statusOf(tool) === 'expired'" :class="[BADGE, 'bg-danger-subtle text-danger-on-subtle']" data-locked>
            <span class="material-symbols-outlined mr-0.5 text-sm" aria-hidden="true">lock</span>{{ t.locked }}
          </span>
        </div>

        <div
          class="relative h-2.5 overflow-hidden rounded-full bg-surface-tertiary"
          role="meter"
          :aria-label="t.usage(tool.name)"
          aria-valuemin="0"
          :aria-valuemax="tool.life"
          :aria-valuenow="Math.min(tool.used, tool.life)"
          :aria-valuetext="usageText(tool)"
        >
          <span class="block h-full rounded-full" :class="STATUS_BAR[statusOf(tool)]" :style="{ width: `${Math.min(100, ratio(tool) * 100)}%` }"></span>
          <span class="absolute inset-y-0 w-0.5 bg-content-secondary/60" :style="{ left: `${warnOf(tool) * 100}%` }" aria-hidden="true" data-warn-mark></span>
        </div>
        <div class="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-xs tabular-nums">
          <span class="text-content-primary" data-used>{{ usageText(tool) }}</span>
          <span class="text-content-secondary" data-remaining>{{ remainingText(tool) }}</span>
        </div>

        <!-- 換刀 -->
        <div v-if="replacing === tool.id" class="flex flex-col gap-2 rounded-md bg-surface-secondary p-2" data-replace-form>
          <div class="flex flex-wrap gap-1.5" role="group" :aria-label="t.reason">
            <button v-for="r in reasonList" :key="r" type="button" :class="CHIP" :aria-pressed="reason === r" :data-reason="r" @click="reason = r">{{ r }}</button>
          </div>
          <ChptInput v-model="note" size="sm" :label="t.note" full-width data-replace-note />
          <div class="flex justify-end gap-2">
            <ChptButton size="xs" color="secondary" is-outline data-replace-cancel @click="replacing = null">{{ t.cancel }}</ChptButton>
            <ChptButton size="xs" color="primary" icon="autorenew" data-replace-confirm @click="confirmReplace(tool)">{{ t.confirmReplace }}</ChptButton>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <ChptButton
            v-if="tool.history?.length"
            size="xs"
            color="secondary"
            is-outline
            :icon="openHistory.has(tool.id) ? 'expand_less' : 'history'"
            :aria-expanded="openHistory.has(tool.id)"
            :aria-controls="`${uid}-h-${tool.id}`"
            data-history-toggle
            @click="toggleHistory(tool.id)"
          >
            {{ t.history(tool.history.length) }}
          </ChptButton>
          <ChptButton v-if="!props.readonly && replacing !== tool.id" class="ml-auto" size="xs" :color="statusOf(tool) === 'ok' ? 'secondary' : 'warning'" is-outline icon="autorenew" data-replace @click="startReplace(tool)">
            {{ t.replace }}
          </ChptButton>
        </div>

        <div v-if="openHistory.has(tool.id) && tool.history?.length" :id="`${uid}-h-${tool.id}`" class="flex flex-col gap-1 border-t border-stroke-light pt-2 text-xs" data-history>
          <p class="text-content-secondary" data-stats>{{ statsText(tool) }}</p>
          <ol class="flex flex-col gap-0.5">
            <li v-for="(c, i) in tool.history.slice(0, props.historyLimit)" :key="i" class="flex flex-wrap gap-x-2 tabular-nums">
              <span class="text-content-secondary">{{ dateText(c.at) }}</span>
              <span class="text-content-primary">{{ t.changedAt(num(c.used), pct(tool.life > 0 ? c.used / tool.life : 1)) }}</span>
              <span v-if="c.reason" class="text-content-secondary">{{ c.reason }}</span>
              <span v-if="c.by" class="text-content-tertiary">{{ c.by }}</span>
            </li>
          </ol>
        </div>
      </li>
    </ul>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useId } from 'vue'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { SEGMENT_BUTTON as SEG } from '@/components/library/shared/toggleClasses'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import {
  DEFAULT_WARN_AT,
  lifeRatio,
  lifeStats,
  remainingHours,
  remainingUses,
  replaceTool,
  sortTools,
  toolStatus,
  toolSummary,
  type ToolChange,
  type ToolItem,
  type ToolSort,
  type ToolStatus,
} from '@/examples/utils/toolLife'
import { localeNumber, localeDate } from '@/components/library/shared/intl'

/**
 * ChptToolLife —— 刀具 / 模具壽命
 *
 * 每把刀具（模具）一張卡：已用次數對比壽命上限的進度條（含警戒線）、狀態、剩餘次數與依用量速率推算的剩餘時間。
 * 換刀時選原因後用量歸零並寫入紀錄；紀錄統計平均實際壽命與提早換刀的次數。
 */
export interface ChptToolLifeProps {
  /** 刀具（v-model:tools，換刀時寫回） */
  tools: ToolItem[]
  /** 預設警戒比例（0–1，個別刀具可用 warnAt 覆寫） */
  warnAt?: number
  /** 用量單位（顯示用，例如「次」「模次」） */
  unit?: string
  /** 換刀原因選項（沒給時用語系內建） */
  reasons?: string[]
  /** 超過壽命的刀具標示為鎖定（不能報工） */
  lockExpired?: boolean
  /** 換刀時記錄的人員 */
  operator?: string
  /** 換刀時間（測試或指定時用；沒給時用現在） */
  now?: string
  /** 每把刀具顯示的紀錄筆數 */
  historyLimit?: number
  /** 初始排序 */
  defaultSort?: ToolSort
  readonly?: boolean
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.toolLife)
const uid = useId()

const props = withDefaults(defineProps<ChptToolLifeProps>(), {
  warnAt: DEFAULT_WARN_AT,
  unit: undefined,
  reasons: undefined,
  lockExpired: false,
  operator: undefined,
  now: undefined,
  historyLimit: 5,
  defaultSort: 'remaining',
  readonly: false,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:tools', tools: ToolItem[]): void
  /** 換刀 */
  (e: 'replace', payload: { tool: ToolItem; change: ToolChange }): void
}>()
useKeepFocus()

const STATUSES: ToolStatus[] = ['expired', 'warn', 'ok']
const FILTERS = ['all', 'attention'] as const
const SORTS: ToolSort[] = ['remaining', 'station', 'name']
const BADGE = 'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium'
const CHIP =
  'touch-target rounded-full border border-stroke-default px-2.5 py-0.5 text-xs text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:border-accent aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle'
const STATUS_BADGE: Record<ToolStatus, string> = {
  ok: 'bg-success-subtle text-success-on-subtle',
  warn: 'bg-warning-subtle text-warning-on-subtle',
  expired: 'bg-danger-subtle text-danger-on-subtle',
}
const STATUS_BAR: Record<ToolStatus, string> = { ok: 'bg-success-solid', warn: 'bg-warning-solid', expired: 'bg-danger-solid' }
const STATUS_ICON: Record<ToolStatus, string> = { ok: 'check_circle', warn: 'warning', expired: 'block' }

const filter = ref<(typeof FILTERS)[number]>('all')
const sortBy = ref<ToolSort>(props.defaultSort)
const statusOf = (tool: ToolItem) => toolStatus(tool, props.warnAt)
const warnOf = (tool: ToolItem) => Math.min(1, Math.max(0, tool.warnAt ?? props.warnAt))
const ratio = (tool: ToolItem) => lifeRatio(tool)
const summary = computed(() => toolSummary(props.tools, props.warnAt))
const shown = computed(() => sortTools(props.tools, sortBy.value).filter((tool) => filter.value === 'all' || statusOf(tool) !== 'ok'))
const unitText = computed(() => props.unit ?? t.value.unit)
const reasonList = computed(() => props.reasons ?? t.value.reasons)

// ---- 文字 ----
const num = (v: number) => localeNumber(v, i18n.value.code, { maximumFractionDigits: 1 })
const pct = (v: number) => localeNumber(v, i18n.value.code, { style: 'percent', maximumFractionDigits: 0 })
const usageText = (tool: ToolItem) => t.value.used(num(Math.max(0, tool.used)), num(tool.life), unitText.value, pct(Math.min(9.99, ratio(tool))))
const remainingText = (tool: ToolItem) => {
  if (statusOf(tool) === 'expired') return t.value.over(num(Math.max(0, tool.used - tool.life)), unitText.value)
  const h = remainingHours(tool)
  return t.value.remaining(num(remainingUses(tool)), unitText.value, h === null ? null : num(h))
}
const statsText = (tool: ToolItem) => {
  const s = lifeStats(tool, props.warnAt)
  return t.value.stats(num(s.avgActual ?? 0), unitText.value, s.avgRatio === null ? '—' : pct(s.avgRatio), s.early, s.changes)
}
const dateText = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : localeDate(d, i18n.value.code, { dateStyle: 'short', timeStyle: 'short' })
}

// ---- 紀錄 ----
const openHistory = reactive(new Set<string>())
function toggleHistory(id: string) {
  if (openHistory.has(id)) openHistory.delete(id)
  else openHistory.add(id)
}

// ---- 換刀 ----
const replacing = ref<string | null>(null)
const reason = ref('')
const note = ref('')
const announcement = ref('')
function startReplace(tool: ToolItem) {
  replacing.value = tool.id
  reason.value = statusOf(tool) === 'ok' ? '' : reasonList.value[0] ?? ''
  note.value = ''
}
function confirmReplace(tool: ToolItem) {
  if (props.readonly) return
  const text = [reason.value, note.value.trim()].filter(Boolean).join(t.value.listSep)
  const change: Omit<ToolChange, 'used'> = { at: props.now ?? new Date().toISOString(), ...(text ? { reason: text } : {}), ...(props.operator ? { by: props.operator } : {}) }
  const next = replaceTool(tool, change)
  emit('update:tools', props.tools.map((x) => (x.id === tool.id ? next : x)))
  emit('replace', { tool, change: next.history![0] })
  replacing.value = null
  announcement.value = t.value.replaced(tool.name)
}

defineExpose({
  /** 各狀態的數量 */
  summary: () => summary.value,
  /** 是否鎖定（lockExpired 且超過壽命） */
  isLocked: (id: string) => {
    const tool = props.tools.find((x) => x.id === id)
    return !!tool && props.lockExpired && statusOf(tool) === 'expired'
  },
})
</script>
