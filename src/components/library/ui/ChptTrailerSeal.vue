<template>
  <div class="flex flex-col gap-3" data-seal-root>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>
      <ChptSegmented v-if="!disabled" :model-value="mode" :options="modeOptions" size="sm" :aria-label="t.title" data-seal-mode @update:model-value="(v: string | number | boolean) => setMode(v === 'verify' ? 'verify' : 'seal')" />
    </div>

    <p class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="[TONE[tone].panel, TONE[tone].text]" role="status" data-seal-message :data-tone="tone">
      <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ message }}</span>
    </p>

    <div v-if="!disabled" class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-primary p-3" data-seal-form>
      <template v-if="mode === 'seal'">
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ChptInput v-model="trailer" code size="sm" full-width :label="t.trailer" :placeholder="t.trailerPh" data-seal-trailer />
          <ChptInput v-model="destination" size="sm" full-width :label="t.destination" :placeholder="t.destinationPh" data-seal-destination />
        </div>
      </template>
      <template v-else>
        <ChptSelect v-model="shipmentId" :options="shipmentOptions" :label="t.shipment" :placeholder="t.shipmentPh" size="sm" full-width data-seal-shipment />
        <span v-if="shipment" class="text-xs text-content-secondary" data-seal-expected>{{ t.expectedCount(shipment.seals.length) }}</span>
        <ChptInput v-model="trailer" code size="sm" full-width :label="t.trailerConfirm" :placeholder="t.trailerPh" data-seal-trailer />
      </template>

      <form class="flex items-end gap-2" data-seal-scan @submit.prevent="addSeal(code)">
        <div class="min-w-0 flex-1">
          <ChptInput v-model="code" code size="sm" full-width prefix-icon="qr_code_scanner" :label="t.sealNo" :placeholder="t.sealPh" data-seal-code />
        </div>
        <ChptButton type="submit" size="sm" is-outline color="secondary" icon="add" data-seal-add>{{ t.addBtn }}</ChptButton>
      </form>

      <div class="flex flex-col gap-1">
        <span class="text-xs text-content-secondary">{{ t.pendingSeals(pending.length) }}</span>
        <ul v-if="pending.length" class="flex flex-wrap gap-1.5" data-seal-pending>
          <li v-for="s in pending" :key="s" class="flex items-center gap-1 rounded-full bg-accent-subtle py-0.5 pl-2.5 pr-1 text-sm tabular-nums text-accent-on-subtle" :data-seal-chip="s">
            <span>{{ s }}</span>
            <button type="button" class="flex h-5 w-5 items-center justify-center rounded-full hover:bg-surface-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent touch-target-sm" :aria-label="t.removeSeal(s)" :data-seal-remove="s" @click="removeSeal(s)">
              <ChptIcon :size="16" color="content-secondary">close</ChptIcon>
            </button>
          </li>
        </ul>
        <span v-else class="text-sm text-content-secondary">{{ t.noPending }}</span>
      </div>

      <ChptSwitch v-if="mode === 'verify'" v-model="damaged" size="sm" :label="t.damaged" data-seal-damaged />
      <ChptButton v-if="mode === 'seal'" size="sm" color="primary" icon="lock" class="self-start" data-seal-finish @click="finishSeal()">{{ t.finishBtn }}</ChptButton>
      <ChptButton v-else size="sm" color="primary" icon="fact_check" class="self-start" data-seal-verify @click="verify()">{{ t.verifyBtn }}</ChptButton>
    </div>

    <div class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.records }}</span>
      <p v-if="!recent.length" class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2 text-sm text-content-secondary">{{ t.noRecords }}</p>
      <ul v-else class="flex flex-col divide-y divide-stroke-light rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.records" data-seal-records>
        <li v-for="r in recent" :key="r.id" class="flex flex-col gap-1 px-3 py-2 text-sm" :data-seal-record="r.id" :data-status="r.status">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span class="min-w-[8rem] flex-1">
              <span class="block font-medium tabular-nums text-content-primary">{{ r.trailer }}</span>
              <span class="block text-xs text-content-secondary">{{ [r.id, r.destination, time(r.sealedAt)].filter(Boolean).join('・') }}</span>
            </span>
            <span class="text-xs tabular-nums text-content-secondary" data-seal-numbers>{{ mode === 'verify' && r.status === 'sealed' ? t.sealCount(r.seals.length) : r.seals.join('、') }}</span>
            <span class="rounded-full px-2 py-0.5 text-xs" :class="BADGE[r.status]">{{ t.statuses[r.status] }}</span>
          </div>
          <ul v-if="r.issues && r.issues.length" class="flex flex-col text-xs text-danger-on-subtle">
            <li v-for="(iss, k) in r.issues" :key="k" :data-seal-issue="iss.kind">{{ issueText(iss, r) }}</li>
          </ul>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptTrailerSeal - 貨櫃封條核對
 *
 * 出貨時登錄櫃號並掃描封條（封條為一次性，不可重複使用；未核對的櫃號不可再上封），
 * 到貨時選擇出貨單、確認櫃號並掃描實際封條，比對缺少、多出、櫃號不符與破損，判定放行或異常。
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
import { nextSealRecordId, sealInUse, sealNormalize, sealVerify, type SealIssue, type SealRecord, type SealRejectKind, type SealStatus } from '../shared/trailerSeal'
import { useKeepFocus } from '../shared/useKeepFocus'

type Mode = 'seal' | 'verify'

const props = withDefaults(
  defineProps<{
    /** 出貨封條紀錄（v-model） */
    modelValue?: SealRecord[]
    /** 上封或核對（v-model:mode） */
    mode?: Mode
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    mode: 'seal',
    operator: '',
    recentCount: 8,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: SealRecord[]): void
  (e: 'update:mode', mode: Mode): void
  /** 完成上封 */
  (e: 'seal', record: SealRecord): void
  /** 核對通過 */
  (e: 'verify', record: SealRecord): void
  /** 核對發現異常 */
  (e: 'exception', record: SealRecord): void
  (e: 'reject', kind: SealRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.trailerSeal)
useKeepFocus()

const list = shallowRef<SealRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
const mode = ref<Mode>(props.mode)
watch(
  () => props.mode,
  (v) => (mode.value = v),
)

const trailer = ref('')
const destination = ref('')
const code = ref('')
const pending = ref<string[]>([])
const damaged = ref(false)
const shipmentId = ref<string | number | null>(null)

function resetForm(): void {
  trailer.value = ''
  destination.value = ''
  code.value = ''
  pending.value = []
  damaged.value = false
}
function setMode(m: Mode): void {
  if (m === mode.value) return
  mode.value = m
  resetForm()
  shipmentId.value = null
  emit('update:mode', m)
}
watch(shipmentId, () => {
  trailer.value = ''
  pending.value = []
  damaged.value = false
})

const modeOptions = computed(() => (['seal', 'verify'] as const).map((v) => ({ value: v, label: t.value.modes[v] })))
const sealedList = computed(() => list.value.filter((r) => r.status === 'sealed'))
const shipmentOptions = computed(() => sealedList.value.map((r) => ({ value: r.id, label: `${r.id}・${r.trailer}` })))
const shipment = computed(() => list.value.find((r) => r.id === shipmentId.value))
const recent = computed(() => [...list.value].sort((a, b) => (b.checkedAt ?? b.sealedAt) - (a.checkedAt ?? a.sealedAt)).slice(0, props.recentCount))

const BADGE: Record<SealStatus, string> = {
  sealed: 'bg-accent-subtle text-accent-on-subtle',
  verified: 'bg-success-subtle text-success-on-subtle',
  exception: 'bg-danger-subtle text-danger-on-subtle',
}
const pad = (x: number) => String(x).padStart(2, '0')
const time = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function issueText(i: SealIssue, r: SealRecord): string {
  const x = t.value.issues
  if (i.kind === 'trailer') return x.trailer(i.found ?? '', r.trailer)
  if (i.kind === 'damaged') return x.damaged
  return x[i.kind](i.seal ?? '')
}

type Tone = 'idle' | 'ok' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'local_shipping' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'verified' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'gpp_bad' },
}
const live = computed<{ text: string; tone: Tone }>(() => ({ text: mode.value === 'seal' ? t.value.startSeal : t.value.startVerify, tone: 'idle' }))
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
function reject(kind: SealRejectKind, text: string): null {
  show(text, 'bad')
  emit('reject', kind)
  return null
}
function commit(next: SealRecord[]): void {
  list.value = next
  emit('update:modelValue', next)
}

/** 加入一個封條號碼（上封或核對中的清單） */
function addSeal(raw: string): string | null {
  if (props.disabled) return null
  const s = sealNormalize(raw)
  if (!s) return reject('noSeal', t.value.noSeal)
  if (pending.value.includes(s)) return reject('sealDuplicate', t.value.sealDuplicate(s))
  if (mode.value === 'seal') {
    const used = sealInUse(list.value, s)
    if (used) return reject('sealUsed', t.value.sealUsed(s, used.id))
  }
  pending.value = [...pending.value, s]
  code.value = ''
  return s
}
function removeSeal(s: string): void {
  if (props.disabled) return
  pending.value = pending.value.filter((x) => x !== s)
}

/** 完成上封，建立出貨紀錄 */
function finishSeal(): SealRecord | null {
  if (props.disabled) return null
  const tr = sealNormalize(trailer.value)
  if (!tr) return reject('noTrailer', t.value.noTrailer)
  if (!pending.value.length) return reject('noSeal', t.value.noSeal)
  const busy = list.value.find((r) => r.status === 'sealed' && sealNormalize(r.trailer) === tr)
  if (busy) return reject('trailerBusy', t.value.trailerBusy(tr, busy.id))
  const at = Date.now()
  const rec: SealRecord = {
    id: nextSealRecordId(list.value, at),
    trailer: tr,
    seals: pending.value.slice(),
    sealedAt: at,
    status: 'sealed',
    ...(destination.value.trim() ? { destination: destination.value.trim() } : {}),
    ...(props.operator ? { sealedBy: props.operator } : {}),
  }
  commit([...list.value, rec])
  emit('seal', rec)
  show(t.value.sealed(rec.trailer, rec.seals.length), 'ok')
  resetForm()
  return rec
}

/** 到貨核對目前選擇的出貨單 */
function verify(): SealRecord | null {
  if (props.disabled) return null
  const rec = shipment.value
  if (!rec) return reject('notFound', t.value.notFound)
  if (rec.status !== 'sealed') return reject('notSealed', t.value.notSealed)
  if (!sealNormalize(trailer.value)) return reject('noTrailer', t.value.noTrailer)
  if (!pending.value.length) return reject('noSeal', t.value.noSeal)
  const issues = sealVerify(rec, { trailer: trailer.value, found: pending.value, intact: !damaged.value })
  const next: SealRecord = {
    ...rec,
    status: issues.length ? 'exception' : 'verified',
    checkedAt: Date.now(),
    found: pending.value.slice(),
    issues,
    ...(props.operator ? { checkedBy: props.operator } : {}),
  }
  commit(list.value.map((r) => (r.id === rec.id ? next : r)))
  if (issues.length) {
    emit('exception', next)
    show(t.value.exception(next.trailer, issues.length), 'bad')
  } else {
    emit('verify', next)
    show(t.value.verified(next.trailer), 'ok')
  }
  shipmentId.value = null
  resetForm()
  return next
}

function select(id: string): void {
  if (props.disabled) return
  if (mode.value !== 'verify') setMode('verify')
  shipmentId.value = id
}
function setTrailer(v: string): void {
  trailer.value = v
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ addSeal, removeSeal, finishSeal, verify, select, setTrailer, setMode })
</script>
