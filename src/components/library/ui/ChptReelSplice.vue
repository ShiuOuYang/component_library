<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-reel-splice :data-selected="selected?.id ?? ''">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-stroke-light bg-surface-primary px-4 py-3">
      <span class="flex items-center gap-2 font-semibold text-content-primary">
        <ChptIcon :size="24" color="accent">settings_input_component</ChptIcon>
        {{ title || t.region }}
      </span>
      <span class="text-sm text-content-secondary" data-splice-summary>{{ t.summary(points.length, todayCount) }}</span>
    </div>

    <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" data-splice-points>
      <button
        v-for="p in points"
        :key="p.id"
        type="button"
        class="flex min-w-0 flex-col items-start gap-0.5 rounded-lg border-2 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-50 aria-disabled:opacity-50"
        :class="selected?.id === p.id ? 'border-stroke-focus bg-accent-subtle' : 'border-stroke-light bg-surface-primary hover:border-stroke-default hover:bg-surface-secondary'"
        :aria-pressed="selected?.id === p.id"
        v-disabled="disabled"
        :data-splice-point="p.id"
        @click="select(p.id)"
      >
        <span class="font-semibold text-content-primary">{{ p.label || p.id }}</span>
        <span class="max-w-full break-all font-mono text-xs text-content-secondary">{{ p.part }}</span>
        <span class="max-w-full break-all font-mono text-xs text-content-tertiary" :data-splice-current="p.id">{{ currentReel(list, p) || '—' }}</span>
      </button>
    </div>

    <div class="flex flex-col gap-2 rounded-lg border-2 p-4" :class="selected ? 'border-stroke-focus bg-surface-primary' : 'border-dashed border-stroke-default bg-surface-primary'" role="status" data-splice-panel>
      <template v-if="selected">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span class="text-xl font-bold text-content-primary" data-splice-selected>{{ selected.label || selected.id }}</span>
          <span class="font-mono text-sm text-content-secondary">{{ t.partLabel }} {{ selected.part }}</span>
        </div>
        <p class="text-sm text-content-secondary">{{ t.currentLabel }} <span class="font-mono">{{ currentReel(list, selected) || '—' }}</span></p>
        <p class="flex items-center gap-2 text-lg font-medium text-content-primary">
          <ChptIcon :size="28" color="accent">qr_code_scanner</ChptIcon>
          {{ t.scanReel }}
        </p>
        <div v-if="!disabled"><ChptButton size="sm" is-outline color="secondary" icon="close" data-splice-cancel @click="clear">{{ t.cancel }}</ChptButton></div>
      </template>
      <p v-else class="flex items-center gap-2 text-lg font-medium text-content-secondary">
        <ChptIcon :size="28" color="current">qr_code_scanner</ChptIcon>
        {{ t.choose }}
      </p>
      <p v-if="flash" class="flex items-center gap-1.5 text-sm font-medium" :class="flash.tone === 'danger' ? 'text-danger' : 'text-success'" data-splice-message>
        <ChptIcon :size="18" :color="flash.tone === 'danger' ? 'danger' : 'success'">{{ flash.tone === 'danger' ? 'error' : 'check_circle' }}</ChptIcon>
        {{ flash.text }}
      </p>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-splice-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="showLog" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.logTitle" data-splice-log>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.logTitle }}</h4>
      <ul v-if="recent.length" class="divide-y divide-stroke-light text-sm">
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2" :data-splice-row="r.point">
          <span class="font-mono text-xs text-content-tertiary">{{ dateTime(r.at) }}</span>
          <span class="font-medium text-content-primary">{{ pointName(r.point) }}</span>
          <span class="flex min-w-0 flex-wrap items-center gap-1 break-all font-mono text-xs text-content-secondary">
            <span>{{ r.fromReel || '—' }}</span>
            <ChptIcon :size="14" color="content-tertiary">arrow_forward</ChptIcon>
            <span class="text-content-primary">{{ r.toReel }}</span>
          </span>
          <span v-if="r.by" class="text-xs text-content-tertiary">{{ r.by }}</span>
        </li>
      </ul>
      <p v-else class="px-3 py-2 text-sm text-content-tertiary">{{ t.logEmpty }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptReelSplice - 接料確認
 *
 * 點選或掃上料點 → 掃新料標籤；料號一致、沒過期、不是用過的料捲才記錄接料。
 * 沒有選上料點時直接掃新料，若只有一個上料點用這個料號就自動對應。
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
import { checkSplice, currentReel, parseReelLabel, type FeedPoint, type ReelLabel, type SpliceRecord, type SpliceRejectKind } from '../shared/reelSplice'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 接料紀錄（v-model） */
    modelValue: SpliceRecord[]
    /** 上料點 */
    points: FeedPoint[]
    /** 料捲標籤解析；回傳 null 為讀不到。預設格式 `料捲|料號|批號|數量` */
    parse?: (code: string) => ReelLabel | null
    /** 標題 */
    title?: string
    /** 作業員（記在紀錄裡） */
    operator?: string
    /** 顯示接料紀錄 */
    showLog?: boolean
    /** 紀錄最多顯示幾筆 */
    logLimit?: number
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    parse: parseReelLabel,
    title: '',
    operator: '',
    showLog: true,
    logLimit: 10,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: SpliceRecord[]): void
  /** 接料完成 */
  (e: 'splice', record: SpliceRecord, point: FeedPoint): void
  /** 被擋下：讀不到標籤、料號不符、用過的料捲、過期、和目前的料捲相同、找不到上料點 */
  (e: 'reject', kind: SpliceRejectKind | 'point', code: string, point: FeedPoint | null): void
  /** 選了上料點 */
  (e: 'select', point: FeedPoint | null): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.reelSplice)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<SpliceRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const selected = useHeldItem(() => props.points, (p) => p.id)
const recent = computed(() => [...list.value].sort((a, b) => b.at - a.at).slice(0, props.logLimit))
const todayCount = computed(() => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return list.value.filter((r) => r.at >= d.getTime()).length
})

const norm = (s: string) => s.trim().toUpperCase()
function findPoint(id: string): FeedPoint | null {
  return props.points.find((p) => norm(p.id) === norm(id)) ?? null
}
function pointName(id: string): string {
  const p = findPoint(id)
  return p ? p.label || p.id : id
}
const pad = (n: number) => String(n).padStart(2, '0')
function dateTime(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const flash = shallowRef<{ text: string; tone: 'success' | 'danger' } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: 'success' | 'danger'): void {
  flash.value = { text, tone }
  speak(text, tone === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 6000)
}

/** 選上料點 */
function select(id: string): boolean {
  if (props.disabled) return false
  const p = findPoint(id)
  if (!p) return false
  selected.value = p
  flash.value = null
  beep.play('tap')
  speak(`${p.label || p.id}: ${t.value.scanReel}`)
  emit('select', p)
  return true
}
function clear(): void {
  if (!selected.value) return
  selected.value = null
  emit('select', null)
}

function rejectText(kind: SpliceRejectKind, code: string, label: ReelLabel | null, point: FeedPoint): string {
  switch (kind) {
    case 'unreadable':
      return t.value.rejectUnreadable(code)
    case 'part':
      return t.value.rejectPart(label?.part ?? '', point.part)
    case 'same':
      return t.value.rejectSame(label?.reel ?? code)
    case 'used':
      return t.value.rejectUsed(label?.reel ?? code)
    case 'expired':
      return t.value.rejectExpired(label?.reel ?? code)
  }
}

let seq = 0
function splice(point: FeedPoint, code: string, label: ReelLabel | null): SpliceRecord | null {
  const kind = checkSplice(list.value, props.points, point, label, Date.now())
  if (kind || !label) {
    beep.play('ng')
    show(rejectText(kind ?? 'unreadable', code, label, point), 'danger')
    emit('reject', kind ?? 'unreadable', code, point)
    return null
  }
  const at = Date.now()
  seq += 1
  const rec: SpliceRecord = {
    id: `${point.id}-${at}-${seq}`,
    point: point.id,
    fromReel: currentReel(list.value, point),
    toReel: label.reel,
    part: label.part,
    ...(label.lot ? { lot: label.lot } : {}),
    at,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('splice', rec, point)
  beep.play('ok')
  show(t.value.ok(point.label || point.id, rec.toReel), 'success')
  selected.value = null
  return rec
}

/** 掃描：上料點代號 → 選取；料捲標籤 → 接到選取的上料點（沒選時找唯一用這個料號的上料點） */
function scan(raw: string): SpliceRecord | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  if (findPoint(code)) {
    select(code)
    return null
  }
  const label = props.parse(code)
  if (selected.value) return splice(selected.value, code, label)
  const matches = label ? props.points.filter((p) => norm(p.part) === norm(label.part)) : []
  if (matches.length === 1) return splice(matches[0]!, code, label)
  beep.play('ng')
  show(label && matches.length > 1 ? t.value.ambiguous(label.part) : label ? t.value.rejectPoint(label.part) : t.value.rejectUnreadable(code), 'danger')
  emit('reject', label ? 'point' : 'unreadable', code, null)
  return null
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

defineExpose({ scan, select, clear, selected })
</script>
