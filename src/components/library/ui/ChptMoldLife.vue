<template>
  <div class="flex flex-col gap-3" data-chpt-mold-life :data-mounted="current?.id">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary">{{ t.summary(counts.ok, counts.warn, counts.blocked) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-mold-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-mold-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'warning' ? 'warning' : tone === 'success' ? 'check_circle' : 'precision_manufacturing' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <div v-if="current && currentStatus" class="flex flex-col gap-2" data-mold-current>
        <div class="flex flex-wrap items-baseline gap-x-3">
          <span class="break-words text-lg font-bold text-content-primary">{{ current.name }}</span>
          <span class="font-mono text-sm text-content-secondary">{{ current.id }}</span>
          <span class="text-2xl font-bold tabular-nums text-content-primary" data-mold-current-shots>{{ num(current.shots) }}</span>
          <span class="text-sm text-content-secondary">{{ t.shotsUnit }}</span>
        </div>
        <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-content-secondary">
          <span v-if="currentStatus.pmLeft !== null" data-mold-current-pm>{{ t.pmLeft(num(currentStatus.pmLeft)) }}</span>
          <span v-if="currentStatus.lifeLeft !== null" data-mold-current-life>{{ t.lifeLeft(num(currentStatus.lifeLeft)) }}</span>
        </div>
        <div v-if="!disabled" class="flex flex-wrap items-end gap-2">
          <ChptButton size="sm" color="primary" icon="add" data-mold-count-one @click="count(1)">{{ t.addOne }}</ChptButton>
          <div class="w-40">
            <ChptInputNumber v-model="countInput" :min="1" :step="1" size="sm" :label="t.shotsLabel" data-mold-count-input />
          </div>
          <ChptButton size="sm" is-outline color="secondary" icon="playlist_add" :disabled="!countInput" data-mold-count-add @click="addInput()">{{ t.addShots }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="eject" data-mold-unmount @click="unmount()">{{ t.unmount }}</ChptButton>
        </div>
      </div>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-mold-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.mount }}</ChptButton>
    </form>

    <ul ref="listEl" class="grid gap-2" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 14rem), 1fr))' }" :aria-label="t.molds" data-mold-list>
      <template v-for="{ key, gap, row, index } in shown.items" :key="key">
        <li v-if="gap" v-bind="gap"></li>
        <li
          v-else
          class="flex flex-col gap-2 rounded-lg border p-3"
          :class="row.mold.id === current?.id ? 'border-accent bg-accent-subtle' : 'border-stroke-light bg-surface-primary'"
          :data-mold="row.mold.id"
          :data-state="row.status.state"
          :data-window-row="shown.long ? index : undefined"
          :aria-setsize="shown.long ? rows.length : undefined"
          :aria-posinset="shown.long ? index + 1 : undefined"
        >
          <div class="flex items-start gap-2">
            <span class="min-w-0 flex-1">
              <span class="block break-words font-medium text-content-primary">{{ row.mold.name }}</span>
              <span class="block font-mono text-xs text-content-tertiary">{{ row.mold.id }}<template v-if="row.mold.cavities"> · {{ t.cavities(row.mold.cavities) }}</template></span>
            </span>
            <span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium" :class="STATE[row.status.state].badge">{{ stateText(row.status.state) }}</span>
          </div>
          <div v-if="row.status.pmRatio !== null" class="flex flex-col gap-0.5">
            <span class="flex justify-between gap-2 text-xs text-content-secondary">
              <span>{{ t.pm }}</span>
              <span class="tabular-nums" :data-mold-pm="row.mold.id">{{ num(row.mold.sincePm) }} / {{ num(row.mold.pmInterval) }}</span>
            </span>
            <span class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary">
              <span class="block h-full rounded-full" :class="bar(row.status.pmRatio)" :style="{ width: `${Math.min(100, row.status.pmRatio * 100)}%` }" />
            </span>
          </div>
          <div v-if="row.status.lifeRatio !== null" class="flex flex-col gap-0.5">
            <span class="flex justify-between gap-2 text-xs text-content-secondary">
              <span>{{ t.life }}</span>
              <span class="tabular-nums" :data-mold-life="row.mold.id">{{ num(row.mold.shots) }} / {{ num(row.mold.life) }}</span>
            </span>
            <span class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary">
              <span class="block h-full rounded-full" :class="bar(row.status.lifeRatio)" :style="{ width: `${Math.min(100, row.status.lifeRatio * 100)}%` }" />
            </span>
          </div>
          <div v-if="!disabled && row.mold.id !== current?.id" class="flex flex-wrap gap-2">
            <ChptButton v-if="row.status.state !== 'pmDue' && row.status.state !== 'endOfLife'" size="sm" is-outline color="secondary" icon="input" :data-mold-mount="row.mold.id" @click="mount(row.mold.id)">{{ t.mount }}</ChptButton>
            <ChptButton v-if="row.mold.pmInterval > 0 && row.mold.sincePm > 0 && row.status.state !== 'endOfLife'" size="sm" :is-outline="row.status.state !== 'pmDue'" :color="row.status.state === 'pmDue' ? 'primary' : 'secondary'" icon="build" :data-mold-pm-done="row.mold.id" @click="completePm(row.mold.id)">{{ t.pmDone }}</ChptButton>
          </div>
        </li>
      </template>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptMoldLife - 模具壽命
 *
 * 掃模具上機後累計打數（按 +1 或輸入打數，也可由設備計數器呼叫 count）；
 * 到保養打數送出 pm-due，要完成保養才能再上機；到壽命上限送出 end-of-life 並停用。接近時提早提醒。
 */
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  addMoldShots,
  checkMoldMount,
  completeMoldPm,
  findMold,
  moldStatus,
  type Mold,
  type MoldRejectKind,
  type MoldState,
} from '../shared/moldLife'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowWindow } from '../shared/useRowWindow'

const props = withDefaults(
  defineProps<{
    /** 模具清單與打數（v-model） */
    modelValue: Mold[]
    /** 目前上機的模具代碼（v-model:mounted） */
    mounted?: string
    /** 提早提醒的比例 */
    warn?: number
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    mounted: '',
    warn: 0.9,
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', molds: Mold[]): void
  (e: 'update:mounted', id: string): void
  /** 上機 */
  (e: 'mount', mold: Mold): void
  /** 下機 */
  (e: 'unmount', mold: Mold): void
  /** 加打數 */
  (e: 'shots', mold: Mold, n: number): void
  /** 這次加打數後到了保養打數 */
  (e: 'pm-due', mold: Mold): void
  /** 這次加打數後到了壽命上限 */
  (e: 'end-of-life', mold: Mold): void
  /** 完成保養 */
  (e: 'pm', mold: Mold): void
  /** 被擋下 */
  (e: 'reject', kind: MoldRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.moldLife)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<Mold[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
const mountedId = ref(props.mounted)
watch(
  () => props.mounted,
  (v) => (mountedId.value = v),
)
function replace(next: Mold): void {
  list.value = list.value.map((m) => (m.id === next.id ? next : m))
  emit('update:modelValue', list.value)
}
function setMounted(id: string): void {
  mountedId.value = id
  emit('update:mounted', id)
}

const num = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const rows = computed(() => list.value.map((mold) => ({ mold, status: moldStatus(mold, props.warn) })))
const listEl = useTemplateRef<HTMLElement>('listEl')
const shown = useRowWindow({ rows: () => rows.value, keyOf: (row) => row.mold.id, box: () => listEl.value, estimate: () => 180 })
const current = computed(() => (mountedId.value ? findMold(list.value, mountedId.value) : null))
const currentStatus = computed(() => (current.value ? moldStatus(current.value, props.warn) : null))
const counts = computed(() => {
  const c = { ok: 0, warn: 0, blocked: 0 }
  for (const r of rows.value) {
    if (r.status.state === 'ok') c.ok += 1
    else if (r.status.state === 'pmSoon' || r.status.state === 'nearEnd') c.warn += 1
    else c.blocked += 1
  }
  return c
})

const STATE: Record<MoldState, { badge: string }> = {
  ok: { badge: 'bg-success-subtle text-success-on-subtle' },
  pmSoon: { badge: 'bg-warning-subtle text-warning-on-subtle' },
  nearEnd: { badge: 'bg-warning-subtle text-warning-on-subtle' },
  pmDue: { badge: 'bg-danger-subtle text-danger-on-subtle' },
  endOfLife: { badge: 'bg-danger-subtle text-danger-on-subtle' },
}
const stateText = (s: MoldState) => t.value.states[s]
const bar = (ratio: number) => (ratio >= 1 ? 'bg-danger-solid' : ratio >= props.warn ? 'bg-warning-solid' : 'bg-accent-solid')

const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  warning: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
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
  const s = currentStatus.value?.state
  if (s === 'pmDue' || s === 'endOfLife') return 'danger'
  if (s === 'pmSoon' || s === 'nearEnd') return 'warning'
  return 'neutral'
})
const prompt = computed(() => {
  const m = current.value
  if (!m) return t.value.scan
  const s = currentStatus.value?.state ?? 'ok'
  if (s === 'ok') return t.value.running(m.name)
  return t.value.stateMessage(m.name, stateText(s))
})

function reject(kind: MoldRejectKind, code: string): null {
  beep.play('ng')
  const text = kind === 'unknown' ? t.value.unknown(code) : kind === 'notMounted' ? t.value.notMounted : t.value.blocked(code, stateText(kind))
  show(text, 'danger')
  emit('reject', kind, code)
  return null
}

/** 上機（換模時原本的模具自動下機） */
function mount(id: string): Mold | null {
  if (props.disabled) return null
  const mold = findMold(list.value, id)
  const bad = checkMoldMount(mold)
  if (bad) return reject(bad, mold ? mold.name : id.trim())
  const m = mold as Mold
  if (current.value && current.value.id !== m.id) emit('unmount', current.value)
  setMounted(m.id)
  emit('mount', m)
  beep.play('ok')
  show(t.value.mounted(m.name), 'success')
  return m
}

/** 下機 */
function unmount(): Mold | null {
  if (props.disabled || !current.value) return null
  const m = current.value
  setMounted('')
  emit('unmount', m)
  show(t.value.unmounted(m.name), 'success')
  return m
}

/** 上機中的模具加打數 */
function count(n = 1): Mold | null {
  if (props.disabled) return null
  const m = current.value
  if (!m) return reject('notMounted', '')
  const k = Math.max(0, Math.floor(n))
  if (!k) return null
  const before = moldStatus(m, props.warn).state
  const next = addMoldShots(m, k)
  replace(next)
  emit('shots', next, k)
  const after = moldStatus(next, props.warn).state
  if (after !== before) {
    if (after === 'endOfLife') {
      beep.play('ng')
      show(t.value.reachedEnd(next.name), 'danger')
      emit('end-of-life', next)
    } else if (after === 'pmDue') {
      beep.play('ng')
      show(t.value.reachedPm(next.name), 'danger')
      emit('pm-due', next)
    } else if (after === 'pmSoon' || after === 'nearEnd') {
      beep.play('ng')
      show(t.value.stateMessage(next.name, stateText(after)), 'warning')
    }
  }
  return next
}

/** 完成保養 */
function completePm(id: string): Mold | null {
  if (props.disabled) return null
  const m = findMold(list.value, id)
  if (!m) return reject('unknown', id.trim())
  if (moldStatus(m, props.warn).state === 'endOfLife') return reject('endOfLife', m.name)
  const next = completeMoldPm(m, Date.now())
  replace(next)
  emit('pm', next)
  beep.play('done')
  show(t.value.pmCompleted(next.name), 'success')
  return next
}

const countInput = ref<number | null>(null)
function addInput(): void {
  if (countInput.value && count(countInput.value)) countInput.value = null
}

/** 掃描模具代碼：上機 */
function scan(raw: string): Mold | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  return mount(code)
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

defineExpose({ scan, mount, unmount, count, completePm })
</script>
