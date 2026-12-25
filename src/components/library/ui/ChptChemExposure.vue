<template>
  <div class="flex flex-col gap-3" data-chpt-chem-exposure>
    <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>

    <div v-if="!disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-secondary p-3" data-ce-form>
      <div class="grid gap-2 grid-cols-1 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <ChptSelect v-model="chemId" :options="chemOptions" :label="t.chemical" :placeholder="t.pick" size="sm" full-width data-ce-chemical />
        <ChptInputNumber v-model="conc" :label="t.conc" :unit="unitOf(chem)" :min="0" :step="0.1" :controls="false" size="sm" full-width data-ce-conc />
        <ChptInputNumber v-model="minutes" :label="t.minutes" :unit="t.minUnit" :min="1" :max="shiftMinutes" :step="5" :controls="false" size="sm" full-width data-ce-minutes />
        <ChptButton size="sm" color="primary" icon="add" data-ce-add @click="add()">{{ t.add }}</ChptButton>
      </div>
      <span class="text-xs text-content-secondary" data-ce-hint>{{ chem ? t.limits(limitText(chem)) : t.hint(CHEM_STEL_MINUTES) }}</span>
    </div>

    <p class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="TONE[tone].panel" role="status" data-ce-message :data-tone="tone">
      <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ message }}</span>
    </p>

    <div v-if="results.length" class="flex flex-col gap-2" data-ce-results>
      <div v-for="r in results" :key="r.chemical.id" class="flex flex-col gap-2 rounded-lg border bg-surface-primary p-3" :class="r.level === 'over' ? 'border-danger' : 'border-stroke-light'" :data-ce-result="r.chemical.id" :data-level="r.level">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="min-w-0 flex-1 break-words font-medium text-content-primary">{{ r.chemical.name }}</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="LEVEL[r.level]" data-ce-level>{{ t.levels[r.level] }}</span>
        </div>
        <div class="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.twa }}</span>
            <span class="font-semibold tabular-nums text-content-primary" data-ce-twa>{{ fmt(r.twa) }} {{ unitOf(r.chemical) }}</span>
          </span>
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.ofPel(fmt(r.chemical.pel)) }}</span>
            <span class="font-semibold tabular-nums" :class="r.ratio > 1 ? 'text-danger-on-subtle' : 'text-content-primary'" data-ce-ratio>{{ Math.round(r.ratio * 100) }}%</span>
          </span>
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.peak }}</span>
            <span class="font-semibold tabular-nums" :class="r.stelOver || r.ceilingOver ? 'text-danger-on-subtle' : 'text-content-primary'" data-ce-peak>{{ r.peak === null ? '—' : `${fmt(r.peak)} ${unitOf(r.chemical)}` }}</span>
          </span>
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.sampled }}</span>
            <span class="font-semibold tabular-nums text-content-primary">{{ t.minOf(r.minutes, shiftMinutes) }}</span>
          </span>
        </div>
        <span class="relative h-2 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <span class="block h-full rounded-full" :class="BAR[r.level]" :style="{ width: `${Math.min(100, r.ratio * 50)}%` }" />
          <span class="absolute inset-y-0 left-1/2 w-0.5 bg-content-primary" />
        </span>
        <span v-if="r.stelOver || r.ceilingOver" class="text-xs font-medium text-danger-on-subtle" data-ce-short>{{ r.ceilingOver ? t.ceilingOver(fmt(r.chemical.ceiling ?? 0)) : t.stelOver(fmt(r.chemical.stel ?? 0)) }}</span>
        <ul class="flex flex-col text-sm" :aria-label="t.samplesOf(r.chemical.name)">
          <li v-for="s in samplesOf(r.chemical.id)" :key="s.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-stroke-light py-1.5" :data-ce-sample="s.id">
            <span class="min-w-[8rem] flex-1 tabular-nums text-content-primary">{{ fmt(s.conc) }} {{ unitOf(r.chemical) }} × {{ t.minLabel(s.minutes) }}</span>
            <span v-if="s.minutes <= CHEM_STEL_MINUTES" class="rounded bg-surface-tertiary px-1.5 text-xs text-content-secondary">{{ t.short }}</span>
            <span class="ml-auto flex items-center gap-2">
              <span class="text-xs tabular-nums text-content-secondary">{{ time(s.at) }}</span>
              <ChptButton v-if="!disabled" size="xs" is-outline color="secondary" icon="close" :aria-label="t.remove" data-ce-remove @click="remove(s.id)" />
            </span>
          </li>
        </ul>
      </div>
    </div>

    <div v-if="additive && results.length > 1" class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border p-3 text-sm" :class="mixture > 1 ? 'border-danger bg-danger-subtle' : 'border-stroke-light bg-surface-secondary'" data-ce-mixture :data-over="mixture > 1">
      <span class="min-w-0 flex-1 text-content-secondary">{{ t.mixture }}</span>
      <span class="text-lg font-bold tabular-nums" :class="mixture > 1 ? 'text-danger-on-subtle' : 'text-content-primary'" data-ce-mixture-value>{{ mixture.toFixed(2) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptChemExposure - 化學品暴露評估
 *
 * 逐段登錄採樣濃度與時間，換算各化學品的 8 小時時量平均並對照容許濃度；
 * 15 分鐘以內的採樣另對照 STEL，超過 Ceiling 直接判超標；有相加效應時顯示 Σ(TWA ÷ PEL)。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  CHEM_ACTION_RATIO,
  CHEM_STEL_MINUTES,
  chemMixture,
  chemResult,
  checkChemSample,
  nextChemId,
  type ChemLevel,
  type ChemLimit,
  type ChemExposureRejectKind,
  type ChemResult,
  type ChemSample,
} from '../shared/chemExposure'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 採樣紀錄（v-model） */
    modelValue?: ChemSample[]
    /** 化學品與容許濃度 */
    chemicals: ChemLimit[]
    /** 各化學品有相加效應（顯示 Σ(TWA ÷ PEL)） */
    additive?: boolean
    /** 時量平均的分母（分鐘） */
    averagingMinutes?: number
    /** 一個班的分鐘數（單一化學品累計採樣上限） */
    shiftMinutes?: number
    /** 行動基準（TWA ÷ PEL） */
    actionRatio?: number
    operator?: string
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    additive: false,
    averagingMinutes: 480,
    shiftMinutes: 480,
    actionRatio: CHEM_ACTION_RATIO,
    operator: '',
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', samples: ChemSample[]): void
  /** 新增一筆採樣 */
  (e: 'add', sample: ChemSample): void
  /** 刪除一筆採樣 */
  (e: 'remove', sample: ChemSample): void
  /** 某化學品變成超標（每次由未超標轉為超標時發一次） */
  (e: 'exceed', result: ChemResult): void
  /** 欄位不完整或累計超過一個班 */
  (e: 'reject', kind: ChemExposureRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.chemExposure)
useKeepFocus()

const list = shallowRef<ChemSample[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const chemId = ref<string>('')
const conc = ref<number | null>(null)
const minutes = ref<number | null>(null)
const chem = computed(() => props.chemicals.find((c) => c.id === chemId.value))
const chemOptions = computed(() => props.chemicals.map((c) => ({ value: c.id, label: c.name })))

const unitOf = (c?: ChemLimit) => c?.unit ?? 'ppm'
const fmt = (n: number) => (Math.abs(n) >= 100 ? String(Math.round(n)) : String(Math.round(n * 100) / 100))
const limitText = (c: ChemLimit) => {
  const u = unitOf(c)
  const parts = [`PEL ${fmt(c.pel)} ${u}`]
  if (c.stel !== undefined) parts.push(`STEL ${fmt(c.stel)} ${u}`)
  if (c.ceiling !== undefined) parts.push(`Ceiling ${fmt(c.ceiling)} ${u}`)
  return parts.join(' · ')
}
const pad = (n: number) => String(n).padStart(2, '0')
const time = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const results = computed(() =>
  props.chemicals.map((c) => chemResult(c, list.value, props.averagingMinutes, props.actionRatio)).filter((r): r is ChemResult => r !== null),
)
const mixture = computed(() => chemMixture(results.value))
const samplesOf = (id: string) => list.value.filter((s) => s.chemical === id).sort((a, b) => a.at - b.at)

const LEVEL: Record<ChemLevel, string> = {
  ok: 'bg-success-subtle text-success-on-subtle',
  action: 'bg-warning-subtle text-warning-on-subtle',
  over: 'bg-danger-subtle text-danger-on-subtle',
}
const BAR: Record<ChemLevel, string> = { ok: 'bg-success-solid', action: 'bg-warning-solid', over: 'bg-danger-solid' }

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary text-content-primary', icon: 'content-secondary', glyph: 'science' },
  ok: { panel: 'border-stroke-light bg-surface-primary text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle text-danger-on-subtle', icon: 'danger', glyph: 'dangerous' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const rs = results.value
  if (!rs.length) return { text: t.value.empty, tone: 'idle' }
  const over = rs.filter((r) => r.level === 'over')
  if (over.length) return { text: t.value.over(over.map((r) => r.chemical.name).join(t.value.sep)), tone: 'bad' }
  if (props.additive && rs.length > 1 && mixture.value > 1) return { text: t.value.mixtureOver(mixture.value.toFixed(2)), tone: 'bad' }
  const action = rs.filter((r) => r.level === 'action')
  if (action.length) return { text: t.value.action(action.map((r) => r.chemical.name).join(t.value.sep)), tone: 'warn' }
  return { text: t.value.ok, tone: 'ok' }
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

// 超標通知：每個化學品由未超標轉為超標時發一次
const warned = new Set<string>()
watch(
  results,
  (rs) => {
    const now = new Set<string>()
    for (const r of rs) {
      if (r.level !== 'over') continue
      now.add(r.chemical.id)
      if (!warned.has(r.chemical.id)) {
        warned.add(r.chemical.id)
        emit('exceed', r)
      }
    }
    for (const id of [...warned]) if (!now.has(id)) warned.delete(id)
  },
  { immediate: true },
)

function commit(next: ChemSample[]): void {
  list.value = next
  emit('update:modelValue', next)
}

/** 新增採樣 */
function add(): ChemSample | null {
  if (props.disabled) return null
  const kind = checkChemSample(chem.value, conc.value, minutes.value, list.value, props.shiftMinutes)
  if (kind) {
    show(t.value[kind], 'bad')
    emit('reject', kind)
    return null
  }
  const c = chem.value as ChemLimit
  const at = Date.now()
  const s: ChemSample = {
    id: nextChemId(list.value, at),
    chemical: c.id,
    conc: conc.value as number,
    minutes: minutes.value as number,
    at,
    ...(props.operator ? { by: props.operator } : {}),
  }
  commit([...list.value, s])
  emit('add', s)
  const r = results.value.find((x) => x.chemical.id === c.id)
  if (r?.level === 'over') show(t.value.addedOver(c.name), 'bad')
  else show(t.value.added(c.name, fmt(r?.twa ?? 0), unitOf(c)), 'ok')
  conc.value = null
  minutes.value = null
  return s
}

/** 刪除採樣 */
function remove(id: string): void {
  if (props.disabled) return
  const s = list.value.find((x) => x.id === id)
  if (!s) return
  commit(list.value.filter((x) => x.id !== id))
  emit('remove', s)
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ add, remove, results, mixture })
</script>
