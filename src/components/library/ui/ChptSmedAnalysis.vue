<template>
  <div class="flex flex-col gap-3" data-smed-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-smed-summary :data-tone="tone">
      <dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div v-for="k in SUM_KEYS" :key="k" class="flex flex-col" :data-smed-sum="k">
          <dt class="text-xs text-content-secondary">{{ t.sums[k] }}</dt>
          <dd class="text-xl font-bold tabular-nums" :class="k === 'after' ? TONE[tone].text : 'text-content-primary'">{{ smedClock(summary[k]) }}</dd>
        </div>
      </dl>
      <div class="flex flex-col gap-1.5" aria-hidden="true">
        <div v-for="b in bars" :key="b.key" class="flex items-center gap-2" :data-smed-bar="b.key">
          <span class="w-12 shrink-0 text-xs text-content-secondary">{{ b.label }}</span>
          <div class="flex h-3 flex-1 overflow-hidden rounded-full bg-surface-tertiary">
            <div v-for="(seg, i) in b.segs" :key="i" class="h-full" :class="seg.cls" :style="{ width: `${seg.pct}%` }" />
          </div>
        </div>
        <div class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-content-secondary">
          <span class="flex items-center gap-1"><span class="inline-block h-2 w-3 rounded-sm bg-danger" />{{ t.types.internal }}</span>
          <span class="flex items-center gap-1"><span class="inline-block h-2 w-3 rounded-sm bg-warning" />{{ t.convertibleShort }}</span>
          <span class="flex items-center gap-1"><span class="inline-block h-2 w-3 rounded-sm bg-success" />{{ t.types.external }}</span>
        </div>
      </div>
      <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-smed-message>
        <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ message }}</span>
      </p>
    </div>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-1">
        <span class="text-sm font-medium text-content-secondary">{{ t.steps(list.length) }}</span>
        <p v-if="!list.length" class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2 text-sm text-content-secondary" data-smed-empty>{{ t.empty }}</p>
        <ol v-else class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" data-smed-list>
          <li v-for="(s, i) in list" :key="s.id" class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-smed-step="s.id" :data-type="s.type">
            <span class="w-6 shrink-0 text-xs tabular-nums text-content-tertiary">{{ i + 1 }}</span>
            <span class="min-w-[7rem] flex-1 break-words text-content-primary">{{ s.name }}</span>
            <span class="tabular-nums text-content-secondary">{{ smedClock(s.seconds) }}</span>
            <template v-if="!disabled">
              <ChptSegmented :model-value="s.type" :options="typeOptions" size="xs" :aria-label="t.typeOf(s.name)" :data-smed-type="s.id" @update:model-value="(v: string | number | boolean) => setType(s.id, v as SmedType)" />
              <ChptSwitch v-if="s.type === 'internal'" :model-value="!!s.convertible" size="sm" :label="t.convertibleShort" :data-smed-conv="s.id" @update:model-value="(v: boolean) => setConvertible(s.id, v)" />
              <ChptButton size="xs" color="secondary" icon="close" :aria-label="t.remove(s.name)" :data-smed-remove="s.id" @click="remove(s.id)" />
            </template>
            <span v-else class="rounded-full px-2 py-0.5 text-xs" :class="s.type === 'internal' ? (s.convertible ? 'bg-warning-subtle text-warning-on-subtle' : 'bg-danger-subtle text-danger-on-subtle') : 'bg-success-subtle text-success-on-subtle'">
              {{ s.type === 'internal' && s.convertible ? t.convertibleShort : t.types[s.type] }}
            </span>
          </li>
        </ol>
      </div>

      <div class="flex flex-col gap-3">
        <form v-if="!disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-smed-form @submit.prevent="addFromForm()">
          <ChptInput v-model="name" size="sm" full-width :label="t.name" :placeholder="t.namePh" data-smed-name />
          <div class="flex flex-wrap items-end gap-2">
            <ChptInputNumber v-model="seconds" :label="t.seconds" :unit="t.secUnit" :min="0" :step="5" size="sm" class="w-40" data-smed-seconds />
            <ChptButton type="submit" size="sm" color="primary" icon="add" data-smed-add>{{ t.add }}</ChptButton>
          </div>
          <div class="flex flex-wrap items-center gap-2 border-t border-stroke-light pt-2">
            <span class="text-xs text-content-secondary">{{ t.lapHint }}</span>
            <span v-if="lapStart !== null" class="font-bold tabular-nums text-content-primary" data-smed-lap-clock>{{ smedClock((now - lapStart) / 1000) }}</span>
            <ChptButton v-if="lapStart === null" size="sm" color="secondary" icon="timer" data-smed-lap-start @click="startLap()">{{ t.lapStart }}</ChptButton>
            <template v-else>
              <ChptButton size="sm" color="success" icon="flag" data-smed-lap @click="lap()">{{ t.lap }}</ChptButton>
              <ChptButton size="sm" color="secondary" data-smed-lap-stop @click="lapStart = null">{{ t.lapStop }}</ChptButton>
            </template>
          </div>
        </form>

        <div v-if="top.length" class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.focus }}</span>
          <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" data-smed-top>
            <li v-for="s in top" :key="s.id" class="flex items-center justify-between gap-3 border-b border-stroke-light px-3 py-1.5 text-sm last:border-b-0" :data-smed-top-item="s.id">
              <span class="min-w-0 break-words text-content-primary">{{ s.name }}</span>
              <span class="tabular-nums text-content-secondary">{{ smedClock(s.seconds) }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptSmedAnalysis - 快速換模分析
 *
 * 逐步記錄換模作業（手動輸入或用分段計時），區分內部／外部作業並標記可外部化的步驟，
 * 即時算出目前與改善後的停機時間，對照單分鐘換模目標並列出最該改善的內部作業。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSwitch from './ChptSwitch.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { nextSmedId, smedClock, smedSummary, smedTopInternal, type SmedRejectKind, type SmedStep, type SmedType } from '../shared/smed'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 換模步驟（v-model），依作業順序 */
    modelValue?: SmedStep[]
    /** 目標停機分鐘數（單分鐘換模為 10） */
    targetMinutes?: number
    /** 分段計時更新間隔 ms */
    tick?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    targetMinutes: 10,
    tick: 1000,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', steps: SmedStep[]): void
  (e: 'reject', kind: SmedRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.smedAnalysis)
useKeepFocus()

const list = shallowRef<SmedStep[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const summary = computed(() => smedSummary(list.value))
const top = computed(() => smedTopInternal(list.value))
const SUM_KEYS = ['total', 'internal', 'external', 'after'] as const
const typeOptions = computed(() => (['internal', 'external'] as const).map((v) => ({ label: t.value.types[v], value: v })))

const bars = computed(() => {
  const s = summary.value
  const scale = Math.max(s.total, 1)
  const pct = (v: number) => (v / scale) * 100
  return [
    { key: 'now', label: t.value.nowBar, segs: [{ cls: 'bg-danger', pct: pct(s.internal - s.convertible) }, { cls: 'bg-warning', pct: pct(s.convertible) }, { cls: 'bg-success', pct: pct(s.external) }] },
    { key: 'after', label: t.value.afterBar, segs: [{ cls: 'bg-danger', pct: pct(s.after) }, { cls: 'bg-success', pct: pct(s.external + s.convertible) }] },
  ]
})

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'timer' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'trending_down' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const s = summary.value
  if (!s.count) return { text: t.value.start, tone: 'idle' }
  const target = props.targetMinutes * 60
  const pctText = String(Math.round(s.reduction * 100))
  if (s.after <= target) return { text: t.value.meets(smedClock(s.after), props.targetMinutes, pctText), tone: 'ok' }
  return { text: t.value.short(smedClock(s.after), smedClock(s.after - target), pctText), tone: 'warn' }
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

function reject(kind: SmedRejectKind): null {
  show(t.value[kind], 'bad')
  emit('reject', kind)
  return null
}

function commit(next: SmedStep[]): void {
  list.value = next
  emit('update:modelValue', next)
}

/** 新增一個步驟 */
function add(input: { name: string; seconds: number; type?: SmedType; convertible?: boolean }): SmedStep | null {
  if (props.disabled) return null
  const n = input.name.trim()
  if (!n) return reject('noName')
  if (!Number.isFinite(input.seconds) || input.seconds <= 0) return reject('badTime')
  const step: SmedStep = { id: nextSmedId(list.value), name: n, seconds: Math.round(input.seconds), type: input.type ?? 'internal', ...(input.convertible ? { convertible: true } : {}) }
  commit([...list.value, step])
  return step
}

const name = ref('')
const seconds = ref<number | null>(null)
function addFromForm(): void {
  const s = add({ name: name.value, seconds: seconds.value ?? 0 })
  if (s) {
    name.value = ''
    seconds.value = null
    show(t.value.added(s.name), 'ok')
  }
}

function patch(id: string, fn: (s: SmedStep) => SmedStep): boolean {
  if (props.disabled) return false
  const i = list.value.findIndex((s) => s.id === id)
  if (i < 0) {
    reject('notFound')
    return false
  }
  const next = list.value.slice()
  next[i] = fn(next[i])
  commit(next)
  return true
}

/** 去掉 convertible 標記 */
function plain(s: SmedStep): SmedStep {
  const out = { ...s }
  delete out.convertible
  return out
}
/** 切換內部／外部作業 */
function setType(id: string, type: SmedType): boolean {
  return patch(id, (s) => (type === 'external' ? { ...plain(s), type } : { ...s, type }))
}
/** 標記內部作業可否改為外部作業 */
function setConvertible(id: string, on: boolean): boolean {
  return patch(id, (s) => (on ? { ...s, convertible: true } : plain(s)))
}
function remove(id: string): boolean {
  if (props.disabled) return false
  if (!list.value.some((s) => s.id === id)) {
    reject('notFound')
    return false
  }
  commit(list.value.filter((s) => s.id !== id))
  return true
}

/** 分段計時：開始後每按一次「記錄步驟」就把經過時間存成一步 */
const lapStart = ref<number | null>(null)
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
watch(lapStart, (v) => {
  if (v !== null && !timer) timer = setInterval(() => (now.value = Date.now()), props.tick)
  else if (v === null && timer) {
    clearInterval(timer)
    timer = null
  }
})
function startLap(): void {
  if (props.disabled) return
  lapStart.value = Date.now()
  now.value = lapStart.value
}
function lap(): SmedStep | null {
  if (props.disabled || lapStart.value === null) return null
  const at = Date.now()
  const label = name.value.trim() || t.value.stepN(list.value.length + 1)
  const s = add({ name: label, seconds: (at - lapStart.value) / 1000 })
  if (s) {
    lapStart.value = at
    now.value = at
    name.value = ''
    show(t.value.added(s.name), 'ok')
  }
  return s
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ add, setType, setConvertible, remove, startLap, lap, summary })
</script>
