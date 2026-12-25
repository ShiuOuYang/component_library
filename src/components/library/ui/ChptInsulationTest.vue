<template>
  <div class="flex flex-col gap-3" data-ins-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3">
          <ChptSelect v-model="equipmentId" :options="equipmentOptions" :label="t.equipment" :placeholder="t.equipmentPh" size="sm" full-width :disabled="disabled" data-ins-select />
          <span v-if="eq" class="text-xs text-content-secondary" data-ins-spec>{{ t.spec(eq.ratedVoltage, t.windings[eq.winding], minIr) }}</span>
          <div class="grid grid-cols-2 gap-2">
            <ChptInputNumber
              v-model="testVoltage"
              :label="t.testVoltage"
              unit="V"
              :min="0"
              :step="100"
              :controls="false"
              size="sm"
              full-width
              :disabled="disabled"
              data-ins-voltage
            />
            <ChptInputNumber v-model="vals.temp" signed :label="t.temp" unit="°C" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-ins-reading="temp" />
          </div>
          <span v-if="eq" class="text-xs text-content-secondary" data-ins-voltage-hint>{{ t.testVoltageHint(range[0], range[1]) }}</span>
          <div class="grid grid-cols-3 gap-2">
            <ChptInputNumber
              v-for="k in READ_KEYS"
              :key="k"
              v-model="vals[k]"
              :label="k === 'r1' ? t.r1 : `${t[k]}${t.optional}`"
              unit="MΩ"
              :min="0"
              :step="0.1"
              :controls="false"
              size="sm"
              full-width
              :disabled="disabled"
              :data-ins-reading="k"
            />
          </div>
        </div>

        <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-ins-result :data-tone="tone">
          <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
            <span class="flex min-w-[10rem] flex-col">
              <span class="text-xs text-content-secondary">{{ t.corrected }}</span>
              <span class="text-4xl font-bold tabular-nums" :class="TONE[tone].text" data-ins-value>{{ ev ? `${ev.r1c} MΩ` : '—' }}</span>
            </span>
            <dl class="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <div class="flex flex-col" data-ins-index="pi">
                <dt class="text-xs text-content-secondary">{{ t.pi }}</dt>
                <dd class="font-semibold tabular-nums text-content-primary">{{ ev ? (ev.pi === null ? '—' : ev.piApplicable ? ev.pi : t.notApplicable) : '—' }}</dd>
              </div>
              <div class="flex flex-col" data-ins-index="dar">
                <dt class="text-xs text-content-secondary">{{ t.dar }}</dt>
                <dd class="font-semibold tabular-nums text-content-primary">{{ ev?.dar ?? '—' }}</dd>
              </div>
              <div v-if="ev && ev.drop !== null" class="flex flex-col" data-ins-index="drop">
                <dt class="text-xs text-content-secondary">{{ t.drop }}</dt>
                <dd class="font-semibold tabular-nums text-content-primary">{{ ev.drop }}%</dd>
              </div>
            </dl>
          </div>
          <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-ins-message>
            <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
            <span class="min-w-0 flex-1 break-words">{{ message }}</span>
          </p>
          <ul v-if="ev && ev.reasons.length" class="flex list-disc flex-col gap-0.5 pl-5 text-xs text-content-secondary" data-ins-reasons>
            <li v-for="r in ev.reasons" :key="r" :data-ins-reason="r">{{ reasonText(r) }}</li>
          </ul>
          <ChptButton v-if="!disabled" size="sm" color="primary" icon="save" class="self-start" data-ins-record @click="record()">{{ t.record }}</ChptButton>
        </div>
      </div>

      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.list }}</span>
          <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.list" data-ins-list>
            <li v-for="row in rows" :key="row.eq.id" class="border-b border-stroke-light last:border-b-0">
              <button
                type="button"
                class="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-left text-sm hover:bg-surface-secondary disabled:cursor-default aria-disabled:cursor-default"
                :class="row.eq.id === equipmentId ? 'bg-surface-secondary' : ''"
                :aria-pressed="row.eq.id === equipmentId"
                v-disabled="disabled"
                :data-ins-eq="row.eq.id"
                :data-verdict="row.last?.verdict ?? 'never'"
                @click="select(row.eq.id)"
              >
                <span class="min-w-[8rem] flex-1">
                  <span class="block break-words text-content-primary">{{ row.eq.name }}</span>
                  <span class="block text-xs text-content-secondary">{{ row.last ? t.lastText(row.last.r1c, row.last.pi, day(row.last.at)) : t.never }}</span>
                </span>
                <span v-if="row.last" class="rounded-full px-2 py-0.5 text-xs" :class="BADGE[row.last.verdict]">{{ t.verdicts[row.last.verdict] }}</span>
              </button>
            </li>
          </ul>
        </div>

        <div v-if="recent.length" class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
          <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-ins-history>
            <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-ins-entry="r.id" :data-verdict="r.verdict">
              <ChptIcon :size="20" :color="VERDICT_ICON[r.verdict]" class="shrink-0">{{ r.verdict === 'pass' ? 'check_circle' : r.verdict === 'caution' ? 'warning' : 'error' }}</ChptIcon>
              <span class="min-w-[8rem] flex-1">
                <span class="block break-words text-content-primary">{{ eqName(r.equipmentId) }}</span>
                <span class="block text-xs text-content-secondary">{{ r.id }}・{{ r.testVoltage }} V</span>
              </span>
              <span class="tabular-nums text-content-primary">{{ t.lastText(r.r1c, r.pi, day(r.at)) }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptInsulationTest - 絕緣電阻量測
 *
 * 選擇馬達、電纜等設備後輸入繞組溫度與 30 秒、1 分鐘、10 分鐘的絕緣電阻讀值，
 * 依 IEEE 43 修正到 40°C、計算 PI 與 DAR，並與最低絕緣電阻及上次紀錄比較。不合格時發出 fail。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSelect from './ChptSelect.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkInsulationReadings,
  insulationEvaluate,
  insulationMinIr,
  insulationTestVoltage,
  latestInsulationRecords,
  nextInsulationId,
  type InsulationEquipment,
  type InsulationReadings,
  type InsulationReason,
  type InsulationRecord,
  type InsulationRejectKind,
  type InsulationVerdict,
} from '../shared/insulation'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 設備清單 */
    equipment: InsulationEquipment[]
    /** 量測紀錄（v-model） */
    modelValue?: InsulationRecord[]
    /** 極化指數下限 */
    piMin?: number
    /** 與上次相比下降超過幾 % 需注意 */
    dropLimit?: number
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    piMin: 2,
    dropLimit: 50,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: InsulationRecord[]): void
  /** 記錄一次量測 */
  (e: 'record', record: InsulationRecord): void
  /** 判定不合格 */
  (e: 'fail', record: InsulationRecord): void
  /** 未選設備、讀值不齊或測試電壓不正確 */
  (e: 'reject', kind: InsulationRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.insulationTest)
useKeepFocus()

const list = shallowRef<InsulationRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const READ_KEYS = ['r30', 'r1', 'r10'] as const
type Key = keyof InsulationReadings
const equipmentId = ref<string | undefined>(undefined)
const vals = reactive<Record<Key, number | null>>({ temp: null, r30: null, r1: null, r10: null })
const testVoltage = ref<number | null>(null)

const equipmentOptions = computed(() => props.equipment.map((e) => ({ value: e.id, label: e.name })))
const eq = computed(() => props.equipment.find((e) => e.id === equipmentId.value))
const minIr = computed(() => (eq.value ? insulationMinIr(eq.value) : 0))
const range = computed(() => insulationTestVoltage(eq.value?.ratedVoltage ?? 0))
const eqName = (id: string) => props.equipment.find((e) => e.id === id)?.name ?? id

function select(id: string): void {
  if (props.disabled) return
  equipmentId.value = id
}
watch(equipmentId, () => {
  for (const k of Object.keys(vals) as Key[]) vals[k] = null
  testVoltage.value = eq.value ? range.value[0] : null
})

const latest = computed(() => latestInsulationRecords(list.value))
const ev = computed(() => {
  if (!eq.value || checkInsulationReadings(vals)) return null
  const readings: InsulationReadings = { temp: vals.temp ?? 40, r1: vals.r1 ?? 0, r30: vals.r30, r10: vals.r10 }
  return insulationEvaluate(readings, eq.value, { piMin: props.piMin, dropLimit: props.dropLimit, previous: latest.value.get(eq.value.id)?.r1c })
})

function reasonText(r: InsulationReason): string {
  const e = ev.value
  const x = t.value.reasons
  if (!e) return ''
  switch (r) {
    case 'lowIr':
      return x.lowIr(e.r1c, e.minIr)
    case 'lowPi':
      return x.lowPi(e.pi ?? 0, props.piMin)
    case 'lowDar':
      return x.lowDar(e.dar ?? 0)
    case 'questionableDar':
      return x.questionableDar(e.dar ?? 0)
    case 'drop':
      return x.drop(e.drop ?? 0)
    default:
      return x.noIndex
  }
}

const rows = computed(() => props.equipment.map((e) => ({ eq: e, last: latest.value.get(e.id) })))
const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))
const BADGE: Record<InsulationVerdict, string> = {
  pass: 'bg-success-subtle text-success-on-subtle',
  caution: 'bg-warning-subtle text-warning-on-subtle',
  fail: 'bg-danger-subtle text-danger-on-subtle',
}
const VERDICT_ICON: Record<InsulationVerdict, 'success' | 'warning' | 'danger'> = { pass: 'success', caution: 'warning', fail: 'danger' }

const pad = (x: number) => String(x).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'bolt' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const VERDICT_TONE: Record<InsulationVerdict, Tone> = { pass: 'ok', caution: 'warn', fail: 'bad' }
const live = computed<{ text: string; tone: Tone }>(() => {
  const e = ev.value
  if (!e) return { text: t.value.start, tone: 'idle' }
  return { text: t.value.verdictText[e.verdict](e.r1c), tone: VERDICT_TONE[e.verdict] }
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
function reject(kind: InsulationRejectKind, text: string): null {
  show(text, 'bad')
  emit('reject', kind)
  return null
}

/** 記錄量測 */
function record(): InsulationRecord | null {
  if (props.disabled) return null
  const e = eq.value
  const result = ev.value
  if (!e) return reject('noEquipment', t.value.noEquipment)
  if (!result) return reject('noReadings', t.value.noReadings)
  const v = testVoltage.value
  if (v === null || !(v > 0)) return reject('badVoltage', t.value.badVoltage)
  const at = Date.now()
  const rec: InsulationRecord = {
    id: nextInsulationId(list.value, at),
    equipmentId: e.id,
    at,
    testVoltage: v,
    readings: { temp: vals.temp ?? 40, r1: vals.r1 ?? 0, ...(vals.r30 != null ? { r30: vals.r30 } : {}), ...(vals.r10 != null ? { r10: vals.r10 } : {}) },
    ...result,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  if (rec.verdict === 'fail') emit('fail', rec)
  for (const k of Object.keys(vals) as Key[]) vals[k] = null
  show(t.value.recorded(e.name, t.value.verdicts[rec.verdict]), VERDICT_TONE[rec.verdict])
  return rec
}

/** 直接設定讀值（測試或與絕緣電阻計串接用） */
function setReadings(r: Partial<Record<Key, number | null>> & { voltage?: number | null }): void {
  for (const k of Object.keys(vals) as Key[]) if (k in r) vals[k] = r[k] ?? null
  if ('voltage' in r) testVoltage.value = r.voltage ?? null
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, select, setReadings, evaluation: ev })
</script>
