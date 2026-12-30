<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-esd-check :data-phase="phase">
    <div class="flex flex-col gap-3 rounded-lg border-2 p-4" :class="frameClass" role="status" data-esd-panel>
      <template v-if="phase === 'idle'">
        <div class="flex items-center gap-2 text-lg font-medium text-content-secondary">
          <ChptIcon :size="28" color="current">badge</ChptIcon>
          {{ t.idle }}
        </div>
        <div v-if="title" class="text-sm text-content-tertiary">{{ title }}</div>
      </template>

      <template v-else-if="person && current">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span class="text-2xl font-bold text-content-primary" data-esd-name>{{ person.name || person.id }}</span>
          <span v-if="person.name" class="font-mono text-sm text-content-secondary">{{ person.id }}</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="chipClass(current.state)" data-esd-chip>{{ stateText(current) }}</span>
        </div>

        <!-- 有效：可以直接進站 -->
        <template v-if="phase === 'status'">
          <p class="flex items-center gap-2 text-lg font-bold text-success" data-esd-allowed>
            <ChptIcon :size="26" color="success">verified_user</ChptIcon>
            {{ t.allowed(clock(current.expiresAt ?? 0)) }}
          </p>
          <div v-if="!disabled" class="flex flex-wrap gap-2">
            <ChptButton size="sm" is-outline icon="replay" data-esd-retest @click="phase = 'test'">{{ t.retest }}</ChptButton>
            <ChptButton size="sm" is-outline color="secondary" icon="close" data-esd-cancel @click="cancel">{{ t.done }}</ChptButton>
          </div>
        </template>

        <!-- 測試 -->
        <template v-else-if="phase === 'test'">
          <p class="text-sm text-content-secondary">{{ t.testHint }}</p>
          <div v-for="k in kinds" :key="k" class="flex flex-wrap items-center gap-2" :data-esd-kind="k">
            <span class="flex min-w-[7rem] flex-1 items-center gap-1.5 font-medium text-content-primary">
              <ChptIcon :size="22" color="content-secondary">{{ k === 'wrist' ? 'watch' : 'footprint' }}</ChptIcon>
              {{ k === 'wrist' ? t.wrist : t.foot }}
            </span>
            <div class="flex gap-2" role="radiogroup" :aria-label="k === 'wrist' ? t.wrist : t.foot">
              <button
                type="button"
                role="radio"
                :aria-checked="results[k] === true"
                class="min-h-11 min-w-[5.5rem] rounded-lg border-2 px-3 text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                :class="results[k] === true ? 'border-success bg-success-solid text-content-on-solid' : 'border-success bg-surface-primary text-success'"
                v-disabled="disabled"
                :data-esd-pass="k"
                @click="results[k] = true"
              >PASS</button>
              <button
                type="button"
                role="radio"
                :aria-checked="results[k] === false"
                class="min-h-11 min-w-[5.5rem] rounded-lg border-2 px-3 text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                :class="results[k] === false ? 'border-danger bg-danger text-content-on-solid' : 'border-danger bg-surface-primary text-danger'"
                v-disabled="disabled"
                :data-esd-fail="k"
                @click="results[k] = false"
              >FAIL</button>
            </div>
          </div>
          <div v-if="!disabled" class="flex flex-wrap gap-2">
            <ChptButton icon="check" :disabled="!complete" data-esd-submit @click="submit()">{{ t.submit }}</ChptButton>
            <ChptButton is-outline color="secondary" icon="close" data-esd-cancel @click="cancel">{{ t.cancel }}</ChptButton>
          </div>
        </template>

        <!-- 結果 -->
        <template v-else-if="phase === 'result' && lastRecord">
          <p v-if="lastRecord.pass" class="flex items-center gap-2 text-xl font-bold text-success" data-esd-result="pass">
            <ChptIcon :size="30" color="success">check_circle</ChptIcon>
            {{ t.passed(clock(current.expiresAt ?? 0)) }}
          </p>
          <template v-else>
            <p class="flex items-center gap-2 text-xl font-bold text-danger" data-esd-result="fail">
              <ChptIcon :size="30" color="danger">cancel</ChptIcon>
              {{ t.failed(failedNames) }}
            </p>
            <p class="text-sm text-danger-on-subtle">{{ t.failedHint }}</p>
          </template>
          <div v-if="!disabled" class="flex flex-wrap gap-2">
            <ChptButton v-if="!lastRecord.pass" size="sm" icon="replay" data-esd-retry @click="retry">{{ t.retry }}</ChptButton>
            <ChptButton size="sm" is-outline color="secondary" icon="arrow_forward" data-esd-next @click="cancel">{{ t.next }}</ChptButton>
          </div>
        </template>
      </template>
    </div>

    <p v-if="flash" class="rounded-md bg-danger-subtle px-3 py-2 text-sm font-medium text-danger-on-subtle" role="alert" data-esd-message>{{ flash }}</p>

    <form v-if="manual && !disabled && phase === 'idle'" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="badge" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-esd-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.confirm }}</ChptButton>
    </form>

    <section v-if="showRoster" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.roster" data-esd-roster>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.roster }}</h4>
      <ul v-if="roster.length" ref="listEl" class="divide-y divide-stroke-light text-sm">
        <template v-for="{ key, gap, row: s, index } in shown.items" :key="key">
          <li v-if="gap" v-bind="gap"></li>
          <li
            v-else
            class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2"
            :data-esd-row="s.operator"
            :data-state="s.state"
            :data-window-row="shown.long ? index : undefined"
            :aria-setsize="shown.long ? roster.length : undefined"
            :aria-posinset="shown.long ? index + 1 : undefined"
          >
            <span class="mr-auto min-w-0 break-words text-content-primary">{{ s.last?.name || s.operator }} <span v-if="s.last?.name" class="font-mono text-xs text-content-tertiary">{{ s.operator }}</span></span>
            <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="chipClass(s.state)">{{ stateText(s) }}</span>
          </li>
        </template>
      </ul>
      <p v-else class="px-3 py-2 text-sm text-content-tertiary">{{ t.rosterEmpty }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptEsdCheck - 靜電點檢
 *
 * 人員刷識別證 → 在測試器上測手環、靜電鞋，照測試器的燈號按 PASS / FAIL → 記錄。
 * 通過後 valid-for 時間內有效；過期、沒通過的人不能進站。下方列出今天測過的人與目前狀態。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import type { Operator } from '../shared/useOperator'
import { esdAllowed, esdPass, esdRoster, esdStatus, type EsdRecord, type EsdState, type EsdStatus, type EsdTestKind } from '../shared/esdCheck'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowWindow } from '../shared/useRowWindow'

const props = withDefaults(
  defineProps<{
    /** 點檢紀錄（v-model）；可以只放今天的 */
    modelValue: EsdRecord[]
    /** 要測的項目 */
    kinds?: EsdTestKind[]
    /** 通過後有效多久（毫秒） */
    validFor?: number
    /** 剩下多久算快過期（毫秒） */
    soonMs?: number
    /** 識別證查人員；回傳 null 為查無此人。沒給時識別證號碼就是工號 */
    lookup?: (badge: string) => Operator | null | undefined | Promise<Operator | null | undefined>
    /** 標題，例如管制區名稱 */
    title?: string
    /** 顯示今天測過的人 */
    showRoster?: boolean
    /** 結果畫面停留多久回到待刷卡（毫秒）；0 不自動 */
    resetAfter?: number
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    kinds: () => ['wrist', 'foot'],
    validFor: 8 * 3600_000,
    soonMs: 30 * 60_000,
    lookup: undefined,
    title: '',
    showRoster: true,
    resetAfter: 5000,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: EsdRecord[]): void
  /** 刷卡（目前狀態） */
  (e: 'scan', operator: Operator, status: EsdStatus): void
  /** 識別證查無此人 */
  (e: 'unknown', badge: string): void
  /** 測試通過 */
  (e: 'pass', record: EsdRecord): void
  /** 測試沒通過 */
  (e: 'fail', record: EsdRecord): void
  /** 有人的有效期限到了 */
  (e: 'expired', status: EsdStatus): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.esdCheck)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<EsdRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const now = ref(Date.now())
const ticker = setInterval(() => (now.value = Date.now()), 15_000)

type Phase = 'idle' | 'status' | 'test' | 'result'
const phase = ref<Phase>('idle')
const person = shallowRef<Operator | null>(null)
const results = reactive<Partial<Record<EsdTestKind, boolean>>>({})
const lastRecord = shallowRef<EsdRecord | null>(null)
const rule = computed(() => ({ validFor: props.validFor, soonMs: props.soonMs }))
const current = computed(() => (person.value ? esdStatus(list.value, person.value.id, now.value, rule.value) : null))
const roster = computed(() => esdRoster(list.value, now.value, rule.value))
const listEl = useTemplateRef<HTMLElement>('listEl')
const shown = useRowWindow({ rows: () => roster.value, keyOf: (s) => s.operator, box: () => listEl.value, estimate: () => 37 })
const complete = computed(() => props.kinds.every((k) => results[k] !== undefined))
const failedNames = computed(() =>
  props.kinds
    .filter((k) => lastRecord.value?.results[k] === false)
    .map((k) => (k === 'wrist' ? t.value.wrist : t.value.foot))
    .join(t.value.sep),
)

const frameClass = computed(() => {
  if (phase.value === 'result') return lastRecord.value?.pass ? 'border-success bg-success-subtle' : 'border-danger bg-danger-subtle'
  if (phase.value === 'status') return 'border-success bg-surface-primary'
  if (phase.value === 'test') return 'border-stroke-focus bg-surface-primary'
  return 'border-dashed border-stroke-default bg-surface-primary'
})

const pad = (n: number) => String(n).padStart(2, '0')
function clock(at: number): string {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function stateText(s: EsdStatus): string {
  if (s.state === 'valid') return t.value.validUntil(clock(s.expiresAt ?? 0))
  if (s.state === 'expiring') return t.value.expiringAt(clock(s.expiresAt ?? 0))
  if (s.state === 'expired') return t.value.expired
  if (s.state === 'failed') return t.value.stateFailed
  return t.value.none
}
function chipClass(s: EsdState): string {
  if (s === 'valid') return 'bg-success-subtle text-success-on-subtle'
  if (s === 'expiring') return 'bg-warning-subtle text-warning-on-subtle'
  if (s === 'failed' || s === 'expired') return 'bg-danger-subtle text-danger-on-subtle'
  return 'bg-surface-tertiary text-content-secondary'
}

const flash = ref('')
let resetTimer: ReturnType<typeof setTimeout> | null = null
function clearResults(): void {
  for (const k of Object.keys(results) as EsdTestKind[]) delete results[k]
}
function scheduleReset(): void {
  if (resetTimer) clearTimeout(resetTimer)
  resetTimer = props.resetAfter > 0 ? setTimeout(cancel, props.resetAfter) : null
}

let token = 0
/** 刷識別證 */
async function scan(raw: string): Promise<EsdStatus | null> {
  const badge = raw.trim()
  if (!badge || props.disabled) return null
  if (resetTimer) clearTimeout(resetTimer)
  const my = ++token
  let who: Operator | null = { id: badge, name: '' }
  if (props.lookup) {
    try {
      who = (await props.lookup(badge)) ?? null
    } catch {
      who = null
    }
    if (my !== token) return null
  }
  if (!who) {
    flash.value = t.value.unknown(badge)
    beep.play('ng')
    speak(flash.value, { politeness: 'assertive' })
    emit('unknown', badge)
    return null
  }
  flash.value = ''
  person.value = who
  clearResults()
  lastRecord.value = null
  now.value = Date.now()
  const s = esdStatus(list.value, who.id, now.value, rule.value)
  phase.value = esdAllowed(s) ? 'status' : 'test'
  emit('scan', who, s)
  beep.play('tap')
  speak(phase.value === 'status' ? t.value.allowed(clock(s.expiresAt ?? 0)) : t.value.testHint)
  return s
}

/** 送出測試結果；可以直接傳入（測試器回報）或用畫面上選的 */
function submit(given?: Partial<Record<EsdTestKind, boolean>>): EsdRecord | null {
  if (!person.value || props.disabled || (phase.value !== 'test' && phase.value !== 'status')) return null
  if (given) Object.assign(results, given)
  if (!complete.value) return null
  const res: Partial<Record<EsdTestKind, boolean>> = {}
  for (const k of props.kinds) res[k] = results[k]
  const record: EsdRecord = {
    operator: person.value.id,
    ...(person.value.name ? { name: person.value.name } : {}),
    at: Date.now(),
    results: res,
    pass: esdPass(res, props.kinds),
  }
  const next = [...list.value, record]
  list.value = next
  now.value = record.at
  emit('update:modelValue', next)
  lastRecord.value = record
  phase.value = 'result'
  if (record.pass) {
    beep.play('ok')
    speak(t.value.passed(clock(record.at + props.validFor)))
    emit('pass', record)
    scheduleReset()
  } else {
    beep.play('ng')
    speak(t.value.failed(failedNames.value), { politeness: 'assertive' })
    emit('fail', record)
  }
  return record
}

function retry(): void {
  clearResults()
  phase.value = 'test'
}

function cancel(): void {
  if (resetTimer) clearTimeout(resetTimer)
  resetTimer = null
  token++
  phase.value = 'idle'
  person.value = null
  lastRecord.value = null
  clearResults()
}

// 有效期限到了：只對「原本有效、現在過期」的人送出一次
const prevStates = new Map<string, EsdState>()
watch(
  roster,
  (list) => {
    for (const s of list) {
      const before = prevStates.get(s.operator)
      if (s.state === 'expired' && (before === 'valid' || before === 'expiring')) emit('expired', s)
      prevStates.set(s.operator, s.state)
    }
  },
  { immediate: true },
)

const manualCode = ref('')
function submitManual(): void {
  void scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled && (phase.value === 'idle' || phase.value === 'result' || phase.value === 'status'),
})

onBeforeUnmount(() => {
  clearInterval(ticker)
  if (resetTimer) clearTimeout(resetTimer)
})

function statusOf(operator: string): EsdStatus {
  return esdStatus(list.value, operator, Date.now(), rule.value)
}

defineExpose({ scan, submit, retry, cancel, statusOf, roster })
</script>
