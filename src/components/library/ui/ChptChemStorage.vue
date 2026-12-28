<template>
  <div class="flex flex-col gap-3" data-chpt-chem-storage :data-phase="pending ? 'place' : 'scan'">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-cs-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-cs-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'dangerous' : tone === 'success' ? 'check_circle' : pending ? 'science' : 'qr_code_scanner' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <template v-if="pending && !disabled">
        <div class="flex flex-wrap items-center gap-1.5" data-cs-classes>
          <span v-for="c in pending.classes" :key="c" class="rounded px-1.5 py-0.5 text-xs font-medium" :class="CLASS_TAG[c]">{{ t.classNames[c] }}</span>
          <span class="text-xs text-content-secondary">{{ t.perContainer(pending.volume) }}</span>
        </div>
        <form class="flex flex-col gap-3" @submit.prevent="confirm()">
          <div class="flex flex-wrap items-end gap-3">
            <ChptSegmented v-model="mode" :options="modeOptions" :aria-label="t.mode" data-cs-mode />
            <div class="w-56 max-w-full">
              <ChptSelect v-model="cabinetId" :options="cabinetOptions" :label="t.cabinet" :placeholder="t.pick" size="sm" full-width data-cs-cabinet />
            </div>
            <div class="w-32">
              <ChptInputNumber v-model="qty" :min="1" :step="1" :label="t.qty" size="sm" full-width data-cs-qty />
            </div>
          </div>
          <div v-if="mode === 'store' && suggestions.length" class="flex flex-wrap items-center gap-2" data-cs-suggest>
            <span class="text-xs text-content-secondary">{{ t.suggest }}</span>
            <ChptButton v-for="id in suggestions" :key="id" size="xs" is-outline :color="id === cabinetId ? 'primary' : 'secondary'" :data-cs-suggest-id="id" @click="cabinetId = id">{{ cabinetName(id) }}</ChptButton>
          </div>
          <p v-if="liveIssue" class="break-words text-sm font-medium text-danger" data-cs-live-issue>{{ liveIssue }}</p>
          <div class="flex flex-wrap gap-2">
            <ChptButton type="submit" size="sm" :color="mode === 'store' ? 'primary' : 'secondary'" :icon="mode === 'store' ? 'move_to_inbox' : 'outbox'" data-cs-confirm>{{ mode === 'store' ? t.store : t.take }}</ChptButton>
            <ChptButton size="sm" is-outline color="secondary" icon="close" data-cs-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
          </div>
        </form>
      </template>
    </div>

    <form v-if="manual && !disabled && !pending" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-cs-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.start }}</ChptButton>
    </form>

    <ul class="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3" :aria-label="t.cabinets" data-cs-cabinets>
      <li
        v-for="c in cabinetRows"
        :key="c.cab.id"
        class="flex flex-col gap-2 rounded-lg border bg-surface-primary p-3"
        :class="c.cab.id === cabinetId && pending ? (liveIssue ? 'border-danger' : 'border-accent') : 'border-stroke-light'"
        :data-cs-cabinet-card="c.cab.id"
      >
        <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span class="font-semibold text-content-primary">{{ c.cab.name }}</span>
          <span v-if="c.cab.allow" class="text-xs text-content-secondary">{{ t.allowOnly(c.cab.allow.map((x) => t.classNames[x]).join(t.sep)) }}</span>
          <span class="ml-auto text-xs tabular-nums" :class="c.pct >= 90 ? 'font-medium text-warning-on-subtle' : 'text-content-secondary'" :data-cs-load="c.cab.id">{{ t.load(c.load, c.cab.capacity) }}</span>
        </div>
        <span class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <span class="block h-full rounded-full" :class="c.pct >= 90 ? 'bg-warning' : 'bg-accent-solid'" :style="{ width: `${Math.min(100, c.pct)}%` }" />
        </span>
        <p v-if="!c.items.length" class="text-xs text-content-tertiary">{{ t.emptyCabinet }}</p>
        <ul v-else class="flex flex-col gap-1">
          <li v-for="it in c.items" :key="it.chemical" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" :data-cs-item="`${c.cab.id}:${it.chemical}`">
            <span class="min-w-0 flex-1 break-words text-content-primary">{{ it.name }}</span>
            <span v-for="cl in it.classes" :key="cl" class="rounded px-1 text-[11px] font-medium" :class="CLASS_TAG[cl]">{{ t.classNames[cl] }}</span>
            <span class="text-xs tabular-nums text-content-secondary">× {{ it.qty }}</span>
          </li>
        </ul>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptChemStorage - 化學品相容存放
 *
 * 掃化學品條碼後選儲櫃與容器數放入或取出。放入前依危害類別檢查相容性（例如易燃與氧化、酸與鹼不可同櫃）、
 * 櫃子允許的類別與容量上限，並列出可以放的櫃子；各櫃顯示目前存放與已用容量。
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
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import {
  checkChemPlacement,
  checkChemRemoval,
  chemCabinetLoad,
  chemConflicts,
  chemOnHand,
  DEFAULT_CHEM_INCOMPATIBLE,
  findChemical,
  nextChemStockId,
  suggestChemCabinets,
  type ChemCabinet,
  type ChemClass,
  type Chemical,
  type ChemRejectKind,
  type ChemStock,
} from '../shared/chemStorage'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 存放紀錄（v-model；取出為負數） */
    modelValue: ChemStock[]
    /** 化學品清單 */
    catalog: Chemical[]
    /** 儲櫃 */
    cabinets: ChemCabinet[]
    /** 不可同櫃的類別組合 */
    incompatible?: [ChemClass, ChemClass][]
    /** 操作人 */
    operator?: string
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    incompatible: () => DEFAULT_CHEM_INCOMPATIBLE.map(([a, b]) => [a, b] as [ChemClass, ChemClass]),
    operator: '',
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', stock: ChemStock[]): void
  /** 放入 */
  (e: 'store', entry: ChemStock): void
  /** 取出 */
  (e: 'take', entry: ChemStock): void
  /** 被擋下 */
  (e: 'reject', kind: ChemRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.chemStorage)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<ChemStock[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const pending = useHeldItem(() => props.catalog, (c) => c.id)
type Mode = 'store' | 'take'
const mode = ref<Mode>('store')
const cabinetId = ref('')
const qty = ref<number | null>(1)

const modeOptions = computed(() => [
  { label: t.value.modeStore, value: 'store' },
  { label: t.value.modeTake, value: 'take' },
])
const cabinetOptions = computed(() => props.cabinets.map((c) => ({ label: c.name, value: c.id })))
const cabinetName = (id: string) => props.cabinets.find((c) => c.id === id)?.name ?? id
const chemName = (id: string) => props.catalog.find((c) => c.id === id)?.name ?? id
const currentCabinet = computed(() => props.cabinets.find((c) => c.id === cabinetId.value) ?? null)

const suggestions = computed(() =>
  pending.value && typeof qty.value === 'number' && qty.value > 0 ? suggestChemCabinets(pending.value, qty.value, props.cabinets, list.value, props.catalog, props.incompatible) : [],
)

function issueText(kind: ChemRejectKind, chem: Chemical | null, cab: ChemCabinet | null, code = ''): string {
  if (kind === 'unknownChem') return t.value.unknownChem(code)
  if (kind === 'noCabinet') return t.value.noCabinet
  if (kind === 'noQty') return t.value.noQty
  if (kind === 'notAllowed' && cab?.allow) return t.value.notAllowed(cab.name, cab.allow.map((x) => t.value.classNames[x]).join(t.value.sep))
  if (kind === 'incompatible' && chem && cab) {
    const c = chemConflicts(chem, cab.id, list.value, props.catalog, props.incompatible)
    return t.value.incompatible(
      cab.name,
      c.map((x) => t.value.conflictWith(chemName(x.chemical), t.value.classNames[x.pair[0]], t.value.classNames[x.pair[1]])).join(t.value.sep),
    )
  }
  if (kind === 'overCapacity' && chem && cab) {
    const left = Math.max(0, cab.capacity - chemCabinetLoad(cab.id, list.value, props.catalog))
    return t.value.overCapacity(cab.name, Math.round(left * 100) / 100)
  }
  if (kind === 'notStored' && chem && cab) {
    const have = chemOnHand(list.value, cab.id).find((x) => x.chemical === chem.id)?.qty ?? 0
    return t.value.notStored(cab.name, have)
  }
  return t.value.noCabinet
}

/** 選好櫃子與數量時即時顯示問題 */
const liveIssue = computed(() => {
  const chem = pending.value
  const cab = currentCabinet.value
  if (!chem || !cab) return ''
  const kind = mode.value === 'store' ? checkChemPlacement(chem, cab, qty.value, list.value, props.catalog, props.incompatible) : checkChemRemoval(chem, cab, qty.value, list.value)
  return kind && kind !== 'noQty' ? issueText(kind, chem, cab) : ''
})

const cabinetRows = computed(() =>
  props.cabinets.map((cab) => {
    const load = chemCabinetLoad(cab.id, list.value, props.catalog)
    return {
      cab,
      load,
      pct: cab.capacity > 0 ? (load / cab.capacity) * 100 : 0,
      items: chemOnHand(list.value, cab.id).map((x) => {
        const c = props.catalog.find((y) => y.id === x.chemical)
        return { chemical: x.chemical, qty: x.qty, name: c?.name ?? x.chemical, classes: c?.classes ?? [] }
      }),
    }
  }),
)

const CLASS_TAG: Record<ChemClass, string> = {
  flammable: 'bg-danger-subtle text-danger-on-subtle',
  oxidizer: 'bg-warning-subtle text-warning-on-subtle',
  acid: 'bg-info-subtle text-info-on-subtle',
  base: 'bg-accent-subtle text-content-primary',
  toxic: 'bg-surface-tertiary text-content-primary',
  waterReactive: 'bg-info-subtle text-info-on-subtle',
  general: 'bg-surface-tertiary text-content-secondary',
}
const TONE = {
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-primary', icon: 'content-tertiary' },
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
} as const
type Tone = keyof typeof TONE

const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
const tone = computed<Tone>(() => flash.value?.tone ?? 'neutral')
const prompt = computed(() => (pending.value ? t.value.place(pending.value.name, pending.value.id) : t.value.scan))
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function reject(kind: ChemRejectKind, code: string, text: string): null {
  beep.play('ng')
  show(text, 'danger')
  emit('reject', kind, code)
  return null
}

/** 掃化學品條碼 */
function scan(code: string): Chemical | null {
  if (props.disabled || !code.trim()) return null
  const chem = findChemical(props.catalog, code)
  if (!chem) return reject('unknownChem', code.trim(), issueText('unknownChem', null, null, code.trim()))
  pending.value = chem
  mode.value = 'store'
  qty.value = 1
  const first = suggestChemCabinets(chem, 1, props.cabinets, list.value, props.catalog, props.incompatible)[0]
  cabinetId.value = first ?? ''
  flash.value = null
  beep.play('ok')
  return chem
}

/** 確認放入或取出；可由程式帶入櫃子、數量與模式 */
function confirm(values?: { cabinet?: string; qty?: number; mode?: Mode }): ChemStock | null {
  const chem = pending.value
  if (props.disabled || !chem) return null
  if (values?.mode) mode.value = values.mode
  if (values?.cabinet !== undefined) cabinetId.value = values.cabinet
  if (values?.qty !== undefined) qty.value = values.qty
  const cab = currentCabinet.value
  const kind = mode.value === 'store' ? checkChemPlacement(chem, cab, qty.value, list.value, props.catalog, props.incompatible) : checkChemRemoval(chem, cab, qty.value, list.value)
  if (kind) return reject(kind, chem.id, issueText(kind, chem, cab))
  const at = Date.now()
  const n = qty.value as number
  const entry: ChemStock = {
    id: nextChemStockId(list.value, at),
    chemical: chem.id,
    cabinet: (cab as ChemCabinet).id,
    qty: mode.value === 'store' ? n : -n,
    at,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, entry]
  list.value = next
  emit('update:modelValue', next)
  beep.play('ok')
  if (mode.value === 'store') {
    emit('store', entry)
    show(t.value.stored(chem.name, n, (cab as ChemCabinet).name), 'success')
  } else {
    emit('take', entry)
    show(t.value.taken(chem.name, n, (cab as ChemCabinet).name), 'success')
  }
  pending.value = null
  return entry
}

/** 取消目前的化學品 */
function cancel(): void {
  pending.value = null
  flash.value = null
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled && !pending.value,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, confirm, cancel })
</script>
