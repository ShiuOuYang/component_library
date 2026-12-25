<template>
  <div class="flex flex-col gap-3" data-chpt-lifting-index>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span v-if="highCount" class="text-sm font-medium text-danger" data-li-high-count>{{ t.highCount(highCount) }}</span>
    </div>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="col-span-2">
        <ChptInput v-model="name" size="sm" full-width :label="t.name" :placeholder="t.namePh" :disabled="disabled" data-li-name />
      </div>
      <ChptInputNumber v-model="load" :controls="false" :min="0" :step="0.5" unit="kg" :label="t.load" size="sm" full-width :disabled="disabled" data-li-load />
      <ChptInputNumber v-model="freq" :controls="false" :min="0" :step="0.1" :unit="t.freqUnit" :label="t.freq" size="sm" full-width :disabled="disabled" data-li-freq />
    </div>
    <div class="flex flex-wrap gap-x-6 gap-y-2">
      <div class="flex flex-col gap-1">
        <span class="text-sm text-content-secondary">{{ t.duration }}</span>
        <ChptSegmented v-model="duration" size="sm" :options="durationOptions" :aria-label="t.duration" :disabled="disabled" data-li-duration />
      </div>
      <div class="flex flex-col gap-1">
        <span class="text-sm text-content-secondary">{{ t.coupling }}</span>
        <ChptSegmented v-model="coupling" size="sm" :options="couplingOptions" :aria-label="t.coupling" :disabled="disabled" data-li-coupling />
      </div>
    </div>

    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <fieldset v-for="side in SIDES" :key="side" class="flex min-w-0 flex-col gap-2 rounded-lg border border-stroke-light p-3" :data-li-point="side">
        <legend class="px-1 text-sm font-medium text-content-primary">{{ side === 'origin' ? t.origin : t.dest }}</legend>
        <div class="grid grid-cols-3 gap-2">
          <ChptInputNumber v-model="pts[side].h" :controls="false" :min="0" unit="cm" :label="t.h" size="sm" full-width :disabled="disabled" :data-li-h="side" />
          <ChptInputNumber v-model="pts[side].v" :controls="false" :min="0" unit="cm" :label="t.v" size="sm" full-width :disabled="disabled" :data-li-v="side" />
          <ChptInputNumber v-model="pts[side].a" :controls="false" :min="0" :max="180" unit="°" :label="t.a" size="sm" full-width :disabled="disabled" :data-li-a="side" />
        </div>
        <ChptSwitch v-if="side === 'dest'" v-model="destControl" :label="t.destControl" size="sm" :disabled="disabled" data-li-dest-control />
      </fieldset>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="RISK[risk].panel" role="status" data-li-result :data-risk="result ? result.risk : 'none'">
      <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
        <div class="flex flex-col">
          <span class="text-xs text-content-secondary">{{ t.li }}</span>
          <span class="text-3xl font-semibold tabular-nums" :class="RISK[risk].text" data-li-value>{{ result ? fmtLi(result.li) : t.none }}</span>
        </div>
        <div class="flex flex-col">
          <span class="text-xs text-content-secondary">{{ t.rwl }}</span>
          <span class="text-xl font-semibold tabular-nums text-content-primary" data-li-rwl>{{ result ? `${result.rwl.toFixed(2)} kg` : t.none }}</span>
        </div>
        <span v-if="result" class="rounded px-2 py-0.5 text-sm font-medium" :class="RISK[risk].chip" data-li-risk>{{ t.risks[result.risk] }}</span>
      </div>
      <p v-if="worst && worst.outside.length" class="text-sm font-medium text-danger-on-subtle" data-li-outside>{{ t.outside(worst.outside.map((f) => t.factors[f]).join(t.sep)) }}</p>
      <p v-else-if="result && result.risk !== 'low' && worst" class="text-sm text-content-primary" data-li-advice>{{ t.advice(t.factors[worst.limiting], t.tips[worst.limiting]) }}</p>
      <div v-if="result" class="overflow-x-auto">
        <table class="w-full text-sm" data-li-factors>
          <thead>
            <tr class="text-left text-xs text-content-secondary">
              <th class="py-1 pr-3 font-medium">{{ t.factor }}</th>
              <th class="py-1 pr-3 text-right font-medium">{{ t.origin }}</th>
              <th v-if="result.dest" class="py-1 text-right font-medium">{{ t.dest }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in LIFT_FACTORS" :key="f" class="border-t border-stroke-light" :data-li-factor="f">
              <td class="whitespace-nowrap py-1 pr-3 text-content-primary">{{ t.factors[f] }}</td>
              <td class="py-1 pr-3 text-right tabular-nums" :class="cellClass(result.origin, f)">{{ result.origin.multipliers[f].toFixed(2) }}</td>
              <td v-if="result.dest" class="py-1 text-right tabular-nums" :class="cellClass(result.dest, f)">{{ result.dest.multipliers[f].toFixed(2) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="flash" class="text-sm font-medium" :class="flash.ok ? 'text-success-on-subtle' : 'text-danger-on-subtle'" data-li-message>{{ flash.text }}</p>
      <div v-if="!disabled" class="flex flex-wrap gap-2">
        <ChptButton size="sm" color="primary" icon="save" data-li-record @click="record()">{{ t.record }}</ChptButton>
        <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-li-reset @click="reset()">{{ t.reset }}</ChptButton>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-li-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-li-entry="r.id">
          <span class="min-w-[8rem] flex-1 break-words text-content-primary">{{ r.name }}</span>
          <span class="tabular-nums text-content-secondary">{{ t.liShort(fmtLi(r.li)) }}</span>
          <span class="rounded px-1.5 py-0.5 text-xs font-medium" :class="RISK[r.risk].chip">{{ t.risks[r.risk] }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ stamp(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptLiftingIndex - NIOSH 抬舉指數
 *
 * 輸入負重、起點與終點的手部位置、頻率、作業時間與握持，依 NIOSH 修訂抬舉公式算出建議重量上限（RWL）
 * 與抬舉指數（LI），列出各係數並指出最該改善的項目，可存成評估紀錄。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSwitch from './ChptSwitch.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkLiftTask,
  LIFT_FACTORS,
  liftingIndex,
  nextLiftId,
  type LiftAssessment,
  type LiftCoupling,
  type LiftDuration,
  type LiftFactor,
  type LiftPointResult,
  type LiftRejectKind,
  type LiftResult,
  type LiftRisk,
  type LiftTask,
} from '../shared/liftingIndex'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 評估紀錄（v-model） */
    modelValue?: LiftAssessment[]
    /** 初始作業條件；重設時回到這組 */
    task?: Partial<LiftTask>
    /** LI 超過 moderate 為需改善、超過 high 為高風險 */
    limits?: { moderate: number; high: number }
    /** 評估人 */
    assessor?: string
    /** 顯示最近幾筆評估 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    task: () => ({}),
    limits: () => ({ moderate: 1, high: 3 }),
    assessor: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', list: LiftAssessment[]): void
  /** 存成一筆評估 */
  (e: 'record', entry: LiftAssessment): void
  /** 欄位不完整 */
  (e: 'reject', kind: LiftRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.liftingIndex)
useKeepFocus()

const list = shallowRef<LiftAssessment[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const SIDES = ['origin', 'dest'] as const
type Side = (typeof SIDES)[number]
type Num = number | null
const name = ref('')
const load = ref<Num>(null)
const freq = ref<Num>(null)
const duration = ref<LiftDuration>('short')
const coupling = ref<LiftCoupling>('good')
const destControl = ref(false)
const pts = reactive<Record<Side, { h: Num; v: Num; a: Num }>>({
  origin: { h: null, v: null, a: null },
  dest: { h: null, v: null, a: null },
})

/** 帶入一組作業條件（沒給的欄位維持原值） */
function setTask(task: Partial<LiftTask>): void {
  if (task.load !== undefined) load.value = task.load
  if (task.freq !== undefined) freq.value = task.freq
  if (task.duration) duration.value = task.duration
  if (task.coupling) coupling.value = task.coupling
  if (task.destControl !== undefined) destControl.value = task.destControl
  for (const side of SIDES) {
    const p = task[side]
    if (p) Object.assign(pts[side], p)
  }
}
setTask(props.task)

const durationOptions = computed(() => (['short', 'moderate', 'long'] as const).map((value) => ({ value, label: t.value.durations[value] })))
const couplingOptions = computed(() => (['good', 'fair', 'poor'] as const).map((value) => ({ value, label: t.value.couplings[value] })))

const current = computed<LiftTask>(() => ({
  load: load.value ?? 0,
  freq: freq.value ?? 0,
  duration: duration.value,
  coupling: coupling.value,
  destControl: destControl.value,
  origin: { h: pts.origin.h ?? 0, v: pts.origin.v ?? 0, a: pts.origin.a ?? 0 },
  dest: { h: pts.dest.h ?? 0, v: pts.dest.v ?? 0, a: pts.dest.a ?? 0 },
}))
const ready = computed(() => current.value.load > 0 && current.value.freq > 0 && SIDES.every((s) => pts[s].h !== null && pts[s].v !== null))
const result = computed<LiftResult | null>(() => (ready.value ? liftingIndex(current.value, props.limits) : null))
const worst = computed<LiftPointResult | null>(() => {
  const r = result.value
  if (!r) return null
  return r.dest && r.dest.li > r.origin.li ? r.dest : r.origin
})
const risk = computed<LiftRisk | 'none'>(() => result.value?.risk ?? 'none')

const RISK: Record<LiftRisk | 'none', { panel: string; text: string; chip: string }> = {
  none: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-tertiary', chip: '' },
  low: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', chip: 'border border-success bg-success-subtle text-success-on-subtle' },
  moderate: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', chip: 'border border-warning bg-warning-subtle text-warning-on-subtle' },
  high: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', chip: 'border border-danger bg-danger-subtle text-danger-on-subtle' },
}
function cellClass(p: LiftPointResult, f: LiftFactor): string {
  if (p.multipliers[f] === 0) return 'font-semibold text-danger'
  return p.limiting === f ? 'font-semibold text-content-primary' : 'text-content-secondary'
}
const fmtLi = (li: number) => (Number.isFinite(li) ? li.toFixed(2) : '∞')

const highCount = computed(() => list.value.filter((r) => r.risk === 'high').length)
const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))
const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

/** 存成一筆評估；可帶入名稱 */
function record(taskName?: string): LiftAssessment | null {
  if (props.disabled) return null
  if (taskName !== undefined) name.value = taskName
  const kind = checkLiftTask(name.value, current.value)
  if (kind) {
    show(t.value[kind], false)
    emit('reject', kind)
    return null
  }
  const r = liftingIndex(current.value, props.limits)
  const at = Date.now()
  const entry: LiftAssessment = {
    id: nextLiftId(list.value, at),
    at,
    name: name.value.trim(),
    task: { ...current.value, origin: { ...current.value.origin }, dest: { ...current.value.dest } },
    li: r.li,
    rwl: r.rwl,
    risk: r.risk,
    ...(props.assessor ? { by: props.assessor } : {}),
  }
  const next = [...list.value, entry]
  list.value = next
  emit('update:modelValue', next)
  emit('record', entry)
  show(t.value.recorded(entry.name, fmtLi(entry.li), t.value.risks[entry.risk]), true)
  return entry
}

/** 回到初始作業條件 */
function reset(): void {
  name.value = ''
  load.value = null
  freq.value = null
  duration.value = 'short'
  coupling.value = 'good'
  destControl.value = false
  for (const side of SIDES) Object.assign(pts[side], { h: null, v: null, a: null })
  setTask(props.task)
  flash.value = null
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ setTask, record, reset, result })
</script>
