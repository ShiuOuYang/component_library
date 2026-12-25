<template>
  <div class="flex flex-col gap-3" data-chpt-sample-retain :data-mode="mode">
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
        <span class="text-sm text-content-secondary" data-retain-summary>{{ t.summary(summary.kept, summary.dueSoon) }}</span>
      </div>
      <ChptSegmented :model-value="mode" :options="modeOptions" size="sm" :aria-label="t.modeLabel" data-retain-mode @update:model-value="(v) => setMode(v as RetainMode)" />
    </div>

    <div class="flex flex-col gap-2 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-retain-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-retain-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : pending ? 'shelves' : 'qr_code_scanner' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <div v-if="pending" class="flex flex-wrap items-center gap-2">
        <span class="min-w-[8rem] flex-1 break-words font-mono text-sm text-content-primary" data-retain-pending>{{ pending }}</span>
        <span v-if="locations && locations.length" class="text-xs text-content-secondary">{{ locations.join(' / ') }}</span>
        <ChptButton size="sm" is-outline color="secondary" icon="close" data-retain-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
      </div>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="pending ? t.manualLocation : t.manualLot" :aria-label="pending ? t.manualLocation : t.manualLot" data-retain-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="mode === 'register' && recent.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.recent" data-retain-recent>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.recent }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="s in recent" :key="s.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5" :data-retain-row="s.lot">
          <span class="min-w-[8rem] flex-1 break-words font-mono text-content-primary">{{ s.lot }}</span>
          <span class="font-mono text-content-primary">{{ s.location }}</span>
          <span class="whitespace-nowrap text-xs text-content-secondary">{{ t.until(s.until) }}</span>
        </li>
      </ul>
    </section>

    <section v-if="mode === 'lookup' && looked !== null" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.results(looked)" data-retain-results>
      <h4 class="break-words border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.results(looked) }}</h4>
      <p v-if="!found.length" class="px-3 py-2 text-sm text-content-secondary" data-retain-none>{{ t.none }}</p>
      <ul v-else class="divide-y divide-stroke-light text-sm">
        <li v-for="s in found" :key="s.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2" :data-retain-found="s.id" :data-status="statusOf(s)">
          <span class="min-w-[8rem] flex-1">
            <span class="block font-mono text-lg font-semibold text-content-primary" data-retain-location>{{ s.location }}</span>
            <span class="block text-xs text-content-secondary">{{ s.retainedAt }} → {{ s.until }}<template v-if="s.by"> · {{ s.by }}</template></span>
          </span>
          <span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium" :class="STATUS[statusOf(s)]">{{ statusText(s) }}</span>
        </li>
      </ul>
    </section>

    <section v-if="mode === 'due'" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.dueList" data-retain-due>
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-stroke-light px-3 py-2">
        <h4 class="text-sm font-semibold text-content-primary">{{ t.dueList }}（{{ due.length }}）</h4>
        <ChptButton v-if="due.length > 1 && !disabled" size="sm" color="danger" is-outline icon="delete_sweep" data-retain-dispose-all @click="disposeAll()">{{ t.disposeAll(due.length) }}</ChptButton>
      </div>
      <p v-if="!due.length" class="px-3 py-2 text-sm text-content-secondary" data-retain-none>{{ t.noneDue }}</p>
      <ul v-else class="divide-y divide-stroke-light text-sm">
        <li v-for="s in due" :key="s.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5" :data-retain-due-row="s.id">
          <span class="min-w-[8rem] flex-1 break-words font-mono text-content-primary">{{ s.lot }}</span>
          <span class="font-mono text-content-primary">{{ s.location }}</span>
          <span class="whitespace-nowrap text-xs text-danger">{{ t.overdue(-daysLeft(s, todayStr)) }}</span>
          <ChptButton v-if="!disabled" size="sm" is-outline color="danger" icon="delete" :aria-label="t.disposeLabel(s.lot)" :data-retain-dispose="s.id" @click="dispose(s.id)">{{ t.dispose }}</ChptButton>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptSampleRetain - 留樣登記
 *
 * 三種模式：
 * - 登記：掃批號、再掃儲位，記錄保存期限（留樣日 + retainDays）
 * - 查詢：掃批號，顯示樣品放在哪個儲位、還要保存多久
 * - 待銷毀：列出過了保存期限的留樣；掃批號或按按鈕記錄銷毀
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSegmented from './ChptSegmented.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  addDays,
  checkRetain,
  daysLeft,
  dueForDisposal,
  findRetained,
  retainStatus,
  summarizeRetain,
  toDateString,
  type RetainMode,
  type RetainRejectKind,
  type RetainSample,
  type RetainStatus,
} from '../shared/sampleRetain'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 留樣紀錄（v-model） */
    modelValue: RetainSample[]
    /** 保存天數 */
    retainDays?: number
    /** 限定儲位；null 時任何儲位條碼都接受 */
    locations?: string[] | null
    /** 同一批可以留多份 */
    allowMultiple?: boolean
    /** 幾天內到期算快到期 */
    dueSoonDays?: number
    /** 今天（YYYY-MM-DD）；沒給用裝置日期 */
    today?: string
    /** 登記人 */
    operator?: string
    /** 標題 */
    title?: string
    /** 最近登記顯示幾筆 */
    recentMax?: number
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    retainDays: 365,
    locations: null,
    allowMultiple: false,
    dueSoonDays: 30,
    today: '',
    operator: '',
    title: '',
    recentMax: 5,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', samples: RetainSample[]): void
  /** 登記一份留樣 */
  (e: 'register', sample: RetainSample): void
  /** 銷毀一份留樣 */
  (e: 'dispose', sample: RetainSample): void
  /** 查詢批號 */
  (e: 'lookup', lot: string, samples: RetainSample[]): void
  /** 被擋下：已有留樣、儲位不對、查無留樣、還沒到期 */
  (e: 'reject', kind: RetainRejectKind | 'notFound' | 'notDue', code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.sampleRetain)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<RetainSample[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: RetainSample[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const todayStr = computed(() => props.today || toDateString(new Date()))
const summary = computed(() => summarizeRetain(list.value, todayStr.value, props.dueSoonDays))
const due = computed(() => dueForDisposal(list.value, todayStr.value))
const recent = computed(() =>
  list.value
    .filter((s) => !s.disposedAt)
    .slice(-props.recentMax)
    .reverse(),
)
const statusOf = (s: RetainSample): RetainStatus => retainStatus(s, todayStr.value, props.dueSoonDays)
function statusText(s: RetainSample): string {
  const st = statusOf(s)
  if (st === 'disposed') return t.value.disposedOn(s.disposedAt ?? '')
  if (st === 'due') return t.value.overdue(-daysLeft(s, todayStr.value))
  return t.value.daysLeft(daysLeft(s, todayStr.value))
}

const STATUS: Record<RetainStatus, string> = {
  kept: 'bg-success-subtle text-success-on-subtle',
  dueSoon: 'bg-warning-subtle text-warning-on-subtle',
  due: 'bg-danger-subtle text-danger-on-subtle',
  disposed: 'bg-surface-tertiary text-content-secondary',
}
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const

const mode = ref<RetainMode>('register')
const pending = ref<string | null>(null)
const looked = ref<string | null>(null)
const found = computed(() => (looked.value === null ? [] : findRetained(list.value, looked.value)))

const modeOptions = computed(() => [
  { label: t.value.modeRegister, value: 'register' },
  { label: t.value.modeLookup, value: 'lookup' },
  { label: due.value.length ? `${t.value.modeDue} ${due.value.length}` : t.value.modeDue, value: 'due' },
])

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
function reject(kind: RetainRejectKind | 'notFound' | 'notDue', code: string, text: string): null {
  beep.play('ng')
  show(text, false)
  emit('reject', kind, code)
  return null
}

const tone = computed<keyof typeof TONE>(() => {
  if (flash.value) return flash.value.ok ? 'success' : 'danger'
  if (pending.value) return 'info'
  return 'neutral'
})
const prompt = computed(() => {
  if (pending.value) return t.value.scanLocation
  if (mode.value === 'lookup') return t.value.scanLookup
  if (mode.value === 'due') return t.value.scanDispose
  return t.value.scanLot
})

function setMode(m: RetainMode): void {
  mode.value = m
  pending.value = null
  flash.value = null
}

/** 直接登記一份留樣（不經掃描） */
function register(lot: string, location: string): RetainSample | null {
  if (props.disabled) return null
  const kind = checkRetain(list.value, lot, location, { locations: props.locations, allowMultiple: props.allowMultiple })
  if (kind) return reject(kind, kind === 'location' ? location : lot, kind === 'location' ? t.value.wrongLocation(location) : t.value.duplicate(lot))
  const at = todayStr.value
  const sample: RetainSample = {
    id: `${lot}-${at}-${list.value.length + 1}`,
    lot,
    location,
    retainedAt: at,
    until: addDays(at, props.retainDays),
    ...(props.operator ? { by: props.operator } : {}),
  }
  commit([...list.value, sample])
  pending.value = null
  beep.play('ok')
  show(t.value.registered(lot, location, sample.until), true)
  emit('register', sample)
  return sample
}

/** 記錄銷毀 */
function dispose(id: string): RetainSample | null {
  if (props.disabled) return null
  const s = list.value.find((x) => x.id === id && !x.disposedAt)
  if (!s) return null
  const done: RetainSample = { ...s, disposedAt: todayStr.value, ...(props.operator ? { disposedBy: props.operator } : {}) }
  commit(list.value.map((x) => (x === s ? done : x)))
  beep.play('ok')
  show(t.value.disposed(s.lot, s.location), true)
  emit('dispose', done)
  return done
}

/** 全部待銷毀的一次銷毀 */
function disposeAll(): RetainSample[] {
  if (props.disabled) return []
  const ids = new Set(due.value.map((s) => s.id))
  if (!ids.size) return []
  const at = todayStr.value
  const out: RetainSample[] = []
  commit(
    list.value.map((s) => {
      if (!ids.has(s.id)) return s
      const done: RetainSample = { ...s, disposedAt: at, ...(props.operator ? { disposedBy: props.operator } : {}) }
      out.push(done)
      return done
    }),
  )
  beep.play('done')
  show(t.value.disposedAll(out.length), true)
  for (const s of out) emit('dispose', s)
  return out
}

/** 掃一個條碼：依模式當作批號或儲位 */
function scan(raw: string): RetainSample | RetainSample[] | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  if (mode.value === 'register') {
    if (pending.value !== null) return register(pending.value, code)
    const kind = checkRetain(list.value, code, null, { allowMultiple: props.allowMultiple })
    if (kind) return reject(kind, code, t.value.duplicate(code))
    pending.value = code
    beep.play('ok')
    flash.value = null
    speak(t.value.scanLocation)
    return null
  }
  if (mode.value === 'lookup') {
    looked.value = code
    const res = findRetained(list.value, code)
    emit('lookup', code, res)
    if (!res.length) return reject('notFound', code, t.value.notFound(code))
    beep.play('ok')
    const kept = res.find((s) => !s.disposedAt)
    show(kept ? t.value.foundAt(code, kept.location) : t.value.onlyDisposed(code), true)
    return res
  }
  const hits = findRetained(list.value, code).filter((s) => !s.disposedAt)
  if (!hits.length) return reject('notFound', code, t.value.notFound(code))
  const target = hits.find((s) => statusOf(s) === 'due')
  if (!target) return reject('notDue', code, t.value.notDue(code, hits[0]!.until))
  return dispose(target.id)
}

/** 取消目前待掃儲位的批號 */
function cancel(): void {
  pending.value = null
  flash.value = null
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
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, register, dispose, disposeAll, cancel, setMode, mode, pending, summary, due })
</script>
