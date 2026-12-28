<template>
  <div class="flex flex-col gap-3" data-chpt-forklift-check :data-phase="pending ? 'check' : 'scan'">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm font-medium text-content-primary" data-fk-progress>{{ t.progress(checkedCount, fleetList.length) }}</span>
      <span v-if="lockedCount" class="text-sm font-medium text-danger" data-fk-locked-count>{{ t.lockedCount(lockedCount) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-fk-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-fk-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'block' : tone === 'warning' ? 'warning' : tone === 'success' ? 'check_circle' : pending ? 'checklist' : 'forklift' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <form v-if="pending && !disabled" class="flex flex-col gap-3" @submit.prevent="submit()">
        <div class="flex flex-wrap items-end gap-x-3 gap-y-2">
          <div class="w-56 max-w-full">
            <ChptInputNumber v-model="hoursInput" :min="0" :step="0.1" unit="h" :label="t.hours" size="sm" full-width data-fk-hours />
          </div>
          <span class="text-sm text-content-secondary" data-fk-last-hours>{{ pending.hours !== undefined ? t.lastHours(pending.hours) : t.noHours }}</span>
          <span v-if="serviceDue" class="text-sm font-medium text-warning-on-subtle" data-fk-service-hint>{{ t.serviceDue(pending.serviceAt ?? 0) }}</span>
        </div>
        <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.items" data-fk-items>
          <li v-for="item in items" :key="item.id" class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-stroke-light px-3 py-2 last:border-b-0" :data-fk-item="item.id" :data-answer="answers[item.id]">
            <span class="min-w-[10rem] flex-1">
              <span class="block break-words font-medium text-content-primary">
                {{ item.label }}
                <span v-if="item.critical" class="ml-1 rounded bg-danger-subtle px-1.5 py-0.5 text-xs font-medium text-danger-on-subtle">{{ t.critical }}</span>
              </span>
              <span v-if="item.hint" class="block break-words text-xs text-content-secondary">{{ item.hint }}</span>
            </span>
            <span class="ml-auto flex gap-2">
              <ChptButton size="sm" :is-outline="answers[item.id] !== 'ok'" color="success" icon="check" :aria-pressed="answers[item.id] === 'ok'" :data-fk-ok="item.id" @click="answer(item.id, 'ok')">{{ t.ok }}</ChptButton>
              <ChptButton size="sm" :is-outline="answers[item.id] !== 'ng'" color="danger" icon="close" :aria-pressed="answers[item.id] === 'ng'" :data-fk-ng="item.id" @click="answer(item.id, 'ng')">{{ t.ng }}</ChptButton>
            </span>
          </li>
        </ul>
        <ChptInput v-if="verdict.failed.length" v-model="remark" size="sm" full-width :placeholder="t.remark" :aria-label="t.remark" data-fk-remark />
        <div class="flex flex-wrap gap-2">
          <ChptButton type="submit" size="sm" :color="verdict.critical.length ? 'danger' : 'primary'" icon="send" :disabled="!canSubmit" data-fk-submit>{{ verdict.critical.length ? t.submitLock : t.submit }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="done_all" data-fk-all-ok @click="allOk()">{{ t.allOk }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-fk-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
        </div>
      </form>
    </div>

    <form v-if="manual && !disabled && !pending" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-fk-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.start }}</ChptButton>
    </form>

    <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.fleet" data-fk-fleet>
      <li
        v-for="{ f, last, state } in rows"
        :key="f.id"
        class="flex flex-wrap items-start gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 last:border-b-0"
        :class="state === 'current' ? 'bg-accent-subtle' : ''"
        :data-fk-forklift="f.id"
        :data-state="state"
      >
        <ChptIcon :size="20" :color="STATE[state].icon" class="mt-0.5 shrink-0">{{ STATE[state].glyph }}</ChptIcon>
        <span class="min-w-[10rem] flex-1">
          <span class="block break-words font-medium text-content-primary">{{ f.name }}</span>
          <span class="block break-words text-xs text-content-secondary">{{ f.id }}<template v-if="f.model"> · {{ f.model }}</template><template v-if="f.hours !== undefined"> · {{ f.hours }} h</template></span>
          <span v-if="state === 'locked' && f.lockReason" class="block break-words text-xs font-medium text-danger" :data-fk-lock-reason="f.id">{{ f.lockReason }}</span>
          <span v-else-if="state === 'defects' && last" class="block break-words text-xs font-medium text-warning-on-subtle" :data-fk-defects="f.id">{{ labelsOf(last.failed) }}</span>
        </span>
        <span class="ml-auto flex items-center gap-2">
          <span class="text-right text-xs" :class="STATE[state].text" :data-fk-status="f.id">{{ statusText(state, last) }}</span>
          <ChptButton v-if="state === 'locked' && !disabled" size="sm" is-outline color="secondary" icon="lock_open" :data-fk-release="f.id" @click="release(f.id)">{{ t.release }}</ChptButton>
        </span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptForkliftCheck - 堆高機班前點檢
 *
 * 掃車號、抄小時表、逐項點檢；關鍵項目不合格就停用這台車（v-model:fleet 更新 lockedOut），
 * 一般項目不合格可以使用但列為待修。小時表到 serviceAt 送出 service-due。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkForkliftStart,
  checkForkliftSubmit,
  findForklift,
  forkliftServiceDue,
  forkliftVerdict,
  lastForkliftInspection,
  type Forklift,
  type ForkliftAnswer,
  type ForkliftCheckItem,
  type ForkliftInspection,
  type ForkliftRejectKind,
} from '../shared/forkliftCheck'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 點檢紀錄（v-model） */
    modelValue: ForkliftInspection[]
    /** 堆高機清單（v-model:fleet，停用／放行與小時表會更新） */
    fleet: Forklift[]
    /** 點檢項目 */
    items: ForkliftCheckItem[]
    /** 點檢人 */
    operator?: string
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    operator: '',
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', log: ForkliftInspection[]): void
  (e: 'update:fleet', fleet: Forklift[]): void
  /** 送出一次點檢 */
  (e: 'inspect', inspection: ForkliftInspection): void
  /** 關鍵項目不合格，停用 */
  (e: 'lockout', forklift: Forklift, inspection: ForkliftInspection): void
  /** 維修後放行 */
  (e: 'release', forklift: Forklift): void
  /** 小時表到了保養點 */
  (e: 'service-due', forklift: Forklift, hours: number): void
  /** 被擋下 */
  (e: 'reject', kind: ForkliftRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.forkliftCheck)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const log = shallowRef<ForkliftInspection[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (log.value = v),
)
const fleetList = shallowRef<Forklift[]>(props.fleet)
watch(
  () => props.fleet,
  (v) => (fleetList.value = v),
)
function commitFleet(next: Forklift[]): void {
  fleetList.value = next
  emit('update:fleet', next)
}
function patchForklift(id: string, patch: Partial<Forklift>): Forklift {
  const current = findForklift(fleetList.value, id) as Forklift
  const updated = { ...current, ...patch }
  commitFleet(fleetList.value.map((f) => (f === current ? updated : f)))
  return updated
}

const pending = useHeldItem(() => fleetList.value, (f) => f.id)
const answers = ref<Record<string, ForkliftAnswer>>({})
const hoursInput = ref<number | null>(null)
const remark = ref('')
const verdict = computed(() => forkliftVerdict(props.items, answers.value))
const serviceDue = computed(() => !!pending.value && hoursInput.value !== null && forkliftServiceDue(pending.value, hoursInput.value))
const canSubmit = computed(() => verdict.value.complete && hoursInput.value !== null && (!verdict.value.failed.length || !!remark.value.trim()))

type RowState = 'locked' | 'pass' | 'defects' | 'current' | 'unchecked'
const rows = computed(() =>
  fleetList.value.map((f) => {
    const last = lastForkliftInspection(log.value, f)
    const state: RowState =
      f.lockedOut ? 'locked'
      : pending.value?.id === f.id ? 'current'
      : !last ? 'unchecked'
      : last.failed.length ? 'defects'
      : 'pass'
    return { f, last, state }
  }),
)
const checkedCount = computed(() => rows.value.filter((r) => r.last).length)
const lockedCount = computed(() => fleetList.value.filter((f) => f.lockedOut).length)
const labelsOf = (ids: readonly string[]) => ids.map((id) => props.items.find((i) => i.id === id)?.label ?? id).join('、')

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function statusText(state: RowState, last: ForkliftInspection | null): string {
  if (state === 'locked') return t.value.locked
  if (state === 'current') return t.value.checking
  if (!last) return t.value.unchecked
  const who = last.by ? ` · ${last.by}` : ''
  return state === 'defects' ? `${t.value.defects(last.failed.length)} · ${clock(last.at)}${who}` : `${t.value.passed} · ${clock(last.at)}${who}`
}

const STATE: Record<RowState, { icon: string; glyph: string; text: string }> = {
  locked: { icon: 'danger', glyph: 'block', text: 'font-medium text-danger' },
  pass: { icon: 'success', glyph: 'check_circle', text: 'text-content-secondary' },
  defects: { icon: 'warning', glyph: 'build', text: 'font-medium text-warning-on-subtle' },
  current: { icon: 'accent', glyph: 'checklist', text: 'font-medium text-accent' },
  unchecked: { icon: 'content-tertiary', glyph: 'radio_button_unchecked', text: 'text-content-tertiary' },
}
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  warning: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const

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
const prompt = computed(() => (pending.value ? t.value.checkPrompt(pending.value.name, verdict.value.answered, verdict.value.total) : t.value.scan))

function reject(kind: ForkliftRejectKind, code: string): null {
  beep.play('ng')
  const f = findForklift(fleetList.value, code)
  const name = f?.name ?? code
  const text =
    kind === 'unknown' ? t.value.unknown(code)
    : kind === 'lockedOut' ? t.value.lockedOut(name, f?.lockReason ?? '')
    : kind === 'noHours' ? t.value.noHours
    : kind === 'hoursBackward' ? t.value.hoursBackward(f?.hours ?? 0)
    : kind === 'incomplete' ? t.value.incomplete(props.items.length - verdict.value.answered)
    : t.value.needRemark
  show(text, 'danger')
  emit('reject', kind, code)
  return null
}

function reset(): void {
  pending.value = null
  answers.value = {}
  hoursInput.value = null
  remark.value = ''
}

/** 掃車號開始點檢 */
function scan(raw: string): Forklift | null {
  const code = raw.trim()
  if (!code || props.disabled || pending.value) return null
  const kind = checkForkliftStart(fleetList.value, code)
  if (kind) return reject(kind, code)
  reset()
  const f = findForklift(fleetList.value, code) as Forklift
  pending.value = f
  flash.value = null
  beep.play('ok')
  speak(t.value.checkPrompt(f.name, 0, props.items.length))
  return f
}

/** 回答一個項目 */
function answer(itemId: string, value: ForkliftAnswer): void {
  if (!pending.value || props.disabled || !props.items.some((i) => i.id === itemId)) return
  answers.value = { ...answers.value, [itemId]: value }
}

/** 全部項目設為合格 */
function allOk(): void {
  if (!pending.value || props.disabled) return
  answers.value = Object.fromEntries(props.items.map((i) => [i.id, 'ok' as const]))
}

/** 送出點檢；hours / note 可由程式帶入 */
function submit(hours?: number, note?: string): ForkliftInspection | null {
  const f = pending.value
  if (!f || props.disabled) return null
  if (hours !== undefined) hoursInput.value = hours
  if (note !== undefined) remark.value = note
  const kind = checkForkliftSubmit(f, props.items, answers.value, hoursInput.value, remark.value)
  if (kind) return reject(kind, f.id)
  const h = hoursInput.value as number
  const v = verdict.value
  const text = remark.value.trim()
  const inspection: ForkliftInspection = {
    forklift: f.id,
    at: Date.now(),
    hours: h,
    answers: { ...answers.value },
    failed: v.failed,
    critical: v.critical,
    pass: v.pass,
    ...(text ? { remark: text } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const due = forkliftServiceDue(f, h)
  const updated = patchForklift(f.id, v.critical.length ? { hours: h, lockedOut: true, lockReason: t.value.lockReason(labelsOf(v.critical)) } : { hours: h })
  log.value = [...log.value, inspection]
  emit('update:modelValue', log.value)
  reset()
  emit('inspect', inspection)
  if (v.critical.length) {
    beep.play('ng')
    show(t.value.lockedNow(f.name, labelsOf(v.critical)), 'danger')
    emit('lockout', updated, inspection)
  } else if (v.failed.length) {
    beep.play('ok')
    show(t.value.passWithDefects(f.name, v.failed.length), 'warning')
  } else {
    beep.play('done')
    show(due ? t.value.passServiceDue(f.name) : t.value.pass(f.name), due ? 'warning' : 'success')
  }
  if (due) emit('service-due', updated, h)
  return inspection
}

/** 取消目前的點檢 */
function cancel(): void {
  reset()
  flash.value = null
}

/** 維修後放行停用中的車 */
function release(id: string): Forklift | null {
  if (props.disabled) return null
  const f = findForklift(fleetList.value, id)
  if (!f?.lockedOut) return null
  const updated = patchForklift(f.id, { lockedOut: false, lockReason: undefined })
  emit('release', updated)
  show(t.value.released(f.name), 'success')
  return updated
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

defineExpose({ scan, answer, allOk, submit, cancel, release })
</script>
