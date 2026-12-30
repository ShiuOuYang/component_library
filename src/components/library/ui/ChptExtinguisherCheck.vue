<template>
  <div class="flex flex-col gap-3" data-ext-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="flex flex-wrap gap-1.5" data-ext-counts>
      <span v-for="s in STATES" :key="s" class="rounded-full px-2.5 py-0.5 text-xs font-medium" :class="BADGE[s]" :data-ext-count="s">{{ t.states[s] }} {{ counts[s] }}</span>
    </div>

    <p class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="[TONE[tone].panel, TONE[tone].text]" role="status" data-ext-message :data-tone="tone">
      <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ message }}</span>
    </p>

    <p v-if="!rows.length" class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2 text-sm text-content-secondary" data-ext-empty>{{ t.empty }}</p>
    <ul v-else ref="listEl" class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" data-ext-list>
      <template v-for="{ key, gap, row: r, index } in shown.items" :key="key">
        <li v-if="gap" v-bind="gap"></li>
        <li
          v-else
          class="flex flex-col gap-2 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0"
          :data-ext-unit="r.unit.id"
          :data-state="r.state"
          :data-window-row="shown.long ? index : undefined"
          :aria-setsize="shown.long ? rows.length : undefined"
          :aria-posinset="shown.long ? index + 1 : undefined"
        >
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span class="min-w-0 flex-1 break-words font-medium text-content-primary">{{ r.unit.location }}<span class="ml-1 text-xs font-normal text-content-secondary">{{ r.unit.id }}・{{ t.types[r.unit.type] }}{{ r.unit.size ? ` ${r.unit.size}` : '' }}</span></span>
            <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="BADGE[r.state]">{{ t.states[r.state] }}</span>
          </div>
          <div class="flex flex-wrap gap-1.5 text-xs">
            <span v-for="k in DUE_KEYS" :key="k" class="rounded px-1.5 py-0.5 tabular-nums" :class="chipClass(r.due[k])" :data-ext-due="k">{{ t.dueText(t.kinds[k], r.due[k]) }}</span>
          </div>
          <div v-if="!disabled && open !== r.unit.id" class="flex flex-wrap gap-2">
            <template v-if="r.unit.outOfService">
              <ChptButton size="xs" color="secondary" icon="autorenew" :data-ext-replace="r.unit.id" @click="replace(r.unit.id)">{{ t.replaced }}</ChptButton>
            </template>
            <template v-else>
              <ChptButton size="xs" color="primary" icon="fact_check" :data-ext-open="r.unit.id" @click="openForm(r.unit.id)">{{ t.doMonthly }}</ChptButton>
              <ChptButton v-if="r.due.annual <= soonDays" size="xs" color="secondary" icon="build" :data-ext-annual="r.unit.id" @click="service(r.unit.id, 'annual')">{{ t.doService(t.kinds.annual) }}</ChptButton>
              <ChptButton v-if="r.due.hydro <= soonDays" size="xs" color="secondary" icon="water_drop" :data-ext-hydro="r.unit.id" @click="service(r.unit.id, 'hydro')">{{ t.doService(t.kinds.hydro) }}</ChptButton>
            </template>
          </div>
          <form v-if="open === r.unit.id" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-secondary p-2" :data-ext-form="r.unit.id" @submit.prevent="saveForm(r.unit.id)">
            <span class="text-xs text-content-secondary">{{ t.formHint }}</span>
            <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <ChptSwitch v-for="k in EXT_CHECK_ITEMS" :key="k" v-model="items[k]" size="sm" :label="itemLabel(k, r.unit.type)" :data-ext-item="k" />
            </div>
            <ChptInput v-if="failing" v-model="note" size="sm" full-width :label="t.note" :placeholder="t.notePh" data-ext-note />
            <div class="flex flex-wrap gap-2">
              <ChptButton type="submit" size="sm" :color="failing ? 'danger' : 'primary'" data-ext-save>{{ failing ? t.saveFail : t.savePass }}</ChptButton>
              <ChptButton size="sm" color="secondary" data-ext-cancel @click="open = null">{{ t.cancel }}</ChptButton>
            </div>
          </form>
        </li>
      </template>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptExtinguisherCheck - 滅火器檢查
 *
 * 依設置位置列出滅火器，計算每月檢查、年度保養與水壓測試的到期天數並依急迫程度排序；
 * 月檢逐項確認，任一項不合格需說明並自動停用，更換後恢復使用。
 */
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSwitch from './ChptSwitch.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  EXT_CHECK_ITEMS,
  EXT_HYDRO_YEARS,
  extDue,
  extState,
  nextExtRecordId,
  sortExtinguishers,
  type ExtCheckItem,
  type ExtDue,
  type ExtRecord,
  type ExtRejectKind,
  type ExtState,
  type ExtType,
  type ExtUnit,
} from '../shared/extinguisher'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'
import { useRowWindow } from '../shared/useRowWindow'

const props = withDefaults(
  defineProps<{
    /** 滅火器清單（v-model） */
    modelValue?: ExtUnit[]
    /** 檢查與保養紀錄（v-model:records） */
    records?: ExtRecord[]
    /** 幾天內到期算即將到期 */
    soonDays?: number
    /** 各類型水壓測試間隔（年） */
    hydroYears?: Record<ExtType, number>
    /** 檢查人員，寫入紀錄 by */
    operator?: string
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    records: () => [],
    soonDays: 5,
    hydroYears: () => ({ ...EXT_HYDRO_YEARS }),
    operator: '',
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', units: ExtUnit[]): void
  (e: 'update:records', records: ExtRecord[]): void
  (e: 'check', record: ExtRecord, unit: ExtUnit): void
  (e: 'fail', record: ExtRecord, unit: ExtUnit): void
  (e: 'reject', kind: ExtRejectKind): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const history = useOwnValue<ExtRecord[]>(() => props.records, (v) => emit('update:records', v), 'records')

const i18n = useLocale()
const t = computed(() => i18n.value.extinguisherCheck)
useKeepFocus()

const units = shallowRef<ExtUnit[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (units.value = v),
)
const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), 60_000)

const STATES: readonly ExtState[] = ['out', 'overdue', 'soon', 'ok']
const DUE_KEYS = ['monthly', 'annual', 'hydro'] as const
const rows = computed(() =>
  sortExtinguishers(units.value, now.value, props.soonDays, props.hydroYears).map((unit) => ({
    unit,
    state: extState(unit, now.value, props.soonDays, props.hydroYears),
    due: extDue(unit, now.value, props.hydroYears) as ExtDue,
  })),
)
const counts = computed(() => {
  const c: Record<ExtState, number> = { out: 0, overdue: 0, soon: 0, ok: 0 }
  for (const r of rows.value) c[r.state]++
  return c
})

const BADGE: Record<ExtState, string> = {
  out: 'bg-danger text-content-on-solid',
  overdue: 'bg-danger-subtle text-danger-on-subtle',
  soon: 'bg-warning-subtle text-warning-on-subtle',
  ok: 'bg-success-subtle text-success-on-subtle',
}
function chipClass(days: number): string {
  if (days <= 0) return 'bg-danger-subtle text-danger-on-subtle'
  return days <= props.soonDays ? 'bg-warning-subtle text-warning-on-subtle' : 'bg-surface-tertiary text-content-secondary'
}
const itemLabel = (k: ExtCheckItem, type: ExtType) => (k === 'gauge' && type === 'co2' ? t.value.items.weight : t.value.items[k])

type Tone = 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'success' | 'warning' | 'danger'; glyph: string }> = {
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'schedule' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'fire_extinguisher' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const c = counts.value
  if (c.out || c.overdue) return { text: t.value.summaryBad(c.out, c.overdue), tone: 'bad' }
  if (c.soon) return { text: t.value.summarySoon(c.soon), tone: 'warn' }
  return { text: t.value.summaryOk(rows.value.length), tone: 'ok' }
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
function reject(kind: ExtRejectKind, text: string): null {
  show(text, 'bad')
  emit('reject', kind)
  return null
}

function find(id: string): { i: number; unit: ExtUnit } | null {
  const i = units.value.findIndex((u) => u.id === id)
  return i < 0 ? null : { i, unit: units.value[i] }
}
function commit(i: number, unit: ExtUnit, rec: ExtRecord): void {
  const next = units.value.slice()
  next[i] = unit
  units.value = next
  emit('update:modelValue', next)
  history.value = [...history.value, rec]
  emit('check', rec, unit)
}
function record(unit: ExtUnit, kind: ExtRecord['kind'], pass: boolean, extra: Partial<ExtRecord> = {}): ExtRecord {
  const at = Date.now()
  return { id: nextExtRecordId(history.value, at), unit: unit.id, at, kind, pass, ...extra, ...(props.operator ? { by: props.operator } : {}) }
}

/** 每月檢查；items 未給的項目視為正常，任一項不合格需填說明並停用 */
function monthly(id: string, result: Partial<Record<ExtCheckItem, boolean>> = {}, why = ''): ExtRecord | null {
  if (props.disabled) return null
  const f = find(id)
  if (!f) return reject('notFound', t.value.notFound)
  if (f.unit.outOfService) return reject('outOfService', t.value.outOfService(f.unit.location))
  const checked = Object.fromEntries(EXT_CHECK_ITEMS.map((k) => [k, result[k] !== false])) as Record<ExtCheckItem, boolean>
  const pass = EXT_CHECK_ITEMS.every((k) => checked[k])
  const n = why.trim()
  if (!pass && !n) return reject('noNote', t.value.noNote)
  const rec = record(f.unit, 'monthly', pass, { items: checked, ...(n ? { note: n } : {}) })
  const unit: ExtUnit = { ...f.unit, lastMonthly: rec.at, ...(pass ? {} : { outOfService: true }) }
  commit(f.i, unit, rec)
  if (pass) show(t.value.passed(unit.location), 'ok')
  else {
    emit('fail', rec, unit)
    show(t.value.failed(unit.location, n), 'bad')
  }
  return rec
}

/** 完成年度保養或水壓測試 */
function service(id: string, kind: 'annual' | 'hydro'): ExtRecord | null {
  if (props.disabled) return null
  const f = find(id)
  if (!f) return reject('notFound', t.value.notFound)
  if (f.unit.outOfService) return reject('outOfService', t.value.outOfService(f.unit.location))
  const rec = record(f.unit, kind, true)
  commit(f.i, { ...f.unit, ...(kind === 'annual' ? { lastAnnual: rec.at } : { lastHydro: rec.at }) }, rec)
  show(t.value.serviced(f.unit.location, t.value.kinds[kind]), 'ok')
  return rec
}

/** 停用的滅火器已更換，恢復使用（視為新品，重新起算） */
function replace(id: string): ExtRecord | null {
  if (props.disabled) return null
  const f = find(id)
  if (!f) return reject('notFound', t.value.notFound)
  const rec = record(f.unit, 'replace', true)
  const unit: ExtUnit = { id: f.unit.id, location: f.unit.location, type: f.unit.type, ...(f.unit.size ? { size: f.unit.size } : {}), madeAt: rec.at, lastMonthly: rec.at, lastAnnual: rec.at }
  commit(f.i, unit, rec)
  show(t.value.restored(unit.location), 'ok')
  return rec
}

const open = ref<string | null>(null)
const listEl = useTemplateRef<HTMLElement>('listEl')
const shown = useRowWindow({
  rows: () => rows.value,
  keyOf: (r) => r.unit.id,
  box: () => listEl.value,
  estimate: () => 107,
  // 檢查到一半捲走了，填的還在
  keep: () => [rows.value.findIndex((r) => r.unit.id === open.value)],
})
const items = ref<Record<ExtCheckItem, boolean>>(Object.fromEntries(EXT_CHECK_ITEMS.map((k) => [k, true])) as Record<ExtCheckItem, boolean>)
const note = ref('')
const failing = computed(() => EXT_CHECK_ITEMS.some((k) => !items.value[k]))
function openForm(id: string): void {
  open.value = id
  items.value = Object.fromEntries(EXT_CHECK_ITEMS.map((k) => [k, true])) as Record<ExtCheckItem, boolean>
  note.value = ''
}
function saveForm(id: string): void {
  if (monthly(id, items.value, note.value)) open.value = null
}

onBeforeUnmount(() => {
  clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ monthly, service, replace, counts })
</script>
