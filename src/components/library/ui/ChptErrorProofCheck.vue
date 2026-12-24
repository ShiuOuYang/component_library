<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-error-proof :data-ready="summary.ready ? 'true' : 'false'">
    <div
      class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border-2 px-4 py-3"
      :class="summary.failed ? 'border-danger bg-danger-subtle' : summary.ready ? 'border-success bg-success-subtle' : 'border-warning-subtle-border bg-warning-subtle'"
      role="status"
      data-error-proof-summary
    >
      <ChptIcon :size="28" :color="summary.failed ? 'danger' : summary.ready ? 'success' : 'warning'">{{ summary.failed ? 'gpp_bad' : summary.ready ? 'verified_user' : 'pending_actions' }}</ChptIcon>
      <div class="min-w-0 flex-1">
        <div class="font-bold" :class="summary.failed ? 'text-danger-on-subtle' : summary.ready ? 'text-success-on-subtle' : 'text-warning-on-subtle'" data-error-proof-headline>{{ headline }}</div>
        <div v-if="title" class="text-sm text-content-secondary">{{ title }}</div>
      </div>
      <span class="font-mono text-lg font-bold tabular-nums text-content-primary" data-error-proof-count>{{ summary.verified }} / {{ summary.total }}</span>
    </div>

    <ul class="grid grid-cols-1 gap-3 md:grid-cols-2" :aria-label="t.devices">
      <li
        v-for="d in devices"
        :key="d.id"
        class="flex flex-col gap-2 rounded-lg border bg-surface-primary p-3"
        :class="states[d.id].status === 'failed' ? 'border-danger ring-2 ring-danger/40' : states[d.id].status === 'verified' ? 'border-success' : 'border-stroke-light'"
        :data-error-proof-device="d.id"
        :data-status="states[d.id].status"
      >
        <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span class="mr-auto min-w-0 break-words font-medium text-content-primary">{{ d.name }}</span>
          <span v-if="d.station" class="text-xs text-content-tertiary">{{ d.station }}</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="chipClass(states[d.id].status)">{{ statusText(states[d.id].status) }}</span>
        </div>
        <p v-if="states[d.id].status === 'failed'" class="text-sm font-medium text-danger" data-error-proof-failed>{{ t.failedHint }}</p>

        <div v-for="s in deviceSamples(d)" :key="s" class="flex flex-wrap items-center gap-2" :data-error-proof-sample="s">
          <span class="flex min-w-[9rem] flex-1 items-center gap-1.5 text-sm text-content-secondary">
            <ChptIcon :size="18" :color="sampleIconColor(states[d.id].last[s])">{{ sampleIcon(states[d.id].last[s]) }}</ChptIcon>
            <span>
              {{ s === 'ok' ? t.okSample : t.ngSample }}
              <span v-if="states[d.id].last[s]" class="font-mono text-xs text-content-tertiary">{{ clock(states[d.id].last[s]!.at) }}</span>
            </span>
          </span>
          <template v-if="!disabled">
            <ChptButton size="sm" is-outline color="success" :icon="s === 'ok' ? 'check' : 'block'" :data-error-proof-correct="s" @click="record(d.id, s, true)">
              {{ s === 'ok' ? t.okPassed : t.ngCaught }}
            </ChptButton>
            <ChptButton size="sm" is-outline color="danger" icon="close" :data-error-proof-wrong="s" @click="record(d.id, s, false)">
              {{ s === 'ok' ? t.okRejected : t.ngMissed }}
            </ChptButton>
          </template>
        </div>
      </li>
    </ul>
    <p v-if="!devices.length" class="text-sm text-content-tertiary">{{ t.empty }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptErrorProofCheck - 防呆驗證
 *
 * 每班開工前用 OK 樣品與 NG 樣品測試每個防呆裝置：OK 要通過、NG 要被擋下。
 * 全部驗證通過才 ready；任何一個判錯就是防呆失效，要停用設備並通知設備課。
 * 狀態由 v-model 紀錄與 since（本班開始時間）算出，重新整理或換平板都一樣。
 */
import { computed, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import {
  deviceSamples,
  errorProofState,
  startOfDay,
  summarizeErrorProof,
  type ErrorProofDevice,
  type ErrorProofDeviceState,
  type ErrorProofRecord,
  type ErrorProofSample,
  type ErrorProofStatus,
} from '../shared/errorProof'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 驗證紀錄（v-model）；可以只放本班的 */
    modelValue: ErrorProofRecord[]
    /** 要驗證的防呆裝置 */
    devices: ErrorProofDevice[]
    /** 本班開始時間（epoch 毫秒）；之前的紀錄不算。預設今天 0 點 */
    since?: number
    /** 標題，例如站別 */
    title?: string
    /** 目前作業員（記在紀錄裡） */
    operator?: string
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    since: undefined,
    title: '',
    operator: '',
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: ErrorProofRecord[]): void
  /** 記了一筆 */
  (e: 'record', record: ErrorProofRecord, state: ErrorProofDeviceState): void
  /** 防呆失效（樣品判錯） */
  (e: 'fail', device: ErrorProofDevice, record: ErrorProofRecord): void
  /** 一個裝置驗證通過 */
  (e: 'verified', device: ErrorProofDevice): void
  /** 全部裝置驗證通過 */
  (e: 'ready'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.errorProof)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<ErrorProofRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const sinceAt = computed(() => props.since ?? startOfDay())
const states = computed<Record<string, ErrorProofDeviceState>>(() => {
  const out: Record<string, ErrorProofDeviceState> = {}
  for (const d of props.devices) out[d.id] = errorProofState(d, list.value, sinceAt.value)
  return out
})
const summary = computed(() => summarizeErrorProof(props.devices, list.value, sinceAt.value))

const headline = computed(() => {
  const s = summary.value
  if (s.failed) return t.value.headlineFailed(s.failed)
  if (s.ready) return t.value.headlineReady
  return t.value.headlinePending(s.pending)
})

function statusText(s: ErrorProofStatus): string {
  return s === 'verified' ? t.value.verified : s === 'failed' ? t.value.failed : s === 'partial' ? t.value.partial : t.value.pending
}
function chipClass(s: ErrorProofStatus): string {
  if (s === 'verified') return 'bg-success-subtle text-success-on-subtle'
  if (s === 'failed') return 'bg-danger-subtle text-danger-on-subtle'
  if (s === 'partial') return 'bg-warning-subtle text-warning-on-subtle'
  return 'bg-surface-tertiary text-content-secondary'
}
function sampleIcon(r: ErrorProofRecord | undefined): string {
  return !r ? 'radio_button_unchecked' : r.correct ? 'check_circle' : 'cancel'
}
function sampleIconColor(r: ErrorProofRecord | undefined): string {
  return !r ? 'content-tertiary' : r.correct ? 'success' : 'danger'
}
const pad = (n: number) => String(n).padStart(2, '0')
function clock(at: number): string {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 記錄一次樣品測試；correct 為裝置判定正確（OK 通過、NG 擋下） */
function record(deviceId: string, sample: ErrorProofSample, correct: boolean): ErrorProofRecord | null {
  const device = props.devices.find((d) => d.id === deviceId)
  if (!device || props.disabled || !deviceSamples(device).includes(sample)) return null
  const wasReady = summary.value.ready
  const before = states.value[deviceId].status
  const rec: ErrorProofRecord = { deviceId, sample, correct, at: Date.now(), ...(props.operator ? { operator: props.operator } : {}) }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  const state = errorProofState(device, next, sinceAt.value)
  emit('record', rec, state)
  if (!correct) {
    beep.play('ng')
    speak(t.value.failedSpeak(device.name), { politeness: 'assertive' })
    emit('fail', device, rec)
    return rec
  }
  if (state.status === 'verified' && before !== 'verified') {
    emit('verified', device)
    const ready = summarizeErrorProof(props.devices, next, sinceAt.value).ready
    if (ready && !wasReady) {
      beep.play('done')
      speak(t.value.headlineReady)
      emit('ready')
      return rec
    }
    beep.play('ok')
    speak(t.value.verifiedSpeak(device.name))
    return rec
  }
  beep.play('tap')
  return rec
}

defineExpose({ record, states, summary })
</script>
