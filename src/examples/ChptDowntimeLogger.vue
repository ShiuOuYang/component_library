<template>
  <div class="downtime-logger flex flex-col gap-3 text-sm sr-only-parent">
    <h3 v-if="props.title" class="text-base font-semibold text-content-primary">{{ props.title }}</h3>

    <div class="grid gap-3 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <!-- 狀態與計時 -->
      <section
        class="flex flex-col items-center justify-center gap-2 rounded-xl border-2 p-4 text-center"
        :class="open ? 'border-danger-solid bg-danger-subtle' : 'border-success-solid bg-success-subtle'"
        :aria-labelledby="`${uid}-state`"
        data-state
      >
        <p :id="`${uid}-state`" class="text-lg font-semibold" :class="open ? 'text-danger-on-subtle' : 'text-success-on-subtle'">
          <span class="material-symbols-outlined mr-1 align-[-4px]" aria-hidden="true">{{ open ? 'pause_circle' : 'play_circle' }}</span>{{ open ? t.downtime.down : t.downtime.running }}
        </p>
        <template v-if="open">
          <p class="text-xs text-danger-on-subtle">{{ t.downtime.elapsed }}</p>
          <p class="font-mono text-4xl font-bold tabular-nums text-danger-on-subtle" role="timer" aria-live="off" data-timer>{{ formatDuration(eventDuration(open, nowMs)) }}</p>
          <p class="text-sm text-danger-on-subtle" data-open-reason>{{ reasonText(open.reasonId) ?? t.downtime.noReason }}</p>
        </template>
        <ChptButton
          v-if="!props.readonly"
          size="lg"
          :color="open ? 'success' : 'danger'"
          :icon="open ? 'play_arrow' : 'pause'"
          class="mt-1 min-w-48"
          data-toggle
          @click="open ? stop() : start()"
        >
          {{ open ? t.downtime.stopDown : t.downtime.startDown }}
        </ChptButton>
      </section>

      <!-- 原因（大按鈕，觸控友善） -->
      <section v-if="!props.readonly && pickTarget" class="flex flex-col gap-2 rounded-xl border border-stroke-light bg-surface-primary p-3" :aria-labelledby="`${uid}-pick`" data-picker>
        <div class="flex items-center gap-2">
          <button v-if="pickPath.length" type="button" :class="ICON_BTN" :aria-label="t.downtime.back" data-back @click="pickPath.pop()">
            <span class="material-symbols-outlined" aria-hidden="true">arrow_back</span>
          </button>
          <h4 :id="`${uid}-pick`" class="font-semibold text-content-primary">
            {{ pickTarget === open ? t.downtime.chooseReason : t.downtime.chooseFor(timeText(pickTarget.start)) }}
          </h4>
          <span v-if="pickPath.length" class="text-xs text-content-secondary">{{ t.downtime.reasonPath(pickPath.map((r) => r.label)) }}</span>
        </div>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <button
            v-for="r in pickOptions"
            :key="r.id"
            type="button"
            class="flex min-h-16 items-center gap-2 rounded-lg border-2 px-3 py-2 text-left font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            :class="pickTarget.reasonId === r.id ? 'border-accent bg-accent-subtle text-accent-on-subtle' : 'border-stroke-default bg-surface-secondary text-content-primary hover:bg-surface-tertiary'"
            :aria-pressed="r.children?.length ? undefined : pickTarget.reasonId === r.id"
            :data-reason="r.id"
            @click="pick(r)"
          >
            <span v-if="r.icon" class="material-symbols-outlined text-2xl" aria-hidden="true">{{ r.icon }}</span>
            <span class="flex-1">{{ r.label }}</span>
            <span v-if="r.children?.length" class="material-symbols-outlined text-content-tertiary" aria-hidden="true">chevron_right</span>
          </button>
        </div>
      </section>
    </div>

    <!-- 摘要 -->
    <section class="flex flex-col gap-2 rounded-xl border border-stroke-light bg-surface-primary p-3" :aria-label="t.downtime.total" data-summary>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span class="text-content-secondary">{{ t.downtime.total }}</span>
        <span class="font-mono text-2xl font-semibold tabular-nums text-content-primary" data-total>{{ formatDuration(summary.total) }}</span>
        <span class="tabular-nums text-content-secondary">{{ t.downtime.count(summary.count) }}</span>
        <span v-if="summary.longest" class="tabular-nums text-content-secondary">{{ t.downtime.longest }} {{ formatDuration(eventDuration(summary.longest, nowMs, fromMs, toMs)) }}</span>
        <span v-if="summary.unassigned" class="font-medium" :style="{ color: role('warning') }" data-unassigned>{{ t.downtime.unassigned(summary.unassigned) }}</span>
      </div>
      <ul v-if="summary.byCategory.length" class="flex flex-col gap-1" :aria-label="t.downtime.byCategory">
        <li v-for="c in summary.byCategory" :key="c.id || '-'" class="grid grid-cols-[minmax(5rem,9rem)_minmax(0,1fr)_4.5rem] items-center gap-2 text-xs" :data-category="c.id || 'none'">
          <span class="truncate" :class="c.id ? 'text-content-primary' : 'italic text-content-secondary'">{{ c.id ? c.labels[0] : t.downtime.noReason }}</span>
          <span class="h-2.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
            <span class="block h-full rounded-full" :style="{ width: `${summary.total ? (c.total / summary.total) * 100 : 0}%`, background: c.id ? role('danger-solid') : role('warning-solid') }"></span>
          </span>
          <span class="text-right font-mono tabular-nums text-content-primary">{{ formatDuration(c.total) }}</span>
        </li>
      </ul>
    </section>

    <!-- 停機紀錄 -->
    <section class="flex flex-col gap-2" :aria-labelledby="`${uid}-list`">
      <div class="flex items-center gap-2">
        <h4 :id="`${uid}-list`" class="font-semibold text-content-primary">{{ t.downtime.events }}</h4>
        <ChptButton v-if="!props.readonly" class="ml-auto" size="sm" color="secondary" is-outline icon="history" data-backfill @click="backfill()">{{ t.downtime.backfill }}</ChptButton>
      </div>
      <p v-if="!listed.length" class="py-4 text-center text-content-tertiary">{{ t.downtime.empty }}</p>
      <ul class="flex flex-col gap-1.5 overflow-auto" :style="{ maxHeight: props.maxHeight ? `${props.maxHeight}px` : undefined }">
        <li v-for="e in listed" :key="e.id" class="rounded-lg border" :class="editingId === e.id ? 'border-accent' : 'border-stroke-light'" :data-event="e.id">
          <button
            type="button"
            class="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus sr-only-parent"
            :aria-expanded="props.readonly ? undefined : editingId === e.id"
            v-disabled="props.readonly"
            @click="toggleEdit(e)"
          >
            <!--
              名稱直接取按鈕上的文字（時段、原因、時長），前面補「編輯」：原本的 aria-label「編輯 04:52 的停機」
              跟畫面上的文字對不上，語音操作照著念會點不到（WCAG 2.5.3）
            -->
            <span v-if="!props.readonly" class="sr-only">{{ t.downtime.edit }}</span>
            <span class="font-mono text-xs tabular-nums text-content-secondary">{{ timeText(e.start) }}–{{ isOpen(e) ? t.downtime.ongoing : timeText(e.end!) }}</span>
            <span class="truncate" :class="e.reasonId && reasonText(e.reasonId) ? 'text-content-primary' : 'italic'" :style="e.reasonId && reasonText(e.reasonId) ? undefined : { color: role('warning') }">
              {{ reasonText(e.reasonId) ?? t.downtime.noReason }}<span v-if="e.note" class="ml-2 not-italic text-content-secondary">{{ e.note }}</span>
            </span>
            <span class="font-mono tabular-nums font-medium text-content-primary">{{ formatDuration(eventDuration(e, nowMs)) }}</span>
          </button>
          <!-- 編輯 -->
          <div v-if="editingId === e.id && !props.readonly" class="flex flex-col gap-2 border-t border-stroke-light px-3 py-2">
            <div class="flex flex-wrap gap-2">
              <label class="flex flex-col gap-0.5 text-xs text-content-secondary">
                {{ t.downtime.start }}
                <input v-model="draft.start" type="datetime-local" :class="CONTROL" data-start @change="setTime(e, 'start', draft.start)" />
              </label>
              <label v-if="!isOpen(e)" class="flex flex-col gap-0.5 text-xs text-content-secondary">
                {{ t.downtime.end }}
                <input v-model="draft.end" type="datetime-local" :class="CONTROL" data-end @change="setTime(e, 'end', draft.end)" />
              </label>
              <label class="flex min-w-48 flex-1 flex-col gap-0.5 text-xs text-content-secondary">
                {{ t.downtime.note }}
                <input v-live v-model="draft.note" :class="CONTROL" data-note @change="patch(e.id, { note: draft.note })" />
              </label>
            </div>
            <p v-if="error" role="alert" class="rounded-md bg-danger-subtle px-2 py-1 text-xs text-danger-on-subtle">{{ error }}</p>
            <div class="flex gap-2">
              <ChptButton size="xs" color="danger" is-outline icon="delete" data-remove @click="remove(e)">{{ t.downtime.remove }}</ChptButton>
              <ChptButton class="ml-auto" size="xs" color="secondary" is-outline @click="editingId = null">{{ t.downtime.done }}</ChptButton>
            </div>
          </div>
        </li>
      </ul>
    </section>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptDowntimeLogger 停機原因登錄 —— 現場觸控螢幕記錄停機。
 *
 * 按「開始停機」開始計時、按「復機」結束；原因用大按鈕逐層選（大類 → 細項），停機中或事後都可以選。
 * 可以補登過去的停機、修改時間與備註；檢查時間先後與重疊。下方是本班（from ~ to）的停機合計、
 * 各原因的時間比例與停機紀錄。原因可對應 OEE 六大損失（downtimeToOeeLosses 換算給 OeeChart）。
 */
import { computed, onBeforeUnmount, reactive, ref, useId, watch } from 'vue'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { toTime } from '@/examples/utils/storage'
import {
  downtimeId,
  eventDuration,
  eventsInWindow,
  findReason,
  formatDuration,
  isOpen,
  summarizeDowntime,
  validateEvent,
  type DowntimeEvent,
  type DowntimeReason,
} from '@/examples/utils/downtime'
import { vDisabled } from '@/components/library/shared/disabled'
import { vLive } from '@/components/library/shared/typing'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'

export interface ChptDowntimeLoggerProps {
  /** 停機事件（v-model） */
  modelValue?: DowntimeEvent[]
  /** 原因樹（大類 → 細項） */
  reasons: DowntimeReason[]
  /** 統計與列表的時段起點（例如本班開始）；不給時不限 */
  from?: number | string | Date | null
  /** 時段終點 */
  to?: number | string | Date | null
  /** 現在時間；不給時用系統時間並每秒更新計時 */
  now?: number | string | Date
  /** 唯讀（看板模式：只顯示狀態與統計） */
  readonly?: boolean
  title?: string
  /** 停機紀錄的最大高度（px） */
  maxHeight?: number
}

const props = withDefaults(defineProps<ChptDowntimeLoggerProps>(), {
  modelValue: () => [],
  from: null,
  to: null,
  now: undefined,
  readonly: false,
  title: '',
  maxHeight: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [events: DowntimeEvent[]]
  /** 開始停機 */
  start: [event: DowntimeEvent]
  /** 復機 */
  stop: [event: DowntimeEvent]
}>()

const t = useLocale()
useKeepFocus()
const uid = useId()
const role = (name: string) => `rgb(var(--t-${name}))`
const CONTROL = 'h-control-sm rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const ICON_BTN = 'inline-flex size-8 items-center justify-center rounded-md text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'

const events = computed(() => props.modelValue ?? [])
const open = computed(() => events.value.find(isOpen) ?? null)

// ---- 時間：沒給 now 時每秒更新（只在停機中才需要） ----
const tick = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
watch(
  () => !!open.value && props.now === undefined,
  (running) => {
    if (timer) clearInterval(timer)
    timer = running ? setInterval(() => (tick.value = Date.now()), 1000) : null
  },
  { immediate: true },
)
onBeforeUnmount(() => timer && clearInterval(timer))
const nowMs = computed(() => (props.now !== undefined ? (toTime(props.now) ?? Date.now()) : tick.value))
const fromMs = computed(() => toTime(props.from ?? null) ?? -Infinity)
const toMs = computed(() => toTime(props.to ?? null) ?? Infinity)

const windowOpts = computed(() => ({ from: props.from, to: props.to, now: nowMs.value }))
const summary = computed(() => summarizeDowntime(events.value, props.reasons, windowOpts.value))
const listed = computed(() => eventsInWindow(events.value, windowOpts.value))

const reasonText = (id: string | null | undefined) => {
  const f = findReason(props.reasons, id)
  return f ? t.value.downtime.reasonPath(f.labels) : null
}
const pad = (n: number) => String(n).padStart(2, '0')
function timeText(v: DowntimeEvent['start']): string {
  const d = new Date(toTime(v) ?? 0)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function dtInput(v: DowntimeEvent['start']): string {
  const d = new Date(toTime(v) ?? 0)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// ---- 寫回 ----
const announcement = ref('')
const error = ref('')
function commit(next: DowntimeEvent[]) {
  emit('update:modelValue', next)
}
function patch(id: string, p: Partial<DowntimeEvent>) {
  commit(events.value.map((e) => (e.id === id ? { ...e, ...p } : e)))
}

function start(): DowntimeEvent | null {
  if (open.value) return null
  const e: DowntimeEvent = { id: downtimeId(), start: nowMs.value, end: null, reasonId: null }
  tick.value = Date.now()
  commit([...events.value, e])
  editingId.value = null
  pickPath.value = []
  emit('start', e)
  announcement.value = t.value.downtime.started
  return e
}
function stop(): DowntimeEvent | null {
  const o = open.value
  if (!o) return null
  const closed = { ...o, end: Math.max(nowMs.value, (toTime(o.start) ?? 0) + 1000) }
  commit(events.value.map((e) => (e.id === o.id ? closed : e)))
  emit('stop', closed)
  announcement.value = t.value.downtime.stopped(formatDuration(eventDuration(closed, nowMs.value)))
  // 復機時還沒選原因：保留選原因面板給剛結束的這一筆
  if (!closed.reasonId) editingId.value = closed.id
  return closed
}

// ---- 原因選擇：目標是正在編輯的那一筆，否則是進行中的停機 ----
const editingId = ref<string | null>(null)
const pickTarget = computed(() => (editingId.value ? (events.value.find((e) => e.id === editingId.value) ?? null) : open.value))
const pickPath = ref<DowntimeReason[]>([])
const pickOptions = computed(() => (pickPath.value.length ? (pickPath.value[pickPath.value.length - 1].children ?? []) : props.reasons))
function pick(r: DowntimeReason) {
  if (r.children?.length) {
    pickPath.value.push(r)
    return
  }
  const target = pickTarget.value
  if (!target) return
  patch(target.id, { reasonId: r.id })
  pickPath.value = []
  announcement.value = t.value.downtime.assigned(reasonText(r.id) ?? r.label)
}

function toggleEdit(e: DowntimeEvent) {
  editingId.value = editingId.value === e.id ? null : e.id
  pickPath.value = []
  error.value = ''
}

/**
 * 編輯中的欄位用草稿（v-model），change 時才檢查、寫回。
 * ⚠️ 不能直接 :value 綁事件：停機中計時器每秒重繪，打到一半的日期時間會被蓋回原值。
 */
const draft = reactive({ start: '', end: '', note: '' })
const editing = computed(() => (editingId.value ? (events.value.find((e) => e.id === editingId.value) ?? null) : null))
const savedOf = (e: DowntimeEvent): typeof draft => ({ start: dtInput(e.start), end: isOpen(e) ? '' : dtInput(e.end!), note: e.note ?? '' })
/** 草稿是照哪一筆、當時的什麼內容填的 */
let filled: { id: string; saved: typeof draft } | null = null
// 換編輯對象時整份換掉；同一筆的只換真的被改的那一格（寫回、外部更新）
// 🔧 資料定時更新時每一筆都是新的物件：以前就整份重填，打到一半的備註不見
watch(
  [editingId, editing],
  () => {
    const e = editing.value
    if (!editingId.value) filled = null
    if (!e) return
    const saved = savedOf(e)
    for (const k of ['start', 'end', 'note'] as const) if (filled?.id !== e.id || filled.saved[k] !== saved[k]) draft[k] = saved[k]
    filled = { id: e.id, saved }
  },
  { immediate: true },
)

/** 改時間：先檢查（先後、重疊、未來），不合法時不寫回並顯示原因 */
function setTime(e: DowntimeEvent, field: 'start' | 'end', value: string) {
  const v = value ? new Date(value).getTime() : NaN
  if (!Number.isFinite(v)) return
  const next = { ...e, [field]: v }
  const res = validateEvent(next, events.value, nowMs.value)
  if (!res.ok) {
    error.value = res.reason === 'overlap' ? t.value.downtime.errors.overlap(timeText(res.with!.start)) : t.value.downtime.errors[res.reason as 'order' | 'future']
    draft[field] = savedOf(e)[field] // 不合法：欄位回到原本的值
    return
  }
  error.value = ''
  patch(e.id, { [field]: v })
}

/** 補登：預設為 10 分鐘前到現在（或最近一筆之前不重疊的 10 分鐘），開啟編輯 */
function backfill(): DowntimeEvent {
  let end = nowMs.value - (open.value ? Math.max(0, nowMs.value - (toTime(open.value.start) ?? nowMs.value)) + 60_000 : 0)
  for (const o of eventsInWindow(events.value, { now: nowMs.value })) {
    const os = toTime(o.start) ?? 0
    const oe = toTime(o.end ?? null) ?? nowMs.value
    if (os < end && oe > end - 600_000) end = os
  }
  const e: DowntimeEvent = { id: downtimeId(), start: end - 600_000, end, reasonId: null }
  commit([...events.value, e])
  editingId.value = e.id
  pickPath.value = []
  error.value = ''
  return e
}
function remove(e: DowntimeEvent) {
  commit(events.value.filter((x) => x.id !== e.id))
  editingId.value = null
  announcement.value = t.value.downtime.removed
}

defineExpose({
  /** 開始停機（已在停機中時回傳 null） */
  start,
  /** 復機（沒有停機中時回傳 null） */
  stop,
  /** 補登一筆並開啟編輯 */
  backfill,
  /** 目前時段的統計 */
  summary: () => summary.value,
})
</script>
