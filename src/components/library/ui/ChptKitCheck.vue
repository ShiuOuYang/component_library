<template>
  <div class="flex flex-col gap-3" data-chpt-kit-check :data-phase="phase">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span v-if="title" class="text-base font-semibold text-content-primary">{{ title }}</span>
      <span class="text-sm text-content-secondary" data-kit-count>{{ t.packed(stats.units) }}</span>
      <span v-if="target" class="text-sm text-content-secondary">/ {{ target }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-4" :class="TONE[tone].panel" role="status" data-kit-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-lg font-semibold" :class="TONE[tone].text" data-kit-message>
        <ChptIcon :size="28" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : phase === 'serial' ? 'qr_code_scanner' : 'inventory_2' }}</ChptIcon>
        <span class="min-w-0 flex-1">
          <span v-if="serial" class="block break-words font-mono text-base text-content-primary" data-kit-serial>{{ serial }}</span>
          {{ flash ? flash.text : phase === 'serial' ? t.scanSerial : t.scanItems(remaining) }}
        </span>
      </p>
      <div v-if="phase === 'items'" class="h-2 overflow-hidden rounded-full bg-surface-tertiary" role="progressbar" :aria-valuenow="gotTotal" aria-valuemin="0" :aria-valuemax="needTotal" :aria-label="t.progressLabel">
        <div class="h-full rounded-full bg-info-solid transition-all" :style="{ width: `${needTotal ? (gotTotal / needTotal) * 100 : 0}%` }" />
      </div>
    </div>

    <ul class="grid gap-2" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 12rem), 1fr))' }" :aria-label="t.items" data-kit-items>
      <li
        v-for="p in progress"
        :key="p.item.code"
        class="flex items-center gap-2 rounded-lg border p-3 transition-colors"
        :class="p.done ? 'border-success bg-success-subtle' : lastItem === p.item.code ? 'border-accent bg-accent-subtle' : 'border-stroke-light bg-surface-primary'"
        :data-kit-item="p.item.code"
        :data-done="p.done ? 'true' : 'false'"
      >
        <ChptIcon :size="24" :color="p.done ? 'success' : 'content-tertiary'">{{ p.done ? 'check_circle' : 'radio_button_unchecked' }}</ChptIcon>
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="font-medium text-content-primary">{{ p.item.name ?? p.item.code }}</span>
          <span v-if="p.item.name" class="break-words font-mono text-xs text-content-tertiary">{{ p.item.code }}</span>
        </span>
        <span class="whitespace-nowrap text-sm font-semibold tabular-nums" :class="p.done ? 'text-success-on-subtle' : 'text-content-primary'">{{ p.got }} / {{ p.need }}</span>
      </li>
    </ul>

    <div class="flex flex-wrap gap-2">
      <form v-if="manual && !disabled" class="flex min-w-[14rem] flex-1 gap-2" @submit.prevent="submitManual">
        <div class="min-w-0 flex-1">
          <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-kit-manual />
        </div>
        <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
      </form>
      <ChptButton v-if="phase === 'items' && !disabled" size="sm" is-outline color="secondary" icon="restart_alt" data-kit-reset @click="reset()">{{ t.restart }}</ChptButton>
    </div>

    <section v-if="showRecent && recent.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.recentTitle" data-kit-recent>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.recentTitle }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="u in recent" :key="u.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5" :data-kit-unit="u.serial || u.id">
          <span class="font-mono text-xs text-content-tertiary">{{ time(u.at) }}</span>
          <span class="min-w-[6rem] flex-1 break-words font-mono text-content-primary">{{ u.serial || t.noSerial }}</span>
          <span class="text-xs text-content-secondary">{{ t.itemCount(u.scans.length) }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptKitCheck - 配件齊套確認
 *
 * 封箱前每一台依配件清單逐一掃描（可先掃主機序號），數量都到了才算齊套，送出 complete 後換下一台。
 * 清單外的配件、超過數量、有序號的配件重複掃都會擋下。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { matchPartPattern } from '../shared/partReplace'
import { checkKitScan, kitComplete, kitProgress, matchKitItem, summarizeKits, type KitItem, type KitRejectKind, type KitScan, type KitUnit } from '../shared/kitCheck'
import { useKeepFocus } from '../shared/useKeepFocus'
import { sameContent } from '../shared/sameRow'

const props = withDefaults(
  defineProps<{
    /** 已齊套的台（v-model） */
    modelValue: KitUnit[]
    /** 這個機種的配件清單 */
    items: KitItem[]
    /** 每台先掃主機序號 */
    requireSerial?: boolean
    /** 主機序號規則（* 為萬用字元） */
    serialPattern?: string
    /** 目標台數（顯示用） */
    target?: number | null
    /** 標題，例如機種 */
    title?: string
    /** 統計起點（epoch ms） */
    since?: number | null
    /** 記錄的人 */
    operator?: string
    /** 顯示最近齊套的台 */
    showRecent?: boolean
    recentMax?: number
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    requireSerial: false,
    serialPattern: undefined,
    target: null,
    title: '',
    since: null,
    operator: '',
    showRecent: true,
    recentMax: 5,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', units: KitUnit[]): void
  /** 掃到一個配件 */
  (e: 'item', scan: KitScan, item: KitItem): void
  /** 被擋下：主機序號不符或已包過、清單外、超量、重複 */
  (e: 'reject', kind: KitRejectKind | 'serial', code: string): void
  /** 一台齊套 */
  (e: 'complete', unit: KitUnit): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.kitCheck)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<KitUnit[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const serial = ref('')
const scans = shallowRef<KitScan[]>([])
const lastItem = ref('')
const phase = computed<'serial' | 'items'>(() => (props.requireSerial && !serial.value ? 'serial' : 'items'))
const progress = computed(() => kitProgress(props.items, scans.value))
const needTotal = computed(() => progress.value.reduce((n, p) => n + p.need, 0))
const gotTotal = computed(() => progress.value.reduce((n, p) => n + Math.min(p.got, p.need), 0))
const remaining = computed(() => needTotal.value - gotTotal.value)
const stats = computed(() => summarizeKits(list.value, props.since ?? -Infinity))
const recent = computed(() => [...list.value].sort((a, b) => b.at - a.at).slice(0, Math.max(0, props.recentMax)))

watch(
  () => props.items,
  // 🔧 換了清單才重來：一樣的清單又抓一次，掃到一半的不能清掉
  (now, before) => sameContent(now, before) || reset(),
)

const pad = (n: number) => String(n).padStart(2, '0')
function time(at: number): string {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const norm = (s: string) => s.trim().toUpperCase()

const flash = shallowRef<{ ok: boolean; text: string; done?: boolean } | null>(null)
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const
const tone = computed<keyof typeof TONE>(() => {
  if (flash.value && !flash.value.ok) return 'danger'
  if (flash.value?.done) return 'success'
  return phase.value === 'items' ? 'info' : 'neutral'
})
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean, done = false): void {
  flash.value = { text, ok, done }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 4000)
}
function reject(kind: KitRejectKind | 'serial', code: string, text: string): null {
  beep.play('ng')
  show(text, false)
  emit('reject', kind, code)
  return null
}

let seq = 0
function finish(): KitUnit {
  const at = Date.now()
  seq += 1
  const unit: KitUnit = { id: `kit-${at}-${seq}`, serial: serial.value, scans: scans.value, at, ...(props.operator ? { by: props.operator } : {}) }
  const next = [...list.value, unit]
  list.value = next
  emit('update:modelValue', next)
  emit('complete', unit)
  serial.value = ''
  scans.value = []
  lastItem.value = ''
  beep.play('done')
  show(t.value.complete(unit.serial || `#${stats.value.units}`), true, true)
  return unit
}

/** 掃描：requireSerial 時先當主機序號，之後是配件。回傳這次的配件紀錄（序號或被擋下為 null） */
function scan(raw: string): KitScan | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  if (phase.value === 'serial') {
    if (!matchPartPattern(code, props.serialPattern)) return reject('serial', code, t.value.badSerial(code))
    if (list.value.some((u) => norm(u.serial) === norm(code))) return reject('serial', code, t.value.packedSerial(code))
    serial.value = code
    beep.play('tap')
    flash.value = null
    speak(t.value.scanItems(remaining.value))
    return null
  }
  const kind = checkKitScan(props.items, scans.value, code)
  if (kind) {
    const item = matchKitItem(props.items, code)
    const name = item ? (item.name ?? item.code) : code
    const text = kind === 'unknown' ? t.value.unknown(code) : kind === 'over' ? t.value.over(name) : t.value.duplicate(code)
    return reject(kind, code, text)
  }
  const item = matchKitItem(props.items, code)!
  const s: KitScan = { code, item: item.code, at: Date.now() }
  scans.value = [...scans.value, s]
  lastItem.value = item.code
  emit('item', s, item)
  if (kitComplete(props.items, scans.value)) {
    finish()
    return s
  }
  beep.play('ok')
  const p = kitProgress([item], scans.value)[0]!
  show(t.value.got(item.name ?? item.code, p.got, p.need), true)
  return s
}

/** 放棄這一台，重新開始 */
function reset(): void {
  serial.value = ''
  scans.value = []
  lastItem.value = ''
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

defineExpose({ scan, reset, serial, scans, progress, phase })
</script>
