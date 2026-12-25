<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-rework-limit :data-state="check?.state ?? 'idle'">
    <div
      class="flex flex-col gap-2 rounded-lg border-2 p-4"
      :class="frameClass"
      role="status"
      data-rework-panel
    >
      <template v-if="check">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <ChptIcon :size="28" :color="check.state === 'exceeded' ? 'danger' : check.state === 'last' ? 'warning' : 'accent'" class="self-center">{{ check.state === 'exceeded' ? 'block' : 'build_circle' }}</ChptIcon>
          <span class="break-all font-mono text-2xl font-bold text-content-primary" data-rework-serial>{{ check.serial }}</span>
          <span class="font-mono text-lg font-bold tabular-nums" :class="countClass" data-rework-count>{{ max > 0 ? t.count(check.count, max) : t.countNoLimit(check.count) }}</span>
        </div>
        <div class="text-base font-bold" :class="countClass" data-rework-headline>{{ headline }}</div>

        <ol v-if="check.entries.length" class="flex flex-col gap-0.5 text-sm text-content-secondary" :aria-label="t.history" data-rework-history>
          <li v-for="(e, i) in check.entries" :key="i" class="flex flex-wrap gap-x-2">
            <span class="font-mono tabular-nums">{{ i + 1 }}. {{ dateTime(e.at) }}</span>
            <span v-if="e.reason" class="text-content-primary">{{ e.reason }}</span>
            <span v-if="e.station">{{ e.station }}</span>
            <span v-if="e.override" class="font-medium text-warning">{{ t.overridden(e.approver ?? '') }}</span>
          </li>
        </ol>

        <template v-if="!disabled">
          <div v-if="check.state !== 'exceeded' && reasons.length" class="flex flex-wrap gap-2" role="radiogroup" :aria-label="t.reason" data-rework-reasons>
            <button
              v-for="r in reasons"
              :key="r"
              type="button"
              role="radio"
              :aria-checked="reason === r"
              class="rounded-full border px-3 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
              :class="reason === r ? 'border-accent bg-accent-subtle text-accent-on-subtle' : 'border-stroke-default bg-surface-primary text-content-primary hover:bg-surface-secondary'"
              @click="reason = r"
            >{{ r }}</button>
          </div>
          <div class="flex flex-wrap gap-2">
            <ChptButton v-if="check.state !== 'exceeded'" icon="build" :disabled="needReason" data-rework-record @click="record()">{{ t.record }}</ChptButton>
            <template v-else>
              <ChptButton color="danger" icon="delete_forever" data-rework-scrap @click="scrap">{{ t.scrap }}</ChptButton>
              <ChptButton v-if="verify" is-outline color="warning" icon="admin_panel_settings" data-rework-override @click="authorizing = true">{{ t.override }}</ChptButton>
            </template>
            <ChptButton is-outline color="secondary" icon="close" data-rework-cancel @click="cancel">{{ t.cancel }}</ChptButton>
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
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-rework-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <ChptAuthorize
      v-if="verify"
      v-model="authorizing"
      :verify="verify"
      :action="check ? t.overrideAction(check.serial, check.count) : ''"
      :title="t.override"
      :reasons="reasons"
      :requester="operator"
      :sound="sound"
      @authorized="onAuthorized"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * ChptReworkLimit - 重工次數管控
 *
 * 重工站掃序號：顯示這個序號重工過幾次、每次的原因；還可以重工就選原因記一筆，
 * 達到上限就擋下，只能判報廢或由主管放行（放行會記在紀錄裡）。
 */
import { computed, ref, shallowRef, watch } from 'vue'
import ChptAuthorize, { type AuthorizeContext, type AuthorizeResult } from './ChptAuthorize.vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import type { Operator } from '../shared/useOperator'
import { checkRework, type ReworkCheck, type ReworkEntry } from '../shared/reworkLimit'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 重工紀錄（v-model）；可以只放目前查到的序號 */
    modelValue: ReworkEntry[]
    /** 每個序號最多重工幾次；0 不限 */
    max?: number
    /** 重工原因選項 */
    reasons?: string[]
    /** 有原因選項時必須選 */
    requireReason?: boolean
    /** 站別（記在紀錄裡） */
    station?: string
    /** 目前作業員（記在紀錄裡；也不能自己放行） */
    operator?: string
    /** 主管驗證；給了才有「主管放行」 */
    verify?: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>
    /** 監聽掃描槍 */
    listen?: boolean
    /** 顯示手動輸入 */
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    max: 2,
    reasons: () => [],
    requireReason: true,
    station: '',
    operator: '',
    verify: undefined,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', history: ReworkEntry[]): void
  /** 掃到序號（查詢結果） */
  (e: 'scan', serial: string, check: ReworkCheck): void
  /** 記了一筆重工（含主管放行） */
  (e: 'rework', entry: ReworkEntry, check: ReworkCheck): void
  /** 掃到已達上限的序號 */
  (e: 'exceeded', check: ReworkCheck): void
  /** 判報廢 */
  (e: 'scrap', check: ReworkCheck): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.reworkLimit)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

// 同一個 tick 內連續記錄時 props 還沒更新，所以自己保留最新的清單
const list = shallowRef<ReworkEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const serial = ref<string | null>(null)
const reason = ref('')
const check = computed(() => (serial.value ? checkRework(list.value, serial.value, props.max) : null))
const needReason = computed(() => props.requireReason && props.reasons.length > 0 && !reason.value)

const headline = computed(() => {
  const c = check.value
  if (!c) return ''
  if (c.state === 'exceeded') return t.value.exceeded(props.max)
  if (c.state === 'last') return t.value.last
  return c.remaining === Infinity ? t.value.okNoLimit : t.value.ok(c.remaining)
})
const countClass = computed(() => (check.value?.state === 'exceeded' ? 'text-danger' : check.value?.state === 'last' ? 'text-warning' : 'text-content-primary'))
const frameClass = computed(() => {
  const s = check.value?.state
  if (s === 'exceeded') return 'border-danger bg-danger-subtle'
  if (s === 'last') return 'border-warning-subtle-border bg-warning-subtle'
  if (s === 'ok') return 'border-stroke-focus bg-surface-primary'
  return 'border-dashed border-stroke-default bg-surface-primary'
})

const pad = (n: number) => String(n).padStart(2, '0')
function dateTime(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function scan(raw: string): ReworkCheck | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  serial.value = code
  reason.value = ''
  const c = checkRework(list.value, code, props.max)
  emit('scan', c.serial, c)
  if (c.state === 'exceeded') {
    beep.play('ng')
    speak(`${c.serial}: ${t.value.exceeded(props.max)}`, { politeness: 'assertive' })
    emit('exceeded', c)
  } else {
    beep.play(c.state === 'last' ? 'warn' : 'tap')
    speak(`${c.serial}: ${c.state === 'last' ? t.value.last : headline.value}`)
  }
  return c
}

function append(extra: Partial<ReworkEntry>): ReworkEntry | null {
  const c = check.value
  if (!c) return null
  const entry: ReworkEntry = {
    serial: c.serial,
    at: Date.now(),
    ...(reason.value ? { reason: reason.value } : {}),
    ...(props.station ? { station: props.station } : {}),
    ...(props.operator ? { operator: props.operator } : {}),
    ...extra,
  }
  const next = [...list.value, entry]
  list.value = next
  emit('update:modelValue', next)
  emit('rework', entry, checkRework(next, c.serial, props.max))
  return entry
}

/** 記一筆重工；已達上限時回傳 null（要放行請用主管授權） */
function record(why?: string): ReworkEntry | null {
  if (props.disabled || !check.value || check.value.state === 'exceeded') return null
  if (why !== undefined) reason.value = why
  if (needReason.value) return null
  const entry = append({})
  if (entry) {
    beep.play('ok')
    speak(t.value.recorded(entry.serial))
    serial.value = null
    reason.value = ''
  }
  return entry
}

const authorizing = ref(false)
function onAuthorized(result: AuthorizeResult): void {
  if (!check.value) return
  if (result.reason) reason.value = result.reason
  const entry = append({ override: true, approver: result.approver.name || result.approver.id })
  if (entry) {
    beep.play('ok')
    speak(t.value.recorded(entry.serial))
    serial.value = null
    reason.value = ''
  }
}

function scrap(): void {
  const c = check.value
  if (!c || props.disabled) return
  emit('scrap', c)
  speak(t.value.scrapped(c.serial))
  serial.value = null
}
function cancel(): void {
  serial.value = null
  reason.value = ''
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

defineExpose({ scan, record, cancel, check })
</script>
