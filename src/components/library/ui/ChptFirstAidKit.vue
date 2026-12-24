<template>
  <div class="flex flex-col gap-3" data-aid-root>
    <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>
      <span class="text-xs text-content-secondary" data-aid-checked>
        {{ kit.location }} · {{ kit.checkedAt ? t.lastChecked(day(kit.checkedAt), kit.checkedBy ?? '') : t.neverChecked }}
      </span>
    </div>

    <div class="flex flex-col gap-2 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-aid-status :data-tone="tone">
      <div class="flex flex-wrap gap-2">
        <span v-for="k in BADGE_KEYS" :key="k" class="rounded-full px-2.5 py-0.5 text-xs font-medium" :class="BADGE[k]" :data-aid-count="k">{{ t.states[k] }} {{ summary[k] }}</span>
      </div>
      <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-aid-message>
        <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ message }}</span>
      </p>
    </div>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.items" data-aid-items>
        <li v-for="row in rows" :key="row.item.id" class="flex flex-col gap-1.5 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-aid-item="row.item.id" :data-state="row.state">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span class="min-w-[6rem] flex-1 break-words font-medium text-content-primary">{{ row.item.name }}</span>
            <span class="rounded-full px-2 py-0.5 text-xs" :class="BADGE[row.state]">{{ t.states[row.state] }}</span>
          </div>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span class="tabular-nums" :class="row.qty < row.item.required ? 'text-danger-on-subtle' : 'text-content-primary'" data-aid-qty>
              {{ t.qty(row.qty, row.item.required, row.item.unit ?? '') }}
              <span v-if="row.delta" class="text-xs text-accent">（{{ row.delta > 0 ? `+${row.delta}` : row.delta }}）</span>
            </span>
            <span v-if="row.expires !== undefined" class="flex-1 text-xs tabular-nums text-content-secondary" data-aid-expiry>
              {{ t.expiry(date(row.expires), row.days as number) }}
              <span v-if="row.renewed" class="text-accent">{{ t.renewedTag }}</span>
            </span>
            <span v-else class="flex-1 text-xs text-content-secondary">{{ t.noExpiry }}</span>
            <span v-if="!disabled" class="flex items-center gap-1">
              <ChptButton size="xs" color="secondary" icon="remove" :aria-label="t.useOne(row.item.name)" :data-aid-minus="row.item.id" @click="adjust(row.item.id, -1)" />
              <ChptButton size="xs" color="secondary" icon="add" :aria-label="t.addOne(row.item.name)" :data-aid-plus="row.item.id" @click="adjust(row.item.id, 1)" />
              <ChptButton v-if="row.item.shelfDays" size="xs" color="secondary" :data-aid-renew="row.item.id" @click="renew(row.item.id)">{{ t.renew }}</ChptButton>
            </span>
          </div>
        </li>
      </ul>

      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.shopping }}</span>
          <ul v-if="shopping.length" class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" data-aid-shopping>
            <li v-for="s in shopping" :key="s.item.id" class="flex items-center justify-between gap-3 border-b border-stroke-light px-3 py-1.5 text-sm last:border-b-0" :data-aid-buy="s.item.id">
              <span class="min-w-0 break-words text-content-primary">{{ s.item.name }}</span>
              <span class="tabular-nums text-content-secondary">{{ s.qty }} {{ s.item.unit ?? '' }}</span>
            </li>
          </ul>
          <p v-else class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2 text-sm text-success-on-subtle" data-aid-shopping-empty>{{ t.nothingToBuy }}</p>
        </div>
        <template v-if="!disabled">
          <ChptButton v-if="shopping.length" size="sm" color="secondary" icon="medical_services" class="self-start" data-aid-fill @click="fillAll()">{{ t.fillAll }}</ChptButton>
          <ChptInput v-model="note" size="sm" full-width :label="t.note" :placeholder="t.notePh" data-aid-note />
          <div class="flex flex-wrap gap-2">
            <ChptButton size="sm" color="primary" icon="fact_check" data-aid-save @click="save()">{{ dirty ? t.saveChanges : t.saveCheck }}</ChptButton>
            <ChptButton v-if="dirty" size="sm" color="secondary" data-aid-reset @click="reset()">{{ t.reset }}</ChptButton>
          </div>
        </template>
      </div>
    </div>

    <div v-if="recentLogs.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-aid-history>
        <li v-for="l in recentLogs" :key="l.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-aid-entry="l.id">
          <span class="min-w-[7rem] flex-1">
            <span class="block text-content-primary">{{ logText(l) }}</span>
            <span class="block text-xs tabular-nums text-content-secondary">{{ day(l.at) }}{{ l.by ? ` · ${l.by}` : '' }}{{ l.note ? ` · ${l.note}` : '' }}</span>
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptFirstAidKit - 急救箱藥品效期
 *
 * 列出急救箱各品項的數量與效期，標示缺少、即將到期、已過期，
 * 產生補充清單；調整數量或換新後儲存，留下檢查與補充紀錄。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  firstAidDaysLeft,
  firstAidState,
  firstAidSummary,
  nextFirstAidLogId,
  type FirstAidItem,
  type FirstAidKit,
  type FirstAidLog,
  type FirstAidRejectKind,
  type FirstAidState,
} from '../shared/firstAidKit'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 急救箱（v-model） */
    modelValue: FirstAidKit
    /** 檢查與補充紀錄（v-model:logs） */
    logs?: FirstAidLog[]
    /** 幾天內到期算「即將到期」 */
    soonDays?: number
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    logs: () => [],
    soonDays: 30,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', kit: FirstAidKit): void
  (e: 'update:logs', logs: FirstAidLog[]): void
  /** 儲存一次檢查（含補充或取用） */
  (e: 'save', log: FirstAidLog, kit: FirstAidKit): void
  /** 儲存後仍有缺少或過期品項 */
  (e: 'alert', shopping: { item: FirstAidItem; qty: number }[]): void
  (e: 'reject', kind: FirstAidRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.firstAidKit)
useKeepFocus()

const kit = shallowRef<FirstAidKit>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (kit.value = v),
)
const logList = shallowRef<FirstAidLog[]>(props.logs)
watch(
  () => props.logs,
  (v) => (logList.value = v),
)

/** 尚未儲存的數量調整與換新 */
const delta = reactive<Record<string, number>>({})
const renewed = reactive<Record<string, number>>({})
const note = ref('')
const now = ref(Date.now())
const dirty = computed(() => Object.values(delta).some((d) => d !== 0) || Object.keys(renewed).length > 0)

/** 套用未儲存調整後的品項 */
const draft = computed<FirstAidItem[]>(() =>
  kit.value.items.map((it) => {
    const qty = it.qty + (delta[it.id] ?? 0)
    const exp = renewed[it.id] ?? it.expires
    return { ...it, qty, ...(exp !== undefined ? { expires: exp } : {}) }
  }),
)
const rows = computed(() =>
  draft.value.map((item) => ({
    item,
    qty: item.qty,
    delta: delta[item.id] ?? 0,
    expires: item.expires,
    days: firstAidDaysLeft(item, now.value),
    renewed: item.id in renewed,
    state: firstAidState(item, now.value, props.soonDays),
  })),
)
const summary = computed(() => firstAidSummary({ ...kit.value, items: draft.value }, now.value, props.soonDays))
const shopping = computed(() => summary.value.shopping)

const BADGE_KEYS = ['expired', 'low', 'soon', 'ok'] as const
const BADGE: Record<FirstAidState, string> = {
  ok: 'bg-success-subtle text-success-on-subtle',
  soon: 'bg-warning-subtle text-warning-on-subtle',
  low: 'bg-danger-subtle text-danger-on-subtle',
  expired: 'bg-danger-subtle text-danger-on-subtle',
}

type Tone = 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'success' | 'warning' | 'danger'; glyph: string }> = {
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'schedule' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'medical_services' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const s = summary.value
  if (s.expired || s.low) return { text: t.value.needRestock(s.expired + s.low), tone: 'bad' }
  if (s.soon) return { text: t.value.soonMsg(s.soon), tone: 'warn' }
  return { text: s.nextExpiry ? t.value.allOkUntil(date(s.nextExpiry)) : t.value.allOk, tone: 'ok' }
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

const pad = (n: number) => String(n).padStart(2, '0')
const date = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
const day = (at: number) => {
  const d = new Date(at)
  return `${date(at)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const nameOf = (id: string) => kit.value.items.find((i) => i.id === id)?.name ?? id
function logText(l: FirstAidLog): string {
  const parts = Object.entries(l.changes)
    .filter(([, n]) => n !== 0)
    .map(([id, n]) => `${nameOf(id)} ${n > 0 ? `+${n}` : n}`)
  for (const id of l.renewed ?? []) parts.push(t.value.renewedLog(nameOf(id)))
  return parts.length ? parts.join(t.value.sep) : t.value.checkedOnly
}

const recentLogs = computed(() =>
  logList.value
    .filter((l) => l.kit === kit.value.id)
    .slice()
    .sort((a, b) => b.at - a.at)
    .slice(0, props.recentCount),
)

function reject(kind: FirstAidRejectKind): false {
  show(t.value[kind], 'bad')
  emit('reject', kind)
  return false
}

/** 調整數量（正數補充、負數取用），儲存前可復原 */
function adjust(id: string, n: number): boolean {
  if (props.disabled) return false
  const it = kit.value.items.find((i) => i.id === id)
  if (!it) return reject('unknownItem')
  const next = (delta[id] ?? 0) + n
  if (it.qty + next < 0) return reject('badQty')
  delta[id] = next
  return true
}

/** 換新：補到應備數量並依保存天數重算效期 */
function renew(id: string): boolean {
  if (props.disabled) return false
  const it = kit.value.items.find((i) => i.id === id)
  if (!it) return reject('unknownItem')
  if (!it.shelfDays) return reject('noShelfLife')
  now.value = Date.now()
  renewed[id] = now.value + it.shelfDays * 86_400_000
  delta[id] = it.required - it.qty
  return true
}

/** 把缺少的補到應備數量，過期且有保存天數的換新 */
function fillAll(): void {
  if (props.disabled) return
  for (const s of shopping.value) {
    const orig = kit.value.items.find((i) => i.id === s.item.id) as FirstAidItem
    if (firstAidState(s.item, now.value, props.soonDays) === 'expired' && orig.shelfDays) renew(orig.id)
    else delta[orig.id] = orig.required - orig.qty
  }
}

function reset(): void {
  for (const k of Object.keys(delta)) delete delta[k]
  for (const k of Object.keys(renewed)) delete renewed[k]
}

/** 儲存本次檢查 */
function save(text?: string): FirstAidLog | null {
  if (props.disabled) return null
  const at = Date.now()
  now.value = at
  const changes: Record<string, number> = {}
  for (const [id, n] of Object.entries(delta)) if (n) changes[id] = n
  const ren = Object.keys(renewed)
  const items = draft.value.map((i) => ({ ...i }))
  const next: FirstAidKit = { ...kit.value, items, checkedAt: at, ...(props.operator ? { checkedBy: props.operator } : {}) }
  const memo = (text ?? note.value).trim()
  const log: FirstAidLog = {
    id: nextFirstAidLogId(logList.value, at),
    kit: kit.value.id,
    at,
    changes,
    ...(ren.length ? { renewed: ren } : {}),
    ...(props.operator ? { by: props.operator } : {}),
    ...(memo ? { note: memo } : {}),
  }
  kit.value = next
  const logs = [...logList.value, log]
  logList.value = logs
  reset()
  note.value = ''
  emit('update:modelValue', next)
  emit('update:logs', logs)
  emit('save', log, next)
  const s = firstAidSummary(next, at, props.soonDays)
  if (s.shopping.length) {
    emit('alert', s.shopping)
    show(t.value.savedNeed(s.shopping.length), 'bad')
  } else show(t.value.saved, 'ok')
  return log
}

let clock: ReturnType<typeof setInterval> | null = setInterval(() => (now.value = Date.now()), 60_000)
onBeforeUnmount(() => {
  if (clock) clearInterval(clock)
  clock = null
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ adjust, renew, fillAll, reset, save, summary })
</script>
