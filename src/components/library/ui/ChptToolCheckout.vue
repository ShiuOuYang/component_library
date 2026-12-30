<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-tool-checkout :data-phase="phase">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-stroke-light bg-surface-primary px-4 py-3" data-tool-summary>
      <span class="flex items-center gap-2 font-semibold text-content-primary">
        <ChptIcon :size="24" color="accent">handyman</ChptIcon>
        {{ title || t.region }}
      </span>
      <span class="text-sm text-content-secondary">{{ t.summary(summary.available, summary.out) }}</span>
      <span v-if="summary.overdue" class="rounded-full bg-danger px-2 py-0.5 text-xs font-medium text-content-on-solid" data-tool-overdue-count>{{ t.overdueCount(summary.overdue) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border-2 p-4" :class="frameClass" role="status" data-tool-panel>
      <!-- 待命 -->
      <div v-if="phase === 'idle'" class="flex items-center gap-2 text-lg font-medium text-content-secondary">
        <ChptIcon :size="28" color="current">qr_code_scanner</ChptIcon>
        {{ t.idle }}
      </div>

      <!-- 借用人已刷卡 -->
      <template v-else-if="phase === 'borrow' && borrower">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <ChptIcon :size="26" color="accent" class="self-center">person</ChptIcon>
          <span class="text-xl font-bold text-content-primary" data-tool-borrower>{{ borrower.name || borrower.id }}</span>
          <span v-if="borrower.name" class="font-mono text-sm text-content-secondary">{{ borrower.id }}</span>
        </div>
        <p class="text-base font-medium text-content-primary">{{ t.scanTool }}</p>
        <div v-if="mine.length" class="text-sm text-content-secondary" data-tool-mine>
          <div class="mb-1 font-medium">{{ t.holding(mine.length) }}</div>
          <ul class="flex flex-col gap-0.5">
            <li v-for="l in mine" :key="l.id" class="flex flex-wrap gap-x-2" :class="loanState(l, now) === 'overdue' ? 'font-medium text-danger' : ''">
              <span>{{ toolName(l.toolId) }}</span>
              <span class="font-mono text-xs">{{ t.due(dateTime(l.dueAt)) }}</span>
            </li>
          </ul>
        </div>
        <div v-if="!disabled"><ChptButton size="sm" is-outline color="secondary" icon="logout" data-tool-done @click="done">{{ t.done }}</ChptButton></div>
      </template>

      <!-- 工具借出中：歸還 -->
      <template v-else-if="phase === 'return' && pendingReturn">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <ChptIcon :size="26" color="warning" class="self-center">assignment_return</ChptIcon>
          <span class="text-xl font-bold text-content-primary" data-tool-return-name>{{ toolName(pendingReturn.toolId) }}</span>
          <span class="font-mono text-sm text-content-secondary">{{ pendingReturn.toolId }}</span>
        </div>
        <p class="text-sm text-content-secondary" data-tool-return-info>
          {{ t.borrowedBy(pendingReturn.borrowerName || pendingReturn.borrower, dateTime(pendingReturn.at)) }}
          <span :class="loanState(pendingReturn, now) === 'overdue' ? 'font-bold text-danger' : ''">· {{ t.due(dateTime(pendingReturn.dueAt)) }}</span>
        </p>
        <div v-if="!disabled" class="flex flex-wrap gap-2">
          <ChptButton color="success" icon="check" data-tool-return-ok @click="giveBack(pendingReturn.toolId, 'ok')">{{ t.returnOk }}</ChptButton>
          <ChptButton is-outline color="danger" icon="build" data-tool-return-damaged @click="giveBack(pendingReturn.toolId, 'damaged')">{{ t.returnDamaged }}</ChptButton>
          <ChptButton is-outline color="secondary" icon="close" data-tool-cancel @click="reset">{{ t.cancel }}</ChptButton>
        </div>
      </template>

      <!-- 掃了工具但還沒刷借用人 -->
      <template v-else-if="phase === 'needBorrower' && pendingTool">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <ChptIcon :size="26" color="accent" class="self-center">construction</ChptIcon>
          <span class="text-xl font-bold text-content-primary" data-tool-pending>{{ pendingTool.name }}</span>
          <span class="font-mono text-sm text-content-secondary">{{ pendingTool.id }}</span>
        </div>
        <p class="text-base font-medium text-content-primary">{{ t.scanBadge }}</p>
        <div v-if="!disabled"><ChptButton size="sm" is-outline color="secondary" icon="close" data-tool-cancel @click="reset">{{ t.cancel }}</ChptButton></div>
      </template>

      <p v-if="flash" class="flex items-center gap-1.5 text-sm font-medium" :class="flash.tone === 'danger' ? 'text-danger' : 'text-success'" data-tool-message>
        <ChptIcon :size="18" :color="flash.tone === 'danger' ? 'danger' : 'success'">{{ flash.tone === 'danger' ? 'error' : 'check_circle' }}</ChptIcon>
        {{ flash.text }}
      </p>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-tool-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="showList" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.listTitle" data-tool-list>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.listTitle }}</h4>
      <ul v-if="outstanding.length" ref="listEl" class="divide-y divide-stroke-light text-sm">
        <template v-for="{ key, gap, row: l, index } in shown.items" :key="key">
          <li v-if="gap" v-bind="gap"></li>
          <li
            v-else
            class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2"
            :class="loanState(l, now) === 'overdue' ? 'bg-danger-subtle' : ''"
            :data-tool-row="l.toolId"
            :data-state="loanState(l, now)"
            :data-window-row="shown.long ? index : undefined"
            :aria-setsize="shown.long ? outstanding.length : undefined"
            :aria-posinset="shown.long ? index + 1 : undefined"
          >
            <span class="mr-auto min-w-0 break-words font-medium text-content-primary">{{ toolName(l.toolId) }}</span>
            <span class="text-content-secondary">{{ l.borrowerName || l.borrower }}</span>
            <span class="whitespace-nowrap font-mono text-xs" :class="loanState(l, now) === 'overdue' ? 'font-bold text-danger' : 'text-content-tertiary'">
              {{ loanState(l, now) === 'overdue' ? t.overdueSince(dateTime(l.dueAt)) : t.due(dateTime(l.dueAt)) }}
            </span>
          </li>
        </template>
      </ul>
      <p v-else class="px-3 py-2 text-sm text-content-tertiary">{{ t.listEmpty }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptToolCheckout - 工具借還
 *
 * 借：刷借用人識別證 → 掃一件或多件工具（也可以先掃工具再刷卡）。
 * 還：直接掃借出中的工具 → 選歸還狀況（良好 / 損壞）。
 * 每件工具同時只能借給一個人；清單列出借出中與逾期的工具，逾期時送出 overdue。
 */
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import type { Operator } from '../shared/useOperator'
import { activeLoan, findTool, loanState, loansOf, outstandingLoans, summarizeTools, toolNames, type ToolItem, type ToolLoan } from '../shared/toolCheckout'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowWindow } from '../shared/useRowWindow'

const props = withDefaults(
  defineProps<{
    /** 借還紀錄（v-model） */
    modelValue: ToolLoan[]
    /** 工具清單 */
    tools: ToolItem[]
    /** 識別證查人員；回傳 null 為查無此人。沒給時不是工具的條碼就當作工號 */
    lookup?: (badge: string) => Operator | null | undefined | Promise<Operator | null | undefined>
    /** 預設借用期限（毫秒） */
    loanMs?: number
    /** 每人最多同時借幾件；0 不限 */
    maxPerPerson?: number
    /** 標題 */
    title?: string
    /** 經手人（工具室管理員，記在紀錄裡） */
    operator?: string
    /** 借用人刷卡後多久沒動作就結束（毫秒）；0 不自動 */
    resetAfter?: number
    /** 顯示借出中清單 */
    showList?: boolean
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    lookup: undefined,
    loanMs: 8 * 3600_000,
    maxPerPerson: 0,
    title: '',
    operator: '',
    resetAfter: 30_000,
    showList: true,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', loans: ToolLoan[]): void
  /** 借出 */
  (e: 'checkout', loan: ToolLoan, tool: ToolItem): void
  /** 歸還 */
  (e: 'return', loan: ToolLoan, tool: ToolItem | null): void
  /** 借用被擋下：已達每人上限 */
  (e: 'blocked', reason: 'limit', tool: ToolItem, borrower: Operator): void
  /** 查無此工具或人員 */
  (e: 'unknown', code: string): void
  /** 借出的工具逾期 */
  (e: 'overdue', loan: ToolLoan): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.toolCheckout)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<ToolLoan[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const now = ref(Date.now())
const ticker = setInterval(() => (now.value = Date.now()), 30_000)

type Phase = 'idle' | 'borrow' | 'return' | 'needBorrower'
const phase = ref<Phase>('idle')
const borrower = shallowRef<Operator | null>(null)
const pendingTool = useHeldItem(() => props.tools, (t) => t.id)
const pendingReturn = useHeldItem(() => list.value, (l) => l.id)

const outstanding = computed(() => outstandingLoans(list.value, now.value))
const listEl = useTemplateRef<HTMLElement>('listEl')
const shown = useRowWindow({ rows: () => outstanding.value, keyOf: (l) => l.id, box: () => listEl.value, estimate: () => 37 })
const summary = computed(() => summarizeTools(props.tools, list.value, now.value))
const mine = computed(() => (borrower.value ? loansOf(list.value, borrower.value.id) : []))

const frameClass = computed(() => {
  if (phase.value === 'return') return 'border-warning-subtle-border bg-warning-subtle'
  if (phase.value === 'borrow' || phase.value === 'needBorrower') return 'border-stroke-focus bg-surface-primary'
  return 'border-dashed border-stroke-default bg-surface-primary'
})

const toolName = computed(() => toolNames(props.tools))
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
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

let idleTimer: ReturnType<typeof setTimeout> | null = null
function touch(): void {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = props.resetAfter > 0 && phase.value !== 'idle' ? setTimeout(reset, props.resetAfter) : null
}

// 逾期：每筆借出送出一次
const overdueSeen = new Set<string>()
watch(
  outstanding,
  (loans) => {
    for (const l of loans) {
      if (loanState(l, now.value) === 'overdue' && !overdueSeen.has(l.id)) {
        overdueSeen.add(l.id)
        emit('overdue', l)
      }
    }
  },
  { immediate: true },
)

let seq = 0
function checkout(tool: ToolItem, who: Operator): ToolLoan | null {
  if (props.maxPerPerson > 0 && loansOf(list.value, who.id).length >= props.maxPerPerson) {
    beep.play('ng')
    show(t.value.limit(props.maxPerPerson), 'danger')
    emit('blocked', 'limit', tool, who)
    return null
  }
  const at = Date.now()
  seq += 1
  const loan: ToolLoan = {
    id: `${tool.id}-${at}-${seq}`,
    toolId: tool.id,
    borrower: who.id,
    ...(who.name ? { borrowerName: who.name } : {}),
    at,
    dueAt: at + (tool.loanMs ?? props.loanMs),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, loan]
  list.value = next
  now.value = at
  emit('update:modelValue', next)
  emit('checkout', loan, tool)
  beep.play('ok')
  show(t.value.checkedOut(tool.name, dateTime(loan.dueAt)), 'success')
  return loan
}

/** 歸還工具 */
function giveBack(toolId: string, condition: 'ok' | 'damaged' = 'ok'): ToolLoan | null {
  if (props.disabled) return null
  const loan = activeLoan(list.value, toolId)
  if (!loan) return null
  const at = Date.now()
  const returned: ToolLoan = { ...loan, returnedAt: at, condition }
  const next = list.value.map((l) => (l.id === loan.id ? returned : l))
  list.value = next
  now.value = at
  emit('update:modelValue', next)
  const tool = findTool(props.tools, toolId)
  emit('return', returned, tool)
  beep.play(condition === 'ok' ? 'ok' : 'warn')
  show(condition === 'ok' ? t.value.returned(tool?.name ?? toolId) : t.value.returnedDamaged(tool?.name ?? toolId), condition === 'ok' ? 'success' : 'danger')
  leaveReturn()
  return returned
}
/** 不用還了：回到借用人那一頁 */
function leaveReturn(): void {
  pendingReturn.value = null
  phase.value = borrower.value ? 'borrow' : 'idle'
  touch()
}
// 問要不要歸還的時候，別站已經還了
watch(
  () => phase.value === 'return' && !activeLoan(list.value, pendingReturn.value?.toolId ?? ''),
  (gone) => gone && leaveReturn(),
)

let token = 0
/** 掃描：工具條碼 → 借出或歸還；其他條碼 → 借用人識別證 */
async function scan(raw: string): Promise<void> {
  const code = raw.trim()
  if (!code || props.disabled) return
  const tool = findTool(props.tools, code)
  if (tool) {
    const loan = activeLoan(list.value, tool.id)
    if (loan) {
      flash.value = null
      pendingReturn.value = loan
      phase.value = 'return'
      beep.play('tap')
      speak(t.value.borrowedBy(loan.borrowerName || loan.borrower, dateTime(loan.at)))
    } else if (borrower.value) {
      checkout(tool, borrower.value)
      phase.value = 'borrow'
    } else {
      flash.value = null
      pendingTool.value = tool
      phase.value = 'needBorrower'
      beep.play('tap')
      speak(t.value.scanBadge)
    }
    touch()
    return
  }
  const my = ++token
  let who: Operator | null = { id: code, name: '' }
  if (props.lookup) {
    try {
      who = (await props.lookup(code)) ?? null
    } catch {
      who = null
    }
    if (my !== token) return
  }
  if (!who) {
    beep.play('ng')
    show(t.value.unknown(code), 'danger')
    emit('unknown', code)
    return
  }
  borrower.value = who
  pendingReturn.value = null
  phase.value = 'borrow'
  if (pendingTool.value) {
    const pt = pendingTool.value
    pendingTool.value = null
    checkout(pt, who)
  } else {
    beep.play('tap')
    speak(`${who.name || who.id}: ${t.value.scanTool}`)
  }
  touch()
}

function done(): void {
  reset()
}
function reset(): void {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = null
  token++
  phase.value = 'idle'
  borrower.value = null
  pendingTool.value = null
  pendingReturn.value = null
}

const manualCode = ref('')
function submitManual(): void {
  void scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  clearInterval(ticker)
  if (flashTimer) clearTimeout(flashTimer)
  if (idleTimer) clearTimeout(idleTimer)
})

defineExpose({ scan, giveBack, done, outstanding, summary })
</script>
