<template>
  <div class="flex flex-col gap-3" data-chpt-consumable-issue :data-exchange="pendingExchange?.code">
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="break-words text-sm" :class="person ? 'text-content-secondary' : 'font-medium text-warning-on-subtle'" data-issue-person>{{ person ? t.person(person) : t.noPerson }}</span>
    </div>

    <div class="flex flex-col gap-2 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-issue-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-issue-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : pendingExchange ? 'autorenew' : 'qr_code_scanner' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <div v-if="pendingExchange && !disabled" class="flex flex-wrap gap-2">
        <ChptButton size="sm" color="primary" icon="autorenew" data-issue-returned @click="confirmReturn()">{{ t.returned }}</ChptButton>
        <ChptButton size="sm" is-outline color="secondary" icon="close" data-issue-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
      </div>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-issue-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <ul class="grid gap-2" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 11rem), 1fr))' }" :aria-label="t.items" data-issue-items>
      <li v-for="row in rows" :key="row.item.code">
        <button
          type="button"
          class="flex w-full flex-col gap-1 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed"
          :class="row.left === 0 ? 'border-stroke-light bg-surface-secondary opacity-70' : 'border-stroke-light bg-surface-primary hover:border-accent hover:bg-accent-subtle'"
          v-disabled="disabled || !person || row.left === 0"
          :aria-label="t.issueLabel(row.item.name, row.leftText)"
          :data-issue-item="row.item.code"
          :data-left="row.left ?? undefined"
          @click="issue(row.item.code)"
        >
          <span class="flex items-center gap-1.5">
            <span class="min-w-0 flex-1 break-words font-medium text-content-primary">{{ row.item.name }}</span>
            <ChptIcon v-if="row.item.exchange" :size="18" color="content-tertiary" :title="t.exchangeHint">autorenew</ChptIcon>
          </span>
          <span class="break-all font-mono text-xs text-content-tertiary">{{ row.item.code }}</span>
          <span class="text-sm tabular-nums" :class="row.left === 0 ? 'font-medium text-danger' : 'text-content-secondary'">{{ row.leftText }}</span>
          <span v-if="row.item.quota" class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary">
            <span class="block h-full rounded-full" :class="row.left === 0 ? 'bg-danger-solid' : 'bg-accent-solid'" :style="{ width: `${Math.min(100, (row.used / row.item.quota) * 100)}%` }" />
          </span>
        </button>
      </li>
    </ul>

    <section v-if="mine.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.recent" data-issue-recent>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.recent }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="r in mine" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5" :data-issue-record="r.id">
          <span class="font-mono text-xs tabular-nums text-content-tertiary">{{ clock(r.at) }}</span>
          <span class="min-w-[7rem] flex-1 break-words text-content-primary">{{ nameOf(r.code) }}</span>
          <span class="whitespace-nowrap tabular-nums text-content-primary">× {{ r.qty }}</span>
          <span v-if="r.returnedOld" class="text-xs text-content-secondary">{{ t.exchanged }}</span>
        </li>
      </ul>
      <div v-if="!disabled" class="border-t border-stroke-light px-3 py-2">
        <ChptButton size="sm" is-outline color="secondary" icon="undo" data-issue-undo @click="undo()">{{ t.undo }}</ChptButton>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptConsumableIssue - 耗材領用
 *
 * 刷卡取得領用人（person）後掃耗材條碼或點選卡片領用；
 * 依每人每期間配額擋下超領，要以舊換新的耗材需再掃一次舊品（或按已繳回）才發放。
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
import { startOfDay } from '../shared/errorProof'
import { checkIssue, findConsumable, issuedQty, quotaLeft, type Consumable, type IssueRecord, type IssueRejectKind } from '../shared/consumableIssue'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 領用紀錄（v-model） */
    modelValue: IssueRecord[]
    /** 可領用的耗材 */
    items: Consumable[]
    /** 領用人；空字串時不能領 */
    person?: string
    /** 配額期間的開始（epoch 毫秒）；null 為當天 0 點 */
    periodStart?: number | null
    /** 標題 */
    title?: string
    /** 最近領用顯示幾筆 */
    recentMax?: number
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    person: '',
    periodStart: null,
    title: '',
    recentMax: 5,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: IssueRecord[]): void
  /** 領用一件 */
  (e: 'issue', record: IssueRecord, item: Consumable): void
  /** 撤銷最後一筆 */
  (e: 'undo', record: IssueRecord): void
  /** 被擋下：不認得的條碼、沒有領用人、超過配額 */
  (e: 'reject', kind: IssueRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.consumableIssue)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<IssueRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: IssueRecord[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const since = computed(() => props.periodStart ?? startOfDay())
const pendingExchange = useHeldItem(() => props.items, (i) => i.code)

const rows = computed(() =>
  props.items.map((item) => {
    const used = props.person ? issuedQty(list.value, props.person, item.code, since.value) : 0
    const left = props.person ? quotaLeft(item, list.value, props.person, since.value) : item.quota ?? null
    const unit = item.unit ?? ''
    return { item, used, left, leftText: left === null ? t.value.unlimited : t.value.left(left, item.quota ?? 0, unit) }
  }),
)
const mine = computed(() => {
  if (!props.person) return []
  const p = props.person.trim().toUpperCase()
  return list.value
    .filter((r) => r.at >= since.value && r.person.trim().toUpperCase() === p)
    .slice(-props.recentMax)
    .reverse()
})
const nameOf = (code: string) => findConsumable(props.items, code)?.name ?? code
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
watch(
  () => props.person,
  () => {
    pendingExchange.value = null
    flash.value = null
  },
)
const tone = computed<keyof typeof TONE>(() => {
  if (flash.value) return flash.value.ok ? 'success' : 'danger'
  if (pendingExchange.value) return 'info'
  return 'neutral'
})
const prompt = computed(() => {
  if (!props.person) return t.value.badgeFirst
  if (pendingExchange.value) return t.value.scanOld(pendingExchange.value.name)
  return t.value.scan
})

function reject(kind: IssueRejectKind, code: string): null {
  beep.play('ng')
  const item = findConsumable(props.items, code)
  const text = kind === 'person' ? t.value.badgeFirst : kind === 'unknown' ? t.value.unknown(code) : t.value.overQuota(item?.name ?? code, item?.quota ?? 0, item?.unit ?? '')
  show(text, false)
  emit('reject', kind, code)
  return null
}

let seq = 0
function give(item: Consumable, returnedOld: boolean): IssueRecord {
  const at = Date.now()
  seq += 1
  const record: IssueRecord = { id: `${props.person}-${at}-${seq}`, code: item.code, person: props.person, qty: 1, at, ...(returnedOld ? { returnedOld: true } : {}) }
  commit([...list.value, record])
  pendingExchange.value = null
  beep.play('ok')
  const left = quotaLeft(item, list.value, props.person, since.value)
  show(left === null ? t.value.issued(item.name) : t.value.issuedLeft(item.name, left, item.unit ?? ''), true)
  emit('issue', record, item)
  return record
}

/** 領用一件；要以舊換新的耗材先進入等待繳回 */
function issue(code: string): IssueRecord | null {
  if (props.disabled) return null
  const kind = checkIssue(props.items, list.value, { person: props.person, code, since: since.value })
  if (kind) return reject(kind, code)
  const item = findConsumable(props.items, code)!
  if (item.exchange) {
    pendingExchange.value = item
    flash.value = null
    beep.play('ok')
    speak(t.value.scanOld(item.name))
    return null
  }
  return give(item, false)
}

/** 確認已繳回舊品 */
function confirmReturn(): IssueRecord | null {
  if (props.disabled || !pendingExchange.value) return null
  return give(pendingExchange.value, true)
}

/** 掃一個條碼 */
function scan(raw: string): IssueRecord | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  const pending = pendingExchange.value
  if (pending && code.toUpperCase() === pending.code.toUpperCase()) return confirmReturn()
  return issue(code)
}

/** 取消等待繳回 */
function cancel(): void {
  pendingExchange.value = null
  flash.value = null
}

/** 撤銷這位領用人在期間內的最後一筆 */
function undo(): IssueRecord | null {
  if (props.disabled) return null
  const last = mine.value[0]
  if (!last) return null
  commit(list.value.filter((r) => r !== last))
  show(t.value.undone(nameOf(last.code)), true)
  emit('undo', last)
  return last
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

defineExpose({ scan, issue, confirmReturn, cancel, undo })
</script>
