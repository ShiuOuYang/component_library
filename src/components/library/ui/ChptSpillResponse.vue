<template>
  <div class="flex flex-col gap-3" data-spill-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <form v-if="!record && !disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-spill-form @submit.prevent="start()">
      <ChptSelect v-model="chemId" :options="chemOptions" :label="t.chemical" :placeholder="t.chemicalPh" size="sm" data-spill-chemical />
      <div class="flex flex-wrap items-end gap-3">
        <ChptInputNumber v-model="volume" :label="t.volume" :unit="t.unitL" :min="0" :step="0.5" size="sm" class="w-40" data-spill-volume />
        <ChptSwitch v-model="indoor" :label="t.indoor" size="sm" data-spill-indoor />
      </div>
    </form>

    <div v-if="plan" class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[plan.size === 'large' ? 'bad' : 'warn'].panel" data-spill-plan :data-size="plan.size">
      <div class="flex flex-wrap items-center gap-2">
        <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold" :class="plan.size === 'large' ? 'bg-danger text-content-on-solid' : 'bg-warning-subtle text-warning-on-subtle'" data-spill-size>{{ t.sizes[plan.size] }}</span>
        <span class="text-sm font-medium text-content-primary">{{ current?.name }}</span>
        <span v-for="c in current?.classes ?? []" :key="c" class="rounded-full bg-surface-tertiary px-2 py-0.5 text-xs text-content-secondary">{{ classNames[c] }}</span>
        <span class="text-sm tabular-nums text-content-secondary">{{ currentVolume }} {{ t.unitL }}</span>
      </div>
      <dl class="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
        <div class="flex flex-col" data-spill-isolation>
          <dt class="text-xs text-content-secondary">{{ t.isolation }}</dt>
          <dd class="font-bold text-content-primary">{{ t.isolationVal(plan.isolation) }}</dd>
        </div>
        <div class="flex flex-col" data-spill-ppe>
          <dt class="text-xs text-content-secondary">{{ t.ppe }}</dt>
          <dd class="font-bold text-content-primary">{{ t.ppes[plan.ppe] }}</dd>
        </div>
        <div class="flex flex-col" data-spill-kit>
          <dt class="text-xs text-content-secondary">{{ t.kit }}</dt>
          <dd class="font-bold text-content-primary">{{ t.kits[plan.kit] }}</dd>
        </div>
      </dl>
      <ul v-if="plan.noWater || plan.evacuate" class="flex flex-col gap-1 text-sm font-semibold text-danger-on-subtle">
        <li v-if="plan.evacuate" class="flex items-center gap-1.5" data-spill-evacuate><ChptIcon :size="18" color="danger">directions_run</ChptIcon>{{ t.evacuate }}</li>
        <li v-if="plan.noWater" class="flex items-center gap-1.5" data-spill-nowater><ChptIcon :size="18" color="danger">water_drop</ChptIcon>{{ t.noWater }}</li>
      </ul>
      <ChptButton v-if="!record && !disabled" size="md" :color="plan.size === 'large' ? 'danger' : 'primary'" icon="emergency" class="self-start" data-spill-start @click="start()">{{ t.start }}</ChptButton>
    </div>

    <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" role="status" data-spill-message :data-tone="tone">
      <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ message }}</span>
    </p>

    <div v-if="record && plan" class="flex flex-col gap-1">
      <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span class="font-medium text-content-secondary">{{ t.progress(record.steps.length, plan.steps.length) }}</span>
        <span class="tabular-nums text-content-secondary" data-spill-elapsed>{{ t.elapsed }} {{ clock(((record.doneAt ?? now) - record.startedAt) / 1000) }}</span>
      </div>
      <ol class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" data-spill-steps>
        <li v-for="(k, i) in plan.steps" :key="k" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-spill-step="k" :data-state="stateOf(k)">
          <ChptIcon :size="20" :color="stateOf(k) === 'done' ? 'success' : stateOf(k) === 'next' ? 'primary' : 'content-tertiary'">{{ stateOf(k) === 'done' ? 'check_circle' : 'radio_button_unchecked' }}</ChptIcon>
          <span class="w-5 shrink-0 text-xs tabular-nums text-content-tertiary">{{ i + 1 }}</span>
          <span class="min-w-0 flex-1 break-words" :class="stateOf(k) === 'todo' ? 'text-content-tertiary' : 'text-content-primary'">{{ t.steps[k] }}</span>
          <span v-if="doneAt(k) !== undefined" class="tabular-nums text-xs text-content-secondary">{{ t.doneAt(hm(doneAt(k) as number)) }}</span>
          <ChptButton v-else-if="stateOf(k) === 'next' && !disabled" size="xs" color="success" icon="check" :data-spill-check="k" @click="check(k)">{{ t.done }}</ChptButton>
        </li>
      </ol>
      <ChptButton v-if="!disabled" size="sm" color="secondary" :icon="record.doneAt ? 'add' : 'close'" class="mt-1 self-start" data-spill-reset @click="reset()">{{ record.doneAt ? t.reset : t.cancel }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptSpillResponse - 化學品洩漏應變
 *
 * 選擇洩漏的化學品與洩漏量，依危害類別判斷小量（現場處理）或大量（撤離通報），
 * 顯示隔離半徑、防護等級、吸附材與禁水警示；開始應變後依序完成步驟並記錄時間。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSelect from './ChptSelect.vue'
import ChptSwitch from './ChptSwitch.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import type { ChemClass } from '../shared/chemStorage'
import { nextSpillId, SPILL_SMALL_LIMITS, spillPlan, type SpillRecord, type SpillRejectKind, type SpillStepKey } from '../shared/spillResponse'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'

export interface SpillChemical {
  id: string
  name: string
  classes: ChemClass[]
}

const props = withDefaults(
  defineProps<{
    /** 可選的化學品 */
    chemicals?: SpillChemical[]
    /** 目前的應變紀錄（v-model），未開始為 null */
    modelValue?: SpillRecord | null
    /** 已完成的應變紀錄（v-model:history） */
    history?: SpillRecord[]
    /** 各類別自行處理上限（公升） */
    limits?: Record<ChemClass, number>
    /** 應變人員，寫入紀錄 by */
    operator?: string
    /** 經過時間更新間隔 ms */
    tick?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    chemicals: () => [],
    modelValue: null,
    history: () => [],
    limits: () => ({ ...SPILL_SMALL_LIMITS }),
    operator: '',
    tick: 1000,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', record: SpillRecord | null): void
  (e: 'update:history', records: SpillRecord[]): void
  (e: 'start', record: SpillRecord): void
  (e: 'escalate', record: SpillRecord): void
  (e: 'complete', record: SpillRecord): void
  (e: 'reject', kind: SpillRejectKind): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const log = useOwnValue<SpillRecord[]>(() => props.history, (v) => emit('update:history', v), 'history')

const i18n = useLocale()
const t = computed(() => i18n.value.spillResponse)
useKeepFocus()
const classNames = computed(() => i18n.value.chemStorage.classNames)

const record = shallowRef<SpillRecord | null>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (record.value = v),
)

const chemId = ref<string | number | null>(null)
const volume = ref<number | null>(null)
const indoor = ref(true)
const chemOptions = computed(() => props.chemicals.map((c) => ({ label: c.name, value: c.id })))
const picked = computed(() => props.chemicals.find((c) => c.id === chemId.value) ?? null)

const current = computed(() => (record.value ? { name: record.value.name, classes: record.value.classes } : picked.value))
const currentVolume = computed(() => (record.value ? record.value.volume : (volume.value ?? 0)))
const plan = computed(() => {
  if (record.value) return spillPlan(record.value, props.limits)
  if (!picked.value || !volume.value || volume.value <= 0) return null
  return spillPlan({ classes: picked.value.classes, volume: volume.value, indoor: indoor.value }, props.limits)
})

const nextKey = computed<SpillStepKey | null>(() => {
  if (!record.value || !plan.value) return null
  return plan.value.steps[record.value.steps.length] ?? null
})
function doneAt(k: SpillStepKey): number | undefined {
  return record.value?.steps.find((s) => s.key === k)?.at
}
function stateOf(k: SpillStepKey): 'done' | 'next' | 'todo' {
  if (doneAt(k) !== undefined) return 'done'
  return nextKey.value === k ? 'next' : 'todo'
}

const pad = (n: number) => String(n).padStart(2, '0')
function hm(ms: number): string {
  const d = new Date(ms)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return `${Math.floor(s / 60)}:${pad(s % 60)}`
}

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-secondary', icon: 'content-secondary', glyph: 'science' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'emergency' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const p = plan.value
  if (!p) return { text: t.value.pick, tone: 'idle' }
  const sizeTone: Tone = p.size === 'large' ? 'bad' : 'warn'
  const r = record.value
  if (!r) return { text: p.size === 'large' ? t.value.largeHint(p.limit) : t.value.smallHint(p.limit), tone: sizeTone }
  if (r.doneAt) return { text: t.value.completed(clock((r.doneAt - r.startedAt) / 1000)), tone: 'ok' }
  return { text: t.value.next(t.value.steps[nextKey.value as SpillStepKey]), tone: sizeTone }
})
const flash = shallowRef<{ text: string; tone: Tone } | null>(null)
const tone = computed<Tone>(() => flash.value?.tone ?? live.value.tone)
const message = computed(() => flash.value?.text ?? live.value.text)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'bad' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
function reject(kind: SpillRejectKind, text?: string): null {
  show(text ?? (t.value[kind as Exclude<SpillRejectKind, 'order'>] as string), 'bad')
  emit('reject', kind)
  return null
}

function commit(next: SpillRecord | null): void {
  record.value = next
  emit('update:modelValue', next)
}

/** 開始應變（使用表單或傳入的化學品與洩漏量） */
function start(input?: { chemical: string; volume: number; indoor?: boolean }): SpillRecord | null {
  if (props.disabled || record.value) return null
  const chem = props.chemicals.find((c) => c.id === (input ? input.chemical : chemId.value))
  if (!chem) return reject('noChemical')
  const vol = input ? input.volume : (volume.value ?? 0)
  if (!Number.isFinite(vol) || vol <= 0) return reject('badVolume')
  const at = Date.now()
  const ind = input ? input.indoor !== false : indoor.value
  const p = spillPlan({ classes: chem.classes, volume: vol, indoor: ind }, props.limits)
  const r: SpillRecord = {
    id: nextSpillId(log.value, at),
    chemical: chem.id,
    name: chem.name,
    classes: chem.classes.slice(),
    volume: vol,
    indoor: ind,
    size: p.size,
    startedAt: at,
    steps: [],
    ...(props.operator ? { by: props.operator } : {}),
  }
  commit(r)
  emit('start', r)
  if (p.size === 'large') {
    show(t.value.escalated, 'bad')
    emit('escalate', r)
  } else show(t.value.started(chem.name), 'warn')
  return r
}

/** 完成一個步驟，必須依序 */
function check(key: SpillStepKey): boolean {
  if (props.disabled) return false
  const r = record.value
  if (!r || r.doneAt || !plan.value) {
    reject('notStarted')
    return false
  }
  if (key !== nextKey.value) {
    reject('order', t.value.order(t.value.steps[nextKey.value as SpillStepKey]))
    return false
  }
  const at = Date.now()
  const steps = [...r.steps, { key, at }]
  const done = steps.length === plan.value.steps.length
  const next: SpillRecord = { ...r, steps, ...(done ? { doneAt: at } : {}) }
  commit(next)
  if (done) {
    log.value = [...log.value, next]
    emit('complete', next)
    speak(live.value.text)
  } else show(t.value.checked(t.value.steps[key]), 'ok')
  return true
}

/** 清除目前紀錄，回到評估表單 */
function reset(): void {
  if (props.disabled) return
  commit(null)
  chemId.value = null
  volume.value = null
  indoor.value = true
  flash.value = null
}

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
watch(
  () => !!record.value && !record.value.doneAt,
  (running) => {
    if (running && !timer) {
      now.value = Date.now()
      timer = setInterval(() => (now.value = Date.now()), props.tick)
    } else if (!running && timer) {
      clearInterval(timer)
      timer = null
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ start, check, reset, plan })
</script>
