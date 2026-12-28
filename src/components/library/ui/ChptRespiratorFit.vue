<template>
  <div class="flex flex-col gap-3" data-chpt-respirator-fit>
    <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>

    <div class="grid gap-3 grid-cols-1 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
        <div class="grid gap-2 grid-cols-1 sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <ChptInput v-model="person" size="sm" full-width :label="t.person" :placeholder="t.personPh" :disabled="disabled" data-rf-person />
            <span v-if="person.trim()" class="w-fit rounded-full px-2 py-0.5 text-xs font-medium" :class="STATUS[personStatus.status]" data-rf-status :data-status="personStatus.status">{{ statusText }}</span>
          </div>
          <ChptSelect v-model="maskId" :options="maskOptions" :label="t.mask" :placeholder="t.pick" size="sm" full-width :disabled="disabled" data-rf-mask />
        </div>
        <div v-if="mask?.sizes?.length" class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="text-sm text-content-secondary">{{ t.size }}</span>
          <ChptSegmented v-model="size" size="sm" :options="mask.sizes" :aria-label="t.size" :disabled="disabled" data-rf-size />
        </div>

        <div class="flex flex-col text-sm" role="group" :aria-label="t.exercises" data-rf-exercises>
          <div v-for="(e, i) in exList" :key="e.id" class="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-x-3 gap-y-1 border-t border-stroke-light py-1.5 first:border-t-0" :data-rf-exercise="e.id" :data-low="isLow(e) || undefined">
            <span class="flex min-w-0 flex-col">
              <span class="break-words text-content-primary">{{ i + 1 }}. {{ e.label }}</span>
              <span v-if="e.excluded" class="text-xs text-content-tertiary">{{ t.excluded }}</span>
              <span v-else class="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
                <span class="block h-full rounded-full" :class="isLow(e) ? 'bg-danger-solid' : 'bg-success-solid'" :style="{ width: `${barWidth(factors[e.id])}%` }" />
              </span>
            </span>
            <ChptInputNumber
              :model-value="factors[e.id] ?? null"
              :min="0"
              :step="10"
              :controls="false"
              size="sm"
              full-width
              :invalid="isLow(e)"
              :disabled="disabled"
              :aria-label="t.factorOf(e.label)"
              @update:model-value="setFactor(e.id, $event)"
            />
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-rf-result :data-tone="tone">
        <span class="flex flex-col">
          <span class="text-xs text-content-secondary">{{ t.overall }}</span>
          <span class="text-4xl font-bold tabular-nums" :class="TONE[tone].text" data-rf-overall>{{ overall ?? '—' }}</span>
          <span class="text-xs text-content-secondary" data-rf-threshold>{{ mask ? t.threshold(t.maskTypes[mask.type], passLevel) : t.pickMask }}</span>
        </span>
        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-rf-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
        <div v-if="!disabled" class="flex flex-wrap gap-2">
          <ChptButton size="sm" color="primary" icon="save" data-rf-record @click="record()">{{ t.record }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-rf-reset @click="reset()">{{ t.reset }}</ChptButton>
        </div>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-rf-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-rf-entry="r.id" :data-pass="r.pass">
          <ChptIcon :size="20" :color="r.pass ? 'success' : 'danger'" class="shrink-0">{{ r.pass ? 'verified_user' : 'gpp_bad' }}</ChptIcon>
          <span class="min-w-[9rem] flex-1">
            <span class="block break-words text-content-primary">{{ r.person }} · {{ r.maskName }}<template v-if="r.size">{{ ` (${r.size})` }}</template></span>
            <span class="block text-xs text-content-secondary">{{ r.id }}<template v-if="r.nextDue"> · {{ t.validUntil(day(r.nextDue)) }}</template></span>
          </span>
          <span class="font-semibold tabular-nums" :class="r.pass ? 'text-success-on-subtle' : 'text-danger-on-subtle'">{{ r.overall }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ day(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptRespiratorFit - 呼吸防護具密合度測試
 *
 * 輸入受測者與面體型號、尺寸，逐一填入各動作的密合係數，即時算出整體密合係數並依面體類型判定；
 * 合格時記錄下次測試期限，不合格時發出 fail。輸入人員時會顯示他目前的密合度狀態。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkFitTest,
  DEFAULT_FIT_EXERCISES,
  DEFAULT_FIT_PASS,
  fitAddMonths,
  fitOverall,
  fitStatus,
  nextFitId,
  type FitExercise,
  type FitMask,
  type FitMaskType,
  type FitRecord,
  type FitRejectKind,
  type FitStatus,
} from '../shared/respiratorFit'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 測試紀錄（v-model） */
    modelValue?: FitRecord[]
    /** 面體型號 */
    masks: FitMask[]
    /** 測試動作；不給時用預設 8 個動作 */
    exercises?: FitExercise[]
    /** 各面體類型的通過門檻 */
    passLevels?: Partial<Record<FitMaskType, number>>
    /** 合格後幾個月要重測 */
    retestMonths?: number
    /** 測試人員 */
    operator?: string
    /** 顯示最近幾筆 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    exercises: undefined,
    passLevels: () => ({}),
    retestMonths: 12,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: FitRecord[]): void
  /** 記錄一次測試 */
  (e: 'record', record: FitRecord): void
  /** 測試不合格 */
  (e: 'fail', record: FitRecord): void
  /** 欄位不完整 */
  (e: 'reject', kind: FitRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.respiratorFit)
useKeepFocus()

const list = shallowRef<FitRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const exList = computed<FitExercise[]>(
  () => props.exercises ?? DEFAULT_FIT_EXERCISES.map((id) => ({ id, label: t.value.defaultExercises[id], ...(id === 'grimace' ? { excluded: true } : {}) })),
)

const person = ref('')
const maskId = ref<string>('')
const size = ref<string>('')
const mask = computed(() => props.masks.find((m) => m.id === maskId.value))
const maskOptions = computed(() => props.masks.map((m) => ({ value: m.id, label: t.value.maskOption(m.name, t.value.maskTypes[m.type]) })))
watch(mask, (m, before) => {
  // 🔧 面罩清單更新了、選的還是同一個：選好的尺寸留著
  if (m?.id !== before?.id || !m?.sizes?.includes(size.value)) size.value = m?.sizes?.[0] ?? ''
})
const passLevel = computed(() => (mask.value ? (props.passLevels[mask.value.type] ?? DEFAULT_FIT_PASS[mask.value.type]) : 0))

const factors = reactive<Record<string, number | null>>({})
const overall = computed(() => fitOverall(exList.value, factors))
const isLow = (e: FitExercise) => !e.excluded && typeof factors[e.id] === 'number' && passLevel.value > 0 && (factors[e.id] as number) < passLevel.value
// 對數刻度：門檻在 50%，門檻 × 10 為滿格
const barWidth = (v: number | null | undefined) => {
  if (typeof v !== 'number' || v <= 0 || !passLevel.value) return 0
  return Math.max(2, Math.min(100, 50 + 50 * Math.log10(v / passLevel.value)))
}

const now = ref(Date.now())
const personStatus = computed(() => fitStatus(list.value, person.value.trim(), now.value))
const pad = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
const statusText = computed(() => {
  const { status, latest } = personStatus.value
  if (status === 'none') return t.value.statusNone
  if (status === 'failed') return t.value.statusFailed
  const due = day(latest?.nextDue ?? 0)
  return status === 'expired' ? t.value.statusExpired(due) : status === 'dueSoon' ? t.value.statusDueSoon(due) : t.value.statusValid(due)
})
const STATUS: Record<FitStatus, string> = {
  none: 'bg-surface-tertiary text-content-secondary',
  valid: 'bg-success-subtle text-success-on-subtle',
  dueSoon: 'bg-warning-subtle text-warning-on-subtle',
  expired: 'bg-danger-subtle text-danger-on-subtle',
  failed: 'bg-danger-subtle text-danger-on-subtle',
}

type Tone = 'idle' | 'ok' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'masks' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'verified_user' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'gpp_bad' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  if (!mask.value || overall.value === null) {
    const n = exList.value.filter((e) => !e.excluded && typeof factors[e.id] === 'number').length
    const total = exList.value.filter((e) => !e.excluded).length
    return { text: n ? t.value.progress(n, total) : t.value.start, tone: 'idle' }
  }
  return overall.value >= passLevel.value ? { text: t.value.pass, tone: 'ok' } : { text: t.value.fail(passLevel.value), tone: 'bad' }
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

const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))

/** 填某個動作的密合係數 */
function setFactor(id: string, value: number | null): void {
  if (props.disabled) return
  factors[id] = typeof value === 'number' && Number.isFinite(value) ? value : null
  if (flash.value?.tone === 'bad') flash.value = null
}

/** 記錄測試 */
function record(): FitRecord | null {
  if (props.disabled) return null
  const kind = checkFitTest(person.value, mask.value, exList.value, factors)
  if (kind) {
    show(t.value[kind], 'bad')
    emit('reject', kind)
    return null
  }
  const m = mask.value as FitMask
  const ov = overall.value as number
  const pass = ov >= passLevel.value
  const at = Date.now()
  now.value = at
  const rec: FitRecord = {
    id: nextFitId(list.value, at),
    at,
    person: person.value.trim(),
    mask: m.id,
    maskName: m.name,
    maskType: m.type,
    ...(size.value ? { size: size.value } : {}),
    factors: Object.fromEntries(exList.value.filter((e) => typeof factors[e.id] === 'number').map((e) => [e.id, factors[e.id] as number])),
    overall: ov,
    pass,
    ...(pass ? { nextDue: fitAddMonths(at, props.retestMonths) } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  if (pass) show(t.value.recorded(rec.person, ov, day(rec.nextDue as number)), 'ok')
  else {
    emit('fail', rec)
    show(t.value.recordedFail(rec.person, ov), 'bad')
  }
  for (const k of Object.keys(factors)) delete factors[k]
  return rec
}

/** 清空密合係數（保留人員與面體） */
function reset(): void {
  for (const k of Object.keys(factors)) delete factors[k]
  flash.value = null
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ setFactor, record, reset, overall })
</script>
