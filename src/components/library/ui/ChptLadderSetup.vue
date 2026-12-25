<template>
  <div class="flex flex-col gap-3" data-ld-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-primary p-3">
        <ChptInput v-model="location" size="sm" full-width :label="t.location" :placeholder="t.locationPh" :disabled="disabled" data-ld-location />
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <ChptInputNumber v-model="length" :label="t.length" unit="m" :min="0" :step="0.1" size="sm" full-width :disabled="disabled" data-ld-length />
          <ChptInputNumber v-model="base" :label="t.base" unit="m" :min="0" :step="0.05" size="sm" full-width :invalid="badAngle" :disabled="disabled" data-ld-base />
          <ChptInputNumber v-model="landing" :label="t.landing" unit="m" :min="0" :step="0.1" size="sm" full-width :invalid="issues.includes('shortTop')" :disabled="disabled" data-ld-landing />
        </div>
        <span v-if="range" class="text-xs text-content-secondary" data-ld-range>{{ t.baseRange(fmt(range.min), fmt(range.ideal), fmt(range.max)) }}</span>
        <fieldset class="flex min-w-0 flex-col gap-2" v-disabled="disabled">
          <legend class="mb-1 text-sm font-medium text-content-secondary">{{ t.checklist }}</legend>
          <ChptSwitch v-for="k in LADDER_ITEMS" :key="k" v-model="items[k]" size="sm" :label="t.items[k]" :disabled="disabled" :data-ld-item="k" />
        </fieldset>
      </div>

      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-ld-result :data-tone="tone">
        <svg viewBox="0 0 200 180" class="mx-auto w-full max-w-[16rem]" role="img" :aria-label="t.diagram" data-ld-diagram>
          <line x1="10" y1="160" x2="190" y2="160" class="text-stroke-dark" stroke="currentColor" stroke-width="2" />
          <line x1="170" y1="10" x2="170" y2="160" class="text-stroke-dark" stroke="currentColor" stroke-width="2" />
          <template v-if="draw">
            <line v-if="draw.landingY !== null" x1="170" :y1="draw.landingY" x2="195" :y2="draw.landingY" class="text-stroke-dark" stroke="currentColor" stroke-width="3" data-ld-landing-line />
            <line :x1="draw.footX" y1="160" :x2="draw.topX" :y2="draw.topY" :class="TONE[tone].stroke" stroke="currentColor" stroke-width="4" stroke-linecap="round" data-ld-ladder />
            <path :d="draw.arc" fill="none" :class="TONE[tone].stroke" stroke="currentColor" stroke-width="1.2" />
            <text :x="draw.footX + 26" y="152" font-size="11" :class="TONE[tone].stroke" fill="currentColor">{{ geo?.angle }}°</text>
            <text :x="(draw.footX + 170) / 2" y="174" font-size="10" text-anchor="middle" class="text-content-secondary" fill="currentColor">{{ fmt(base ?? 0) }} m</text>
          </template>
        </svg>
        <dl class="grid grid-cols-3 gap-2 text-center">
          <div class="flex flex-col">
            <dt class="text-xs text-content-secondary">{{ t.angle }}</dt>
            <dd class="text-xl font-bold tabular-nums" :class="badAngle ? 'text-danger-on-subtle' : 'text-content-primary'" data-ld-angle>{{ geo ? `${geo.angle}°` : '—' }}</dd>
          </div>
          <div class="flex flex-col">
            <dt class="text-xs text-content-secondary">{{ t.height }}</dt>
            <dd class="text-xl font-bold tabular-nums text-content-primary" data-ld-height>{{ geo ? `${fmt(geo.height)} m` : '—' }}</dd>
          </div>
          <div class="flex flex-col">
            <dt class="text-xs text-content-secondary">{{ t.extension }}</dt>
            <dd class="text-xl font-bold tabular-nums" :class="issues.includes('shortTop') ? 'text-danger-on-subtle' : 'text-content-primary'" data-ld-extension>
              {{ geo?.extension != null ? `${fmt(geo.extension)} m` : '—' }}
            </dd>
          </div>
        </dl>
        <ul v-if="geo && issues.length" class="flex flex-col gap-1 text-sm" data-ld-issues>
          <li v-for="i in issues" :key="i" class="flex items-start gap-1.5" :class="TONE[tone].text" :data-ld-issue="i">
            <span aria-hidden="true">•</span><span class="min-w-0 flex-1 break-words">{{ issueText(i) }}</span>
          </li>
        </ul>
        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-ld-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
        <ChptButton v-if="!disabled" size="sm" color="primary" icon="save" class="self-start" data-ld-record @click="record()">{{ t.record }}</ChptButton>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-ld-history>
        <li v-for="c in recent" :key="c.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-ld-entry="c.id" :data-pass="c.pass">
          <span class="min-w-[8rem] flex-1">
            <span class="block break-words text-content-primary">{{ c.location }}</span>
            <span class="block text-xs tabular-nums text-content-secondary">{{ day(c.at) }} · {{ c.angle }}°{{ c.by ? ` · ${c.by}` : '' }}</span>
          </span>
          <span class="rounded-full px-2 py-0.5 text-xs" :class="c.pass ? 'bg-success-subtle text-success-on-subtle' : 'bg-danger-subtle text-danger-on-subtle'">{{ c.pass ? t.pass : t.fail }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptLadderSetup - 梯子架設角度
 *
 * 輸入梯長、底距與上方平台高度，算出架設角度與梯頂高出量，
 * 搭配防滑、固定等現場確認項目判定可否使用，並留下點檢紀錄。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSwitch from './ChptSwitch.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  LADDER_ITEMS,
  LADDER_LIMITS,
  ladderBaseRange,
  ladderGeometry,
  ladderIssues,
  nextLadderId,
  type LadderCheck,
  type LadderIssue,
  type LadderItem,
  type LadderLimits,
  type LadderRejectKind,
} from '../shared/ladderSetup'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 點檢紀錄（v-model） */
    modelValue?: LadderCheck[]
    /** 角度與梯頂高出量標準 */
    limits?: Partial<LadderLimits>
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    limits: () => ({}),
    operator: '',
    recentCount: 6,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', checks: LadderCheck[]): void
  /** 記錄一次點檢 */
  (e: 'record', check: LadderCheck): void
  /** 點檢不合格（緊接在 record 之後） */
  (e: 'unsafe', check: LadderCheck): void
  (e: 'reject', kind: LadderRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.ladderSetup)
useKeepFocus()

const list = shallowRef<LadderCheck[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const lim = computed<LadderLimits>(() => ({ ...LADDER_LIMITS, ...props.limits }))
const location = ref('')
const length = ref<number | null>(null)
const base = ref<number | null>(null)
const landing = ref<number | null>(null)
const blankItems = () => Object.fromEntries(LADDER_ITEMS.map((k) => [k, false])) as Record<LadderItem, boolean>
const items = reactive<Record<LadderItem, boolean>>(blankItems())

const geo = computed(() => ladderGeometry(length.value ?? 0, base.value ?? 0, landing.value))
const range = computed(() => (length.value && length.value > 0 ? ladderBaseRange(length.value, lim.value) : null))
const issues = computed<LadderIssue[]>(() => (geo.value ? ladderIssues(geo.value, items, lim.value) : []))
const badAngle = computed(() => issues.value.includes('tooSteep') || issues.value.includes('tooShallow'))

const fmt = (v: number) => String(Math.round(v * 100) / 100)
function issueText(i: LadderIssue): string {
  const l = lim.value
  if (i === 'tooSteep') return t.value.tooSteep(l.maxAngle)
  if (i === 'tooShallow') return t.value.tooShallow(l.minAngle)
  if (i === 'shortTop') return t.value.shortTop(fmt(l.extension))
  return t.value.unchecked(t.value.items[i])
}

/** 示意圖：牆在 x=170，地面 y=160，最長 140 單位 */
const draw = computed(() => {
  const g = geo.value
  if (!g || !length.value) return null
  const k = 140 / Math.max(length.value, landing.value ?? 0, 0.1)
  const rad = (g.angle * Math.PI) / 180
  const footX = 170 - (base.value ?? 0) * k
  const topY = 160 - g.height * k
  const r = 20
  const ax = footX + r * Math.cos(rad)
  const ay = 160 - r * Math.sin(rad)
  return {
    footX: Math.round(footX * 10) / 10,
    topX: 170,
    topY: Math.round(topY * 10) / 10,
    landingY: landing.value && landing.value > 0 ? Math.round((160 - landing.value * k) * 10) / 10 : null,
    arc: `M${footX + r},160 A${r},${r} 0 0 0 ${ax.toFixed(1)},${ay.toFixed(1)}`,
  }
})

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; stroke: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', stroke: 'text-content-secondary', icon: 'content-secondary', glyph: 'straighten' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', stroke: 'text-success', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', stroke: 'text-warning', icon: 'warning', glyph: 'checklist' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', stroke: 'text-danger', icon: 'danger', glyph: 'dangerous' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  if (!geo.value) return { text: length.value && base.value ? t.value.badGeometry : t.value.start, tone: 'idle' }
  const iss = issues.value
  if (iss.some((i) => i === 'tooSteep' || i === 'tooShallow' || i === 'shortTop')) return { text: t.value.unsafeMsg, tone: 'bad' }
  if (iss.length) return { text: t.value.pending(iss.length), tone: 'warn' }
  return { text: t.value.okMsg, tone: 'ok' }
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
const day = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function reject(kind: LadderRejectKind): null {
  show(t.value[kind], 'bad')
  emit('reject', kind)
  return null
}

/** 記錄本次點檢 */
function record(): LadderCheck | null {
  if (props.disabled) return null
  const where = location.value.trim()
  if (!where) return reject('noLocation')
  const g = geo.value
  if (!g) return reject('noGeometry')
  const at = Date.now()
  const iss = issues.value.slice()
  const check: LadderCheck = {
    id: nextLadderId(list.value, at),
    location: where,
    at,
    length: length.value as number,
    base: base.value as number,
    ...(g.extension !== null ? { landing: landing.value as number, extension: g.extension } : {}),
    angle: g.angle,
    items: { ...items },
    pass: iss.length === 0,
    issues: iss,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, check]
  list.value = next
  emit('update:modelValue', next)
  emit('record', check)
  if (check.pass) show(t.value.recordedOk(where), 'ok')
  else {
    emit('unsafe', check)
    show(t.value.recordedFail(where, iss.length), 'bad')
  }
  location.value = ''
  Object.assign(items, blankItems())
  return check
}

/** 直接填入量測值（例如雷射測距） */
function setMeasure(m: { length?: number | null; base?: number | null; landing?: number | null }): void {
  if ('length' in m) length.value = m.length ?? null
  if ('base' in m) base.value = m.base ?? null
  if ('landing' in m) landing.value = m.landing ?? null
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, setMeasure, issues })
</script>
