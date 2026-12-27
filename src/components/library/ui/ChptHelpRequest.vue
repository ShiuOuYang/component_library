<template>
  <section class="chpt-help-request flex min-w-0 flex-col gap-3" :aria-label="regionLabel" data-chpt-help-request>
    <header v-if="props.title || props.station" class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 class="font-semibold text-content-primary" :class="props.size === 'lg' ? 'text-lg' : 'text-base'">{{ props.title || t.region }}</h3>
      <span v-if="props.station" class="text-sm text-content-secondary" data-help-station>{{ props.station }}</span>
    </header>

    <ul v-tap-guard.text class="grid gap-3" :style="{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${props.tileWidth}px), 1fr))` }" data-help-grid>
      <li v-for="cat in props.categories" :key="cat.value" class="min-w-0">
        <!-- 沒有呼叫：整塊是按鈕 -->
        <button
          v-if="!activeBy.get(cat.value)"
          type="button"
          class="relative flex h-full w-full min-w-0 items-center gap-3 rounded-xl border-2 px-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50"
          :class="[
            props.size === 'lg' ? 'min-h-24 py-4' : 'min-h-20 py-3',
            armed === cat.value ? 'border-warning bg-warning-subtle text-warning-on-subtle' : 'border-stroke-default bg-surface-primary text-content-primary hover:bg-surface-secondary',
          ]"
          v-disabled="props.disabled || cat.disabled"
          :aria-describedby="armed === cat.value ? `${uid}-confirm` : undefined"
          :data-help-category="cat.value"
          data-help-tile
          @click="press(cat)"
        >
          <span class="inline-flex shrink-0 items-center justify-center rounded-full" :class="[TONE[cat.tone ?? 'accent'], props.size === 'lg' ? 'size-14' : 'size-12']" aria-hidden="true">
            <ChptIcon :size="props.size === 'lg' ? 30 : 26" :fill="1" color="current">{{ cat.icon || 'support_agent' }}</ChptIcon>
          </span>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="break-words font-semibold leading-snug" :class="props.size === 'lg' ? 'text-xl' : 'text-lg'">{{ cat.label }}</span>
            <span v-if="armed === cat.value" :id="`${uid}-confirm`" class="text-sm font-medium" data-help-confirm>{{ t.confirm }}</span>
            <span v-else-if="cat.description" class="break-words text-sm text-content-secondary">{{ cat.description }}</span>
          </span>
        </button>

        <!-- 呼叫中：狀態與操作 -->
        <div
          v-else
          class="flex h-full min-w-0 flex-col gap-2 rounded-xl border-2 px-4 py-3"
          :class="[STATE[stateOf(activeBy.get(cat.value)!)].tile, props.size === 'lg' ? 'min-h-24' : 'min-h-20']"
          role="group"
          :aria-label="cat.label"
          :data-help-category="cat.value"
          :data-help-status="activeBy.get(cat.value)!.status"
          :data-help-level="levelOf(activeBy.get(cat.value)!)"
          data-help-call
        >
          <div class="flex min-w-0 items-start gap-3">
            <span class="relative mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-primary" aria-hidden="true">
              <ChptIcon :size="22" :fill="1" color="current">{{ cat.icon || 'support_agent' }}</ChptIcon>
              <span
                v-if="activeBy.get(cat.value)!.status === 'waiting'"
                class="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-surface-primary motion-safe:animate-pulse"
                :class="levelOf(activeBy.get(cat.value)!) > 0 ? 'bg-danger-solid' : 'bg-warning-solid'"
              ></span>
            </span>
            <div class="min-w-0 flex-1">
              <p class="break-words font-semibold leading-snug" :class="props.size === 'lg' ? 'text-lg' : 'text-base'">{{ cat.label }}</p>
              <p class="text-sm font-medium" data-help-state>
                {{ statusText(activeBy.get(cat.value)!) }}
              </p>
            </div>
            <span class="shrink-0 font-mono text-lg font-semibold tabular-nums" :aria-label="t.elapsed(clock(activeBy.get(cat.value)!))" data-help-elapsed>
              {{ clock(activeBy.get(cat.value)!) }}
            </span>
          </div>
          <p v-if="levelOf(activeBy.get(cat.value)!) > 0 && activeBy.get(cat.value)!.status === 'waiting'" class="flex items-center gap-1 text-xs font-medium" data-help-escalated>
            <ChptIcon :size="16" color="current" aria-hidden="true">priority_high</ChptIcon>{{ t.escalated(levelOf(activeBy.get(cat.value)!)) }}
          </p>
          <div class="mt-auto flex flex-wrap justify-end gap-2">
            <ChptButton
              v-if="props.allowCancel && activeBy.get(cat.value)!.status === 'waiting'"
              size="sm"
              color="primary"
              is-outline
              :disabled="props.disabled"
              data-help-cancel
              @click="cancel(activeBy.get(cat.value)!)"
            >
              {{ t.cancel }}
            </ChptButton>
            <ChptButton
              v-if="props.allowResolve"
              size="sm"
              color="success"
              icon="check"
              :disabled="props.disabled"
              data-help-resolve
              @click="resolve(activeBy.get(cat.value)!)"
            >
              {{ t.resolve }}
            </ChptButton>
          </div>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { vTapGuard } from '../shared/tapGuard'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptHelpRequest（CHPT 主題） - 呼叫支援（工站端）
 *
 * 作業員遇到問題按一下：維修、品質、物料、班長。每一類一塊大按鈕，按下後變成呼叫卡：
 * - 等待中顯示已等多久，超過 `escalate-after`（分鐘，可多級）變紅並送出 `escalate`
 * - 後端（或主管端）回應後把呼叫的 status 改成 'acknowledged'、帶上 responder：卡片顯示誰正在前往
 * - 作業員可以取消（還沒人回應時）或按「已處理完成」結束
 * - `v-model` 是進行中的呼叫清單（可由後端推送更新），結束 / 取消的呼叫會從清單移除並送出事件
 * - `confirm`：要按兩下才送出，避免誤觸
 */

export type HelpTone = 'danger' | 'warning' | 'info' | 'accent' | 'success'

export interface HelpCategory {
  value: string
  label: string
  /** Material Symbols 圖示名稱 */
  icon?: string
  tone?: HelpTone
  /** 按鈕上的說明 */
  description?: string
  disabled?: boolean
}

export type HelpCallStatus = 'waiting' | 'acknowledged'

export interface HelpCall {
  id: string
  category: string
  status: HelpCallStatus
  /** 呼叫時間（epoch 毫秒） */
  createdAt: number
  /** 回應時間 */
  acknowledgedAt?: number | null
  /** 回應的人 */
  responder?: string
  /** 工站 */
  station?: string
}

export interface HelpCallResult extends HelpCall {
  /** 結束時間 */
  closedAt: number
  /** 從呼叫到回應（毫秒）；沒有回應時 null */
  responseMs: number | null
  /** 從呼叫到結束（毫秒） */
  totalMs: number
}

interface ChptHelpRequestProps {
  /** 可以呼叫的類別 */
  categories: HelpCategory[]
  /** 進行中的呼叫 */
  modelValue?: HelpCall[]
  /** 標題；不給用「呼叫支援」 */
  title?: string
  /** 工站（顯示在標題旁，並帶進呼叫） */
  station?: string
  /** 等待多久升級（分鐘），每個數字一級 */
  escalateAfter?: number[]
  /** 要按兩下才送出 */
  confirm?: boolean
  /** 還沒回應時可以取消 */
  allowCancel?: boolean
  /** 顯示「已處理完成」 */
  allowResolve?: boolean
  /** 呼叫與升級時發出聲音 */
  sound?: boolean
  size?: 'md' | 'lg'
  /** 按鈕最小寬度（px） */
  tileWidth?: number
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptHelpRequestProps>(), {
  modelValue: () => [],
  title: '',
  station: '',
  escalateAfter: () => [5, 10],
  confirm: false,
  allowCancel: true,
  allowResolve: true,
  sound: true,
  size: 'md',
  tileWidth: 220,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', calls: HelpCall[]): void
  /** 送出呼叫 */
  (e: 'call', call: HelpCall): void
  /** 取消呼叫 */
  (e: 'cancel', call: HelpCallResult): void
  /** 處理完成 */
  (e: 'resolve', call: HelpCallResult): void
  /** 等待超過門檻（level 從 1 開始） */
  (e: 'escalate', call: HelpCall, level: number): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<HelpCall[]>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.helpRequest)
useKeepFocus()
const uid = useId()
const beep = useBeep({ muted: () => !props.sound })

const TONE: Record<HelpTone, string> = {
  danger: 'bg-danger-subtle text-danger-on-subtle',
  warning: 'bg-warning-subtle text-warning-on-subtle',
  info: 'bg-info-subtle text-info-on-subtle',
  accent: 'bg-accent-subtle text-accent-on-subtle',
  success: 'bg-success-subtle text-success-on-subtle',
}
type TileState = 'waiting' | 'escalated' | 'acknowledged'
const STATE: Record<TileState, { tile: string }> = {
  waiting: { tile: 'border-warning-subtle-border bg-warning-subtle text-warning-on-subtle' },
  escalated: { tile: 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle' },
  acknowledged: { tile: 'border-info-subtle-border bg-info-subtle text-info-on-subtle' },
}

const now = ref(Date.now())
let ticker: ReturnType<typeof setInterval> | null = null

const labelOf = (category: string): string => props.categories.find((c) => c.value === category)?.label ?? category
const activeBy = computed(() => {
  const map = new Map<string, HelpCall>()
  for (const c of model.value) if (!map.has(c.category)) map.set(c.category, c)
  return map
})

const thresholds = computed(() => [...props.escalateAfter].filter((m) => m > 0).sort((a, b) => a - b))
function levelOf(call: HelpCall): number {
  if (call.status !== 'waiting') return 0
  const minutes = (now.value - call.createdAt) / 60_000
  return thresholds.value.filter((m) => minutes >= m).length
}
const stateOf = (call: HelpCall): TileState => (call.status === 'acknowledged' ? 'acknowledged' : levelOf(call) > 0 ? 'escalated' : 'waiting')

const pad = (n: number) => String(n).padStart(2, '0')
function clock(call: HelpCall): string {
  const sec = Math.max(0, Math.floor((now.value - call.createdAt) / 1000))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}
function statusText(call: HelpCall): string {
  if (call.status === 'acknowledged') return call.responder ? t.value.responder(call.responder) : t.value.acknowledged
  return t.value.waiting
}

const regionLabel = computed(() => [props.title || t.value.region, props.station].filter(Boolean).join(' '))

// ---- 送出（confirm 時要按兩下）
const armed = ref<string | null>(null)
let armTimer: ReturnType<typeof setTimeout> | null = null
function disarm(): void {
  armed.value = null
  if (armTimer) {
    clearTimeout(armTimer)
    armTimer = null
  }
}

function press(cat: HelpCategory): void {
  if (props.disabled || cat.disabled) return
  if (props.confirm && armed.value !== cat.value) {
    disarm()
    armed.value = cat.value
    armTimer = setTimeout(disarm, 4000)
    beep.play('tap')
    return
  }
  disarm()
  call(cat.value)
}

let seq = 0
/** 送出呼叫（同一類已在呼叫中時回傳那一筆） */
function call(category: string): HelpCall | null {
  const existing = activeBy.value.get(category)
  if (existing) return existing
  if (!props.categories.some((c) => c.value === category)) return null
  const created: HelpCall = {
    id: `help-${Date.now().toString(36)}-${(++seq).toString(36)}`,
    category,
    status: 'waiting',
    createdAt: Date.now(),
    acknowledgedAt: null,
    ...(props.station ? { station: props.station } : {}),
  }
  now.value = created.createdAt
  levels.set(created.id, 0)
  model.value = [...model.value, created]
  emit('call', created)
  beep.play('warn')
  speak(t.value.called(labelOf(category)))
  return created
}

function close(call: HelpCall): HelpCallResult {
  const closedAt = Date.now()
  levels.delete(call.id)
  model.value = model.value.filter((c) => c.id !== call.id)
  return {
    ...call,
    closedAt,
    responseMs: call.acknowledgedAt ? call.acknowledgedAt - call.createdAt : null,
    totalMs: closedAt - call.createdAt,
  }
}

function cancel(call: HelpCall): void {
  emit('cancel', close(call))
  speak(t.value.cancelled(labelOf(call.category)))
}

function resolve(call: HelpCall): void {
  emit('resolve', close(call))
  speak(t.value.resolved(labelOf(call.category)))
}

/** 標記回應（給沒有後端的單機情境或示範；有後端時直接更新 v-model 即可） */
function acknowledge(id: string, responder?: string): void {
  const list = model.value.map((c) =>
    c.id === id && c.status === 'waiting' ? { ...c, status: 'acknowledged' as const, acknowledgedAt: Date.now(), ...(responder ? { responder } : {}) } : c,
  )
  model.value = list
}

// ---- 回應通知：清單中某筆從 waiting 變成 acknowledged
watch(
  () => model.value.map((c) => `${c.id}:${c.status}`).join('|'),
  (_next, prevKey) => {
    const prev = new Map((prevKey ?? '').split('|').filter(Boolean).map((p) => p.split(':') as [string, string]))
    for (const c of model.value) {
      if (c.status === 'acknowledged' && prev.get(c.id) === 'waiting') {
        beep.play('ok')
        speak(t.value.ackAnnounce(labelOf(c.category), c.responder ?? ''))
      }
    }
  },
)

// ---- 升級：每一級只送一次；掛上元件時已經超過的不補送
const levels = new Map<string, number>()
function checkEscalation(silent = false): void {
  for (const c of model.value) {
    const level = levelOf(c)
    const before = levels.get(c.id)
    levels.set(c.id, level)
    if (silent || before === undefined || level <= before) continue
    emit('escalate', c, level)
    beep.play('ng')
    speak(t.value.escalateAnnounce(labelOf(c.category), thresholds.value[level - 1]), { politeness: 'assertive' })
  }
  for (const id of [...levels.keys()]) if (!model.value.some((c) => c.id === id)) levels.delete(id)
}

watch(
  () => model.value.map((c) => c.id).join('|'),
  () => {
    // 新加入的呼叫（後端推來的）先記下目前等級，不補送
    for (const c of model.value) if (!levels.has(c.id)) levels.set(c.id, levelOf(c))
  },
)

onMounted(() => {
  now.value = Date.now()
  checkEscalation(true)
  ticker = setInterval(() => {
    if (!model.value.length) return
    now.value = Date.now()
    checkEscalation()
  }, 1000)
})

onBeforeUnmount(() => {
  if (ticker) clearInterval(ticker)
  disarm()
})

defineExpose({ call, acknowledge })
</script>
