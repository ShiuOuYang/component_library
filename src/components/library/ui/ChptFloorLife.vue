<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-floor-life>
    <div v-if="model.length" class="flex flex-wrap gap-x-4 gap-y-1 text-sm" data-floor-life-summary>
      <span class="text-content-secondary">{{ t.openCount(counts.open) }}</span>
      <span :class="counts.warning ? 'font-medium text-warning' : 'text-content-secondary'">{{ t.warningCount(counts.warning) }}</span>
      <span :class="counts.expired ? 'font-medium text-danger' : 'text-content-secondary'">{{ t.expiredCount(counts.expired) }}</span>
    </div>

    <ul v-if="cards.length" ref="listEl" class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3" :aria-label="t.listLabel(cards.length)">
      <template v-for="{ key, gap, row: card, index } in shown.items" :key="key">
        <li v-if="gap" v-bind="gap"></li>
        <li
          v-else
          class="flex flex-col gap-2 rounded-lg border bg-surface-primary p-3"
          :class="borderClass[card.state.status]"
          :data-floor-life-item="card.item.id"
          :data-status="card.state.status"
          :data-open="card.state.open"
          :data-window-row="shown.long ? index : undefined"
          :aria-setsize="shown.long ? cards.length : undefined"
          :aria-posinset="shown.long ? index + 1 : undefined"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex flex-wrap items-baseline gap-x-2">
                <span class="truncate font-mono text-sm font-semibold text-content-primary">{{ card.item.id }}</span>
                <span v-if="card.item.msl" class="rounded bg-surface-tertiary px-1.5 text-xs text-content-secondary">MSL {{ card.item.msl }}</span>
              </div>
              <div v-if="card.item.label || card.item.location" class="truncate text-xs text-content-secondary">
                {{ [card.item.label, card.item.location].filter(Boolean).join(' \u00b7 ') }}
              </div>
            </div>
            <span
              class="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
              :class="card.state.open ? 'bg-warning/15 text-warning' : 'bg-info/15 text-info'"
              data-floor-life-state
            >
              <ChptIcon :size="14" color="current">{{ card.state.open ? 'lock_open' : 'inventory_2' }}</ChptIcon>
              {{ card.state.open ? t.open : t.stored }}
            </span>
          </div>

          <div class="flex items-baseline gap-2" :class="textClass[card.state.status]">
            <ChptIcon v-if="card.state.status !== 'ok'" :size="18" color="current" class="self-center">{{ card.state.status === 'expired' ? 'error' : 'schedule' }}</ChptIcon>
            <span class="text-xl font-bold tabular-nums" data-floor-life-remaining>{{ remainingText(card.state) }}</span>
          </div>

          <div
            v-if="Number.isFinite(card.item.limitHours)"
            class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary"
            role="progressbar"
            :aria-valuenow="Math.round(Math.min(card.state.ratio, 1) * 100)"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="t.usedLabel(card.item.id)"
          >
            <div class="h-full rounded-full transition-[width]" :class="barClass[card.state.status]" :style="{ width: `${Math.min(card.state.ratio, 1) * 100}%` }" />
          </div>

          <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-xs text-content-secondary">
            <dt>{{ t.exposed }}</dt>
            <dd class="tabular-nums" data-floor-life-exposed>
              {{ dur(card.state.exposedMs) }}<template v-if="Number.isFinite(card.item.limitHours)"> / {{ dur(card.item.limitHours * 3_600_000) }}</template>
            </dd>
            <template v-if="card.state.expiresAt !== null && card.state.status !== 'expired'">
              <dt>{{ t.expiresAt }}</dt>
              <dd class="tabular-nums" data-floor-life-expires>{{ dateText(card.state.expiresAt) }}</dd>
            </template>
          </dl>

          <div v-if="!disabled" class="mt-auto flex flex-wrap gap-2 pt-1">
            <ChptButton
              v-if="card.state.open"
              size="sm"
              icon="inventory_2"
              data-floor-life-store
              @click="act(card.item.id, 'store')"
            >
              {{ t.store }}
            </ChptButton>
            <ChptButton
              v-else
              size="sm"
              :color="card.state.status === 'expired' ? 'secondary' : 'primary'"
              icon="lock_open"
              :disabled="card.state.status === 'expired' && blockExpired"
              data-floor-life-open
              @click="act(card.item.id, 'open')"
            >
              {{ t.openAction }}
            </ChptButton>
            <ChptButton
              v-if="resettable"
              size="sm"
              is-outline
              :color="pendingReset === card.item.id ? 'danger' : 'secondary'"
              icon="local_fire_department"
              data-floor-life-reset
              @click="requestReset(card.item.id)"
            >
              {{ pendingReset === card.item.id ? t.resetConfirm : t.reset }}
            </ChptButton>
            <ChptButton
              v-if="removable"
              size="sm"
              is-outline
              color="secondary"
              icon="delete"
              :aria-label="t.remove(card.item.id)"
              data-floor-life-remove
              @click="remove(card.item.id)"
            />
          </div>
        </li>
      </template>
    </ul>
    <p v-else class="rounded-lg border border-dashed border-stroke-default p-4 text-center text-sm text-content-secondary">{{ t.empty }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import { formatDuration } from '../shared/duration'
import {
  applyFloorLifeAction,
  canFloorLifeAction,
  floorLifeState,
  type FloorLifeAction,
  type FloorLifeItem,
  type FloorLifeState,
  type FloorLifeStatus,
} from '../shared/floorLife'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'
import { useRowWindow } from '../shared/useRowWindow'

/**
 * ChptFloorLife（CHPT 主題） - 暴露時間管理
 *
 * 濕度敏感元件（MSL）料盤、錫膏、膠水開封後只能放一段時間：
 * - 每一盤 / 罐一張卡：開封中或存放中、剩多久、累計暴露 / 上限、照現在放著何時到期
 * - 取出（open）開始累計，收回乾燥櫃（store）暫停，烘烤（reset）歸零；事件記在 `v-model` 的 `events`
 * - 用掉 `warn-ratio`（預設 80%）變黃並送出 `warn`；到期變紅、警示音、assertive 報讀並送出 `expire`
 * - 預設依急迫程度排序（到期 → 快到期 → 開封中剩最少的在前）
 * - `block-expired`：到期的不能再取出，要先烘烤
 */

interface ChptFloorLifeProps {
  /** 料盤 / 罐（v-model） */
  modelValue?: FloorLifeItem[]
  /** 用掉多少比例算快到期 */
  warnRatio?: number
  /** 操作人員（記在事件的 by） */
  operator?: string
  /** 依急迫程度排序；false 照原本順序 */
  sortByUrgency?: boolean
  /** 顯示烘烤（歸零）按鈕，要按兩下確認 */
  resettable?: boolean
  /** 到期的不能取出 */
  blockExpired?: boolean
  /** 顯示移除按鈕 */
  removable?: boolean
  /** 多久更新一次畫面（毫秒） */
  tickMs?: number
  /** 提示音 */
  sound?: boolean
  /** 停用（只顯示） */
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptFloorLifeProps>(), {
  modelValue: () => [],
  warnRatio: 0.8,
  operator: '',
  sortByUrgency: true,
  resettable: true,
  blockExpired: true,
  removable: false,
  tickMs: 15_000,
  sound: true,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', items: FloorLifeItem[]): void
  /** 取出、收回或烘烤 */
  (e: 'action', item: FloorLifeItem, action: FloorLifeAction): void
  /** 用掉 warnRatio（只在畫面開著時跨過門檻才送） */
  (e: 'warn', item: FloorLifeItem): void
  /** 到期（只在畫面開著時跨過門檻才送） */
  (e: 'expire', item: FloorLifeItem): void
  (e: 'remove', item: FloorLifeItem): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<FloorLifeItem[]>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.floorLife)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(() => (now.value = Date.now()), Math.max(1000, props.tickMs))
})

const URGENCY: Record<FloorLifeStatus, number> = { expired: 0, warning: 1, ok: 2 }
const cards = computed(() => {
  const list = model.value.map((item, index) => ({ item, index, state: floorLifeState(item, now.value, props.warnRatio) }))
  if (!props.sortByUrgency) return list
  return list.sort(
    (a, b) =>
      URGENCY[a.state.status] - URGENCY[b.state.status] ||
      Number(b.state.open) - Number(a.state.open) ||
      a.state.remainingMs - b.state.remainingMs ||
      a.index - b.index,
  )
})
const listEl = useTemplateRef<HTMLElement>('listEl')
const shown = useRowWindow({ rows: () => cards.value, keyOf: (card) => card.item.id, box: () => listEl.value, estimate: () => 200 })
const counts = computed(() => {
  const c = { open: 0, warning: 0, expired: 0 }
  for (const card of cards.value) {
    if (card.state.open) c.open++
    if (card.state.status === 'warning') c.warning++
    if (card.state.status === 'expired') c.expired++
  }
  return c
})

// 跨過門檻才通知；掛上時已經是黃 / 紅的不補送
const lastStatus = new Map<string, FloorLifeStatus>()
watch(
  cards,
  (list) => {
    for (const { item, state } of list) {
      const prev = lastStatus.get(item.id)
      lastStatus.set(item.id, state.status)
      if (prev === undefined || prev === state.status) continue
      if (state.status === 'expired') {
        beep.play('ng')
        speak(t.value.expiredAnnounce(item.id), { politeness: 'assertive' })
        emit('expire', item)
      } else if (state.status === 'warning' && prev === 'ok') {
        beep.play('warn')
        speak(t.value.warnAnnounce(item.id, dur(state.remainingMs)))
        emit('warn', item)
      }
    }
  },
  { immediate: true },
)

const borderClass: Record<FloorLifeStatus, string> = { ok: 'border-stroke-light', warning: 'border-warning', expired: 'border-danger border-2' }
const textClass: Record<FloorLifeStatus, string> = { ok: 'text-content-primary', warning: 'text-warning', expired: 'text-danger' }
const barClass: Record<FloorLifeStatus, string> = { ok: 'bg-success', warning: 'bg-warning', expired: 'bg-danger' }

const dur = (ms: number): string => formatDuration(Math.abs(ms) / 1000, { largestUnit: 'd', smallestUnit: 'min' })
const dtf = computed(() => new Intl.DateTimeFormat(undefined, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }))
const dateText = (at: number): string => dtf.value.format(at)

function remainingText(state: FloorLifeState): string {
  if (!Number.isFinite(state.remainingMs)) return t.value.unlimited
  if (state.status === 'expired') return state.remainingMs < 0 ? t.value.overBy(dur(state.remainingMs)) : t.value.expired
  return t.value.left(dur(state.remainingMs))
}

/** 取出、收回或烘烤；不能做時回傳 false */
function act(id: string, action: FloorLifeAction): boolean {
  if (props.disabled) return false
  const index = model.value.findIndex((i) => i.id === id)
  if (index < 0) return false
  const item = model.value[index]
  const at = Date.now()
  if (!canFloorLifeAction(item, action, at)) return false
  if (action === 'open' && props.blockExpired && floorLifeState(item, at, props.warnRatio).status === 'expired') {
    beep.play('ng')
    speak(t.value.blocked(id), { politeness: 'assertive' })
    return false
  }
  const next = applyFloorLifeAction(item, action, at, props.operator || undefined)
  const list = model.value.slice()
  list[index] = next
  if (action === 'reset') lastStatus.delete(id)
  now.value = at
  model.value = list
  emit('action', next, action)
  beep.play(action === 'reset' ? 'done' : 'tap')
  speak(t.value.actionAnnounce[action](id))
  return true
}

const pendingReset = ref<string | null>(null)
let resetTimer: ReturnType<typeof setTimeout> | null = null
function requestReset(id: string): void {
  if (pendingReset.value === id) {
    pendingReset.value = null
    if (resetTimer) clearTimeout(resetTimer)
    act(id, 'reset')
    return
  }
  pendingReset.value = id
  if (resetTimer) clearTimeout(resetTimer)
  resetTimer = setTimeout(() => (pendingReset.value = null), 3000)
}

function remove(id: string): void {
  if (props.disabled) return
  const item = model.value.find((i) => i.id === id)
  if (!item) return
  lastStatus.delete(id)
  model.value = model.value.filter((i) => i.id !== id)
  emit('remove', item)
  speak(t.value.removed(id))
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  if (resetTimer) clearTimeout(resetTimer)
})

defineExpose({ act, remove, refresh: () => (now.value = Date.now()) })
</script>
