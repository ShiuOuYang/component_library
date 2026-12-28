<template>
  <div class="flex flex-col gap-3" data-chpt-patrol-route :data-phase="pending ? 'confirm' : 'scan'" :data-complete="progress.complete || undefined">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm font-medium text-content-primary" data-patrol-progress>{{ t.progress(progress.done, progress.total) }}</span>
      <span v-if="progress.abnormal" class="text-sm font-medium text-danger" data-patrol-abnormal-count>{{ t.abnormalCount(progress.abnormal) }}</span>
      <span v-if="progress.skipped.length" class="text-sm font-medium text-warning-on-subtle" data-patrol-skipped-count>{{ t.skippedCount(progress.skipped.length) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-patrol-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-patrol-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'warning' ? 'warning' : tone === 'success' ? 'check_circle' : pending ? 'fact_check' : 'location_on' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <p v-if="pending?.hint && !flash" class="text-sm text-content-secondary" data-patrol-hint>{{ pending.hint }}</p>
      <div v-if="pending && !disabled" class="flex flex-col gap-2" data-patrol-confirm>
        <div class="flex flex-wrap gap-2">
          <ChptButton size="sm" color="primary" icon="check" data-patrol-ok @click="record(true)">{{ t.ok }}</ChptButton>
          <ChptButton size="sm" :is-outline="!abnormalMode" color="danger" icon="report" data-patrol-abnormal @click="abnormalMode = true">{{ t.abnormal }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-patrol-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
        </div>
        <form v-if="abnormalMode" class="flex flex-wrap gap-2" @submit.prevent="record(false)">
          <div class="min-w-[12rem] flex-1">
            <ChptInput v-model="remark" size="sm" full-width :placeholder="t.remark" :aria-label="t.remark" data-patrol-remark />
          </div>
          <ChptButton type="submit" size="sm" color="danger" icon="send" :disabled="!remark.trim()" data-patrol-abnormal-submit>{{ t.recordAbnormal }}</ChptButton>
        </form>
      </div>
    </div>

    <form v-if="manual && !disabled && !pending" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-patrol-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <ol class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.route" data-patrol-route>
      <li
        v-for="(p, i) in points"
        :key="p.id"
        class="flex items-start gap-3 border-b border-stroke-light px-3 py-2 last:border-b-0"
        :class="states[i] === 'next' ? 'bg-accent-subtle' : ''"
        :data-patrol-point="p.id"
        :data-state="states[i]"
      >
        <ChptIcon :size="20" :color="STATE[states[i]].icon" class="mt-0.5 shrink-0">{{ STATE[states[i]].glyph }}</ChptIcon>
        <span class="min-w-0 flex-1">
          <span class="block break-words font-medium text-content-primary">{{ i + 1 }}. {{ p.name }}</span>
          <span class="block break-words text-xs text-content-secondary">{{ p.id }}<template v-if="p.area"> · {{ p.area }}</template></span>
          <span v-if="hitFor(p)?.remark" class="block break-words text-xs font-medium text-danger" :data-patrol-remark-of="p.id">{{ hitFor(p)?.remark }}</span>
        </span>
        <span class="whitespace-nowrap text-right text-xs tabular-nums" :class="states[i] === 'skipped' ? 'font-medium text-warning-on-subtle' : 'text-content-secondary'" :data-patrol-time="p.id">
          {{ timeText(p, i) }}
        </span>
      </li>
    </ol>

    <div v-if="list.length && !disabled" class="flex flex-wrap gap-2">
      <ChptButton :color="progress.complete ? 'primary' : 'secondary'" :is-outline="!progress.complete" icon="flag" data-patrol-finish @click="finish()">{{ progress.complete ? t.finish : t.finishEarly }}</ChptButton>
      <ChptButton is-outline color="secondary" icon="undo" data-patrol-undo @click="undo()">{{ t.undo }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptPatrolRoute - 巡邏打點
 *
 * 依路線順序掃描各檢查點的標籤，每一點選正常或異常（異常要寫說明）；
 * ordered 時擋下跳點，否則跳過的點標為漏掃。全部掃完送出 complete，按結束巡邏送出 finish 與漏點、異常清單。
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
  checkPatrolHit,
  findCheckpoint,
  patrolPointStates,
  patrolProgress,
  patrolResult,
  type PatrolCheckpoint,
  type PatrolHit,
  type PatrolPointState,
  type PatrolRejectKind,
  type PatrolResult,
} from '../shared/patrolRoute'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 這一趟的打點紀錄（v-model） */
    modelValue: PatrolHit[]
    /** 路線上的檢查點（依順序） */
    points: PatrolCheckpoint[]
    /** 必須依順序掃描 */
    ordered?: boolean
    /** 巡邏人 */
    operator?: string
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    ordered: true,
    operator: '',
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', hits: PatrolHit[]): void
  /** 打一點 */
  (e: 'hit', hit: PatrolHit): void
  /** 撤銷最後一點 */
  (e: 'undo', hit: PatrolHit): void
  /** 被擋下 */
  (e: 'reject', kind: PatrolRejectKind, code: string): void
  /** 全部檢查點都掃完 */
  (e: 'complete', hits: PatrolHit[]): void
  /** 按結束巡邏 */
  (e: 'finish', result: PatrolResult): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.patrolRoute)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<PatrolHit[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: PatrolHit[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const states = computed(() => patrolPointStates(props.points, list.value))
const progress = computed(() => patrolProgress(props.points, list.value))
const hitFor = (p: PatrolCheckpoint) => list.value.find((h) => h.checkpoint.toUpperCase() === p.id.toUpperCase())

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function timeText(p: PatrolCheckpoint, i: number): string {
  const h = hitFor(p)
  if (h) return clock(h.at)
  if (states.value[i] === 'skipped') return t.value.skipped
  return ''
}

const STATE: Record<PatrolPointState, { icon: string; glyph: string }> = {
  done: { icon: 'success', glyph: 'check_circle' },
  abnormal: { icon: 'danger', glyph: 'report' },
  next: { icon: 'accent', glyph: 'my_location' },
  pending: { icon: 'content-tertiary', glyph: 'radio_button_unchecked' },
  skipped: { icon: 'warning', glyph: 'do_not_disturb_on' },
}
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  warning: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const

const pending = useHeldItem(() => props.points, (p) => p.id)
const abnormalMode = ref(false)
const remark = ref('')

type Tone = 'danger' | 'warning' | 'success'
const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: Tone): void {
  flash.value = { text, tone }
  speak(text, tone === 'success' ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
const tone = computed<keyof typeof TONE>(() => {
  if (flash.value) return flash.value.tone
  return pending.value ? 'info' : 'neutral'
})
const prompt = computed(() => {
  if (pending.value) return t.value.confirm(pending.value.name)
  if (progress.value.complete) return t.value.allDone
  const next = progress.value.next
  return next ? t.value.goTo(next.name) : t.value.scan
})

function reject(kind: PatrolRejectKind, code: string): null {
  beep.play('ng')
  const point = findCheckpoint(props.points, code)
  const text =
    kind === 'unknown' ? t.value.unknown(code)
    : kind === 'duplicate' ? t.value.duplicate(point?.name ?? code)
    : t.value.outOfOrder(point?.name ?? code, progress.value.next?.name ?? '')
  show(text, 'danger')
  emit('reject', kind, code)
  return null
}

/** 掃描檢查點標籤 */
function scan(raw: string): PatrolCheckpoint | null {
  const code = raw.trim()
  if (!code || props.disabled || pending.value) return null
  const kind = checkPatrolHit(props.points, list.value, code, props.ordered)
  if (kind) return reject(kind, code)
  const point = findCheckpoint(props.points, code) as PatrolCheckpoint
  pending.value = point
  abnormalMode.value = false
  remark.value = ''
  flash.value = null
  beep.play('ok')
  speak(t.value.confirm(point.name))
  return point
}

/** 記錄目前這一點：正常或異常（異常要有說明） */
function record(ok: boolean, note?: string): PatrolHit | null {
  const p = pending.value
  if (!p || props.disabled) return null
  const text = (note ?? remark.value).trim()
  if (!ok && !text) {
    abnormalMode.value = true
    return null
  }
  const hit: PatrolHit = {
    checkpoint: p.id,
    at: Date.now(),
    ok,
    ...(!ok ? { remark: text } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const wasComplete = progress.value.complete
  commit([...list.value, hit])
  pending.value = null
  abnormalMode.value = false
  remark.value = ''
  emit('hit', hit)
  if (progress.value.complete && !wasComplete) {
    beep.play('done')
    show(t.value.allDone, 'success')
    emit('complete', list.value)
  } else if (ok) {
    beep.play('ok')
    show(t.value.recorded(p.name), 'success')
  } else {
    beep.play('ng')
    show(t.value.recordedAbnormal(p.name), 'warning')
  }
  return hit
}

/** 取消目前這一點 */
function cancel(): void {
  pending.value = null
  abnormalMode.value = false
  remark.value = ''
  flash.value = null
}

/** 撤銷最後一點 */
function undo(): PatrolHit | null {
  if (props.disabled) return null
  const last = list.value[list.value.length - 1]
  if (!last) return null
  commit(list.value.slice(0, -1))
  emit('undo', last)
  show(t.value.undone(findCheckpoint(props.points, last.checkpoint)?.name ?? last.checkpoint), 'success')
  return last
}

/** 結束巡邏 */
function finish(): PatrolResult | null {
  if (props.disabled || !list.value.length) return null
  const result = patrolResult(props.points, list.value)
  emit('finish', result)
  beep.play('done')
  if (result.missing.length || result.abnormal.length) show(t.value.finishedWithIssues(result.missing.length, result.abnormal.length), 'warning')
  else show(t.value.finished(result.minutes), 'success')
  return result
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled && !pending.value,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, record, cancel, undo, finish, progress })
</script>
