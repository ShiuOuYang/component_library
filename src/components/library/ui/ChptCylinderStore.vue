<template>
  <div class="flex flex-col gap-3" data-cyl-root>
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>
      <span class="text-sm tabular-nums text-content-secondary" data-cyl-totals>{{ t.totals(totals.full, totals.inUse, totals.empty) }}</span>
    </div>

    <p class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="[TONE[tone].panel, TONE[tone].text]" role="status" data-cyl-message :data-tone="tone">
      <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ message }}</span>
    </p>

    <form v-if="!disabled" class="flex flex-wrap items-end gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-cyl-form @submit.prevent="receiveFromForm()">
      <ChptInput v-model="newId" code size="sm" :label="t.cylId" :placeholder="t.cylIdPh" class="w-40" data-cyl-id />
      <ChptSelect v-model="newGas" :options="gasOptions" :label="t.gas" :placeholder="t.gasPh" size="sm" class="w-48" data-cyl-gas />
      <ChptSelect v-model="newZone" :options="zoneOptions" :label="t.zone" :placeholder="t.zonePh" size="sm" class="w-44" data-cyl-zone />
      <ChptButton type="submit" size="sm" color="primary" icon="move_to_inbox" data-cyl-receive>{{ t.receiveBtn }}</ChptButton>
    </form>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <section v-for="z in zones" :key="z.id" class="flex flex-col gap-2 rounded-lg border bg-surface-primary p-3" :class="zoneBad(z.id) ? 'border-danger' : 'border-stroke-light'" :data-cyl-zone-card="z.id">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h4 class="text-sm font-semibold text-content-primary">{{ z.name }}</h4>
          <span class="text-xs tabular-nums text-content-secondary" data-cyl-load>{{ t.load(inZone(z.id).length, z.capacity ?? null) }}</span>
        </div>
        <ul v-if="zoneIssues(z.id).length" class="flex flex-col gap-0.5 text-xs font-semibold text-danger-on-subtle" data-cyl-zone-issues>
          <li v-for="(iss, k) in zoneIssues(z.id)" :key="k" :data-cyl-issue="iss.kind">{{ issueText(iss) }}</li>
        </ul>
        <p v-if="!inZone(z.id).length" class="text-sm text-content-secondary">{{ t.emptyZone }}</p>
        <ul v-else class="flex flex-col divide-y divide-stroke-light">
          <li v-for="c in inZone(z.id)" :key="c.id" class="flex flex-col gap-1.5 py-2 text-sm" :data-cyl="c.id" :data-status="c.status">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span class="font-medium tabular-nums text-content-primary">{{ c.id }}</span>
              <span class="text-content-secondary">{{ gasName(c.gas) }}</span>
              <span class="rounded-full px-2 py-0.5 text-xs" :class="CLASS_BADGE[c.gasClass]">{{ t.classes[c.gasClass] }}</span>
            </div>
            <div v-if="!disabled" class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <ChptSegmented :model-value="c.status" :options="statusOptions" size="xs" :aria-label="t.statusOf(c.id)" :data-cyl-status="c.id" @update:model-value="(v: string | number | boolean) => setStatus(c.id, v as CylinderStatus)" />
              <ChptSwitch :model-value="c.secured" size="sm" :label="t.secured" :data-cyl-secured="c.id" @update:model-value="(v: boolean) => setSecured(c.id, v)" />
              <ChptSwitch v-if="c.status !== 'inUse'" :model-value="c.capOn" size="sm" :label="t.cap" :data-cyl-cap="c.id" @update:model-value="(v: boolean) => setCap(c.id, v)" />
              <ChptButton v-if="c.status === 'empty'" size="xs" color="secondary" icon="local_shipping" :data-cyl-return="c.id" @click="returnCylinder(c.id)">{{ t.returnBtn }}</ChptButton>
            </div>
            <span v-else class="text-xs text-content-secondary">{{ t.statuses[c.status] }}</span>
            <ul v-if="cylIssues(c.id).length" class="flex flex-col text-xs text-danger-on-subtle">
              <li v-for="(iss, k) in cylIssues(c.id)" :key="k" :data-cyl-issue="iss.kind">{{ issueText(iss) }}</li>
            </ul>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptCylinderStore - 氣瓶管理
 *
 * 依存放區列出氣瓶，登錄入庫、狀態（滿瓶／使用中／空瓶）、固定與保護蓋，並即時檢查：
 * 未固定、存放未戴保護蓋、不相容類別同區、區域超量、類別不允許與空瓶逾期未退。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import ChptSwitch from './ChptSwitch.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  cylinderIssues,
  DEFAULT_GAS_INCOMPATIBLE,
  type CylinderIssue,
  type CylinderRejectKind,
  type CylinderStatus,
  type GasClass,
  type GasCylinder,
  type GasType,
  type GasZone,
} from '../shared/gasCylinder'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 氣瓶清單（v-model） */
    modelValue?: GasCylinder[]
    /** 存放區 */
    zones?: GasZone[]
    /** 可入庫的氣體 */
    gases?: GasType[]
    /** 不可同區存放的類別組合 */
    incompatible?: [GasClass, GasClass][]
    /** 空瓶超過幾天未退要提醒 */
    returnDays?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    zones: () => [],
    gases: () => [],
    incompatible: () => DEFAULT_GAS_INCOMPATIBLE.map(([a, b]) => [a, b] as [GasClass, GasClass]),
    returnDays: 30,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', cylinders: GasCylinder[]): void
  (e: 'receive', cylinder: GasCylinder): void
  (e: 'return', cylinder: GasCylinder): void
  (e: 'change', cylinder: GasCylinder): void
  (e: 'reject', kind: CylinderRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.cylinderStore)
useKeepFocus()

const list = shallowRef<GasCylinder[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), 60_000)

const issues = computed(() => cylinderIssues(list.value, props.zones, now.value, { incompatible: props.incompatible, returnDays: props.returnDays }))
const inZone = (id: string) => list.value.filter((c) => c.zone === id)
const zoneIssues = (id: string) => issues.value.filter((i) => i.zone === id && !i.cylinder)
const cylIssues = (id: string) => issues.value.filter((i) => i.cylinder === id)
const SEVERE = new Set(['unsecured', 'mixed', 'overCapacity', 'notAllowed'])
const zoneBad = (id: string) => issues.value.some((i) => i.zone === id && SEVERE.has(i.kind))
const totals = computed(() => {
  const c = { full: 0, inUse: 0, empty: 0 }
  for (const x of list.value) c[x.status]++
  return c
})
const gasName = (id: string) => props.gases.find((g) => g.id === id)?.name ?? id
const zoneName = (id: string) => props.zones.find((z) => z.id === id)?.name ?? id
const gasOptions = computed(() => props.gases.map((g) => ({ label: `${g.name}（${t.value.classes[g.gasClass]}）`, value: g.id })))
const zoneOptions = computed(() => props.zones.map((z) => ({ label: z.name, value: z.id })))
const statusOptions = computed(() => (['full', 'inUse', 'empty'] as const).map((v) => ({ label: t.value.statuses[v], value: v })))

const CLASS_BADGE: Record<GasClass, string> = {
  flammable: 'bg-danger-subtle text-danger-on-subtle',
  oxidizer: 'bg-warning-subtle text-warning-on-subtle',
  toxic: 'bg-danger text-content-on-solid',
  corrosive: 'bg-accent-subtle text-accent-on-subtle',
  inert: 'bg-surface-tertiary text-content-secondary',
}
function issueText(i: CylinderIssue): string {
  const tx = t.value.issues
  switch (i.kind) {
    case 'mixed': {
      const [a, b] = i.classes ?? (['inert', 'inert'] as const)
      return tx.mixed(t.value.classes[a], t.value.classes[b])
    }
    case 'overCapacity':
      return tx.overCapacity(inZone(i.zone).length, props.zones.find((z) => z.id === i.zone)?.capacity ?? 0)
    default:
      return tx[i.kind](i.cylinder ?? '')
  }
}

type Tone = 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'success' | 'warning' | 'danger'; glyph: string }> = {
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'gas_meter' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const severe = issues.value.filter((i) => SEVERE.has(i.kind)).length
  if (severe) return { text: t.value.summaryBad(severe, issues.value.length), tone: 'bad' }
  if (issues.value.length) return { text: t.value.summaryWarn(issues.value.length), tone: 'warn' }
  return { text: t.value.summaryOk(list.value.length), tone: 'ok' }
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
function reject(kind: CylinderRejectKind, text: string): null {
  show(text, 'bad')
  emit('reject', kind)
  return null
}
function commit(next: GasCylinder[]): void {
  list.value = next
  emit('update:modelValue', next)
}

/** 入庫一支滿瓶（預設已固定、已戴保護蓋） */
function receive(input: { id: string; gas: string; zone: string }): GasCylinder | null {
  if (props.disabled) return null
  const id = input.id.trim()
  if (!id) return reject('noId', t.value.noId)
  if (list.value.some((c) => c.id === id)) return reject('duplicate', t.value.duplicate(id))
  const gas = props.gases.find((g) => g.id === input.gas)
  if (!gas) return reject('noGas', t.value.noGas)
  const zone = props.zones.find((z) => z.id === input.zone)
  if (!zone) return reject('noZone', t.value.noZone)
  if (zone.allow && !zone.allow.includes(gas.gasClass)) return reject('notAllowed', t.value.notAllowedHere(gas.name, zone.name))
  const cyl: GasCylinder = { id, gas: gas.id, gasClass: gas.gasClass, status: 'full', zone: zone.id, secured: true, capOn: true, receivedAt: Date.now() }
  commit([...list.value, cyl])
  emit('receive', cyl)
  show(t.value.received(id, zone.name), 'ok')
  return cyl
}

function patch(id: string, fn: (c: GasCylinder) => GasCylinder): GasCylinder | null {
  if (props.disabled) return null
  const i = list.value.findIndex((c) => c.id === id)
  if (i < 0) return reject('notFound', t.value.notFound)
  const next = list.value.slice()
  next[i] = fn(next[i])
  commit(next)
  emit('change', next[i])
  return next[i]
}
/** 變更狀態；改成空瓶時記錄時間 */
function setStatus(id: string, status: CylinderStatus): GasCylinder | null {
  return patch(id, (c) => {
    const out: GasCylinder = { ...c, status }
    if (status === 'empty') out.emptyAt = c.status === 'empty' ? c.emptyAt : Date.now()
    else delete out.emptyAt
    return out
  })
}
function setSecured(id: string, on: boolean): GasCylinder | null {
  const c = patch(id, (x) => ({ ...x, secured: on }))
  if (c && !on) show(t.value.issues.unsecured(id), 'bad')
  return c
}
function setCap(id: string, on: boolean): GasCylinder | null {
  return patch(id, (x) => ({ ...x, capOn: on }))
}
/** 空瓶退回供應商，從清單移除 */
function returnCylinder(id: string): GasCylinder | null {
  if (props.disabled) return null
  const c = list.value.find((x) => x.id === id)
  if (!c) return reject('notFound', t.value.notFound)
  if (c.status !== 'empty') return reject('notEmpty', t.value.notEmpty(id))
  commit(list.value.filter((x) => x.id !== id))
  emit('return', c)
  show(t.value.returned(id, zoneName(c.zone)), 'ok')
  return c
}

const newId = ref('')
const newGas = ref<string | number | null>(null)
const newZone = ref<string | number | null>(null)
function receiveFromForm(): void {
  if (receive({ id: newId.value, gas: String(newGas.value ?? ''), zone: String(newZone.value ?? '') })) newId.value = ''
}

onBeforeUnmount(() => {
  clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ receive, setStatus, setSecured, setCap, returnCylinder, issues })
</script>
