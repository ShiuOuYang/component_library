<template>
  <div class="flex flex-col gap-3" data-chpt-rigging-check>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-xs text-content-secondary" data-rg-rule>{{ conservative ? t.rule : t.ruleAll }}</span>
    </div>

    <div class="grid gap-3 grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
        <div class="grid grid-cols-2 gap-2">
          <ChptInputNumber v-model="load" :min="0" :step="50" :controls="false" unit="kg" :label="t.load" size="sm" full-width :disabled="disabled" data-rg-load />
          <ChptInputNumber v-model="riggingWeight" :min="0" :step="5" :controls="false" unit="kg" :label="t.riggingWeight" size="sm" full-width :disabled="disabled" data-rg-rigging />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-sm text-content-secondary">{{ t.legs }}</span>
          <ChptSegmented v-model="legs" size="sm" :options="legOptions" :aria-label="t.legs" :disabled="disabled" data-rg-legs />
        </div>
        <ChptInputNumber
          v-model="angle"
          :min="0"
          :max="90"
          :step="5"
          unit="°"
          :label="t.angle"
          size="sm"
          full-width
          :disabled="disabled || legs === 1"
          :invalid="legs > 1 && result.angleState === 'invalid'"
          data-rg-angle
        />
        <span class="-mt-2 text-xs text-content-tertiary">{{ t.angleHint }}</span>
        <ChptSelect v-model="slingId" :options="slingOptions" :label="t.sling" :placeholder="t.pick" size="sm" full-width :disabled="disabled" data-rg-sling />
        <ChptInput v-model="note" size="sm" full-width :label="t.note" :placeholder="t.notePh" :disabled="disabled" data-rg-note />
      </div>

      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-rg-result :data-tone="tone">
        <svg viewBox="0 0 200 130" class="mx-auto h-auto w-full max-w-[16rem]" role="img" :aria-label="t.diagram" data-rg-diagram>
          <g :class="TONE[tone].text" stroke="currentColor" fill="none" stroke-linecap="round">
            <circle cx="100" cy="12" r="6" stroke-width="2.5" />
            <line v-for="(x, i) in legXs.back" :key="'b' + i" x1="100" y1="18" :x2="x" y2="96" stroke-width="2" stroke-dasharray="4 3" opacity="0.55" />
            <line v-for="(x, i) in legXs.front" :key="'f' + i" x1="100" y1="18" :x2="x" y2="96" stroke-width="2.5" />
            <path v-if="legs > 1 && result.angleState !== 'invalid'" :d="arc" stroke-width="1.5" />
          </g>
          <rect :x="100 - boxHalf" y="96" :width="boxHalf * 2" height="26" rx="3" class="text-content-secondary" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-width="1.5" />
          <text v-if="legs > 1" :x="Math.min(100 + spread - 22, 178)" y="90" class="text-content-primary" fill="currentColor" font-size="11" text-anchor="end">{{ angleShown }}°</text>
          <text x="100" y="113" class="text-content-primary" fill="currentColor" font-size="11" text-anchor="middle">{{ (load ?? 0).toLocaleString() }} kg</text>
        </svg>

        <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.tension }}</span>
            <span class="text-3xl font-bold tabular-nums" :class="TONE[tone].text" data-rg-tension>{{ result.tension.toLocaleString() }} <span class="text-sm font-normal text-content-secondary">kg</span></span>
          </span>
          <span class="flex flex-col text-sm text-content-secondary">
            <span data-rg-factor>{{ t.factor(result.factor.toFixed(2)) }}</span>
            <span data-rg-bearing>{{ t.bearing(result.bearingLegs, legs) }}</span>
          </span>
        </div>

        <div v-if="sling" class="flex flex-col gap-1" data-rg-utilization>
          <div class="flex flex-wrap justify-between gap-x-2 text-xs text-content-secondary">
            <span>{{ t.utilization }} {{ pct(utilization) }}</span>
            <span>{{ t.wllOf(sling.wll.toLocaleString()) }}</span>
          </div>
          <div class="h-2 overflow-hidden rounded-full bg-surface-tertiary" role="meter" :aria-valuenow="Math.round(utilization * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="t.utilization">
            <span class="block h-full rounded-full" :class="utilization > 1 ? 'bg-danger-solid' : utilization > 0.8 ? 'bg-warning-solid' : 'bg-success-solid'" :style="{ width: `${Math.min(100, utilization * 100)}%` }" />
          </div>
        </div>
        <span class="text-sm text-content-secondary" data-rg-hook>{{ t.hook }}：{{ craneWll === undefined ? t.hookOnly(result.hookLoad.toLocaleString()) : t.hookOf(result.hookLoad.toLocaleString(), craneWll.toLocaleString()) }}</span>

        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-rg-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
        <div v-if="!disabled" class="flex flex-wrap gap-2">
          <ChptButton size="sm" color="primary" icon="check" data-rg-confirm @click="record()">{{ t.confirm }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-rg-reset @click="reset()">{{ t.reset }}</ChptButton>
        </div>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-rg-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-rg-record="r.id">
          <span class="min-w-[9rem] flex-1">
            <span class="block break-words text-content-primary">{{ r.load.toLocaleString() }} kg · {{ r.slingName }}</span>
            <span class="block text-xs text-content-secondary">{{ r.id }} · {{ t.legN(r.legs) }} · {{ r.legs > 1 ? `${r.angle}°` : '90°' }}<template v-if="r.note"> · {{ r.note }}</template></span>
          </span>
          <span class="tabular-nums" :class="r.utilization > 0.8 ? 'text-warning-on-subtle' : 'text-success-on-subtle'">{{ pct(r.utilization) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ stamp(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptRiggingCheck - 吊掛計算
 *
 * 輸入吊物重量、吊索支數與吊角，算出每支吊索受力並畫出吊掛示意圖；
 * 與所選吊索的額定荷重、檢查有效期及吊車額定荷重比對，通過才能確認吊掛。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { checkRig, nextRigId, rigCalc, type RigRecord, type RigRejectKind, type RigSling } from '../shared/riggingCheck'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 吊掛紀錄（v-model） */
    modelValue?: RigRecord[]
    /** 可用的吊索 */
    slings: RigSling[]
    /** 吊車額定荷重（kg）；不給時不檢查 */
    craneWll?: number
    /** 三支以上吊索只算兩支受力 */
    conservative?: boolean
    /** 記錄人 */
    operator?: string
    /** 顯示最近幾筆 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    craneWll: undefined,
    conservative: true,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: RigRecord[]): void
  /** 確認吊掛 */
  (e: 'record', record: RigRecord): void
  /** 檢查不通過 */
  (e: 'reject', kind: RigRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.riggingCheck)
useKeepFocus()

const list = shallowRef<RigRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const load = ref<number | null>(null)
const riggingWeight = ref<number | null>(null)
const legs = ref(2)
const angle = ref<number | null>(60)
const slingId = ref<string>('')
const note = ref('')

const legOptions = computed(() => [1, 2, 3, 4].map((n) => ({ value: n, label: t.value.legN(n) })))
const now = ref(Date.now())
const isExpired = (s: RigSling) => s.inspectedUntil !== undefined && s.inspectedUntil < now.value
const slingOptions = computed(() => props.slings.map((s) => ({ value: s.id, label: t.value.slingOption(s.name, s.wll.toLocaleString(), isExpired(s)) })))
const sling = computed(() => props.slings.find((s) => s.id === slingId.value))

const plan = computed(() => ({ load: load.value ?? 0, riggingWeight: riggingWeight.value ?? 0, legs: legs.value, angle: angle.value ?? 0 }))
const result = computed(() => rigCalc(plan.value, props.conservative))
const utilization = computed(() => (sling.value ? Math.round((result.value.tension / sling.value.wll) * 1000) / 1000 : 0))
const liveKind = computed(() => checkRig(plan.value, sling.value, { craneWll: props.craneWll, now: now.value, conservative: props.conservative }))

// 示意圖：吊鉤在 (100, 18)，吊點在 y = 96；水平距離 = 高度 / tan θ
const angleShown = computed(() => (legs.value === 1 ? 90 : Math.max(0, Math.min(90, angle.value ?? 0))))
const spread = computed(() => {
  if (legs.value === 1) return 0
  const a = Math.max(15, angleShown.value)
  return Math.min(90, 78 / Math.tan((a * Math.PI) / 180))
})
const boxHalf = computed(() => Math.max(26, spread.value + 10))
const legXs = computed(() => {
  const d = spread.value
  if (legs.value === 1) return { front: [100], back: [] as number[] }
  if (legs.value === 2) return { front: [100 - d, 100 + d], back: [] }
  if (legs.value === 3) return { front: [100 - d, 100 + d], back: [100] }
  return { front: [100 - d, 100 + d], back: [100 - d * 0.55, 100 + d * 0.55] }
})
const arc = computed(() => {
  const x = 100 + spread.value
  const r = 16
  const a = (angleShown.value * Math.PI) / 180
  return `M ${x - r} 96 A ${r} ${r} 0 0 1 ${x - r * Math.cos(a)} ${96 - r * Math.sin(a)}`
})

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-secondary', icon: 'content-secondary', glyph: 'info' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'block' },
}

function rejectText(kind: RigRejectKind): string {
  const s = sling.value
  const r = result.value
  if (kind === 'slingExpired') return t.value.slingExpired(s?.name ?? '')
  if (kind === 'slingOverload') return t.value.slingOverload(s?.name ?? '', r.tension.toLocaleString(), (s?.wll ?? 0).toLocaleString())
  if (kind === 'craneOverload') return t.value.craneOverload(r.hookLoad.toLocaleString(), (props.craneWll ?? 0).toLocaleString())
  return t.value[kind]
}

const flash = shallowRef<{ text: string; tone: Tone } | null>(null)
const live = computed<{ text: string; tone: Tone }>(() => {
  const kind = liveKind.value
  if (kind === 'noLoad' || kind === 'noSling') return { text: t.value.start, tone: 'idle' }
  if (kind) return { text: rejectText(kind), tone: 'bad' }
  const st = result.value.angleState
  if (st === 'caution' || st === 'poor') return { text: t.value.angleStates[st], tone: 'warn' }
  return { text: t.value.ready, tone: 'ok' }
})
const tone = computed<Tone>(() => flash.value?.tone ?? live.value.tone)
const message = computed(() => flash.value?.text ?? live.value.text)

let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'bad' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
watch([load, riggingWeight, legs, angle, slingId], () => {
  if (flash.value?.tone === 'bad') flash.value = null
})

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`
const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))
const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 確認吊掛：檢查通過才記錄 */
function record(): RigRecord | null {
  if (props.disabled) return null
  now.value = Date.now()
  const kind = liveKind.value
  if (kind) {
    show(rejectText(kind), 'bad')
    emit('reject', kind)
    return null
  }
  const s = sling.value as RigSling
  const r = result.value
  const at = Date.now()
  const rec: RigRecord = {
    id: nextRigId(list.value, at),
    at,
    load: plan.value.load,
    riggingWeight: plan.value.riggingWeight,
    legs: legs.value,
    angle: legs.value === 1 ? 90 : plan.value.angle,
    sling: s.id,
    slingName: s.name,
    tension: r.tension,
    utilization: utilization.value,
    hookLoad: r.hookLoad,
    ...(note.value.trim() ? { note: note.value.trim() } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  show(t.value.recorded(rec.id, r.tension.toLocaleString()), 'ok')
  return rec
}

/** 清空輸入 */
function reset(): void {
  load.value = null
  riggingWeight.value = null
  legs.value = 2
  angle.value = 60
  slingId.value = ''
  note.value = ''
  flash.value = null
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, reset, result })
</script>
