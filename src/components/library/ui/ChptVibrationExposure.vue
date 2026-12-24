<template>
  <div class="flex flex-col gap-3" data-chpt-vibration-exposure>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-xs text-content-secondary" data-vb-rule>{{ t.rule(eav, elv) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="LEVEL[result.level].panel" role="status" data-vb-result :data-level="result.level">
      <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
        <span class="flex items-baseline gap-1">
          <span class="text-xs text-content-secondary">A(8)</span>
          <span class="text-3xl font-bold tabular-nums" :class="LEVEL[result.level].text" data-vb-a8>{{ result.a8.toFixed(2) }}</span>
          <span class="text-sm text-content-secondary">m/s²</span>
        </span>
        <span class="flex items-baseline gap-1">
          <span class="text-xs text-content-secondary">{{ t.points }}</span>
          <span class="text-xl font-semibold tabular-nums text-content-primary" data-vb-points>{{ result.points }}</span>
        </span>
        <span class="text-sm text-content-secondary" data-vb-total>{{ t.total(duration(result.totalMinutes)) }}</span>
      </div>
      <div class="relative h-2.5 rounded-full bg-surface-tertiary" role="meter" :aria-valuenow="result.points" aria-valuemin="0" :aria-valuemax="maxPoints" :aria-label="t.points" data-vb-bar>
        <span class="absolute inset-y-0 left-0 rounded-full" :class="LEVEL[result.level].bar" :style="{ width: `${Math.min(100, (result.points / maxPoints) * 100)}%` }" />
        <span class="absolute inset-y-[-3px] w-0.5 bg-content-secondary" :style="{ left: `${(eavPoints / maxPoints) * 100}%` }" aria-hidden="true" />
        <span class="absolute inset-y-[-3px] w-0.5 bg-content-primary" :style="{ left: `${(elvPoints / maxPoints) * 100}%` }" aria-hidden="true" />
      </div>
      <p class="flex items-start gap-2 text-sm font-semibold" :class="LEVEL[msgLevel].text" data-vb-message :data-level="msgLevel">
        <ChptIcon :size="20" :color="LEVEL[msgLevel].icon">{{ flash ? (flash.done ? 'check_circle' : 'error') : LEVEL[msgLevel].glyph }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash?.text ?? levelText }}</span>
      </p>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
      <div class="w-64 max-w-full">
        <ChptInput :model-value="localWorker" :label="t.worker" :placeholder="t.workerHint" :disabled="disabled" full-width data-vb-worker @update:model-value="setWorker(String($event ?? ''))" />
      </div>

      <div class="flex flex-col text-sm" data-vb-tools>
        <div class="hidden gap-3 pb-1 text-xs font-medium text-content-secondary sm:grid sm:grid-cols-[minmax(0,1fr)_5rem_9rem_minmax(0,1.3fr)]">
          <span>{{ t.tool }}</span>
          <span class="text-right">{{ t.magnitude }}</span>
          <span class="text-center">{{ t.minutes }}</span>
          <span>{{ t.left }}</span>
        </div>
        <div
          v-for="tool in tools"
          :key="tool.id"
          class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t border-stroke-light py-2 sm:grid-cols-[minmax(0,1fr)_5rem_9rem_minmax(0,1.3fr)]"
          role="group"
          :aria-label="tool.name"
          :data-vb-tool="tool.id"
        >
          <span class="break-words font-medium text-content-primary">{{ tool.name }}</span>
          <span class="text-right tabular-nums" :class="tool.magnitude > elv ? 'font-semibold text-danger' : 'text-content-secondary'">{{ tool.magnitude }} m/s²</span>
          <ChptInputNumber
            v-model="minutes[tool.id]"
            :min="0"
            :step="5"
            :unit="t.minuteUnit"
            size="sm"
            full-width
            :disabled="disabled"
            :aria-label="t.minutesOf(tool.name)"
            class="col-span-2 sm:col-span-1"
            :data-vb-minutes="tool.id"
          />
          <span class="col-span-2 text-xs sm:col-span-1" :class="leftOf(tool).cls" :data-vb-left="tool.id">{{ leftOf(tool).text }}</span>
        </div>
      </div>

      <div v-if="!disabled" class="flex flex-wrap gap-2">
        <ChptButton color="primary" icon="save" data-vb-record @click="record()">{{ t.record }}</ChptButton>
        <ChptButton is-outline color="secondary" icon="restart_alt" data-vb-clear @click="clear()">{{ t.clear }}</ChptButton>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-vb-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 last:border-b-0" :data-vb-record-row="r.id" :data-level="r.level">
          <ChptIcon :size="20" :color="LEVEL[r.level].icon" class="shrink-0">{{ LEVEL[r.level].glyph }}</ChptIcon>
          <span class="min-w-[8rem] flex-1">
            <span class="block break-words text-sm font-medium text-content-primary">{{ r.worker }}</span>
            <span class="block text-xs text-content-secondary">{{ r.id }} · {{ stamp(r.at) }} · {{ t.toolCount(r.uses.length) }}</span>
          </span>
          <span class="ml-auto text-right text-sm font-semibold tabular-nums" :class="LEVEL[r.level].text">{{ r.a8.toFixed(2) }} m/s² · {{ r.points }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptVibrationExposure - 手臂振動暴露
 *
 * 列出振動工具與振動值，填入每項工具今天的扳機時間，即時換算 A(8) 與暴露點數；
 * 每項工具顯示到行動值與限值還能用多久。超過限值記錄時送出 over。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkVibRecord,
  nextVibId,
  vibExposure,
  vibMinutesLeft,
  type VibLevel,
  type VibRecord,
  type VibRejectKind,
  type VibTool,
  type VibUse,
} from '../shared/vibrationExposure'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 暴露紀錄（v-model） */
    modelValue: VibRecord[]
    /** 振動工具與振動值 */
    tools: VibTool[]
    /** 人員（v-model:worker） */
    worker?: string
    /** 行動值 A(8)（m/s²） */
    eav?: number
    /** 限值 A(8)（m/s²） */
    elv?: number
    /** 記錄人 */
    operator?: string
    /** 顯示最近幾筆紀錄 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    worker: undefined,
    eav: 2.5,
    elv: 5,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: VibRecord[]): void
  (e: 'update:worker', worker: string): void
  /** 記錄一筆 */
  (e: 'record', record: VibRecord): void
  /** A(8) 超過限值 */
  (e: 'over', record: VibRecord): void
  /** 被擋下 */
  (e: 'reject', kind: VibRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.vibrationExposure)
useKeepFocus()

const list = shallowRef<VibRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const localWorker = ref(props.worker ?? '')
watch(
  () => props.worker,
  (v) => (localWorker.value = v ?? ''),
)
function setWorker(v: string): void {
  localWorker.value = v
  emit('update:worker', v)
}

const minutes = reactive<Record<string, number | null>>({})
const uses = computed<VibUse[]>(() =>
  props.tools
    .map((tool) => ({ tool: tool.id, name: tool.name, magnitude: tool.magnitude, minutes: minutes[tool.id] ?? 0 }))
    .filter((u) => u.minutes > 0),
)
const result = computed(() => vibExposure(uses.value, props.eav, props.elv))

// 點數刻度：行動值 = 2 × eav² × 8
const eavPoints = computed(() => 16 * props.eav ** 2)
const elvPoints = computed(() => 16 * props.elv ** 2)
const maxPoints = computed(() => Math.round(elvPoints.value * 1.25))

const duration = (min: number) => (min >= 60 ? t.value.hoursMinutes(Math.floor(min / 60), Math.round(min % 60)) : t.value.minutesText(Math.round(min)))
const levelText = computed(() => {
  const r = result.value
  if (r.level === 'over') return t.value.over
  if (r.level === 'action') return t.value.action
  return uses.value.length ? t.value.ok : t.value.start
})
function leftOf(tool: VibTool): { text: string; cls: string } {
  const a8 = result.value.a8
  const toElv = vibMinutesLeft(tool.magnitude, a8, props.elv)
  if (toElv === 0) return { text: t.value.leftNone, cls: 'font-semibold text-danger' }
  const toEav = vibMinutesLeft(tool.magnitude, a8, props.eav)
  if (toEav === 0) return { text: t.value.leftElv(duration(toElv)), cls: 'text-warning-on-subtle' }
  return { text: t.value.leftBoth(duration(toEav), duration(toElv)), cls: 'text-content-secondary' }
}

const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))
const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const LEVEL: Record<VibLevel, { panel: string; text: string; bar: string; icon: 'success' | 'warning' | 'danger'; glyph: string }> = {
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', bar: 'bg-success', icon: 'success', glyph: 'vibration' },
  action: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', bar: 'bg-warning', icon: 'warning', glyph: 'vibration' },
  over: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', bar: 'bg-danger', icon: 'danger', glyph: 'block' },
}

const flash = shallowRef<{ text: string; level: VibLevel; done: boolean } | null>(null)
const msgLevel = computed<VibLevel>(() => flash.value?.level ?? result.value.level)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, level: VibLevel, done = false): void {
  flash.value = { text, level, done }
  speak(text, level === 'ok' ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

/** 設定某工具的扳機時間（分） */
function setMinutes(toolId: string, value: number | null): void {
  if (props.disabled) return
  minutes[toolId] = value
}

/** 清掉所有扳機時間 */
function clear(): void {
  for (const k of Object.keys(minutes)) delete minutes[k]
}

/** 記錄這位人員今天的暴露 */
function record(): VibRecord | null {
  if (props.disabled) return null
  const worker = localWorker.value.trim()
  const kind = checkVibRecord(worker, uses.value)
  if (kind) {
    show(kind === 'noWorker' ? t.value.noWorker : t.value.noUse, 'over')
    emit('reject', kind)
    return null
  }
  const r = result.value
  const at = Date.now()
  const rec: VibRecord = {
    id: nextVibId(list.value, at),
    at,
    worker,
    uses: uses.value.map((u) => ({ ...u })),
    a8: r.a8,
    points: r.points,
    level: r.level,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  if (r.level === 'over') {
    emit('over', rec)
    show(t.value.recordedOver(worker, r.a8.toFixed(2)), 'over', true)
  } else {
    show(t.value.recorded(worker, r.a8.toFixed(2)), r.level, true)
  }
  clear()
  return rec
}

defineExpose({ setMinutes, clear, record, result })
</script>
