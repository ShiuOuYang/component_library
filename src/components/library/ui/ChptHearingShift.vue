<template>
  <div class="flex flex-col gap-3" data-hs-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3">
          <ChptInput v-model="person" size="sm" full-width :label="t.person" :placeholder="t.personPh" :disabled="disabled" data-hs-person />
          <span v-if="person.trim()" class="text-xs text-content-secondary" data-hs-baseline>
            {{ baseline ? t.baselineOf(day(baseline.at), baseline.id) : t.noBaseline }}
          </span>
          <div v-for="e in EARS" :key="e" class="flex flex-col gap-1" :data-hs-ear="e">
            <span class="flex items-center gap-1 text-sm font-medium" :class="EAR_CLS[e]">
              <span aria-hidden="true">{{ e === 'right' ? '○' : '×' }}</span>{{ t.ears[e] }}
            </span>
            <div class="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
              <ChptInputNumber
                v-for="f in HEARING_FREQS"
                :key="f"
                v-model="levels[e][f]"
                :label="fLabel(f)"
                :min="-10"
                :max="120"
                :step="5"
                :controls="false"
                size="sm"
                full-width
                :invalid="isSts(f) && !!shift && shift[e].sts"
                :disabled="disabled"
                :data-hs-level="`${e}-${f}`"
              />
            </div>
          </div>
          <span class="text-xs text-content-secondary">{{ t.unitHint }}</span>
          <ChptSwitch v-if="!disabled && baseline" v-model="asBaseline" size="sm" :label="t.asBaseline" data-hs-as-baseline />
        </div>

        <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-hs-result :data-tone="tone">
          <div class="grid grid-cols-2 gap-3">
            <div v-for="e in EARS" :key="e" class="flex flex-col gap-0.5 text-sm" :data-hs-shift="e">
              <span class="font-medium" :class="EAR_CLS[e]">{{ t.ears[e] }}</span>
              <span class="text-xs text-content-secondary">{{ t.avgLabel }}</span>
              <span class="text-xs tabular-nums text-content-primary sm:text-sm">{{ fmtDb(shift?.[e].base ?? null) }} → {{ fmtDb(shift?.[e].avg ?? currentAvg[e]) }}</span>
              <span v-if="shift && shift[e].shift !== null" class="text-lg font-bold tabular-nums" :class="shift[e].recordable ? 'text-danger-on-subtle' : shift[e].sts ? 'text-warning-on-subtle' : 'text-content-primary'" data-hs-delta>
                {{ signed(shift[e].shift as number) }} dB
              </span>
              <span v-if="shift && shift[e].sts" class="self-start rounded-full px-2 py-0.5 text-xs" :class="shift[e].recordable ? 'bg-danger-subtle text-danger-on-subtle' : 'bg-warning-subtle text-warning-on-subtle'">
                {{ shift[e].recordable ? t.recordableBadge : t.stsBadge }}
              </span>
            </div>
          </div>

          <svg v-if="hasChart" viewBox="0 0 240 150" class="w-full max-w-md" role="img" :aria-label="t.chart" data-hs-chart>
            <g v-for="db in GRID_DB" :key="db">
              <line x1="30" :y1="y(db)" x2="230" :y2="y(db)" class="text-stroke-light" stroke="currentColor" stroke-width="0.5" />
              <text x="26" :y="y(db) + 3.5" font-size="10" text-anchor="end" class="text-content-tertiary" fill="currentColor">{{ db }}</text>
            </g>
            <line x1="30" :y1="y(recordableDb)" x2="230" :y2="y(recordableDb)" class="text-warning" stroke="currentColor" stroke-width="0.8" stroke-dasharray="3 2" data-hs-limit />
            <text v-for="(f, i) in HEARING_FREQS" :key="f" :x="x(i)" y="146" font-size="10" text-anchor="middle" class="text-content-tertiary" fill="currentColor">{{ fLabel(f) }}</text>
            <template v-for="e in EARS" :key="e">
              <polyline v-if="baseline" :points="line(baseline.audiogram[e])" fill="none" :class="EAR_CLS[e]" stroke="currentColor" stroke-width="1" stroke-dasharray="4 3" stroke-opacity="0.6" :data-hs-base-line="e" />
              <polyline :points="line(levels[e])" fill="none" :class="EAR_CLS[e]" stroke="currentColor" stroke-width="1.5" :data-hs-line="e" />
              <template v-for="(f, i) in HEARING_FREQS" :key="e + f">
                <template v-if="typeof levels[e][f] === 'number'">
                  <circle v-if="e === 'right'" :cx="x(i)" :cy="y(levels[e][f] as number)" r="3" fill="none" :class="EAR_CLS[e]" stroke="currentColor" stroke-width="1.2" />
                  <path v-else :d="cross(x(i), y(levels[e][f] as number))" :class="EAR_CLS[e]" stroke="currentColor" stroke-width="1.2" />
                </template>
              </template>
            </template>
          </svg>

          <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-hs-message>
            <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
            <span class="min-w-0 flex-1 break-words">{{ message }}</span>
          </p>
          <ChptButton v-if="!disabled" size="sm" color="primary" icon="save" class="self-start" data-hs-record @click="record()">{{ t.record }}</ChptButton>
        </div>
      </div>

      <div v-if="recent.length" class="flex flex-col gap-1">
        <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
        <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-hs-history>
          <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-hs-entry="r.id" :data-sts="!!r.shift?.sts">
            <span class="min-w-[7rem] flex-1">
              <span class="block break-words text-content-primary">{{ r.person }}</span>
              <span class="block text-xs tabular-nums text-content-secondary">{{ day(r.at) }}</span>
            </span>
            <span v-if="r.baseline" class="rounded-full bg-surface-tertiary px-2 py-0.5 text-xs text-content-secondary">{{ t.baselineBadge }}</span>
            <span v-else-if="r.shift?.recordable" class="rounded-full bg-danger-subtle px-2 py-0.5 text-xs text-danger-on-subtle">{{ t.recordableBadge }}</span>
            <span v-else-if="r.shift?.sts" class="rounded-full bg-warning-subtle px-2 py-0.5 text-xs text-warning-on-subtle">{{ t.stsBadge }}</span>
            <span v-else class="rounded-full bg-success-subtle px-2 py-0.5 text-xs text-success-on-subtle">{{ t.noShiftBadge }}</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptHearingShift - 聽力閾值偏移
 *
 * 輸入員工兩耳各頻率聽閾，與其基準聽力圖比較 2000／3000／4000 Hz 平均；
 * 升高達閾值偏移標準時發出 sts，並依目前平均是否達記錄門檻標示需記錄的聽力損失。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSwitch from './ChptSwitch.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkAudiogram,
  EARS,
  HEARING_FREQS,
  hearingBaseline,
  hearingShift,
  nextHearingId,
  stsAverage,
  STS_FREQS,
  type Audiogram,
  type Ear,
  type HearingFreq,
  type HearingRejectKind,
  type HearingTest,
} from '../shared/hearingShift'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 聽力檢查紀錄（v-model） */
    modelValue?: HearingTest[]
    /** 閾值偏移標準 dB（2k/3k/4k 平均升高） */
    stsDb?: number
    /** 需記錄的聽力損失門檻 dB（目前 2k/3k/4k 平均） */
    recordableDb?: number
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    stsDb: 10,
    recordableDb: 25,
    operator: '',
    recentCount: 6,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', tests: HearingTest[]): void
  /** 記錄一次檢查 */
  (e: 'record', test: HearingTest): void
  /** 發現閾值偏移 */
  (e: 'sts', test: HearingTest): void
  /** 未填人員、讀值不齊或超出範圍 */
  (e: 'reject', kind: HearingRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.hearingShift)
useKeepFocus()

const list = shallowRef<HearingTest[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

type Levels = Record<Ear, Record<HearingFreq, number | null>>
const blank = () => Object.fromEntries(HEARING_FREQS.map((f) => [f, null])) as Record<HearingFreq, number | null>
const person = ref('')
const levels = reactive<Levels>({ right: blank(), left: blank() })
const asBaseline = ref(false)

const audiogram = computed<Audiogram>(() => {
  const pick = (e: Ear) => Object.fromEntries(HEARING_FREQS.filter((f) => typeof levels[e][f] === 'number').map((f) => [f, levels[e][f]])) as Partial<Record<HearingFreq, number>>
  return { right: pick('right'), left: pick('left') }
})
const baseline = computed(() => (person.value.trim() ? hearingBaseline(list.value, person.value.trim()) : undefined))
const inputError = computed(() => checkAudiogram(audiogram.value))
const shift = computed(() =>
  baseline.value && !inputError.value ? hearingShift(baseline.value.audiogram, audiogram.value, { sts: props.stsDb, recordable: props.recordableDb }) : null,
)
const currentAvg = computed(() => ({ right: stsAverage(audiogram.value.right), left: stsAverage(audiogram.value.left) }))

const EAR_CLS: Record<Ear, string> = { right: 'text-danger', left: 'text-accent' }
const isSts = (f: HearingFreq) => STS_FREQS.includes(f)
const fLabel = (f: HearingFreq) => (f >= 1000 ? `${f / 1000}k` : String(f))
const fmtDb = (v: number | null) => (v === null ? '—' : `${v} dB`)
const signed = (v: number) => (v > 0 ? `+${v}` : String(v))

const GRID_DB = [0, 20, 40, 60, 80, 100]
const x = (i: number) => 40 + i * 30
const y = (db: number) => 6 + ((Math.max(-10, Math.min(110, db)) + 10) / 120) * 128
const line = (lv: Partial<Record<HearingFreq, number | null>>) =>
  HEARING_FREQS.map((f, i) => (typeof lv[f] === 'number' ? `${x(i)},${y(lv[f] as number).toFixed(1)}` : null))
    .filter(Boolean)
    .join(' ')
const cross = (cx: number, cy: number) => `M${cx - 3},${cy - 3}L${cx + 3},${cy + 3}M${cx - 3},${cy + 3}L${cx + 3},${cy - 3}`
const hasChart = computed(() => !!baseline.value || EARS.some((e) => HEARING_FREQS.some((f) => typeof levels[e][f] === 'number')))

const pad = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'hearing' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'hearing_disabled' },
}
const earsText = (pred: (e: Ear) => boolean) => EARS.filter(pred).map((e) => t.value.ears[e]).join(t.value.sep)
const live = computed<{ text: string; tone: Tone }>(() => {
  if (!person.value.trim()) return { text: t.value.start, tone: 'idle' }
  if (inputError.value === 'outOfRange') return { text: t.value.outOfRange, tone: 'warn' }
  if (inputError.value) return { text: t.value.fillHint, tone: 'idle' }
  const s = shift.value
  if (!s) return { text: t.value.firstTest, tone: 'idle' }
  if (s.recordable) return { text: t.value.recordableMsg(earsText((e) => s[e].recordable), props.recordableDb), tone: 'bad' }
  if (s.sts) return { text: t.value.stsMsg(earsText((e) => s[e].sts), props.stsDb), tone: 'warn' }
  return { text: t.value.noShift, tone: 'ok' }
})
const flash = shallowRef<{ text: string; tone: Tone } | null>(null)
const tone = computed<Tone>(() => flash.value?.tone ?? live.value.tone)
const message = computed(() => flash.value?.text ?? live.value.text)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'bad' || tn === 'warn' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))

function reject(kind: HearingRejectKind): null {
  show(t.value[kind], 'bad')
  emit('reject', kind)
  return null
}

/** 記錄本次檢查 */
function record(): HearingTest | null {
  if (props.disabled) return null
  const who = person.value.trim()
  if (!who) return reject('noPerson')
  if (inputError.value) return reject(inputError.value)
  const at = Date.now()
  const s = shift.value
  const isBase = !baseline.value || asBaseline.value
  const test: HearingTest = {
    id: nextHearingId(list.value, at),
    person: who,
    at,
    audiogram: { right: { ...audiogram.value.right }, left: { ...audiogram.value.left } },
    ...(isBase ? { baseline: true } : {}),
    ...(s ? { shift: s } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, test]
  list.value = next
  emit('update:modelValue', next)
  emit('record', test)
  if (s?.sts) {
    emit('sts', test)
    show(t.value.recordedSts(who), s.recordable ? 'bad' : 'warn')
  } else show(isBase && !s ? t.value.recordedBaseline(who) : t.value.recorded(who), 'ok')
  person.value = ''
  for (const e of EARS) for (const f of HEARING_FREQS) levels[e][f] = null
  asBaseline.value = false
  return test
}

/** 直接填入聽閾（可串接聽力檢查儀） */
function setLevels(ear: Ear, values: Partial<Record<HearingFreq, number | null>>, who?: string): void {
  if (who !== undefined) person.value = who
  for (const f of HEARING_FREQS) if (f in values) levels[ear][f] = values[f] ?? null
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, setLevels, shift })
</script>
