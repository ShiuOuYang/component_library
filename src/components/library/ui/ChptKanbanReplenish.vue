<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-kanban-replenish :data-mode="mode">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-stroke-light bg-surface-primary px-4 py-3" data-replenish-summary>
      <span class="flex items-center gap-2 font-semibold text-content-primary">
        <ChptIcon :size="24" color="accent">{{ mode === 'deliver' ? 'local_shipping' : 'inventory' }}</ChptIcon>
        {{ title || (mode === 'deliver' ? t.titleDeliver : t.titleRequest) }}
      </span>
      <span class="text-sm text-content-secondary" data-replenish-open>{{ t.openCount(summary.open) }}</span>
      <span v-if="summary.late" class="rounded-full bg-danger px-2 py-0.5 text-xs font-medium text-content-on-solid" data-replenish-late>{{ t.lateCount(summary.late) }}</span>
      <span v-if="summary.avgLeadMs !== null" class="ml-auto text-xs text-content-tertiary" data-replenish-avg>{{ t.avgLead(minutes(summary.avgLeadMs)) }}</span>
    </div>

    <div class="flex items-start gap-2 rounded-lg border-2 p-4 text-content-primary" :class="flashClass" role="status" data-replenish-panel>
      <ChptIcon :size="28" :color="flash?.tone === 'danger' ? 'danger' : flash?.tone === 'warning' ? 'warning' : flash?.tone === 'success' ? 'success' : 'current'" class="shrink-0">
        {{ flash?.tone === 'danger' ? 'error' : flash?.tone === 'warning' ? 'schedule' : flash?.tone === 'success' ? 'check_circle' : 'qr_code_scanner' }}
      </ChptIcon>
      <div class="min-w-0 flex-1">
        <div class="text-lg font-medium" :class="flash ? 'text-content-primary' : 'text-content-secondary'" data-replenish-message>{{ flash?.text ?? (mode === 'deliver' ? t.idleDeliver : t.idleRequest) }}</div>
        <div v-if="flash?.card" class="text-sm text-content-secondary" data-replenish-card>{{ cardLine(flash.card) }}</div>
      </div>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-replenish-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.listTitle" data-replenish-list>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.listTitle }}</h4>
      <ul v-if="open.length" class="divide-y divide-stroke-light text-sm">
        <li
          v-for="r in open"
          :key="r.id"
          class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
          :class="stateOf(r) === 'late' ? 'bg-danger-subtle' : ''"
          :data-replenish-row="r.cardId"
          :data-state="stateOf(r)"
        >
          <div class="mr-auto min-w-0">
            <div class="break-words font-medium text-content-primary">{{ cardOf(r)?.name ?? cardOf(r)?.part ?? r.cardId }}</div>
            <div class="break-words text-xs text-content-tertiary">{{ cardOf(r) ? cardLine(cardOf(r)!) : r.cardId }}</div>
          </div>
          <span class="whitespace-nowrap font-mono tabular-nums" :class="stateOf(r) === 'late' ? 'font-bold text-danger' : 'text-content-secondary'" data-replenish-elapsed>
            {{ t.elapsed(minutes(now - r.at)) }}
          </span>
          <template v-if="!disabled">
            <ChptButton v-if="mode === 'deliver' || allowDeliver" size="xs" is-outline color="success" icon="done" :data-replenish-deliver="r.cardId" @click="deliver(r.id)">{{ t.deliver }}</ChptButton>
            <ChptButton size="xs" is-outline color="secondary" icon="close" :aria-label="t.cancelRequest(r.cardId)" :data-replenish-cancel="r.cardId" @click="cancel(r.id)" />
          </template>
        </li>
      </ul>
      <p v-else class="px-3 py-2 text-sm text-content-tertiary">{{ t.listEmpty }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptKanbanReplenish - 看板補料
 *
 * mode="request"（線邊）：料箱空了掃看板卡 → 發出補料需求；同一張卡已在等待中就不重複叫料。
 * mode="deliver"（倉庫 / 物料員）：送到時掃同一張卡 → 結案。
 * 清單列出等待中的需求與已等多久，超過 lead-time 標示逾期並送出 late。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  findCard,
  openRequest,
  openRequests,
  replenishState,
  summarizeReplenish,
  type KanbanCard,
  type ReplenishRequest,
  type ReplenishState,
} from '../shared/kanbanReplenish'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 補料需求（v-model） */
    modelValue: ReplenishRequest[]
    /** 看板卡 */
    cards: KanbanCard[]
    /** request 線邊叫料、deliver 送料結案 */
    mode?: 'request' | 'deliver'
    /** 補料時限（毫秒），超過算逾期 */
    leadTime?: number
    /** request 模式也可以在清單按「送達」 */
    allowDeliver?: boolean
    /** 標題 */
    title?: string
    /** 目前操作人（記在紀錄裡） */
    operator?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    mode: 'request',
    leadTime: 30 * 60_000,
    allowDeliver: false,
    title: '',
    operator: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', requests: ReplenishRequest[]): void
  /** 發出補料需求 */
  (e: 'request', request: ReplenishRequest, card: KanbanCard): void
  /** 這張卡已在等待中（沒有重複叫料） */
  (e: 'duplicate', request: ReplenishRequest, card: KanbanCard): void
  /** 送達結案 */
  (e: 'deliver', request: ReplenishRequest, card: KanbanCard | null): void
  /** 取消需求 */
  (e: 'cancel', request: ReplenishRequest): void
  /** 查無此看板卡，或送料時這張卡沒有需求 */
  (e: 'unknown', code: string): void
  /** 需求逾期 */
  (e: 'late', request: ReplenishRequest, card: KanbanCard | null): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.kanbanReplenish)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<ReplenishRequest[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const now = ref(Date.now())
const ticker = setInterval(() => (now.value = Date.now()), 15_000)
onBeforeUnmount(() => {
  clearInterval(ticker)
  if (flashTimer) clearTimeout(flashTimer)
})

const open = computed(() => openRequests(list.value))
const summary = computed(() => summarizeReplenish(list.value, now.value, props.leadTime))
function stateOf(r: ReplenishRequest): ReplenishState {
  return replenishState(r, now.value, props.leadTime)
}
function cardOf(r: ReplenishRequest): KanbanCard | null {
  return findCard(props.cards, r.cardId)
}
function cardLine(c: KanbanCard): string {
  return [c.part, c.qty !== undefined ? t.value.perBin(c.qty) : '', c.location ?? ''].filter(Boolean).join(' · ')
}
function minutes(ms: number): number {
  return Math.max(0, Math.floor(ms / 60_000))
}

// 逾期：從等待變成逾期時送出一次
const lateSeen = new Set<string>()
watch(
  [open, now],
  () => {
    for (const r of open.value) {
      if (stateOf(r) === 'late' && !lateSeen.has(r.id)) {
        lateSeen.add(r.id)
        emit('late', r, cardOf(r))
      }
    }
  },
  { immediate: true },
)

type Tone = 'info' | 'success' | 'warning' | 'danger'
const flash = shallowRef<{ text: string; tone: Tone; card: KanbanCard | null } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: Tone, card: KanbanCard | null): void {
  flash.value = { text, tone, card }
  speak(text, tone === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 6000)
}
const flashClass = computed(() => {
  const tone = flash.value?.tone
  if (tone === 'danger') return 'border-danger bg-danger-subtle'
  if (tone === 'warning') return 'border-warning-subtle-border bg-warning-subtle'
  if (tone === 'success') return 'border-success bg-success-subtle'
  return 'border-dashed border-stroke-default bg-surface-primary'
})

function commit(next: ReplenishRequest[]): void {
  list.value = next
  emit('update:modelValue', next)
}
let seq = 0
function newId(cardId: string, at: number): string {
  seq += 1
  return `${cardId}-${at}-${seq}`
}

/** 掃看板卡：request 模式叫料、deliver 模式結案 */
function scan(raw: string): ReplenishRequest | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  const card = findCard(props.cards, code)
  if (!card) {
    beep.play('ng')
    show(t.value.unknownCard(code), 'danger', null)
    emit('unknown', code)
    return null
  }
  const existing = openRequest(list.value, card.id)
  if (props.mode === 'deliver') {
    if (!existing) {
      beep.play('ng')
      show(t.value.noRequest(card.name ?? card.part), 'danger', card)
      emit('unknown', code)
      return null
    }
    return deliver(existing.id)
  }
  if (existing) {
    beep.play('warn')
    const waited = minutes(Date.now() - existing.at)
    show(waited ? t.value.duplicate(card.name ?? card.part, waited) : t.value.duplicateNow(card.name ?? card.part), 'warning', card)
    emit('duplicate', existing, card)
    return existing
  }
  const at = Date.now()
  const req: ReplenishRequest = { id: newId(card.id, at), cardId: card.id, at, status: 'open', ...(props.operator ? { by: props.operator } : {}) }
  commit([...list.value, req])
  now.value = at
  beep.play('ok')
  show(t.value.requested(card.name ?? card.part), 'success', card)
  emit('request', req, card)
  return req
}

function update(id: string, patch: Partial<ReplenishRequest>): ReplenishRequest | null {
  const i = list.value.findIndex((r) => r.id === id && r.status === 'open')
  if (i < 0) return null
  const next = [...list.value]
  const updated = { ...next[i], ...patch }
  next[i] = updated
  commit(next)
  return updated
}

/** 送達結案 */
function deliver(id: string): ReplenishRequest | null {
  if (props.disabled) return null
  const at = Date.now()
  const req = update(id, { status: 'delivered', deliveredAt: at, ...(props.operator ? { deliveredBy: props.operator } : {}) })
  if (!req) return null
  now.value = at
  const card = cardOf(req)
  beep.play('ok')
  show(t.value.delivered(card?.name ?? card?.part ?? req.cardId, minutes(at - req.at)), 'success', card)
  emit('deliver', req, card)
  return req
}

/** 取消需求（叫錯料） */
function cancel(id: string): ReplenishRequest | null {
  if (props.disabled) return null
  const req = update(id, { status: 'cancelled' })
  if (!req) return null
  beep.play('tap')
  emit('cancel', req)
  return req
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

defineExpose({ scan, deliver, cancel, open, summary })
</script>
