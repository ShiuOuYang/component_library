<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-first-article :data-status="state.status">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border-2 px-4 py-3" :class="banner.frame" role="status" data-first-banner>
      <ChptIcon :size="32" :color="banner.icon">{{ banner.symbol }}</ChptIcon>
      <div class="flex min-w-[9rem] flex-1 flex-col">
        <span class="text-sm text-content-secondary">{{ title || t.region }} · <span class="font-mono">{{ orderKey }}</span></span>
        <span class="text-xl font-bold" :class="banner.text" data-first-status>{{ statusText }}</span>
      </div>
      <span v-if="state.attempts" class="text-sm text-content-secondary" data-first-attempts>{{ t.attempts(state.attempts) }}</span>
    </div>

    <p v-if="state.status === 'rejected' && state.last?.reason" class="flex items-center gap-1.5 text-sm font-medium text-danger" data-first-reject-reason>
      <ChptIcon :size="18" color="danger">error</ChptIcon>
      {{ t.rejectedFor(state.last.reason) }}<template v-if="state.last.note"> · {{ state.last.note }}</template>
    </p>
    <p v-if="escalated" class="flex items-center gap-1.5 rounded-md bg-warning-subtle px-3 py-2 text-sm font-medium text-warning-on-subtle" data-first-escalated>
      <ChptIcon :size="18" color="warning">priority_high</ChptIcon>
      {{ t.escalated(state.rejects) }}
    </p>

    <!-- 自主檢查與送檢 -->
    <section v-if="submitter && canFirstArticle(state, 'submit')" class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-primary p-4" data-first-submit-panel>
      <template v-if="checks.length">
        <h4 class="text-sm font-semibold text-content-primary">{{ t.selfCheck }}</h4>
        <div data-first-checks>
          <ChptCheckbox v-model="ticked" direction="column" :items="checkItems" />
        </div>
      </template>
      <ChptInput v-model="submitNote" size="sm" full-width :placeholder="t.notePlaceholder" :aria-label="t.notePlaceholder" :disabled="disabled" data-first-note />
      <div>
        <ChptButton color="primary" icon="send" :disabled="disabled || ticked.length < checks.length" data-first-submit @click="submit()">
          {{ state.status === 'rejected' ? t.resubmit : t.submit }}
        </ChptButton>
      </div>
    </section>

    <!-- 品保判定 -->
    <section v-if="state.status === 'submitted' && judge" class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-primary p-4" data-first-judge-panel>
      <p class="text-sm text-content-secondary" data-first-waiting>{{ t.waitingFor(elapsed(now - (state.last?.at ?? now))) }}</p>
      <div v-if="!disabled" class="flex flex-wrap gap-2">
        <ChptButton color="success" icon="verified" data-first-approve @click="askApprove">{{ t.approve }}</ChptButton>
        <ChptButton is-outline color="danger" icon="undo" data-first-reject @click="askReject">{{ t.reject }}</ChptButton>
      </div>
      <!-- 沒有 verify 時直接選退回原因 -->
      <div v-if="choosingReason" class="flex flex-col gap-2" data-first-reasons>
        <span class="text-sm font-medium text-content-primary">{{ t.rejectReason }}</span>
        <div class="flex flex-wrap gap-2">
          <ChptButton v-for="r in rejectReasons" :key="r" size="sm" is-outline color="danger" :data-first-reason="r" @click="reject(r)">{{ r }}</ChptButton>
        </div>
      </div>
    </section>

    <section v-if="showHistory && history.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.historyTitle" data-first-history>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.historyTitle }}</h4>
      <ol class="divide-y divide-stroke-light text-sm">
        <li v-for="r in history" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2" :data-first-row="r.kind">
          <span class="font-mono text-xs text-content-tertiary">{{ time(r.at) }}</span>
          <span class="font-medium" :class="r.kind === 'approve' ? 'text-success' : r.kind === 'reject' ? 'text-danger' : 'text-content-primary'">{{ kindText(r) }}</span>
          <span v-if="r.by" class="text-content-secondary">{{ r.by }}</span>
          <span v-if="r.reason || r.note" class="min-w-0 break-words text-xs text-content-secondary">{{ [r.reason, r.note].filter(Boolean).join(' · ') }}</span>
        </li>
      </ol>
    </section>

    <ChptAuthorize
      v-if="verify"
      v-model="authorizing"
      :verify="verify"
      :action="authKind === 'approve' ? t.authApprove(orderKey) : t.authReject(orderKey)"
      :title="authKind === 'approve' ? t.approve : t.reject"
      :reasons="authKind === 'reject' ? rejectReasons : []"
      :require-reason="authKind === 'reject' && rejectReasons.length > 0"
      :note="authKind === 'reject'"
      :requester="operator"
      :sound="sound"
      @authorized="onAuthorized"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * ChptFirstArticle - 首件放行
 *
 * 作業員做完首件、勾完自主檢查後送檢 → 品保核准放行，或退回（選原因）後重做再送。
 * 有 verify 時核准與退回要品保刷卡（ChptAuthorize）；狀態由 v-model 的紀錄推算。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptAuthorize, { type AuthorizeContext, type AuthorizeResult } from './ChptAuthorize.vue'
import ChptButton from './ChptButton.vue'
import ChptCheckbox from './ChptCheckbox.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import type { Operator } from '../shared/useOperator'
import { canFirstArticle, firstArticleHistory, firstArticleState, type FirstArticleRecord } from '../shared/firstArticle'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 首件紀錄（v-model） */
    modelValue: FirstArticleRecord[]
    /** 放行對象，例如工單號或「線別-班別」 */
    orderKey: string
    /** 送檢前要勾的自主檢查項目 */
    checks?: string[]
    /** 退回原因 */
    rejectReasons?: string[]
    /** 品保刷卡驗證；沒給時直接按核准／退回，判定人記為 inspector */
    verify?: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>
    /** 顯示自主檢查與送檢（線邊端） */
    submitter?: boolean
    /** 顯示核准／退回按鈕（品保端） */
    judge?: boolean
    /** 沒有 verify 時的判定人 */
    inspector?: string
    /** 退回幾次後提示升級處理；0 不提示 */
    escalateAfter?: number
    /** 標題 */
    title?: string
    /** 作業員（送檢人） */
    operator?: string
    /** 顯示紀錄 */
    showHistory?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    checks: () => [],
    rejectReasons: () => [],
    verify: undefined,
    submitter: true,
    judge: true,
    inspector: '',
    escalateAfter: 2,
    title: '',
    operator: '',
    showHistory: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: FirstArticleRecord[]): void
  /** 送檢 */
  (e: 'submit', record: FirstArticleRecord): void
  /** 核准放行 */
  (e: 'approve', record: FirstArticleRecord): void
  /** 退回 */
  (e: 'reject', record: FirstArticleRecord): void
  /** 退回次數達到 escalate-after */
  (e: 'escalate', key: string, rejects: number): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.firstArticle)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<FirstArticleRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const state = computed(() => firstArticleState(list.value, props.orderKey))
const history = computed(() => firstArticleHistory(list.value, props.orderKey).reverse())
const escalated = computed(() => props.escalateAfter > 0 && state.value.rejects >= props.escalateAfter && state.value.status !== 'approved')

const now = ref(Date.now())
const ticker = setInterval(() => (now.value = Date.now()), 15_000)

const statusText = computed(() => {
  switch (state.value.status) {
    case 'waiting':
      return t.value.waiting
    case 'submitted':
      return t.value.submitted
    case 'approved':
      return t.value.approved
    default:
      return t.value.rejected
  }
})
const banner = computed(() => {
  switch (state.value.status) {
    case 'approved':
      return { frame: 'border-success-subtle-border bg-success-subtle', text: 'text-success', icon: 'success', symbol: 'verified' }
    case 'rejected':
      return { frame: 'border-danger-subtle-border bg-danger-subtle', text: 'text-danger', icon: 'danger', symbol: 'block' }
    case 'submitted':
      return { frame: 'border-warning-subtle-border bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', symbol: 'hourglass_top' }
    default:
      return { frame: 'border-dashed border-stroke-default bg-surface-primary', text: 'text-content-primary', icon: 'content-tertiary', symbol: 'pending_actions' }
  }
})

function kindText(r: FirstArticleRecord): string {
  if (r.kind === 'submit') return t.value.rowSubmit(r.attempt)
  return r.kind === 'approve' ? t.value.rowApprove : t.value.rowReject
}
const pad = (n: number) => String(n).padStart(2, '0')
function time(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function elapsed(ms: number): string {
  return t.value.minutes(Math.max(0, Math.floor(ms / 60_000)))
}

// 自主檢查
const ticked = ref<Array<string | number | boolean>>([])
const checkItems = computed(() => props.checks.map((label, i) => ({ label, value: i, disabled: props.disabled })))
const submitNote = ref('')
watch(
  // 🔧 兩個分開看：合成一個陣列的話，紀錄每更新一次就當成變了，勾到一半的檢查會清掉
  [() => props.orderKey, () => state.value.status],
  () => {
    ticked.value = []
    submitNote.value = ''
    choosingReason.value = false
  },
)

let seq = 0
function append(kind: FirstArticleRecord['kind'], extra: { by?: string; reason?: string; note?: string } = {}): FirstArticleRecord {
  const at = Date.now()
  seq += 1
  const attempt = kind === 'submit' ? state.value.attempts + 1 : state.value.attempts
  const rec: FirstArticleRecord = {
    id: `${props.orderKey}-${kind}-${at}-${seq}`,
    key: props.orderKey,
    kind,
    at,
    attempt,
    ...(extra.by ? { by: extra.by } : {}),
    ...(extra.reason ? { reason: extra.reason } : {}),
    ...(extra.note ? { note: extra.note } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  now.value = at
  emit('update:modelValue', next)
  return rec
}

/** 送檢 */
function submit(note?: string): FirstArticleRecord | null {
  if (props.disabled || !canFirstArticle(state.value, 'submit')) return null
  if (note === undefined && ticked.value.length < props.checks.length) return null
  const text = (note ?? submitNote.value).trim()
  const rec = append('submit', { by: props.operator, note: text })
  emit('submit', rec)
  beep.play('ok')
  speak(t.value.submittedNow(rec.attempt))
  return rec
}

/** 核准放行 */
function approve(by?: string): FirstArticleRecord | null {
  if (props.disabled || !canFirstArticle(state.value, 'approve')) return null
  const rec = append('approve', { by: by ?? props.inspector })
  emit('approve', rec)
  beep.play('done')
  speak(t.value.approvedNow(props.orderKey))
  return rec
}

/** 退回 */
function reject(reason: string, by?: string, note?: string): FirstArticleRecord | null {
  if (props.disabled || !canFirstArticle(state.value, 'reject')) return null
  const rec = append('reject', { by: by ?? props.inspector, reason, note })
  emit('reject', rec)
  beep.play('ng')
  speak(t.value.rejectedNow(reason), { politeness: 'assertive' })
  const s = firstArticleState(list.value, props.orderKey)
  if (props.escalateAfter > 0 && s.rejects === props.escalateAfter) emit('escalate', props.orderKey, s.rejects)
  return rec
}

const authorizing = ref(false)
const authKind = ref<'approve' | 'reject'>('approve')
const choosingReason = ref(false)
function askApprove(): void {
  choosingReason.value = false
  if (props.verify) {
    authKind.value = 'approve'
    authorizing.value = true
  } else approve()
}
function askReject(): void {
  if (props.verify) {
    authKind.value = 'reject'
    authorizing.value = true
  } else if (props.rejectReasons.length) choosingReason.value = !choosingReason.value
  else reject(t.value.rejectDefault)
}
function onAuthorized(result: AuthorizeResult): void {
  const by = result.approver.name || result.approver.id
  if (authKind.value === 'approve') approve(by)
  else reject(result.reason || t.value.rejectDefault, by, result.note.trim() || undefined)
}

onBeforeUnmount(() => clearInterval(ticker))

defineExpose({ submit, approve, reject, state })
</script>
