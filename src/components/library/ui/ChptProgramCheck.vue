<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-program-check :data-selected="selected?.machine ?? ''" :data-ready="ready">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border px-4 py-3" :class="ready ? 'border-success-subtle-border bg-success-subtle' : 'border-stroke-light bg-surface-primary'">
      <span class="flex items-center gap-2 font-semibold text-content-primary">
        <ChptIcon :size="24" :color="ready ? 'success' : 'accent'">{{ ready ? 'task_alt' : 'memory' }}</ChptIcon>
        {{ title || t.region }}
      </span>
      <span class="text-sm" :class="ready ? 'font-medium text-success' : 'text-content-secondary'" data-program-summary>
        {{ ready ? t.allPass : t.summary(passCount, requirements.length) }}
      </span>
    </div>

    <ul class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3" data-program-machines>
      <li v-for="r in requirements" :key="r.machine">
        <button
          type="button"
          class="flex w-full min-w-0 flex-col items-start gap-1 rounded-lg border-2 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-50 aria-disabled:opacity-50"
          :class="selected?.machine === r.machine ? 'border-stroke-focus bg-accent-subtle' : 'border-stroke-light bg-surface-primary hover:border-stroke-default hover:bg-surface-secondary'"
          :aria-pressed="selected?.machine === r.machine"
          v-disabled="disabled"
          :data-program-machine="r.machine"
          :data-status="statusOf(r)"
          @click="select(r.machine)"
        >
          <span class="flex w-full items-center gap-2">
            <span class="min-w-0 flex-1 truncate font-semibold text-content-primary">{{ r.label || r.machine }}</span>
            <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium" :class="chipClass(statusOf(r))">{{ statusText(statusOf(r)) }}</span>
          </span>
          <span class="max-w-full break-all font-mono text-xs text-content-secondary">{{ programText(r.program, r.rev) }}</span>
        </button>
      </li>
    </ul>

    <div class="flex flex-col gap-2 rounded-lg border-2 p-4" :class="selected ? 'border-stroke-focus bg-surface-primary' : 'border-dashed border-stroke-default bg-surface-primary'" role="status" data-program-panel>
      <template v-if="selected">
        <span class="text-xl font-bold text-content-primary" data-program-selected>{{ selected.label || selected.machine }}</span>
        <p class="text-sm text-content-secondary">{{ t.required }} <span class="font-mono font-semibold text-content-primary">{{ programText(selected.program, selected.rev) }}</span></p>
        <p class="flex items-center gap-2 text-lg font-medium text-content-primary">
          <ChptIcon :size="28" color="accent">qr_code_scanner</ChptIcon>
          {{ t.scanProgram }}
        </p>
        <div v-if="!disabled"><ChptButton size="sm" is-outline color="secondary" icon="close" data-program-cancel @click="clear">{{ t.cancel }}</ChptButton></div>
      </template>
      <p v-else class="flex items-center gap-2 text-lg font-medium text-content-secondary">
        <ChptIcon :size="28" color="current">qr_code_scanner</ChptIcon>
        {{ t.scanMachine }}
      </p>
      <div v-if="flash" class="flex flex-col gap-0.5 text-sm font-medium" :class="flash.ok ? 'text-success' : 'text-danger'" data-program-message>
        <p class="flex items-center gap-1.5">
          <ChptIcon :size="18" :color="flash.ok ? 'success' : 'danger'">{{ flash.ok ? 'check_circle' : 'error' }}</ChptIcon>
          {{ flash.text }}
        </p>
        <p v-if="flash.detail" class="pl-6 font-mono text-xs" data-program-detail>{{ flash.detail }}</p>
      </div>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-program-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptProgramCheck - 程式版本確認
 *
 * 掃機台（或點選）→ 掃機台載入的程式條碼 → 和要求的程式與版本比對。
 * 每台的狀態由 v-model 紀錄推算；要求改了舊的確認就失效；全部通過時送出 ready。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  allProgramsPass,
  compareProgram,
  parseProgramCode,
  programStatus,
  type LoadedProgram,
  type ProgramCheckRecord,
  type ProgramRequirement,
  type ProgramStatus,
} from '../shared/programCheck'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 確認紀錄（v-model） */
    modelValue: ProgramCheckRecord[]
    /** 每台機台要求的程式與版本 */
    requirements: ProgramRequirement[]
    /** 程式條碼解析；回傳 null 為讀不到。預設 `程式@版本` */
    parse?: (code: string) => LoadedProgram | null
    /** 標題 */
    title?: string
    /** 作業員（記在紀錄裡） */
    operator?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    parse: parseProgramCode,
    title: '',
    operator: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: ProgramCheckRecord[]): void
  /** 確認一台（通過或不符） */
  (e: 'check', record: ProgramCheckRecord, requirement: ProgramRequirement): void
  /** 程式或版本不符 */
  (e: 'fail', record: ProgramCheckRecord, requirement: ProgramRequirement): void
  /** 全部機台都通過 */
  (e: 'ready'): void
  /** 讀不到程式條碼 */
  (e: 'unknown', code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.programCheck)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<ProgramCheckRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const selected = useHeldItem(() => props.requirements, (r) => r.machine)
const statusOf = (r: ProgramRequirement): ProgramStatus => programStatus(list.value, r)
const passCount = computed(() => props.requirements.filter((r) => statusOf(r) === 'pass').length)
const ready = computed(() => allProgramsPass(list.value, props.requirements))

watch(ready, (v, old) => {
  if (v && !old) emit('ready')
})

function statusText(s: ProgramStatus): string {
  return { unchecked: t.value.unchecked, pass: t.value.pass, fail: t.value.fail, stale: t.value.stale }[s]
}
function chipClass(s: ProgramStatus): string {
  if (s === 'pass') return 'bg-success-subtle text-success-on-subtle'
  if (s === 'fail') return 'bg-danger-subtle text-danger-on-subtle'
  if (s === 'stale') return 'bg-warning-subtle text-warning-on-subtle'
  return 'bg-surface-tertiary text-content-secondary'
}
function programText(program: string, rev?: string): string {
  return rev ? t.value.programRev(program, rev) : program
}

const norm = (s: string) => s.trim().toUpperCase()
function findReq(code: string): ProgramRequirement | null {
  return props.requirements.find((r) => norm(r.machine) === norm(code)) ?? null
}

const flash = shallowRef<{ ok: boolean; text: string; detail?: string } | null>(null)

/** 選機台 */
function select(machine: string): boolean {
  if (props.disabled) return false
  const r = findReq(machine)
  if (!r) return false
  selected.value = r
  flash.value = null
  beep.play('tap')
  speak(`${r.label || r.machine}: ${t.value.scanProgram}`)
  return true
}
function clear(): void {
  selected.value = null
}

let seq = 0
function check(req: ProgramRequirement, loaded: LoadedProgram): ProgramCheckRecord {
  const mismatch = compareProgram(req, loaded)
  const at = Date.now()
  seq += 1
  const rec: ProgramCheckRecord = {
    id: `${req.machine}-${at}-${seq}`,
    machine: req.machine,
    program: req.program,
    ...(req.rev ? { rev: req.rev } : {}),
    loadedProgram: loaded.program,
    ...(loaded.rev ? { loadedRev: loaded.rev } : {}),
    result: mismatch ? 'fail' : 'pass',
    ...(mismatch ? { mismatch } : {}),
    at,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('check', rec, req)
  const name = req.label || req.machine
  if (mismatch) {
    beep.play('ng')
    const text = mismatch === 'program' ? t.value.wrongProgram(name) : t.value.wrongRev(name)
    flash.value = { ok: false, text, detail: t.value.detail(programText(req.program, req.rev), programText(loaded.program, loaded.rev)) }
    speak(text, { politeness: 'assertive' })
    emit('fail', rec, req)
  } else {
    beep.play('ok')
    flash.value = { ok: true, text: t.value.passed(name) }
    speak(flash.value.text)
    selected.value = null
  }
  return rec
}

/** 掃描：機台代號 → 選取；其他 → 選取機台載入的程式 */
function scan(raw: string): ProgramCheckRecord | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  if (findReq(code)) {
    select(code)
    return null
  }
  if (!selected.value) {
    beep.play('ng')
    flash.value = { ok: false, text: t.value.needMachine }
    speak(t.value.needMachine, { politeness: 'assertive' })
    return null
  }
  const loaded = props.parse(code)
  if (!loaded) {
    beep.play('ng')
    flash.value = { ok: false, text: t.value.unreadable(code) }
    speak(flash.value.text, { politeness: 'assertive' })
    emit('unknown', code)
    return null
  }
  return check(selected.value, loaded)
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  selected.value = null
})

defineExpose({ scan, select, clear, selected, ready })
</script>
