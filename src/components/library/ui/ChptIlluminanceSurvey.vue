<template>
  <div class="flex flex-col gap-3" data-chpt-illuminance-survey>
    <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>

    <div class="grid gap-3 grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
        <div class="grid gap-2 grid-cols-1 sm:grid-cols-2">
          <ChptSelect v-if="areas?.length" v-model="area" :options="areas" :label="t.area" :placeholder="t.pick" size="sm" full-width :disabled="disabled" data-il-area />
          <ChptInput v-else v-model="area" size="sm" full-width :label="t.area" :placeholder="t.areaPh" :disabled="disabled" data-il-area />
          <ChptSelect v-model="standardId" :options="standardOptions" :label="t.standard" :placeholder="t.pick" size="sm" full-width :disabled="disabled" data-il-standard />
        </div>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="text-sm text-content-secondary">{{ t.grid }}</span>
          <ChptSegmented v-model="size" size="sm" :options="sizeOptions" :aria-label="t.grid" :disabled="disabled" data-il-size />
        </div>
        <span class="text-xs text-content-tertiary">{{ t.unitNote }}</span>
        <div class="grid gap-1.5" :style="{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }" role="group" :aria-label="t.grid" data-il-grid>
          <div v-for="(v, i) in values" :key="`${size}-${i}`" class="rounded-md p-1" :class="cellClass(i)" :data-il-cell="i" :data-state="cellState(i)">
            <ChptInputNumber
              :model-value="v"
              :min="0"
              :step="10"
              :controls="false"
              size="sm"
              full-width
              :invalid="cellState(i) === 'low'"
              :disabled="disabled"
              :aria-label="t.point(Math.floor(i / size) + 1, (i % size) + 1)"
              @update:model-value="setValue(i, $event)"
            />
          </div>
        </div>
        <ChptInput v-model="note" size="sm" full-width :label="t.note" :placeholder="t.notePh" :disabled="disabled" data-il-note />
      </div>

      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-il-result :data-tone="tone">
        <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.avg }}</span>
            <span class="text-3xl font-bold tabular-nums" :class="filled ? (result.avgOk ? 'text-success-on-subtle' : 'text-danger-on-subtle') : 'text-content-primary'" data-il-avg>{{ filled ? result.avg.toLocaleString() : '—' }} <span class="text-sm font-normal text-content-secondary">lux</span></span>
            <span v-if="standard" class="text-xs text-content-secondary">{{ t.need(standard.lux) }}</span>
          </span>
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.uniformity }}</span>
            <span class="text-xl font-semibold tabular-nums" :class="filled ? (result.uniformityOk ? 'text-success-on-subtle' : 'text-danger-on-subtle') : 'text-content-primary'" data-il-uniformity>{{ filled ? result.uniformity.toFixed(2) : '—' }}</span>
            <span v-if="standard" class="text-xs text-content-secondary">{{ t.needU(standard.uniformity.toFixed(2)) }}</span>
          </span>
        </div>
        <dl v-if="count" class="flex flex-wrap gap-x-4 gap-y-1 text-sm" data-il-minmax>
          <div class="flex gap-1">
            <dt class="text-content-secondary">{{ t.min }}</dt>
            <dd class="tabular-nums text-content-primary">{{ result.min.toLocaleString() }} lux</dd>
          </div>
          <div class="flex gap-1">
            <dt class="text-content-secondary">{{ t.max }}</dt>
            <dd class="tabular-nums text-content-primary">{{ result.max.toLocaleString() }} lux</dd>
          </div>
        </dl>
        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-il-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
        <div v-if="!disabled" class="flex flex-wrap gap-2">
          <ChptButton size="sm" color="primary" icon="save" data-il-record @click="record()">{{ t.record }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-il-reset @click="reset()">{{ t.reset }}</ChptButton>
        </div>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-il-history>
        <li v-for="s in recent" :key="s.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-il-survey="s.id" :data-pass="s.pass">
          <ChptIcon :size="20" :color="s.pass ? 'success' : 'danger'" class="shrink-0">{{ s.pass ? 'check_circle' : 'error' }}</ChptIcon>
          <span class="min-w-[9rem] flex-1">
            <span class="block break-words text-content-primary">{{ s.area }} · {{ stdLabel(s.standard) }}</span>
            <span class="block text-xs text-content-secondary">{{ s.id }} · {{ t.gridN(s.rows, s.cols) }}<template v-if="s.note"> · {{ s.note }}</template></span>
          </span>
          <span class="tabular-nums" :class="s.pass ? 'text-success-on-subtle' : 'text-danger-on-subtle'">{{ s.avg.toLocaleString() }} lux · {{ s.uniformity.toFixed(2) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ stamp(s.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptIlluminanceSurvey - 照度量測
 *
 * 選區域與作業類別，以網格逐點輸入照度，即時算出平均、最低、最高與均勻度並與要求比對；
 * 低於平均照度要求的點以紅色標示。不符合要求時記錄會發出 fail。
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
import { checkIlSurvey, DEFAULT_IL_STANDARDS, ilEvaluate, nextIlId, type IlRejectKind, type IlStandard, type IlSurvey } from '../shared/illuminanceSurvey'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 量測紀錄（v-model） */
    modelValue?: IlSurvey[]
    /** 區域選項；不給時改為自由輸入 */
    areas?: string[]
    /** 作業類別與要求；不給時用預設五類 */
    standards?: IlStandard[]
    /** 預設網格（每邊點數） */
    grid?: 2 | 3 | 4
    /** 記錄人 */
    operator?: string
    /** 顯示最近幾筆 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    areas: undefined,
    standards: undefined,
    grid: 3,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', surveys: IlSurvey[]): void
  /** 記錄一筆量測 */
  (e: 'record', survey: IlSurvey): void
  /** 記錄的量測不符合要求 */
  (e: 'fail', survey: IlSurvey): void
  /** 欄位不完整 */
  (e: 'reject', kind: IlRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.illuminanceSurvey)
useKeepFocus()

const list = shallowRef<IlSurvey[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const stds = computed<IlStandard[]>(() => props.standards ?? DEFAULT_IL_STANDARDS.map((s) => ({ ...s, label: t.value.defaultStandards[s.id] })))
const stdLabel = (id: string) => stds.value.find((s) => s.id === id)?.label ?? id
const standardOptions = computed(() => stds.value.map((s) => ({ value: s.id, label: t.value.standardOption(s.label, s.lux, s.uniformity.toFixed(2)) })))

const area = ref('')
const standardId = ref<string>('')
const standard = computed(() => stds.value.find((s) => s.id === standardId.value))
const note = ref('')
const size = ref<number>(props.grid)
const sizeOptions = computed(() => [2, 3, 4].map((n) => ({ value: n, label: t.value.gridN(n, n) })))
const values = ref<(number | null)[]>(Array.from({ length: props.grid ** 2 }, () => null))
watch(size, (n) => (values.value = Array.from({ length: n * n }, () => null)))

const count = computed(() => values.value.filter((v) => typeof v === 'number').length)
const filled = computed(() => count.value === values.value.length)
const result = computed(() => ilEvaluate(values.value, standard.value ?? { lux: 0, uniformity: 0 }))

function cellState(i: number): 'empty' | 'ok' | 'low' {
  const v = values.value[i]
  if (typeof v !== 'number') return 'empty'
  return standard.value && v < standard.value.lux ? 'low' : 'ok'
}
const CELL = { empty: 'bg-surface-tertiary', ok: 'bg-success-subtle', low: 'bg-danger-subtle' }
const cellClass = (i: number) => CELL[cellState(i)]

type Tone = 'idle' | 'ok' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-secondary', icon: 'content-secondary', glyph: 'light_mode' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}

const live = computed<{ text: string; tone: Tone }>(() => {
  if (!standard.value || !filled.value) return { text: count.value ? t.value.progress(count.value, values.value.length) : t.value.start, tone: 'idle' }
  const r = result.value
  if (r.pass) return { text: t.value.pass, tone: 'ok' }
  const parts: string[] = []
  if (!r.avgOk) parts.push(t.value.failAvg(r.avg.toLocaleString(), standard.value.lux.toLocaleString()))
  if (!r.uniformityOk) parts.push(t.value.failUni(r.uniformity.toFixed(2), standard.value.uniformity.toFixed(2)))
  if (r.low.length) parts.push(t.value.lowPoints(r.low.length))
  return { text: parts.join(t.value.sep), tone: 'bad' }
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
const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 設定某一點的照度（索引由左上往右、往下） */
function setValue(index: number, lux: number | null): void {
  if (props.disabled || index < 0 || index >= values.value.length) return
  const next = [...values.value]
  next[index] = typeof lux === 'number' && Number.isFinite(lux) ? lux : null
  values.value = next
  if (flash.value?.tone === 'bad') flash.value = null
}

/** 記錄量測 */
function record(): IlSurvey | null {
  if (props.disabled) return null
  const kind = checkIlSurvey(area.value, standard.value, values.value)
  if (kind) {
    show(t.value[kind], 'bad')
    emit('reject', kind)
    return null
  }
  const std = standard.value as IlStandard
  const r = result.value
  const at = Date.now()
  const s: IlSurvey = {
    id: nextIlId(list.value, at),
    at,
    area: area.value.trim(),
    standard: std.id,
    rows: size.value,
    cols: size.value,
    values: values.value.map((v) => v ?? 0),
    avg: r.avg,
    min: r.min,
    uniformity: r.uniformity,
    pass: r.pass,
    ...(note.value.trim() ? { note: note.value.trim() } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, s]
  list.value = next
  emit('update:modelValue', next)
  emit('record', s)
  if (r.pass) show(t.value.recorded(s.area, r.avg.toLocaleString()), 'ok')
  else {
    emit('fail', s)
    show(t.value.recordedFail(s.area), 'bad')
  }
  values.value = Array.from({ length: size.value ** 2 }, () => null)
  note.value = ''
  return s
}

/** 清空量測值（保留區域與類別） */
function reset(): void {
  values.value = Array.from({ length: size.value ** 2 }, () => null)
  note.value = ''
  flash.value = null
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ setValue, record, reset, result })
</script>
