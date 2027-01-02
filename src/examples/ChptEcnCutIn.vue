<template>
  <section class="ecn-cut-in flex flex-col gap-3 text-sm sr-only-parent" :aria-labelledby="`${uid}-title`">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h3 :id="`${uid}-title`" class="text-base font-semibold text-content-primary">{{ props.title || t.title }}</h3>
      <span v-if="props.ecnNo" class="font-semibold tabular-nums text-content-secondary">{{ props.ecnNo }}</span>
      <span class="inline-flex items-center gap-1 text-content-primary sr-only-parent" data-parts>
        <span class="tabular-nums">{{ props.oldPart }}</span>
        <span class="material-symbols-outlined text-base text-content-tertiary" aria-hidden="true">arrow_forward</span>
        <span class="sr-only">{{ t.to }}</span>
        <span class="font-semibold tabular-nums">{{ props.newPart }}</span>
      </span>
    </div>

    <div class="grid gap-3 grid-cols-1 lg:grid-cols-2">
      <!-- 舊料處置 -->
      <div v-scroll-region class="relative overflow-x-auto rounded-lg border border-stroke-light focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
        <table class="min-w-full border-collapse text-xs">
          <caption class="bg-surface-secondary px-3 py-2 text-left text-xs font-semibold text-content-secondary">{{ t.oldStock(props.oldPart) }}</caption>
          <thead class="text-left text-content-secondary">
            <tr>
              <th scope="col" class="px-3 py-1.5 font-medium">{{ t.cols.location }}</th>
              <th scope="col" class="px-3 py-1.5 font-medium">{{ t.cols.kind }}</th>
              <th scope="col" class="px-3 py-1.5 text-right font-medium">{{ t.cols.qty }}</th>
              <th scope="col" class="px-3 py-1.5 font-medium">{{ t.cols.action }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in props.buckets" :key="b.id" class="border-t border-stroke-light" :data-bucket="b.id">
              <th scope="row" class="px-3 py-1.5 text-left font-medium text-content-primary">{{ b.location }}</th>
              <td class="px-3 py-1.5 text-content-secondary">{{ t.kinds[b.kind ?? 'stock'] }}</td>
              <td class="px-3 py-1.5 text-right tabular-nums text-content-primary">{{ qty(b.qty) }}</td>
              <td class="px-3 py-1.5">
                <select
                  v-if="!props.readonly"
                  class="rounded border border-stroke-default bg-surface-primary px-1.5 py-1 text-xs text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                  :value="b.action"
                  v-controlled
                  :aria-label="t.actionFor(b.location)"
                  data-action
                  @change="setAction(b.id, ($event.target as HTMLSelectElement).value as OldStockAction)"
                >
                  <option v-for="a in OLD_STOCK_ACTIONS" :key="a" :value="a">{{ t.actions[a] }}</option>
                </select>
                <span v-else :class="[BADGE, ACTION_BADGE[b.action]]">{{ t.actions[b.action] }}</span>
              </td>
            </tr>
          </tbody>
          <tfoot class="border-t border-stroke-default text-content-secondary">
            <tr>
              <td colspan="4" class="px-3 py-1.5" data-action-totals>
                <span v-for="a in OLD_STOCK_ACTIONS" :key="a" class="mr-3 inline-block tabular-nums">{{ t.actions[a] }} {{ qty(plan.qtyByAction[a]) }}</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- 結果 -->
      <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-secondary p-3" data-result>
        <label class="flex flex-wrap items-center gap-2 text-xs">
          <span class="text-content-secondary">{{ t.mandatory }}</span>
          <select
            class="rounded border border-stroke-default bg-surface-primary px-1.5 py-1 text-xs text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-60 aria-disabled:opacity-60"
            :value="mandatory ?? ''"
            v-controlled
            v-disabled="props.readonly"
            data-mandatory
            @change="setMandatory(($event.target as HTMLSelectElement).value || null)"
          >
            <option value="">{{ t.noMandatory }}</option>
            <option v-for="p in props.periods" :key="p" :value="p">{{ p }}</option>
          </select>
        </label>
        <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <dt class="text-content-secondary">{{ t.cutIn }}</dt>
          <dd class="font-semibold text-content-primary" data-cut-in>
            {{ plan.cutInIndex === null ? t.noCutIn : props.periods[plan.cutInIndex] }}
            <span v-if="plan.cutInIndex !== null && mandatoryIdx === plan.cutInIndex && plan.leftover > 0" class="font-normal text-content-secondary">{{ t.forced }}</span>
          </dd>
          <dt class="text-content-secondary">{{ t.useUp }}</dt>
          <dd class="tabular-nums text-content-primary">{{ qty(plan.useUpQty) }}</dd>
          <template v-if="plan.carryOver > 0">
            <dt class="text-content-secondary">{{ t.carryOver }}</dt>
            <dd class="tabular-nums text-content-primary" data-carry>{{ qty(plan.carryOver) }}</dd>
          </template>
          <template v-if="plan.leftover > 0">
            <dt class="text-content-secondary">{{ t.leftover }}</dt>
            <dd class="font-semibold tabular-nums text-danger" data-leftover>{{ qty(plan.leftover) }}</dd>
          </template>
        </dl>
        <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-stroke-light pt-2 text-xs tabular-nums" data-cost>
          <dt class="text-content-secondary">{{ t.costs.scrap }}</dt><dd class="text-right text-content-primary">{{ money(plan.cost.scrap) }}</dd>
          <dt class="text-content-secondary">{{ t.costs.rework }}</dt><dd class="text-right text-content-primary">{{ money(plan.cost.rework) }}</dd>
          <dt class="text-content-secondary">{{ t.costs.return }}</dt><dd class="text-right text-content-primary">{{ money(plan.cost.return) }}</dd>
          <dt class="font-semibold text-content-primary">{{ t.costs.total }}</dt><dd class="text-right font-semibold text-danger" data-total>{{ money(plan.cost.total) }}</dd>
        </dl>
        <p v-if="plan.leftover > 0" class="rounded bg-danger-subtle px-2 py-1 text-xs text-danger-on-subtle" role="status" data-warn>{{ t.leftoverWarn(qty(plan.leftover), mandatory ?? '') }}</p>
      </div>
    </div>

    <!-- 各期 -->
    <div v-if="props.periods.length" v-scroll-region v-uncover-focus class="relative overflow-x-auto rounded-lg border border-stroke-light focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
      <table class="min-w-full border-collapse text-xs tabular-nums text-content-primary">
        <caption class="sr-only">{{ t.timeline }}</caption>
        <thead class="bg-surface-secondary text-content-secondary">
          <tr>
            <th scope="col" class="sticky left-0 z-10 min-w-24 bg-surface-secondary px-3 py-2 text-left font-medium">{{ t.cols.period }}</th>
            <th v-for="(p, i) in props.periods" :key="p" scope="col" class="min-w-16 px-2 py-2 text-right font-medium" :class="{ 'bg-accent-subtle text-accent-on-subtle': i === plan.cutInIndex }" :data-period="p">
              {{ p }}<span v-if="i === plan.cutInIndex" class="block text-[11px] font-semibold" data-cut-marker>{{ t.cutInMarker }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="k in ROW_KEYS" :key="k" class="border-t border-stroke-light" :data-row="k">
            <th scope="row" class="sticky left-0 z-10 bg-surface-primary px-3 py-1.5 text-left font-medium text-content-primary">{{ t.rows[k] }}</th>
            <td v-for="(r, i) in plan.rows" :key="i" class="px-2 py-1.5 text-right" :class="cellClass(k, r[k], i === plan.cutInIndex)">{{ r[k] ? num(r[k]) : k === 'oldLeft' ? num(0) : '' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { vDisabled } from '@/components/library/shared/disabled'
import { vScrollRegion } from '@/components/library/shared/scrollRegion'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { OLD_STOCK_ACTIONS, cutInPlan, type CutInPeriod, type OldStockAction, type StockBucket } from '@/examples/utils/ecnCutIn'
import { vUncoverFocus } from '@/components/library/shared/uncoverFocus'
import { vControlled } from '@/components/library/shared/controlled'
import { localeNumber } from '@/components/library/shared/intl'

/**
 * ChptEcnCutIn —— 工程變更切換點
 *
 * 新舊料切換時，每一處舊料（在庫、在製、在途）選處置：用完、報廢、重工、退回。選「用完」的舊料依各期需求消耗，
 * 舊料不夠的那一期就是建議的切換點；有強制切換期時，還沒用完的舊料轉成報廢。下方算出各處置的損失金額。
 */
export interface ChptEcnCutInProps {
  ecnNo?: string
  oldPart: string
  newPart: string
  periods: string[]
  /** 各期需求（用量） */
  demand: number[]
  /** 舊料（v-model:buckets，改處置時寫回） */
  buckets: StockBucket[]
  unitCost: number
  /** 每件重工成本 */
  reworkCost?: number
  /** 退回可收回比例（0–1） */
  returnCredit?: number
  /** 強制切換期（v-model:mandatory） */
  mandatory?: string | null
  /** 幣別（ISO 4217）；不給時只顯示數字 */
  currency?: string
  unit?: string
  readonly?: boolean
  title?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.ecnCutIn)
const uid = useId()

const props = withDefaults(defineProps<ChptEcnCutInProps>(), {
  ecnNo: undefined,
  reworkCost: 0,
  returnCredit: 0,
  mandatory: undefined,
  currency: undefined,
  unit: '',
  readonly: false,
  title: '',
})

const emit = defineEmits<{
  (e: 'update:buckets', buckets: StockBucket[]): void
  (e: 'update:mandatory', period: string | null): void
}>()
useKeepFocus()

const ROW_KEYS: Array<keyof Omit<CutInPeriod, 'period'>> = ['demand', 'oldUsed', 'newUsed', 'oldLeft']
const BADGE = 'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium'
const ACTION_BADGE: Record<OldStockAction, string> = {
  useUp: 'bg-success-subtle text-success-on-subtle',
  scrap: 'bg-danger-subtle text-danger-on-subtle',
  rework: 'bg-warning-subtle text-warning-on-subtle',
  return: 'bg-accent-subtle text-accent-on-subtle',
}

const innerMandatory = ref<string | null>(null)
const mandatory = computed(() => (props.mandatory !== undefined ? props.mandatory : innerMandatory.value))
const mandatoryIdx = computed(() => (mandatory.value ? props.periods.indexOf(mandatory.value) : -1))
const plan = computed(() =>
  cutInPlan({
    periods: props.periods,
    demand: props.demand,
    buckets: props.buckets,
    unitCost: props.unitCost,
    reworkCost: props.reworkCost,
    returnCredit: props.returnCredit,
    mandatory: mandatory.value,
  }),
)

const num = (v: number) => localeNumber(v, i18n.value.code, { maximumFractionDigits: 2 })
const qty = (v: number) => (props.unit ? `${num(v)} ${props.unit}` : num(v))
const money = (v: number) =>
  props.currency ? localeNumber(v, i18n.value.code, { style: 'currency', currency: props.currency, maximumFractionDigits: 0 }) : num(v)
/**
 * 切換當期的欄用 accent-subtle 底：新料數字要改用 accent-on-subtle，
 * 否則深色模式下 accent 字在 accent-subtle 底上對比只有 4.07（axe color-contrast）
 */
const cellClass = (k: string, v: number, cutIn: boolean) => {
  const bg = cutIn ? 'bg-accent-subtle' : ''
  if (k === 'oldUsed') return [bg, v ? 'text-content-primary' : '']
  if (k === 'newUsed') return [bg, v ? `font-semibold ${cutIn ? 'text-accent-on-subtle' : 'text-accent'}` : '']
  if (k === 'oldLeft') return [bg, 'text-content-secondary']
  return [bg, 'text-content-primary']
}

const announcement = ref('')
function setAction(id: string, action: OldStockAction) {
  if (props.readonly) return
  emit(
    'update:buckets',
    props.buckets.map((b) => (b.id === id ? { ...b, action } : b)),
  )
  const b = props.buckets.find((x) => x.id === id)!
  announcement.value = t.value.changed(b.location, t.value.actions[action])
}
function setMandatory(p: string | null) {
  if (props.readonly) return
  innerMandatory.value = p
  emit('update:mandatory', p)
}

defineExpose({
  /** 切換計畫 */
  plan: () => plan.value,
})
</script>
