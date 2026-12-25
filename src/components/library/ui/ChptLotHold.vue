<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-lot-hold :data-state="state ? (state.held ? 'held' : 'free') : 'idle'">
    <div class="flex flex-col gap-3 rounded-lg border-2 p-4" :class="frameClass" role="status" data-lot-hold-panel>
      <template v-if="state">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <ChptIcon :size="28" :color="state.held ? 'danger' : 'success'" class="self-center">{{ state.held ? 'block' : 'inventory_2' }}</ChptIcon>
          <span class="break-all font-mono text-2xl font-bold text-content-primary" data-lot-hold-lot>{{ state.lot }}</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="state.held ? 'bg-danger text-content-on-solid' : 'bg-success-subtle text-success-on-subtle'" data-lot-hold-chip>
            {{ state.held ? t.held : t.free }}
          </span>
        </div>
        <p v-if="state.held && state.hold" class="text-sm text-danger-on-subtle" data-lot-hold-since>
          {{ t.heldSince(dateTime(state.hold.at), state.hold.reason ?? '—', state.hold.by ?? '') }}
          <template v-if="state.hold.note"> · {{ state.hold.note }}</template>
        </p>

        <ol v-if="state.entries.length" class="flex flex-col gap-0.5 text-sm text-content-secondary" :aria-label="t.history" data-lot-hold-history>
          <li v-for="(e, i) in state.entries" :key="i" class="flex flex-wrap gap-x-2">
            <span class="font-mono tabular-nums">{{ dateTime(e.at) }}</span>
            <span class="font-medium" :class="e.action === 'hold' ? 'text-danger' : 'text-success'">{{ e.action === 'hold' ? t.actionHold : t.actionRelease }}</span>
            <span v-if="e.reason" class="text-content-primary">{{ e.reason }}</span>
            <span v-if="e.by">{{ e.by }}</span>
            <span v-if="e.approver" class="text-warning">{{ t.approvedBy(e.approver) }}</span>
          </li>
        </ol>

        <template v-if="!disabled">
          <div v-if="currentReasons.length" class="flex flex-wrap gap-2" role="radiogroup" :aria-label="state.held ? t.releaseReason : t.holdReason" data-lot-hold-reasons>
            <button
              v-for="r in currentReasons"
              :key="r"
              type="button"
              role="radio"
              :aria-checked="reason === r"
              class="rounded-full border px-3 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
              :class="reason === r ? 'border-accent bg-accent-subtle text-accent-on-subtle' : 'border-stroke-default bg-surface-primary text-content-primary hover:bg-surface-secondary'"
              :data-lot-hold-reason="r"
              @click="reason = r"
            >{{ r }}</button>
          </div>
          <ChptInput v-if="note" v-model="noteText" size="sm" full-width :placeholder="t.notePlaceholder" :aria-label="t.notePlaceholder" data-lot-hold-note />
          <div class="flex flex-wrap gap-2">
            <ChptButton v-if="!state.held" color="danger" icon="block" :disabled="needReason" data-lot-hold-hold @click="hold()">{{ t.hold }}</ChptButton>
            <ChptButton v-else color="success" :icon="verify ? 'admin_panel_settings' : 'lock_open'" :disabled="needReason" data-lot-hold-release @click="release()">
              {{ verify ? t.releaseAuth : t.release }}
            </ChptButton>
            <ChptButton is-outline color="secondary" icon="close" data-lot-hold-cancel @click="cancel">{{ t.cancel }}</ChptButton>
          </div>
        </template>
      </template>
      <div v-else class="flex items-center gap-2 text-lg font-medium text-content-secondary">
        <ChptIcon :size="28" color="current">qr_code_scanner</ChptIcon>
        {{ t.idle }}
      </div>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-lot-hold-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="showList" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.listTitle" data-lot-hold-list>
      <h4 class="flex items-center gap-2 border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">
        {{ t.listTitle }}
        <span class="rounded-full bg-danger-subtle px-2 text-xs text-danger-on-subtle">{{ holds.length }}</span>
      </h4>
      <ul v-if="holds.length" class="divide-y divide-stroke-light text-sm">
        <li v-for="h in holds" :key="h.lot" :data-lot-hold-row="h.lot">
          <button
            type="button"
            class="flex w-full flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2 text-left hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
            v-disabled="disabled"
            @click="scan(h.lot)"
          >
            <span class="break-all font-mono font-medium text-content-primary">{{ h.lot }}</span>
            <span class="text-danger">{{ h.reason ?? '—' }}</span>
            <span class="ml-auto whitespace-nowrap font-mono text-xs text-content-tertiary">{{ dateTime(h.at) }}<template v-if="h.by"> · {{ h.by }}</template></span>
          </button>
        </li>
      </ul>
      <p v-else class="px-3 py-2 text-sm text-content-tertiary">{{ t.listEmpty }}</p>
    </section>

    <ChptAuthorize
      v-if="verify"
      v-model="authorizing"
      :verify="verify"
      :action="state ? t.authAction(state.lot, reason) : ''"
      :title="t.releaseAuth"
      :requester="operator"
      :sound="sound"
      @authorized="onAuthorized"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * ChptLotHold - 批次凍結
 *
 * 掃批號：沒凍結的可以選原因凍結；凍結中的顯示凍結時間、原因，選判定結果後解除（給了 verify 要主管授權）。
 * 下方列出目前凍結中的批。紀錄只增不改，狀態由 v-model 算出；其他站用 isLotHeld 檢查同一份紀錄。
 */
import { computed, ref, shallowRef, watch } from 'vue'
import ChptAuthorize, { type AuthorizeContext, type AuthorizeResult } from './ChptAuthorize.vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import type { Operator } from '../shared/useOperator'
import { activeHolds, lotHoldState, type LotHoldEntry, type LotHoldState } from '../shared/lotHold'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 凍結 / 解除紀錄（v-model） */
    modelValue: LotHoldEntry[]
    /** 凍結原因選項 */
    reasons?: string[]
    /** 解除的判定結果選項 */
    releaseReasons?: string[]
    /** 有選項時必須選 */
    requireReason?: boolean
    /** 顯示補充說明欄 */
    note?: boolean
    /** 主管 / 品保驗證；給了解除要授權 */
    verify?: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>
    /** 目前操作人（記在紀錄裡；也不能自己授權） */
    operator?: string
    /** 顯示凍結中清單 */
    showList?: boolean
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    reasons: () => [],
    releaseReasons: () => [],
    requireReason: true,
    note: false,
    verify: undefined,
    operator: '',
    showList: true,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', history: LotHoldEntry[]): void
  /** 掃到批號（查詢結果） */
  (e: 'scan', lot: string, state: LotHoldState): void
  /** 凍結 */
  (e: 'hold', entry: LotHoldEntry): void
  /** 解除 */
  (e: 'release', entry: LotHoldEntry): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.lotHold)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<LotHoldEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const lot = ref<string | null>(null)
const reason = ref('')
const noteText = ref('')
const state = computed(() => (lot.value ? lotHoldState(list.value, lot.value) : null))
const holds = computed(() => activeHolds(list.value))
const currentReasons = computed(() => (state.value?.held ? props.releaseReasons : props.reasons))
const needReason = computed(() => props.requireReason && currentReasons.value.length > 0 && !reason.value)

const frameClass = computed(() => {
  if (!state.value) return 'border-dashed border-stroke-default bg-surface-primary'
  return state.value.held ? 'border-danger bg-danger-subtle' : 'border-stroke-focus bg-surface-primary'
})

const pad = (n: number) => String(n).padStart(2, '0')
function dateTime(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function scan(raw: string): LotHoldState | null {
  const code = raw.trim()
  if (!code || props.disabled || authorizing.value) return null
  lot.value = code
  reason.value = ''
  noteText.value = ''
  const s = lotHoldState(list.value, code)
  emit('scan', s.lot, s)
  if (s.held) {
    beep.play('ng')
    speak(`${s.lot}: ${t.value.held}`, { politeness: 'assertive' })
  } else {
    beep.play('tap')
    speak(`${s.lot}: ${t.value.free}`)
  }
  return s
}

function append(action: LotHoldEntry['action'], approver?: string): LotHoldEntry | null {
  const s = state.value
  if (!s) return null
  const entry: LotHoldEntry = {
    lot: s.lot,
    action,
    at: Date.now(),
    ...(reason.value ? { reason: reason.value } : {}),
    ...(noteText.value.trim() ? { note: noteText.value.trim() } : {}),
    ...(props.operator ? { by: props.operator } : {}),
    ...(approver ? { approver } : {}),
  }
  const next = [...list.value, entry]
  list.value = next
  emit('update:modelValue', next)
  if (action === 'hold') {
    emit('hold', entry)
    beep.play('warn')
    speak(t.value.heldDone(entry.lot))
  } else {
    emit('release', entry)
    beep.play('ok')
    speak(t.value.releasedDone(entry.lot))
  }
  lot.value = null
  reason.value = ''
  noteText.value = ''
  return entry
}

/** 凍結目前的批號 */
function hold(why?: string): LotHoldEntry | null {
  if (props.disabled || !state.value || state.value.held) return null
  if (why !== undefined) reason.value = why
  if (needReason.value) return null
  return append('hold')
}

/** 解除目前的批號；給了 verify 時開授權視窗並回傳 null */
function release(why?: string): LotHoldEntry | null {
  if (props.disabled || !state.value || !state.value.held) return null
  if (why !== undefined) reason.value = why
  if (needReason.value) return null
  if (props.verify) {
    authorizing.value = true
    return null
  }
  return append('release')
}

const authorizing = ref(false)
function onAuthorized(result: AuthorizeResult): void {
  append('release', result.approver.name || result.approver.id)
}

function cancel(): void {
  lot.value = null
  reason.value = ''
  noteText.value = ''
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled && !authorizing.value,
})

defineExpose({ scan, hold, release, cancel, state, holds })
</script>
