<template>
  <section class="ncr-disposition flex flex-col gap-3 text-sm sr-only-parent" :aria-labelledby="`${uid}-title`">
    <!-- 單頭 -->
    <div class="flex flex-wrap items-start gap-x-4 gap-y-2">
      <h3 :id="`${uid}-title`" class="text-base font-semibold text-content-primary">{{ props.title || t.title }} <span class="tabular-nums">{{ props.ncr.no }}</span></h3>
      <dl class="flex flex-wrap gap-x-4 gap-y-1 text-xs" data-ncr>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.part }}</dt><dd class="font-medium text-content-primary">{{ props.ncr.part }}</dd></div>
        <div v-if="props.ncr.lot" class="flex gap-1"><dt class="text-content-secondary">{{ t.lot }}</dt><dd class="font-medium text-content-primary">{{ props.ncr.lot }}</dd></div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.ngQty }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ num(props.ncr.ngQty) }}</dd></div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.unitCost }}</dt><dd class="font-medium tabular-nums text-content-primary">{{ money(props.ncr.unitCost) }}</dd></div>
      </dl>
    </div>
    <p v-if="props.ncr.description" class="text-xs text-content-secondary">{{ props.ncr.description }}</p>

    <!-- 分配進度 -->
    <div class="flex flex-col gap-1.5">
      <div class="flex h-3 overflow-hidden rounded-full bg-surface-tertiary" role="img" :aria-label="allocationAria" data-bar>
        <span
          v-for="seg in barSegments"
          :key="seg.type"
          class="h-full"
          :class="TYPE_BAR[seg.type]"
          :style="{ width: `${seg.pct}%` }"
          :data-seg="seg.type"
        ></span>
      </div>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span class="tabular-nums text-content-secondary" data-allocated>{{ t.allocated(num(check.allocated), num(props.ncr.ngQty)) }}</span>
        <span :class="[BADGE, statusClass]" data-status>{{ statusText }}</span>
        <ul class="ml-auto flex flex-wrap gap-x-3 gap-y-1 text-content-secondary" aria-hidden="true">
          <li v-for="ty in usedTypes" :key="ty" class="inline-flex items-center gap-1"><span class="inline-block size-2.5 rounded-sm" :class="TYPE_BAR[ty]"></span>{{ t.types[ty] }}</li>
        </ul>
      </div>
    </div>

    <!-- 處置明細 -->
    <ol v-if="lines.length" class="flex flex-col gap-2" :aria-label="t.lines">
      <li v-for="(l, i) in lines" :key="l.id" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" :data-line="l.id">
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-block size-3 shrink-0 rounded-sm" :class="TYPE_BAR[l.type]" aria-hidden="true"></span>
          <span class="text-xs font-semibold text-content-primary">{{ t.lineTitle(i + 1, t.types[l.type]) }}</span>
          <span class="text-xs tabular-nums text-content-secondary" data-line-cost>{{ lineCostText(l) }}</span>
          <template v-if="!props.readonly">
            <ChptButton v-if="check.remaining > 0" class="ml-auto" size="xs" color="secondary" is-outline icon="vertical_align_bottom" data-fill @click="fill(i)">
              {{ t.fillRemaining(num(check.remaining)) }}
            </ChptButton>
            <ChptButton :class="check.remaining <= 0 ? 'ml-auto' : ''" size="xs" color="danger" is-outline icon="delete" :aria-label="t.remove(i + 1)" data-remove @click="remove(i)" />
          </template>
        </div>
        <div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-start">
          <div class="sm:w-36">
            <ChptSelect
              size="sm"
              :label="t.type"
              :model-value="l.type"
              :options="typeOptions"
              :disabled="props.readonly"
              full-width
              data-type
              @update:model-value="(v) => patch(i, { type: v as DispositionType })"
            />
          </div>
          <div class="sm:w-32">
            <ChptInputNumber
              size="sm"
              :label="t.qty"
              :model-value="l.qty"
              :min="0"
              :step="1"
              :precision="0"
              :readonly="props.readonly"
              :error-text="lineIssue(l.id, 'badQty') ? t.badQty : undefined"
              full-width
              data-qty
              @update:model-value="(v) => patch(i, { qty: v ?? 0 })"
            />
          </div>
          <div v-if="l.type === 'rework' || l.type === 'sort'" class="sm:w-36">
            <ChptInputNumber
              size="sm"
              :label="t.costPerUnit"
              :model-value="l.costPerUnit ?? null"
              :min="0"
              :readonly="props.readonly"
              full-width
              data-cost-per-unit
              @update:model-value="(v) => patch(i, { costPerUnit: v ?? undefined })"
            />
          </div>
          <div v-if="l.type === 'rtv'" class="sm:w-44">
            <ChptInput
              size="sm"
              :label="t.supplier"
              :model-value="l.supplier ?? ''"
              :placeholder="props.ncr.supplier"
              :readonly="props.readonly"
              :error-text="lineIssue(l.id, 'needSupplier') ? t.needSupplier : undefined"
              full-width
              data-supplier
              @update:model-value="(v) => patch(i, { supplier: String(v) })"
            />
          </div>
          <div class="col-span-2 sm:min-w-48 sm:flex-1">
            <ChptInput
              size="sm"
              :label="l.type === 'uai' ? t.reason : t.note"
              :model-value="l.note ?? ''"
              :readonly="props.readonly"
              :error-text="lineIssue(l.id, 'needNote') ? t.needNote : undefined"
              full-width
              data-note
              @update:model-value="(v) => patch(i, { note: String(v) })"
            />
          </div>
        </div>
      </li>
    </ol>
    <p v-else class="rounded-lg border border-dashed border-stroke-default p-4 text-center text-xs text-content-tertiary" data-empty>{{ t.empty }}</p>

    <div v-if="!props.readonly" class="flex flex-wrap items-center gap-2" role="group" :aria-label="t.add">
      <span class="text-xs text-content-secondary">{{ t.add }}</span>
      <ChptButton v-for="ty in allowedTypes" :key="ty" size="xs" color="secondary" is-outline icon="add" :data-add="ty" @click="add(ty)">{{ t.types[ty] }}</ChptButton>
    </div>

    <!-- 金額與簽核 -->
    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <div class="rounded-lg border border-stroke-light bg-surface-secondary p-3">
        <h4 class="mb-1.5 text-xs font-semibold text-content-secondary">{{ t.costTitle }}</h4>
        <dl class="flex flex-col gap-1 text-xs" data-cost>
          <div v-for="ty in costTypes" :key="ty" class="flex justify-between gap-2">
            <dt class="text-content-secondary">{{ t.typeQty(t.types[ty], num(cost.qtyByType[ty])) }}</dt>
            <dd class="tabular-nums text-content-primary">{{ money(cost.byType[ty]) }}</dd>
          </div>
          <div class="flex justify-between gap-2 border-t border-stroke-light pt-1 font-semibold">
            <dt class="text-content-primary">{{ t.totalLoss }}</dt>
            <dd class="tabular-nums text-danger" data-total>{{ money(cost.total) }}</dd>
          </div>
          <div v-if="cost.recoverable > 0" class="flex justify-between gap-2">
            <dt class="text-content-secondary">{{ t.recoverable }}</dt>
            <dd class="tabular-nums text-success" data-recoverable>{{ money(cost.recoverable) }}</dd>
          </div>
        </dl>
      </div>
      <div class="rounded-lg border border-stroke-light bg-surface-secondary p-3">
        <h4 class="mb-1.5 text-xs font-semibold text-content-secondary">{{ t.approvers }}</h4>
        <ul v-if="approvers.length" class="flex flex-col gap-1 text-xs" data-approvers>
          <li v-for="a in approvers" :key="a.role" class="flex flex-wrap items-center gap-x-2" :data-role="a.role">
            <span class="material-symbols-outlined text-sm text-content-tertiary" aria-hidden="true">how_to_reg</span>
            <span class="font-medium text-content-primary">{{ roleName(a.role) }}</span>
            <span class="text-content-secondary">{{ approverReason(a) }}</span>
          </li>
        </ul>
        <p v-else class="text-xs text-content-tertiary">{{ t.noApprovers }}</p>
      </div>
    </div>

    <!-- 送出 -->
    <div v-if="!props.readonly" class="flex flex-wrap items-center gap-2">
      <p v-if="!check.ok" class="flex-1 text-xs text-danger" data-issues>{{ issuesText }}</p>
      <ChptButton class="ml-auto" color="primary" icon="send" :disabled="!check.ok" data-submit @click="submit">{{ props.submitText ?? t.submit }}</ChptButton>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import {
  DEFAULT_DISPOSITION_RULES,
  DISPOSITION_TYPES,
  dispositionCost,
  requiredApprovers,
  validateDisposition,
  type DispositionIssueCode,
  type DispositionLine,
  type DispositionRules,
  type DispositionType,
  type NcrInfo,
  type RequiredApprover,
} from '@/examples/utils/ncrDisposition'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { localeNumber } from '@/components/library/shared/intl'

/**
 * ChptNcrDisposition —— 不合格品處置（MRB）
 *
 * 把一張 NCR 的不良數分配到重工、報廢、特採、退供應商、全檢挑選；合計必須剛好等於不良數。
 * 下方即時算出損失金額與可向供應商求償的金額，並依處置方式與金額門檻列出需要的簽核角色。
 */
export interface ChptNcrDispositionProps {
  ncr: NcrInfo
  /** 處置明細（v-model） */
  modelValue?: DispositionLine[]
  /** 可以選的處置方式（依顯示順序） */
  types?: DispositionType[]
  /** 簽核規則：各處置需要的角色、金額門檻 */
  rules?: DispositionRules
  /** 角色的顯示名稱（沒給時用語系內建的名稱，再沒有就顯示代碼） */
  roleLabels?: Record<string, string>
  /** 幣別（ISO 4217，例如 'TWD'）；不給時只顯示數字 */
  currency?: string
  readonly?: boolean
  title?: string
  submitText?: string
}

export interface NcrDispositionSubmit {
  ncr: NcrInfo
  lines: DispositionLine[]
  cost: ReturnType<typeof dispositionCost>
  approvers: RequiredApprover[]
}

const i18n = useLocale()
const t = computed(() => i18n.value.ncr)
const uid = useId()

const props = withDefaults(defineProps<ChptNcrDispositionProps>(), {
  modelValue: () => [],
  types: () => [...DISPOSITION_TYPES],
  rules: () => DEFAULT_DISPOSITION_RULES,
  roleLabels: () => ({}),
  currency: undefined,
  readonly: false,
  title: '',
  submitText: undefined,
})

const emit = defineEmits<{
  (e: 'update:modelValue', lines: DispositionLine[]): void
  /** 分配正確時按送出 */
  (e: 'submit', payload: NcrDispositionSubmit): void
}>()
useKeepFocus()

const BADGE = 'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium'
const TYPE_BAR: Record<DispositionType, string> = {
  rework: 'bg-info-solid',
  scrap: 'bg-danger-solid',
  uai: 'bg-warning-solid',
  rtv: 'bg-accent-solid',
  sort: 'bg-success-solid',
}

const lines = computed(() => props.modelValue)
const allowedTypes = computed(() => props.types.filter((ty) => DISPOSITION_TYPES.includes(ty)))
const typeOptions = computed(() => allowedTypes.value.map((ty) => ({ label: t.value.types[ty], value: ty })))
const check = computed(() => validateDisposition(props.ncr, lines.value))
const cost = computed(() => dispositionCost(props.ncr, lines.value))
const approvers = computed(() => requiredApprovers(lines.value, cost.value.total, props.rules))
const usedTypes = computed(() => DISPOSITION_TYPES.filter((ty) => cost.value.qtyByType[ty] > 0))
/** 金額區塊列出用到的處置（特採沒有花費也列出來，讓數量看得到） */
const costTypes = computed(() => usedTypes.value)

// ---- 進度條 ----
const barSegments = computed(() => {
  const base = Math.max(props.ncr.ngQty, check.value.allocated, 1)
  return usedTypes.value.map((type) => ({ type, pct: (cost.value.qtyByType[type] / base) * 100 }))
})
const statusText = computed(() => {
  const r = check.value.remaining
  if (r > 0) return t.value.remaining(num(r))
  if (r < 0) return t.value.over(num(-r))
  return t.value.balanced
})
const statusClass = computed(() => {
  const r = check.value.remaining
  if (r > 0) return 'bg-warning-subtle text-warning-on-subtle'
  if (r < 0) return 'bg-danger-subtle text-danger-on-subtle'
  return 'bg-success-subtle text-success-on-subtle'
})
const allocationAria = computed(() =>
  [t.value.allocated(num(check.value.allocated), num(props.ncr.ngQty)), ...usedTypes.value.map((ty) => t.value.typeQty(t.value.types[ty], num(cost.value.qtyByType[ty])))].join(t.value.listSep),
)

// ---- 文字 ----
const num = (v: number) => localeNumber(v, i18n.value.code)
const money = (v: number) =>
  props.currency
    ? localeNumber(v, i18n.value.code, { style: 'currency', currency: props.currency, maximumFractionDigits: 0 })
    : localeNumber(v, i18n.value.code, { maximumFractionDigits: 2 })
const roleName = (role: string) => props.roleLabels[role] ?? (t.value.roles as Record<string, string>)[role] ?? role
const approverReason = (a: RequiredApprover) =>
  [a.types.length ? a.types.map((ty) => t.value.types[ty]).join(t.value.listSep) : '', a.threshold !== undefined ? t.value.overThreshold(money(a.threshold)) : '']
    .filter(Boolean)
    .join(t.value.listSep)
const lineIssue = (id: string, code: DispositionIssueCode) => check.value.issues.some((x) => x.lineId === id && x.code === code)
const lineCostText = (l: DispositionLine) => {
  const one = dispositionCost(props.ncr, [l])
  if (l.type === 'rtv') return t.value.lineRecoverable(money(one.recoverable))
  return t.value.lineCost(money(one.total))
}
const issuesText = computed(() =>
  check.value.issues
    .map((x) => {
      if (x.code === 'empty') return t.value.issueEmpty
      if (x.code === 'under') return t.value.remaining(num(x.qty ?? 0))
      if (x.code === 'over') return t.value.over(num(x.qty ?? 0))
      const n = lines.value.findIndex((l) => l.id === x.lineId) + 1
      const msg = x.code === 'badQty' ? t.value.badQty : x.code === 'needNote' ? t.value.needNote : t.value.needSupplier
      return t.value.lineIssue(n, msg)
    })
    .join(t.value.listSep),
)

// ---- 編輯 ----
let seq = 0
const announcement = ref('')
function update(next: DispositionLine[]) {
  emit('update:modelValue', next)
}
function patch(i: number, change: Partial<DispositionLine>) {
  if (props.readonly) return
  update(lines.value.map((l, j) => (j === i ? { ...l, ...change } : l)))
}
function add(type: DispositionType) {
  if (props.readonly) return
  const qty = Math.max(0, check.value.remaining)
  update([...lines.value, { id: `${uid}-${++seq}`, type, qty }])
  announcement.value = t.value.added(t.value.types[type])
}
function remove(i: number) {
  if (props.readonly) return
  const l = lines.value[i]
  update(lines.value.filter((_, j) => j !== i))
  announcement.value = t.value.removed(t.value.types[l.type])
}
/** 把剩下的數量都加到這一行 */
function fill(i: number) {
  if (check.value.remaining <= 0) return
  patch(i, { qty: Math.max(0, lines.value[i].qty) + check.value.remaining })
}
function submit() {
  if (props.readonly || !check.value.ok) return
  emit('submit', { ncr: props.ncr, lines: lines.value, cost: cost.value, approvers: approvers.value })
  announcement.value = t.value.submitted
}

defineExpose({
  /** 分配檢查（已分配、剩餘、問題清單） */
  check: () => check.value,
  /** 損失金額 */
  cost: () => cost.value,
  /** 需要的簽核角色 */
  approvers: () => approvers.value,
})
</script>
