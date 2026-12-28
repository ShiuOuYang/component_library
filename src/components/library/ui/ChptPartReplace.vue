<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-part-replace :data-step="step">
    <ol class="flex flex-wrap gap-x-1 gap-y-2 text-xs sm:text-sm" :aria-label="t.region" data-part-steps>
      <li
        v-for="(s, i) in visibleSteps"
        :key="s"
        class="flex items-center gap-1 rounded-full px-2.5 py-1 font-medium"
        :class="stepClass(s)"
        :aria-current="s === step ? 'step' : undefined"
        :data-part-step="s"
      >
        <span>{{ i + 1 }}</span>
        <span>{{ stepLabel(s) }}</span>
      </li>
    </ol>

    <div class="flex flex-col gap-3 rounded-lg border-2 p-4" :class="step === 'done' ? 'border-success-subtle-border bg-success-subtle' : 'border-stroke-focus bg-surface-primary'" role="status" data-part-panel>
      <!-- 已掃的資料 -->
      <dl v-if="serial" class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm" data-part-context>
        <dt class="text-content-secondary">{{ t.serialLabel }}</dt>
        <dd class="break-all font-mono font-semibold text-content-primary" data-part-serial>{{ serial }}</dd>
        <template v-if="position">
          <dt class="text-content-secondary">{{ t.positionLabel }}</dt>
          <dd class="font-semibold text-content-primary" data-part-position>{{ positionName(position) }}</dd>
        </template>
        <template v-if="oldPart">
          <dt class="text-content-secondary">{{ t.oldLabel }}</dt>
          <dd class="break-all font-mono text-content-primary" data-part-old>{{ oldPart }}</dd>
        </template>
        <template v-if="newPart">
          <dt class="text-content-secondary">{{ t.newLabel }}</dt>
          <dd class="break-all font-mono text-content-primary" data-part-new>{{ newPart }}</dd>
        </template>
      </dl>

      <p v-if="step !== 'position' && step !== 'reason' && step !== 'done'" class="flex items-center gap-2 text-lg font-medium text-content-primary" data-part-prompt>
        <ChptIcon :size="28" color="accent">qr_code_scanner</ChptIcon>
        {{ prompt }}
      </p>
      <p v-if="step === 'old' && expectedOld" class="text-sm text-content-secondary" data-part-expected>{{ t.current(expectedOld) }}</p>
      <p v-if="step === 'new' && position?.pattern" class="text-sm text-content-secondary" data-part-pattern>{{ t.patternHint(position.pattern) }}</p>

      <!-- 選位置 -->
      <template v-if="step === 'position'">
        <p class="text-base font-medium text-content-primary">{{ t.choosePosition }}</p>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <button
            v-for="p in positions"
            :key="p.id"
            type="button"
            class="flex min-h-14 flex-col items-start justify-center rounded-lg border border-stroke-default bg-surface-primary px-3 py-2 text-left hover:border-stroke-focus hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-50 aria-disabled:opacity-50"
            v-disabled="disabled"
            :data-part-choose="p.id"
            @click="choose(p.id)"
          >
            <span class="font-semibold text-content-primary">{{ p.label || p.id }}</span>
            <span v-if="p.label" class="font-mono text-xs text-content-tertiary">{{ p.id }}</span>
            <span v-if="replacedCount(p.id)" class="text-xs text-content-secondary">{{ t.replacedTimes(replacedCount(p.id)) }}</span>
          </button>
        </div>
      </template>

      <!-- 選原因 -->
      <template v-if="step === 'reason'">
        <p class="text-base font-medium text-content-primary">{{ t.pickReason }}</p>
        <div class="flex flex-wrap gap-2">
          <ChptButton v-for="r in reasons" :key="r" is-outline color="primary" :disabled="disabled" :data-part-reason="r" @click="pickReason(r)">{{ r }}</ChptButton>
        </div>
      </template>

      <!-- 完成 -->
      <template v-if="step === 'done' && last">
        <p class="flex items-center gap-2 text-lg font-bold text-success" data-part-done>
          <ChptIcon :size="28" color="success">check_circle</ChptIcon>
          {{ t.done(positionName(findPosition(last.position))) }}
        </p>
        <div v-if="!disabled" class="flex flex-wrap gap-2">
          <ChptButton v-if="positions.length > 1" color="primary" icon="build" data-part-again @click="again">{{ t.again }}</ChptButton>
          <ChptButton is-outline color="secondary" icon="arrow_forward" data-part-next @click="reset">{{ t.next }}</ChptButton>
        </div>
      </template>

      <p v-if="flash" class="flex items-center gap-1.5 text-sm font-medium" :class="flash.tone === 'danger' ? 'text-danger' : 'text-warning-on-subtle'" data-part-message>
        <ChptIcon :size="18" :color="flash.tone === 'danger' ? 'danger' : 'warning'">{{ flash.tone === 'danger' ? 'error' : 'warning' }}</ChptIcon>
        {{ flash.text }}
      </p>

      <div v-if="!disabled && step !== 'serial' && step !== 'done'">
        <ChptButton size="sm" is-outline color="secondary" icon="arrow_back" data-part-back @click="back">{{ t.back }}</ChptButton>
      </div>
    </div>

    <form v-if="manual && !disabled && step !== 'position' && step !== 'reason'" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="prompt" :aria-label="prompt" data-part-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="showHistory && serial" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.historyTitle" data-part-history>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.historyTitle }}</h4>
      <ul v-if="serialHistory.length" class="divide-y divide-stroke-light text-sm">
        <li v-for="r in serialHistory" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2" :data-part-row="r.position">
          <span class="font-mono text-xs text-content-tertiary">{{ dateTime(r.at) }}</span>
          <span class="font-medium text-content-primary">{{ positionName(findPosition(r.position)) }}</span>
          <span class="flex min-w-0 flex-wrap items-center gap-1 break-all font-mono text-xs text-content-secondary">
            <span class="line-through">{{ r.oldPart }}</span>
            <ChptIcon :size="14" color="content-tertiary">arrow_forward</ChptIcon>
            <span class="text-content-primary">{{ r.newPart }}</span>
          </span>
          <span v-if="r.reason" class="text-xs text-content-secondary">{{ r.reason }}</span>
        </li>
      </ul>
      <p v-else class="px-3 py-2 text-sm text-content-tertiary">{{ t.historyEmpty }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptPartReplace - 維修換件
 *
 * 掃產品序號 → 選位置 → 掃拆下的舊零件 → 掃換上的新零件（→ 選維修原因）→ 記錄。
 * 新零件要符合位置的序號規則、不能是用過的序號；舊零件要和紀錄裡裝在該位置的一致。
 */
import { computed, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { checkNewPart, checkOldPart, currentPart, matchPartPattern, replacementsOf, type PartPosition, type PartRejectKind, type PartReplacement } from '../shared/partReplace'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 換件紀錄（v-model） */
    modelValue: PartReplacement[]
    /** 可以換的位置 */
    positions: PartPosition[]
    /** 維修原因；有給時換件前要選一個 */
    reasons?: string[]
    /** 產品序號規則（* 為萬用字元）；沒給不檢查 */
    serialPattern?: string
    /** 舊零件和紀錄不一致時擋下；false 只提醒 */
    strictOld?: boolean
    /** 標題 */
    title?: string
    /** 維修人員（記在紀錄裡） */
    operator?: string
    /** 顯示這台產品的換件紀錄 */
    showHistory?: boolean
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    reasons: () => [],
    serialPattern: '',
    strictOld: true,
    title: '',
    operator: '',
    showHistory: true,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', history: PartReplacement[]): void
  /** 掃到產品序號 */
  (e: 'serial', serial: string): void
  /** 完成一次換件 */
  (e: 'replace', record: PartReplacement): void
  /** 被擋下：新零件不符規則、用過的零件、新舊相同、舊零件和紀錄不一致、產品序號不符、查無位置 */
  (e: 'reject', kind: PartRejectKind | 'serial' | 'position', code: string, position: PartPosition | null): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.partReplace)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<PartReplacement[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

type Step = 'serial' | 'position' | 'old' | 'new' | 'reason' | 'done'
const step = ref<Step>('serial')
const serial = ref('')
const position = useHeldItem(() => props.positions, (p) => p.id)
const oldPart = ref('')
const newPart = ref('')
const last = shallowRef<PartReplacement | null>(null)

const visibleSteps = computed<Step[]>(() => {
  const s: Step[] = ['serial']
  if (props.positions.length > 1) s.push('position')
  s.push('old', 'new')
  if (props.reasons.length) s.push('reason')
  return s
})
const order: Step[] = ['serial', 'position', 'old', 'new', 'reason', 'done']
function stepLabel(s: Step): string {
  return { serial: t.value.stepSerial, position: t.value.stepPosition, old: t.value.stepOld, new: t.value.stepNew, reason: t.value.stepReason, done: '' }[s]
}
function stepClass(s: Step): string {
  if (s === step.value) return 'bg-accent text-content-on-solid'
  if (order.indexOf(s) < order.indexOf(step.value)) return 'bg-success-subtle text-success'
  return 'bg-surface-tertiary text-content-secondary'
}

const prompt = computed(() => {
  if (step.value === 'old') return t.value.scanOld
  if (step.value === 'new') return t.value.scanNew
  return t.value.scanSerial
})

const serialHistory = computed(() => (serial.value ? replacementsOf(list.value, serial.value).reverse() : []))
const expectedOld = computed(() => (serial.value && position.value ? currentPart(list.value, serial.value, position.value.id) : null))

function findPosition(id: string): PartPosition | null {
  return props.positions.find((p) => p.id.toUpperCase() === id.trim().toUpperCase()) ?? null
}
function positionName(p: PartPosition | null): string {
  return p ? p.label || p.id : ''
}
function replacedCount(id: string): number {
  return serialHistory.value.filter((r) => r.position.toUpperCase() === id.toUpperCase()).length
}
const pad = (n: number) => String(n).padStart(2, '0')
function dateTime(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const flash = shallowRef<{ text: string; tone: 'danger' | 'warning' } | null>(null)
function show(text: string, tone: 'danger' | 'warning'): void {
  flash.value = { text, tone }
  speak(text, { politeness: 'assertive' })
}
function reject(kind: PartRejectKind | 'serial' | 'position', code: string, text: string): void {
  beep.play('ng')
  show(text, 'danger')
  emit('reject', kind, code, position.value)
}

function goPosition(): void {
  position.value = null
  oldPart.value = ''
  newPart.value = ''
  if (props.positions.length === 1) {
    choose(props.positions[0]!.id)
    return
  }
  step.value = 'position'
  speak(t.value.choosePosition)
}

/** 選位置 */
function choose(id: string): boolean {
  if (props.disabled || !serial.value) return false
  const p = findPosition(id)
  if (!p) return false
  position.value = p
  oldPart.value = ''
  newPart.value = ''
  flash.value = null
  step.value = 'old'
  speak(`${positionName(p)}: ${t.value.scanOld}`)
  return true
}

let seq = 0
function record(reason?: string): PartReplacement | null {
  const p = position.value
  if (!p || !oldPart.value || !newPart.value) return null
  const at = Date.now()
  seq += 1
  const rec: PartReplacement = {
    id: `${serial.value}-${p.id}-${at}-${seq}`,
    serial: serial.value,
    position: p.id,
    oldPart: oldPart.value,
    newPart: newPart.value,
    at,
    ...(reason ? { reason } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('replace', rec)
  last.value = rec
  step.value = 'done'
  beep.play('ok')
  flash.value = null
  speak(t.value.replaced(positionName(p), rec.oldPart, rec.newPart))
  return rec
}

/** 選維修原因並記錄 */
function pickReason(reason: string): PartReplacement | null {
  if (props.disabled || step.value !== 'reason') return null
  return record(reason)
}

/** 掃描：依目前步驟當作產品序號、位置代號、舊零件或新零件 */
function scan(raw: string): void {
  const code = raw.trim()
  if (!code || props.disabled) return
  if (step.value === 'serial' || step.value === 'done') {
    if (props.serialPattern && !matchPartPattern(code, props.serialPattern)) {
      position.value = null
      reject('serial', code, t.value.rejectSerial(code))
      return
    }
    serial.value = code
    last.value = null
    flash.value = null
    beep.play('tap')
    emit('serial', code)
    goPosition()
    return
  }
  if (step.value === 'position') {
    if (!choose(code)) reject('position', code, t.value.unknownPosition(code))
    return
  }
  const p = position.value!
  if (step.value === 'old') {
    if (!checkOldPart(list.value, serial.value, p.id, code)) {
      const expected = expectedOld.value ?? ''
      if (props.strictOld) {
        reject('oldMismatch', code, t.value.rejectOld(code, expected))
        return
      }
      oldPart.value = code
      step.value = 'new'
      beep.play('warn')
      show(t.value.oldWarn(expected), 'warning')
      return
    }
    oldPart.value = code
    flash.value = null
    step.value = 'new'
    beep.play('tap')
    speak(t.value.scanNew)
    return
  }
  if (step.value === 'new') {
    const kind = checkNewPart(list.value, p, oldPart.value, code)
    if (kind) {
      const text = kind === 'same' ? t.value.rejectSame : kind === 'pattern' ? t.value.rejectPattern(code, p.pattern ?? '') : t.value.rejectUsed(code)
      reject(kind, code, text)
      return
    }
    newPart.value = code
    if (props.reasons.length) {
      flash.value = null
      step.value = 'reason'
      beep.play('tap')
      speak(t.value.pickReason)
      return
    }
    record()
  }
}

/** 回上一步 */
function back(): void {
  flash.value = null
  if (step.value === 'reason') {
    newPart.value = ''
    step.value = 'new'
  } else if (step.value === 'new') {
    oldPart.value = ''
    step.value = 'old'
  } else if (step.value === 'old' && props.positions.length > 1) {
    position.value = null
    step.value = 'position'
  } else {
    reset()
  }
}

/** 同一台換下一個位置 */
function again(): void {
  if (!serial.value) return
  flash.value = null
  goPosition()
}

/** 下一台 */
function reset(): void {
  step.value = 'serial'
  serial.value = ''
  position.value = null
  oldPart.value = ''
  newPart.value = ''
  last.value = null
  flash.value = null
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => scan(code),
  enabled: () => props.listen && !props.disabled,
})

defineExpose({ scan, choose, pickReason, back, again, reset, step, serial, position })
</script>
