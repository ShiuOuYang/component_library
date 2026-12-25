<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-label-reprint :data-phase="phase" :data-state="check?.state ?? ''">
    <div class="flex flex-col gap-3 rounded-lg border-2 p-4" :class="frameClass" role="status" data-reprint-panel>
      <template v-if="phase === 'idle' || phase === 'looking'">
        <div class="flex items-center gap-2 text-lg font-medium text-content-secondary">
          <ChptIcon :size="28" color="current">{{ phase === 'looking' ? 'hourglass_top' : 'qr_code_scanner' }}</ChptIcon>
          {{ phase === 'looking' ? t.looking : t.idle }}
        </div>
        <p v-if="done" class="flex items-center gap-1.5 text-sm font-medium text-success" data-reprint-done>
          <ChptIcon :size="18" color="success">print</ChptIcon>
          {{ t.sent(done.serial, done.copy) }}
        </p>
      </template>

      <template v-else-if="phase === 'unknown'">
        <div class="flex items-center gap-2 text-lg font-bold text-danger">
          <ChptIcon :size="28" color="danger">help</ChptIcon>
          <span class="break-all">{{ t.unknown(serial ?? '') }}</span>
        </div>
        <div v-if="!disabled"><ChptButton size="sm" is-outline color="secondary" icon="close" data-reprint-cancel @click="cancel">{{ t.cancel }}</ChptButton></div>
      </template>

      <template v-else-if="check">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span class="break-all font-mono text-2xl font-bold text-content-primary" data-reprint-serial>{{ check.serial }}</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="chipClass" data-reprint-chip>{{ chipText }}</span>
        </div>
        <div v-if="info && (info.title || info.detail)" class="text-sm text-content-secondary" data-reprint-info>
          <span v-if="info.title" class="font-medium text-content-primary">{{ info.title }}</span>
          <span v-if="info.title && info.detail"> · </span>
          <span v-if="info.detail">{{ info.detail }}</span>
        </div>
        <div class="flex flex-wrap gap-x-2 text-sm" :class="check.state === 'blocked' ? 'font-bold text-danger' : 'text-content-secondary'" data-reprint-count>
          <span>{{ max > 0 ? t.count(check.count, max) : t.countNoLimit(check.count) }}</span>
          <span v-if="check.state === 'blocked'">{{ t.blocked }}</span>
        </div>

        <ol v-if="check.entries.length" class="flex flex-col gap-0.5 text-sm text-content-secondary" :aria-label="t.history" data-reprint-history>
          <li v-for="e in check.entries" :key="e.copy" class="flex flex-wrap gap-x-2">
            <span class="font-mono tabular-nums">{{ t.copyNo(e.copy) }} · {{ dateTime(e.at) }}</span>
            <span class="text-content-primary">{{ reasonLabel(e.reason) }}</span>
            <span v-if="e.approver" class="font-medium text-warning">{{ t.approvedBy(e.approver) }}</span>
          </li>
        </ol>

        <template v-if="phase === 'reason' && !disabled">
          <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="t.reason" data-reprint-reasons>
            <button
              v-for="r in reasonOptions"
              :key="r.value"
              type="button"
              role="radio"
              :aria-checked="reason === r.value"
              class="rounded-full border px-3 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
              :class="reason === r.value ? 'border-accent bg-accent-subtle text-accent-on-subtle' : 'border-stroke-default bg-surface-primary text-content-primary hover:bg-surface-secondary'"
              :data-reprint-reason="r.value"
              @click="reason = r.value"
            >{{ r.label }}</button>
          </div>
          <p v-if="selected && (selected.returnLabel || needsAuth)" class="flex flex-wrap gap-x-1 text-xs text-content-tertiary" data-reprint-hint>
            <span v-if="selected.returnLabel">{{ t.returnHint }}</span>
            <span v-if="needsAuth">{{ t.authHint }}</span>
          </p>
          <div class="flex flex-wrap gap-2">
            <ChptButton :icon="needsAuth ? 'admin_panel_settings' : 'print'" :color="needsAuth ? 'warning' : 'primary'" :disabled="!selected" data-reprint-confirm @click="confirm()">
              {{ needsAuth ? t.confirmAuth : t.confirm }}
            </ChptButton>
            <ChptButton is-outline color="secondary" icon="close" data-reprint-cancel @click="cancel">{{ t.cancel }}</ChptButton>
          </div>
        </template>

        <template v-else-if="phase === 'return'">
          <div class="flex items-center gap-2 rounded-md bg-warning-subtle px-3 py-2 font-medium text-warning-on-subtle" data-reprint-return>
            <ChptIcon :size="24" color="current">assignment_return</ChptIcon>
            {{ t.scanOld(check.serial) }}
          </div>
          <div v-if="!disabled"><ChptButton size="sm" is-outline color="secondary" icon="close" data-reprint-cancel @click="cancel">{{ t.cancel }}</ChptButton></div>
        </template>

        <div v-else-if="phase === 'blocked' && !disabled">
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-reprint-cancel @click="cancel">{{ t.cancel }}</ChptButton>
        </div>
      </template>
    </div>

    <p v-if="flash" class="rounded-md bg-danger-subtle px-3 py-2 text-sm font-medium text-danger-on-subtle" role="alert" data-reprint-message>{{ flash }}</p>

    <form v-if="manual && !disabled && (phase === 'idle' || phase === 'return' || phase === 'unknown')" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="phase === 'return' ? t.returnPlaceholder : t.manualPlaceholder" :aria-label="phase === 'return' ? t.returnPlaceholder : t.manualPlaceholder" data-reprint-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <ChptAuthorize
      v-if="verify"
      v-model="authorizing"
      :verify="verify"
      :action="check ? t.authAction(check.serial, check.copy, selected?.label ?? '') : ''"
      :title="t.authTitle"
      :requester="operator"
      :sound="sound"
      @authorized="onAuthorized"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * ChptLabelReprint - 補印管控
 *
 * 掃要補印的序號 → 查這個標籤（lookup）與補印紀錄 → 選原因 →（破損、印錯）先掃回舊標籤作廢 →
 *（免授權次數用完、或原因要授權）主管授權 → 送出 reprint，由父層印出「第 n 張」。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptAuthorize, { type AuthorizeContext, type AuthorizeResult } from './ChptAuthorize.vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import type { Operator } from '../shared/useOperator'
import { sameSerial } from '../shared/reworkLimit'
import {
  checkReprint,
  normalizeReprintReasons,
  reprintNeedsAuthorization,
  type ReprintCheck,
  type ReprintEntry,
  type ReprintReason,
} from '../shared/labelReprint'
import { useKeepFocus } from '../shared/useKeepFocus'

export interface ReprintLabelInfo {
  /** 顯示的標題，例如料號、品名 */
  title?: string
  /** 補充說明，例如工單、原始列印時間 */
  detail?: string
  [key: string]: unknown
}

const props = withDefaults(
  defineProps<{
    /** 補印紀錄（v-model）；可以只放目前查到的序號 */
    modelValue: ReprintEntry[]
    /** 查標籤：回傳標籤資訊，或 null（沒有印過這個序號）；沒給時任何序號都可以補印 */
    lookup?: (serial: string) => ReprintLabelInfo | null | undefined | Promise<ReprintLabelInfo | null | undefined>
    /** 補印原因；沒給時用內建的破損、印錯、遺失、脫落 */
    reasons?: Array<string | ReprintReason>
    /** 免授權可以補印幾次 */
    free?: number
    /** 最多補印幾次；0 不限 */
    max?: number
    /** 主管驗證；沒給時需要授權的補印會送出 blocked */
    verify?: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>
    /** 目前作業員（記在紀錄裡；也不能自己授權） */
    operator?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    lookup: undefined,
    reasons: undefined,
    free: 1,
    max: 3,
    verify: undefined,
    operator: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', history: ReprintEntry[]): void
  /** 掃到序號（查詢結果） */
  (e: 'scan', serial: string, check: ReprintCheck, info: ReprintLabelInfo | null): void
  /** lookup 查不到這個序號 */
  (e: 'unknown', serial: string): void
  /** 不能補印：已達上限，或需要授權但沒有 verify */
  (e: 'blocked', check: ReprintCheck): void
  /** 舊標籤掃回作廢 */
  (e: 'returned', serial: string): void
  /** 確定補印：父層依 entry.copy 印出標籤 */
  (e: 'reprint', entry: ReprintEntry, info: ReprintLabelInfo | null): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.labelReprint)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<ReprintEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

type Phase = 'idle' | 'looking' | 'unknown' | 'reason' | 'return' | 'blocked'
const phase = ref<Phase>('idle')
const serial = ref<string | null>(null)
const info = shallowRef<ReprintLabelInfo | null>(null)
const reason = ref('')
const returned = ref(false)
const done = shallowRef<ReprintEntry | null>(null)
let lookupToken = 0

const reasonOptions = computed<ReprintReason[]>(() =>
  props.reasons
    ? normalizeReprintReasons(props.reasons)
    : [
        { value: 'damaged', label: t.value.reasonDamaged, returnLabel: true },
        { value: 'misprint', label: t.value.reasonMisprint, returnLabel: true },
        { value: 'lost', label: t.value.reasonLost, authorize: true },
        { value: 'fell-off', label: t.value.reasonFellOff },
      ],
)
const rule = computed(() => ({ free: props.free, max: props.max }))
const check = computed(() => (serial.value && phase.value !== 'unknown' && phase.value !== 'looking' ? checkReprint(list.value, serial.value, rule.value) : null))
const selected = computed(() => reasonOptions.value.find((r) => r.value === reason.value) ?? null)
const needsAuth = computed(() => !!check.value && reprintNeedsAuthorization(check.value, selected.value))

const chipText = computed(() => {
  const c = check.value
  if (!c) return ''
  if (c.state === 'blocked') return t.value.stateBlocked
  if (needsAuth.value) return t.value.stateAuthorize
  return t.value.stateFree(c.copy)
})
const chipClass = computed(() => {
  if (check.value?.state === 'blocked') return 'bg-danger-subtle text-danger-on-subtle'
  if (needsAuth.value) return 'bg-warning-subtle text-warning-on-subtle'
  return 'bg-success-subtle text-success-on-subtle'
})
const frameClass = computed(() => {
  if (phase.value === 'unknown' || phase.value === 'blocked') return 'border-danger bg-danger-subtle'
  if (phase.value === 'return') return 'border-warning-subtle-border bg-surface-primary'
  if (phase.value === 'reason') return 'border-stroke-focus bg-surface-primary'
  return 'border-dashed border-stroke-default bg-surface-primary'
})

const pad = (n: number) => String(n).padStart(2, '0')
function dateTime(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function reasonLabel(value: string): string {
  return reasonOptions.value.find((r) => r.value === value)?.label ?? value
}

const flash = ref('')
let flashTimer: ReturnType<typeof setTimeout> | null = null
function showError(text: string): void {
  flash.value = text
  beep.play('ng')
  speak(text, { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = ''), 4000)
}
onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

function block(c: ReprintCheck, text: string): void {
  phase.value = 'blocked'
  showError(text)
  emit('blocked', c)
}

/** 掃描：平常是查序號；等待掃回舊標籤時是核對舊標籤 */
async function scan(raw: string): Promise<ReprintCheck | null> {
  const code = raw.trim()
  if (!code || props.disabled) return null
  if (phase.value === 'return') {
    if (!serial.value || !sameSerial(code, serial.value)) {
      showError(t.value.wrongOld(code, serial.value ?? ''))
      return null
    }
    returned.value = true
    emit('returned', serial.value)
    beep.play('tap')
    return finish()
  }
  if (phase.value === 'looking' || authorizing.value) return null
  flash.value = ''
  done.value = null
  serial.value = code
  reason.value = ''
  returned.value = false
  info.value = null
  let found: ReprintLabelInfo | null = null
  if (props.lookup) {
    phase.value = 'looking'
    const token = ++lookupToken
    try {
      found = (await props.lookup(code)) ?? null
    } catch {
      found = null
    }
    if (token !== lookupToken) return null
    if (!found) {
      phase.value = 'unknown'
      showError(t.value.unknown(code))
      emit('unknown', code)
      return null
    }
  }
  info.value = found
  phase.value = 'reason'
  const c = checkReprint(list.value, code, rule.value)
  emit('scan', c.serial, c, found)
  if (c.state === 'blocked') {
    block(c, `${c.serial}: ${t.value.blocked}`)
    return c
  }
  beep.play('tap')
  speak(`${c.serial}: ${c.state === 'authorize' ? t.value.stateAuthorize : t.value.stateFree(c.copy)}`)
  return c
}

/** 送出補印（原因已選）；回傳 check，或還需要掃回舊標籤 / 授權時回傳 null */
function confirm(why?: string): ReprintCheck | null {
  if (props.disabled || phase.value !== 'reason' || !check.value) return null
  if (why !== undefined) reason.value = why
  if (!selected.value) return null
  if (selected.value.returnLabel && !returned.value) {
    phase.value = 'return'
    speak(t.value.scanOld(check.value.serial))
    return null
  }
  return finish()
}

function finish(): ReprintCheck | null {
  const c = check.value
  if (!c) return null
  if (phase.value === 'return') phase.value = 'reason'
  if (needsAuth.value) {
    if (!props.verify) {
      block(c, t.value.noAuthorizer)
      return null
    }
    authorizing.value = true
    return null
  }
  append(undefined)
  return c
}

function append(approver: string | undefined): ReprintEntry | null {
  const c = check.value
  if (!c || !selected.value) return null
  const entry: ReprintEntry = {
    serial: c.serial,
    at: Date.now(),
    reason: selected.value.value,
    copy: c.copy,
    ...(props.operator ? { operator: props.operator } : {}),
    ...(approver ? { approver } : {}),
    ...(returned.value ? { returned: true } : {}),
  }
  const next = [...list.value, entry]
  list.value = next
  emit('update:modelValue', next)
  emit('reprint', entry, info.value)
  beep.play('ok')
  speak(t.value.sent(entry.serial, entry.copy))
  done.value = entry
  phase.value = 'idle'
  serial.value = null
  reason.value = ''
  returned.value = false
  return entry
}

// 授權視窗取消時停在選原因（舊標籤已掃回的狀態保留），可以再按一次送出
const authorizing = ref(false)
function onAuthorized(result: AuthorizeResult): void {
  append(result.approver.name || result.approver.id)
}

function cancel(): void {
  lookupToken++
  phase.value = 'idle'
  serial.value = null
  reason.value = ''
  returned.value = false
  info.value = null
  flash.value = ''
}

const manualCode = ref('')
function submitManual(): void {
  void scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled && !authorizing.value,
})

defineExpose({ scan, confirm, cancel, check })
</script>
