<template>
  <div class="flex flex-col gap-3" data-chpt-line-clearance :data-done="summary.done ? 'true' : 'false'">
    <div
      class="flex flex-wrap items-center gap-3 rounded-lg border p-4"
      :class="summary.done ? 'border-success bg-success-subtle' : summary.openFindings ? 'border-danger bg-danger-subtle' : 'border-stroke-light bg-surface-secondary'"
      role="status"
      data-clearance-banner
    >
      <ChptIcon :size="32" :color="summary.done ? 'success' : summary.openFindings ? 'danger' : 'content-tertiary'">
        {{ summary.done ? 'verified' : summary.openFindings ? 'report' : 'cleaning_services' }}
      </ChptIcon>
      <div class="flex min-w-[9rem] flex-1 flex-col">
        <span class="text-lg font-bold" :class="summary.done ? 'text-success-on-subtle' : summary.openFindings ? 'text-danger-on-subtle' : 'text-content-primary'">
          {{ summary.done ? t.done : summary.openFindings ? t.leftovers(summary.openFindings) : t.inProgress }}
        </span>
        <span class="text-sm text-content-secondary" data-clearance-progress>{{ t.progress(summary.clearAreas, summary.areas) }}<template v-if="title"> · {{ title }}</template></span>
      </div>
    </div>

    <ul class="grid gap-2" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 13rem), 1fr))' }" :aria-label="t.areas" data-clearance-areas>
      <li
        v-for="s in states"
        :key="s.area.id"
        class="flex flex-col gap-2 rounded-lg border p-3 transition-colors"
        :class="[areaClass(s.status), activeArea === s.area.id ? 'ring-2 ring-stroke-focus' : '']"
        :data-clearance-area="s.area.id"
        :data-status="s.status"
      >
        <button
          type="button"
          class="flex items-start gap-2 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-y-sm"
          :aria-pressed="activeArea === s.area.id"
          v-disabled="disabled"
          :data-clearance-select="s.area.id"
          @click="selectArea(activeArea === s.area.id ? null : s.area.id)"
        >
          <ChptIcon :size="22" :color="s.status === 'clear' ? 'success' : s.status === 'leftover' ? 'danger' : 'content-tertiary'">
            {{ s.status === 'clear' ? 'check_circle' : s.status === 'leftover' ? 'error' : 'radio_button_unchecked' }}
          </ChptIcon>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="font-semibold text-content-primary">{{ s.area.name }}</span>
            <span v-if="s.area.hint" class="text-xs text-content-secondary">{{ s.area.hint }}</span>
            <span class="text-xs" :class="s.status === 'leftover' ? 'text-danger-on-subtle font-medium' : 'text-content-tertiary'">
              <template v-if="s.status === 'leftover'">{{ t.areaLeftovers(s.open.length) }}</template>
              <template v-else-if="s.confirm">{{ t.confirmedAt(time(s.confirm.at), s.confirm.by ?? '') }}</template>
              <template v-else>{{ activeArea === s.area.id ? t.scanHere : t.notChecked }}</template>
            </span>
          </span>
        </button>
        <ChptButton
          v-if="s.status !== 'clear'"
          size="sm"
          :color="s.status === 'leftover' ? 'secondary' : 'success'"
          :is-outline="s.status === 'leftover'"
          icon="done"
          :disabled="disabled || s.status === 'leftover'"
          :data-clearance-confirm="s.area.id"
          @click="confirm(s.area.id)"
        >
          {{ t.confirm }}
        </ChptButton>
      </li>
    </ul>

    <div class="flex flex-col gap-1" data-clearance-panel>
      <p v-if="flash" class="flex items-center gap-1.5 text-base font-medium" :class="flash.ok ? 'text-success' : 'text-danger'" data-clearance-message>
        <ChptIcon :size="22" :color="flash.ok ? 'success' : 'danger'">{{ flash.ok ? 'check_circle' : 'error' }}</ChptIcon>
        {{ flash.text }}
      </p>
      <p v-else class="flex items-center gap-2 text-sm text-content-secondary">
        <ChptIcon :size="20" color="content-tertiary">qr_code_scanner</ChptIcon>
        {{ activeArea ? t.scanInto(areaName(activeArea)) : t.scanHint }}
      </p>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-clearance-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="findings.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.findingsTitle" data-clearance-findings>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.findingsTitle }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="f in findings" :key="f.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5" :data-clearance-finding="f.code" :data-removed="f.removedAt !== undefined ? 'true' : 'false'">
          <span class="font-mono text-xs text-content-tertiary">{{ time(f.at) }}</span>
          <span class="min-w-[6rem] flex-1 break-words font-mono" :class="f.removedAt !== undefined ? 'text-content-tertiary line-through' : 'text-content-primary'">{{ f.code }}</span>
          <span class="text-xs text-content-secondary">{{ f.area ? areaName(f.area) : t.noArea }}</span>
          <span v-if="f.removedAt !== undefined" class="rounded-full bg-success-subtle px-2 py-0.5 text-xs font-medium text-success-on-subtle">{{ t.removed }}</span>
          <ChptButton v-else-if="!disabled" size="sm" color="danger" is-outline icon="delete_sweep" :aria-label="t.removeLabel(f.code)" :data-clearance-remove="f.id" @click="remove(f.id)">
            {{ t.remove }}
          </ChptButton>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptLineClearance - 清線確認
 *
 * 換線前逐區確認上一張工單的東西都清走了。檢查時掃到的殘留物（物料、半成品、標籤）會登記，
 * 移除後才能確認該區；確認之後又掃到殘留，該區確認失效。每區都確認清空且殘留處理完才放行。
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
  canConfirmArea,
  clearanceAreas,
  summarizeClearance,
  type ClearanceArea,
  type ClearanceAreaStatus,
  type ClearanceConfirm,
  type ClearanceEntry,
  type ClearanceFinding,
} from '../shared/lineClearance'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 清線紀錄（v-model） */
    modelValue: ClearanceEntry[]
    /** 要檢查的區域 */
    areas: ClearanceArea[]
    /** 掃到的條碼屬於新工單（不是殘留）時回傳 true */
    belongs?: (code: string) => boolean
    /** 標題，例如「WO-1203 → WO-1204」 */
    title?: string
    /** 記錄的人 */
    operator?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    belongs: undefined,
    title: '',
    operator: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', entries: ClearanceEntry[]): void
  /** 確認一區清空 */
  (e: 'confirm', entry: ClearanceConfirm): void
  /** 找到殘留 */
  (e: 'found', entry: ClearanceFinding): void
  /** 移除殘留 */
  (e: 'removed', entry: ClearanceFinding): void
  /** 全部區域確認清空 */
  (e: 'cleared'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.lineClearance)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<ClearanceEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const states = computed(() => clearanceAreas(props.areas, list.value))
const summary = computed(() => summarizeClearance(props.areas, list.value))
const findings = computed(() =>
  list.value.filter((e): e is ClearanceFinding => e.type === 'found').sort((a, b) => b.at - a.at),
)
const activeArea = ref<string | null>(null)

watch(
  () => summary.value.done,
  (v, old) => {
    if (v && !old) {
      beep.play('done')
      speak(t.value.done)
      emit('cleared')
    }
  },
)

function areaName(id: string): string {
  return props.areas.find((a) => a.id === id)?.name ?? id
}
function areaClass(s: ClearanceAreaStatus): string {
  if (s === 'clear') return 'border-success bg-success-subtle'
  if (s === 'leftover') return 'border-danger bg-danger-subtle'
  return 'border-stroke-light bg-surface-primary'
}
const pad = (n: number) => String(n).padStart(2, '0')
function time(at: number): string {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function commit(next: ClearanceEntry[]): void {
  list.value = next
  emit('update:modelValue', next)
}
const by = () => (props.operator ? { by: props.operator } : {})
let seq = 0
const nextId = (p: string, at: number) => `${p}-${at}-${++seq}`

/** 選擇正在檢查的區域（掃到的殘留記在這一區）；null 為不指定 */
function selectArea(id: string | null): void {
  activeArea.value = id && props.areas.some((a) => a.id === id) ? id : null
}

/** 掃到殘留物 */
function scan(raw: string): ClearanceFinding | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  if (props.belongs?.(code)) {
    beep.play('tap')
    show(t.value.belongs(code), true)
    return null
  }
  const at = Date.now()
  const f: ClearanceFinding = { id: nextId('found', at), type: 'found', code, area: activeArea.value, at, ...by() }
  commit([...list.value, f])
  beep.play('ng')
  show(f.area ? t.value.foundIn(code, areaName(f.area)) : t.value.found(code), false)
  emit('found', f)
  return f
}

/** 確認一區清空；有未移除的殘留時回傳 null */
function confirm(area: string): ClearanceConfirm | null {
  if (props.disabled || !props.areas.some((a) => a.id === area)) return null
  if (!canConfirmArea(list.value, area)) {
    beep.play('ng')
    show(t.value.removeFirst(areaName(area)), false)
    return null
  }
  const at = Date.now()
  const c: ClearanceConfirm = { id: nextId('confirm', at), type: 'confirm', area, at, ...by() }
  commit([...list.value, c])
  if (activeArea.value === area) activeArea.value = null
  beep.play('ok')
  show(t.value.confirmed(areaName(area)), true)
  emit('confirm', c)
  return c
}

/** 標記殘留已移除 */
function remove(id: string): ClearanceFinding | null {
  if (props.disabled) return null
  const f = list.value.find((e): e is ClearanceFinding => e.type === 'found' && e.id === id)
  if (!f || f.removedAt !== undefined) return null
  const done: ClearanceFinding = { ...f, removedAt: Date.now() }
  commit(list.value.map((e) => (e === f ? done : e)))
  beep.play('tap')
  show(t.value.removedMsg(f.code), true)
  emit('removed', done)
  return done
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

defineExpose({ scan, confirm, remove, selectArea, summary, states })
</script>
