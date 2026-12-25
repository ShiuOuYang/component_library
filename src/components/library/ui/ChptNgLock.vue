<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-ng-lock :data-locked="state.locked ? 'true' : 'false'">
    <div
      class="flex items-center gap-3 rounded-lg border-2 px-3 py-2.5"
      :class="bannerClass"
      role="status"
      data-ng-status
    >
      <ChptIcon :size="28" :color="state.locked ? 'danger' : near ? 'warning' : 'success'">{{ state.locked ? 'lock' : near ? 'warning' : 'verified' }}</ChptIcon>
      <div class="min-w-0 flex-1">
        <div class="text-lg font-bold" :class="state.locked ? 'text-danger' : near ? 'text-warning' : 'text-content-primary'" data-ng-headline>{{ headline }}</div>
        <div v-if="label" class="truncate text-xs text-content-secondary">{{ label }}</div>
      </div>
    </div>

    <dl class="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3" data-ng-stats>
      <div v-if="consecutive > 0" class="rounded-md bg-surface-secondary px-3 py-2" data-ng-stat="streak">
        <dt class="text-xs text-content-tertiary">{{ t.streak }}</dt>
        <dd class="font-mono text-xl font-bold tabular-nums" :class="state.streak >= consecutive ? 'text-danger' : state.streak ? 'text-warning' : 'text-content-primary'">{{ state.streak }} / {{ consecutive }}</dd>
      </div>
      <div v-if="useRate" class="rounded-md bg-surface-secondary px-3 py-2" data-ng-stat="window">
        <dt class="text-xs text-content-tertiary">{{ t.windowLabel(window) }}</dt>
        <dd class="font-mono text-xl font-bold tabular-nums" :class="state.windowNg >= maxNg ? 'text-danger' : state.windowNg ? 'text-warning' : 'text-content-primary'">{{ state.windowNg }} / {{ maxNg }}</dd>
      </div>
      <div class="rounded-md bg-surface-secondary px-3 py-2" data-ng-stat="run">
        <dt class="text-xs text-content-tertiary">{{ t.run }}</dt>
        <!-- 窄畫面：良率固定在第二行（還沒有紀錄時先留著），下面的按鈕不移位 -->
        <dd class="min-h-12 font-mono text-xl font-bold tabular-nums text-content-primary sm:min-h-0">{{ okCount }} / {{ list.length }}<span v-if="yieldText" class="block text-sm font-medium text-content-secondary sm:ml-1 sm:inline">{{ yieldText }}</span></dd>
      </div>
    </dl>

    <!-- 整天都在按下面兩顆按鈕，按鈕不能移位：沒有紀錄時也留一行；窄畫面放不下時方塊變窄，不換行 -->
    <ol v-if="recentCount > 0" class="flex min-h-4 gap-1" :class="{ 'flex-wrap': recentCount > 30 }" :aria-label="t.recent" data-ng-recent>
      <li
        v-for="(r, i) in recent"
        :key="i"
        class="h-4 w-4 rounded-sm sr-only-parent"
        :class="r.ok ? 'bg-success' : 'bg-danger'"
        :title="recordTitle(r)"
        :data-ng-dot="r.ok ? 'ok' : 'ng'"
      ><span class="sr-only">{{ recordTitle(r) }}</span></li>
    </ol>

    <div v-if="state.locked" class="flex flex-col gap-3 rounded-lg border-2 border-danger bg-danger-subtle p-4" role="alert" data-ng-locked>
      <div class="flex items-start gap-2">
        <ChptIcon :size="24" color="danger">front_hand</ChptIcon>
        <div class="min-w-0 flex-1 text-danger-on-subtle">
          <div class="font-bold">{{ lockedText }}</div>
          <div class="text-sm">{{ t.lockedHint }}</div>
          <ul v-if="lockNgs.length" class="mt-2 space-y-0.5 text-sm" data-ng-lock-list>
            <li v-for="(r, i) in lockNgs" :key="i" class="truncate font-mono">{{ recordTitle(r) }}</li>
          </ul>
        </div>
      </div>
      <ChptButton color="danger" icon="lock_open" :disabled="disabled" data-ng-unlock @click="requestUnlock">{{ t.unlock }}</ChptButton>
    </div>

    <div v-else-if="showButtons" class="grid grid-cols-2 gap-3" data-ng-buttons>
      <ChptButton size="lg" color="success" icon="check" :disabled="disabled" data-ng-ok @click="ok()">{{ t.ok }}</ChptButton>
      <ChptButton size="lg" color="danger" icon="close" :disabled="disabled" data-ng-ng @click="ng()">{{ t.ng }}</ChptButton>
    </div>

    <ChptAuthorize
      v-if="verify"
      v-model="authorizing"
      :verify="verify"
      :action="lockedText"
      :title="t.unlockTitle"
      :reasons="reasons"
      :requester="requester"
      :sound="sound"
      @authorized="onAuthorized"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * ChptNgLock - 連續不良鎖機
 *
 * 站別每判定一件就記一筆；連續 N 件不良、或最近 W 件裡不良達 M 件就鎖機，
 * 不能再記錄，要主管刷卡、選原因後才解鎖。鎖機狀態由 v-model 的紀錄算出來，重新整理不會跳過。
 */
import { computed, ref, shallowRef, watch } from 'vue'
import ChptAuthorize, { type AuthorizeContext, type AuthorizeReason, type AuthorizeResult } from './ChptAuthorize.vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import type { Operator } from '../shared/useOperator'
import { evaluateNgLock, runYield, type NgLockState, type NgRecord } from '../shared/ngLock'
import { useKeepFocus } from '../shared/useKeepFocus'

export interface NgUnlockInfo {
  /** 解鎖前的狀態 */
  state: NgLockState
  /** 這一輪（上次解鎖到鎖機）的紀錄 */
  records: NgRecord[]
  /** 主管授權結果；用 unlock() 直接解鎖時為 null */
  authorization: AuthorizeResult | null
}

const props = withDefaults(
  defineProps<{
    /** 上次解鎖之後的判定紀錄（解鎖時清空） */
    modelValue: NgRecord[]
    /** 連續幾件不良鎖機；0 不用這條 */
    consecutive?: number
    /** 看最近幾件；0 不用這條 */
    window?: number
    /** 最近 window 件裡不良達幾件鎖機 */
    maxNg?: number
    /** 站別或機台名稱 */
    label?: string
    /** 主管驗證；給了就用內建的授權視窗解鎖，沒給時送出 request-unlock 由外部處理 */
    verify?: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>
    /** 解鎖原因選項 */
    reasons?: Array<string | AuthorizeReason>
    /** 目前作業員工號：不能自己解鎖 */
    requester?: string
    /** 顯示 OK / NG 按鈕（判定來自設備時可以關掉，改用 ok() / ng()） */
    showButtons?: boolean
    /** 顯示最近幾件 */
    recentCount?: number
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    consecutive: 3,
    window: 0,
    maxNg: 0,
    label: '',
    verify: undefined,
    reasons: () => [],
    requester: '',
    showButtons: true,
    recentCount: 20,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: NgRecord[]): void
  /** 記了一筆 */
  (e: 'record', record: NgRecord): void
  /** 鎖機 */
  (e: 'lock', state: NgLockState, records: NgRecord[]): void
  /** 鎖機中還想記錄（例如設備又送判定進來） */
  (e: 'blocked', record: NgRecord): void
  /** 按下解鎖但沒有給 verify：由外部驗證後呼叫 unlock() */
  (e: 'request-unlock', state: NgLockState): void
  /** 解鎖 */
  (e: 'unlock', info: NgUnlockInfo): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.ngLock)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

// 同一個 tick 內連續記錄時 props 還沒更新，所以自己保留最新的清單
const list = shallowRef<NgRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const rule = computed(() => ({ consecutive: props.consecutive, window: props.window, maxNg: props.maxNg }))
const state = computed(() => evaluateNgLock(list.value, rule.value))
const useRate = computed(() => props.window > 0 && props.maxNg > 0)
const near = computed(() => !state.value.locked && state.value.remaining === 1)
const okCount = computed(() => list.value.filter((r) => r.ok).length)
const yieldText = computed(() => {
  const y = runYield(list.value)
  return y === null ? '' : `${Math.round(y * 1000) / 10}%`
})
const recent = computed(() => list.value.slice(-Math.max(0, props.recentCount)))
const lockNgs = computed(() => (state.value.locked ? list.value.filter((r) => !r.ok).slice(-5) : []))

const lockedText = computed(() => {
  const s = state.value
  if (s.reason === 'consecutive') return t.value.lockedConsecutive(props.consecutive)
  if (s.reason === 'rate') return t.value.lockedRate(props.window, s.windowNg)
  return ''
})
const headline = computed(() => {
  if (state.value.locked) return t.value.locked
  if (near.value) return t.value.nearLock
  return t.value.running
})
const bannerClass = computed(() => {
  if (state.value.locked) return 'border-danger bg-danger-subtle'
  if (near.value) return 'border-warning-subtle-border bg-warning-subtle'
  return 'border-stroke-light bg-surface-primary'
})

const pad = (n: number) => String(n).padStart(2, '0')
function recordTitle(r: NgRecord): string {
  const d = new Date(r.at)
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  const parts = [time, r.ok ? t.value.ok : t.value.ng]
  if (r.code) parts.push(r.code)
  if (r.reason) parts.push(r.reason)
  return parts.join(' ')
}

function record(ok: boolean, code?: string, reason?: string): boolean {
  const entry: NgRecord = { ok, at: Date.now(), ...(code ? { code } : {}), ...(reason ? { reason } : {}) }
  if (props.disabled) return false
  if (state.value.locked) {
    beep.play('ng')
    speak(t.value.blocked, { politeness: 'assertive' })
    emit('blocked', entry)
    return false
  }
  const next = [...list.value, entry]
  list.value = next
  emit('update:modelValue', next)
  emit('record', entry)
  const after = evaluateNgLock(next, rule.value)
  if (after.locked) {
    beep.play('ng')
    speak(`${t.value.locked}: ${lockedText.value}`, { politeness: 'assertive' })
    emit('lock', after, next)
  } else if (!ok) {
    beep.play('warn')
    speak(after.remaining === 1 ? t.value.nearLock : t.value.ngRecorded)
  } else {
    beep.play('tap')
  }
  return true
}
const ok = (code?: string): boolean => record(true, code)
const ng = (code?: string, reason?: string): boolean => record(false, code, reason)

const authorizing = ref(false)
function requestUnlock(): void {
  if (!state.value.locked || props.disabled) return
  if (props.verify) authorizing.value = true
  else emit('request-unlock', state.value)
}
function doUnlock(authorization: AuthorizeResult | null): boolean {
  if (!state.value.locked) return false
  const info: NgUnlockInfo = { state: state.value, records: list.value, authorization }
  list.value = []
  emit('update:modelValue', [])
  beep.play('ok')
  speak(t.value.unlocked)
  emit('unlock', info)
  return true
}
function onAuthorized(result: AuthorizeResult): void {
  doUnlock(result)
}

defineExpose({ ok, ng, record, unlock: () => doUnlock(null), requestUnlock, state })
</script>
