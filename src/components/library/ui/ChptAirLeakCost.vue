<template>
  <div class="flex flex-col gap-3" data-al-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-al-settings>
          <span class="text-sm font-medium text-content-secondary">{{ t.settings }}</span>
          <div class="grid grid-cols-2 gap-2">
            <ChptInputNumber v-model="pressure" :label="t.pressure" unit="bar" :min="0" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-al-pressure />
            <ChptInputNumber v-model="specificPower" :label="t.specificPower" unit="kW" :min="0" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-al-specific />
            <ChptInputNumber v-model="hours" :label="t.hours" :unit="t.hourUnit" :min="0" :controls="false" size="sm" full-width :disabled="disabled" data-al-hours />
            <ChptInputNumber v-model="price" :label="t.price" :unit="currency" :min="0" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-al-price />
          </div>
        </div>

        <form v-if="!disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-al-form @submit.prevent="add()">
          <ChptInput v-model="location" size="sm" full-width :label="t.location" :placeholder="t.locationPh" data-al-location />
          <div class="grid grid-cols-2 gap-2">
            <ChptInputNumber v-model="diameter" :label="t.diameter" unit="mm" :min="0" :step="0.5" :controls="false" size="sm" full-width data-al-diameter />
            <ChptInputNumber v-model="leakPressure" :label="t.leakPressure" unit="bar" :min="0" :step="0.1" :controls="false" size="sm" full-width data-al-leak-pressure />
          </div>
          <span class="text-xs tabular-nums text-content-secondary" data-al-preview>{{ preview ? t.preview(String(preview.flow), money(preview.cost)) : t.previewHint }}</span>
          <ChptButton type="submit" size="sm" color="primary" icon="add_location" class="self-start" data-al-add>{{ t.add }}</ChptButton>
        </form>

        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" role="status" data-al-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
      </div>

      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-2 rounded-lg border p-3" :class="totals.open.count ? 'border-warning bg-warning-subtle' : 'border-stroke-light bg-surface-primary'" data-al-summary>
          <div class="flex flex-wrap items-baseline justify-between gap-x-3">
            <span class="text-sm font-medium text-content-secondary">{{ t.summary }}</span>
            <span class="text-xs text-content-secondary" data-al-open-count>{{ t.openCount(totals.open.count) }}</span>
          </div>
          <span class="text-2xl font-bold tabular-nums sm:text-3xl" :class="totals.open.count ? 'text-warning-on-subtle' : 'text-content-primary'" data-al-cost>{{ t.perYear(money(totals.open.cost)) }}</span>
          <dl class="grid grid-cols-2 gap-x-3 text-sm sm:grid-cols-3">
            <div class="flex flex-col">
              <dt class="text-xs text-content-secondary">{{ t.flowTotal }}</dt>
              <dd class="font-semibold tabular-nums text-content-primary" data-al-flow>{{ totals.open.flow }} L/min</dd>
            </div>
            <div class="flex flex-col">
              <dt class="text-xs text-content-secondary">{{ t.power }}</dt>
              <dd class="font-semibold tabular-nums text-content-primary" data-al-kw>{{ totals.open.kw }} kW</dd>
            </div>
            <div class="flex flex-col">
              <dt class="text-xs text-content-secondary">{{ t.energy }}</dt>
              <dd class="font-semibold tabular-nums text-content-primary" data-al-kwh>{{ totals.open.kwh.toLocaleString('en-US') }} kWh</dd>
            </div>
          </dl>
          <span v-if="totals.fixed.count" class="text-xs text-success-on-subtle" data-al-saved>{{ t.saved(totals.fixed.count, money(totals.fixed.cost)) }}</span>
        </div>

        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.list }}</span>
          <p v-if="!rows.length" class="rounded-lg border border-dashed border-stroke-light px-3 py-4 text-center text-sm text-content-secondary" data-al-empty>{{ t.empty }}</p>
          <ul v-else class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.list" data-al-list>
            <li v-for="r in rows" :key="r.leak.id" class="flex flex-col gap-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-al-leak="r.leak.tag" :data-fixed="r.leak.fixedAt !== undefined">
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span class="rounded bg-surface-tertiary px-1.5 py-0.5 text-xs font-semibold tabular-nums text-content-primary">{{ r.leak.tag }}</span>
                <span class="min-w-[7rem] flex-1 break-words" :class="r.leak.fixedAt !== undefined ? 'text-content-secondary line-through' : 'text-content-primary'">{{ r.leak.location }}</span>
                <span class="text-xs tabular-nums text-content-secondary">Ø{{ r.leak.diameter }} mm · {{ r.cost.flow }} L/min</span>
              </div>
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span v-if="r.leak.fixedAt === undefined" class="h-1.5 min-w-[4rem] flex-1 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
                  <span class="block h-full rounded-full bg-warning" :style="{ width: `${r.share}%` }" />
                </span>
                <span v-else class="flex flex-1 items-center gap-1 text-xs text-success-on-subtle">
                  <ChptIcon :size="16" color="success">check_circle</ChptIcon>{{ t.fixedOn(day(r.leak.fixedAt)) }}
                </span>
                <span class="font-semibold tabular-nums" :class="r.leak.fixedAt !== undefined ? 'text-content-secondary' : 'text-warning-on-subtle'">{{ t.perYear(money(r.cost.cost)) }}</span>
                <ChptButton v-if="!disabled && r.leak.fixedAt === undefined" size="xs" is-outline color="secondary" icon="build" :data-al-fix="r.leak.tag" @click="fix(r.leak.tag)">{{ t.fix }}</ChptButton>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptAirLeakCost - 壓縮空氣洩漏成本
 *
 * 現場巡檢登記壓縮空氣洩漏（位置、等效孔徑），換算洩漏流量、空壓機耗電與每年成本，
 * 依成本由高到低排列，修復後標記並累計每年省下的金額。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  AIR_LEAK_DEFAULTS,
  airLeakOf,
  airLeakTotals,
  checkAirLeak,
  nextAirLeakTag,
  type AirLeak,
  type AirLeakRejectKind,
  type AirLeakSettings,
} from '../shared/airLeak'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 洩漏清單（v-model） */
    modelValue?: AirLeak[]
    /** 初始設定（壓力、比功率、時數、電價、流量係數） */
    settings?: Partial<AirLeakSettings>
    /** 金額前綴符號 */
    currency?: string
    /** 吊牌編號前綴 */
    tagPrefix?: string
    operator?: string
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    settings: () => ({}),
    currency: '$',
    tagPrefix: 'AL-',
    operator: '',
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', leaks: AirLeak[]): void
  /** 登記一處洩漏 */
  (e: 'add', leak: AirLeak): void
  /** 標記修復 */
  (e: 'fix', leak: AirLeak): void
  /** 欄位不完整、找不到或已修復 */
  (e: 'reject', kind: AirLeakRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.airLeakCost)
useKeepFocus()

const list = shallowRef<AirLeak[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const init = { ...AIR_LEAK_DEFAULTS, ...props.settings }
const pressure = ref<number | null>(init.pressure)
const specificPower = ref<number | null>(init.specificPower)
const hours = ref<number | null>(init.hours)
const price = ref<number | null>(init.price)
const current = computed<AirLeakSettings>(() => ({
  pressure: pressure.value ?? 0,
  specificPower: specificPower.value ?? 0,
  hours: hours.value ?? 0,
  price: price.value ?? 0,
  cd: init.cd,
}))

const location = ref('')
const diameter = ref<number | null>(null)
const leakPressure = ref<number | null>(null)

const money = (v: number) => `${props.currency}${Math.round(v).toLocaleString('en-US')}`
const pad = (x: number) => String(x).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}

const preview = computed(() =>
  typeof diameter.value === 'number' && diameter.value > 0
    ? airLeakOf({ diameter: diameter.value, ...(leakPressure.value !== null ? { pressure: leakPressure.value } : {}) }, current.value)
    : null,
)
const totals = computed(() => airLeakTotals(list.value, current.value))
const rows = computed(() => {
  const all = list.value.map((leak) => ({ leak, cost: airLeakOf(leak, current.value) }))
  const openCost = totals.value.open.cost || 1
  return all
    .map((r) => ({ ...r, share: Math.round((r.cost.cost / openCost) * 100) }))
    .sort((a, b) => Number(a.leak.fixedAt !== undefined) - Number(b.leak.fixedAt !== undefined) || b.cost.cost - a.cost.cost)
})

type Tone = 'idle' | 'ok' | 'bad'
const TONE: Record<Tone, { text: string; icon: 'content-secondary' | 'success' | 'danger'; glyph: string }> = {
  idle: { text: 'text-content-secondary', icon: 'content-secondary', glyph: 'air' },
  ok: { text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  bad: { text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const flash = shallowRef<{ text: string; tone: Tone } | null>(null)
const tone = computed<Tone>(() => flash.value?.tone ?? 'idle')
const message = computed(() => flash.value?.text ?? t.value.hint)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'bad' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function reject(kind: AirLeakRejectKind): null {
  show(t.value[kind], 'bad')
  emit('reject', kind)
  return null
}

function commit(next: AirLeak[]): void {
  list.value = next
  emit('update:modelValue', next)
}

/** 登記洩漏；不帶參數時用表單欄位 */
function add(input?: { location: string; diameter: number; pressure?: number }): AirLeak | null {
  if (props.disabled) return null
  const src = input ?? { location: location.value, diameter: diameter.value, ...(leakPressure.value !== null ? { pressure: leakPressure.value } : {}) }
  const kind = checkAirLeak(src)
  if (kind) return reject(kind)
  const leak: AirLeak = {
    id: `${Date.now()}-${list.value.length}`,
    tag: nextAirLeakTag(list.value, props.tagPrefix),
    location: src.location.trim(),
    diameter: src.diameter as number,
    ...(typeof src.pressure === 'number' ? { pressure: src.pressure } : {}),
    foundAt: Date.now(),
    ...(props.operator ? { by: props.operator } : {}),
  }
  commit([...list.value, leak])
  emit('add', leak)
  show(t.value.added(leak.tag, money(airLeakOf(leak, current.value).cost)), 'ok')
  if (!input) {
    location.value = ''
    diameter.value = null
    leakPressure.value = null
  }
  return leak
}

/** 標記修復 */
function fix(tag: string): AirLeak | null {
  if (props.disabled) return null
  const cur = list.value.find((l) => l.tag === tag)
  if (!cur) return reject('notFound')
  if (cur.fixedAt !== undefined) return reject('alreadyFixed')
  const leak: AirLeak = { ...cur, fixedAt: Date.now() }
  commit(list.value.map((l) => (l.tag === tag ? leak : l)))
  emit('fix', leak)
  show(t.value.fixedMsg(tag, money(airLeakOf(leak, current.value).cost)), 'ok')
  return leak
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ add, fix, totals })
</script>
