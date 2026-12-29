<template>
  <section ref="rootRef" class="heijunka-box flex flex-col gap-3 text-sm sr-only-parent" :aria-labelledby="`${uid}-title`">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h3 :id="`${uid}-title`" class="text-base font-semibold text-content-primary">{{ props.title || t.title }}</h3>
      <dl class="flex flex-wrap gap-x-4 gap-y-1 text-xs" data-summary>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.total }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ total }}</dd></div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.perSlot }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ num(total / Math.max(1, slotLabels.length)) }}</dd></div>
        <div class="flex gap-1">
          <dt class="text-content-secondary">{{ t.deviation }}</dt>
          <dd class="font-semibold tabular-nums" :class="deviation.max > props.deviationLimit ? 'text-danger' : 'text-success'" data-deviation>{{ num(deviation.max) }}</dd>
        </div>
      </dl>
      <ChptButton v-if="!props.readonly" class="ml-auto" size="xs" color="primary" is-outline icon="auto_fix_high" data-auto @click="autoLevel">{{ t.autoLevel }}</ChptButton>
    </div>

    <p v-if="!total" class="rounded-lg border border-dashed border-stroke-default p-6 text-center text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <template v-else>
      <!-- 順序 -->
      <div class="flex flex-col gap-1">
        <span :id="`${uid}-seq`" class="text-xs text-content-secondary">{{ t.sequence }}</span>
        <ol class="flex flex-wrap gap-1" :aria-labelledby="`${uid}-seq`" data-sequence>
          <li
            v-for="(id, i) in flat"
            :key="i"
            class="inline-flex h-6 min-w-6 items-center justify-center rounded border-l-4 bg-surface-secondary px-1 text-xs font-semibold text-content-primary"
            :style="{ borderLeftColor: colorOf(id) }"
          >
            {{ id }}
          </li>
        </ol>
      </div>

      <!-- 平準化箱 -->
      <div v-uncover-focus class="relative overflow-x-auto rounded-lg border border-stroke-light">
        <table class="min-w-full border-collapse text-xs">
          <caption class="sr-only">{{ props.title || t.title }}</caption>
          <thead class="bg-surface-secondary text-content-secondary">
            <tr>
              <th scope="col" class="sticky left-0 z-10 min-w-28 bg-surface-secondary px-3 py-2 text-left font-medium">{{ t.product }}</th>
              <th v-for="(s, si) in slotLabels" :key="si" scope="col" class="px-2 py-2 text-center font-medium tabular-nums">{{ s }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in activeProducts" :key="p.id" class="border-t border-stroke-light" :data-product="p.id">
              <th scope="row" class="sticky left-0 z-10 min-w-28 bg-surface-primary px-3 py-2 text-left font-medium text-content-primary">
                <span class="mr-1 inline-block size-2.5 rounded-sm align-middle" :style="{ background: colorOf(p.id) }" aria-hidden="true"></span>{{ p.name ?? p.id }}
                <span class="block font-normal tabular-nums text-content-tertiary">{{ t.demand(p.demand) }}</span>
              </th>
              <td
                v-for="(s, si) in slotLabels"
                :key="si"
                class="h-10 min-w-14 px-1 py-1 text-center align-middle"
                :class="{ 'bg-accent-subtle': dropTarget === `${p.id}:${si}` }"
                :data-cell="`${p.id}:${si}`"
                @dragover="onDragOver($event, p.id, si)"
                @dragleave="dropTarget = null"
                @drop="onDrop($event, p.id, si)"
              >
                <div class="flex flex-wrap justify-center gap-0.5">
                  <button
                    v-for="n in counts(p.id)[si]"
                    :key="n"
                    type="button"
                    class="h-6 min-w-6 rounded border-l-4 bg-surface-secondary px-1 text-xs font-semibold text-content-primary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                    :class="props.readonly ? 'cursor-default' : 'cursor-grab'"
                    :style="{ borderLeftColor: colorOf(p.id) }"
                    :draggable="!props.readonly"
                    :aria-label="t.card(p.name ?? p.id, s, n)"
                    :aria-describedby="props.readonly ? undefined : `${uid}-hint`"
                    :data-card="`${p.id}:${si}`"
                    @dragstart="onDragStart($event, p.id, si)"
                    @dragend="dropTarget = null"
                    @keydown="onCardKey($event, p.id, si)"
                  >
                    {{ p.id }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
          <tfoot class="border-t border-stroke-default bg-surface-secondary">
            <tr>
              <th scope="row" class="sticky left-0 z-10 bg-surface-secondary px-3 py-2 text-left font-medium text-content-secondary">{{ t.slotTotal }}</th>
              <td
                v-for="(_s, si) in slotLabels"
                :key="si"
                class="px-2 py-2 text-center font-semibold tabular-nums"
                :class="props.capacity !== undefined && plan[si].length > props.capacity ? 'text-danger' : 'text-content-primary'"
                :data-slot-total="si"
              >
                {{ props.capacity !== undefined ? `${plan[si].length}/${props.capacity}` : plan[si].length }}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p v-if="!props.readonly" :id="`${uid}-hint`" class="text-xs text-content-tertiary">{{ t.hint }}</p>
      <p v-if="overSlots.length" class="text-xs text-danger" data-over>{{ t.overCapacity(overSlots.map((i) => slotLabels[i]).join(t.listSep)) }}</p>
    </template>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import { chartPalette } from '@/components/library/charts/chartTheme'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { levelSequence, mixDeviation, moveCard, slotCounts, slotPlan, type HeijunkaProduct } from '@/examples/utils/heijunka'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { vUncoverFocus } from '@/components/library/shared/uncoverFocus'
import { isShortcut } from '@/components/library/shared/typing'
import { localeNumber } from '@/components/library/shared/intl'

/**
 * ChptHeijunkaBox —— 平準化箱
 *
 * 各產品的需求排成平準化的生產順序（例如 A B A C B A），分配到各時段（pitch）的格子裡。
 * 看板卡可以拖曳或用鍵盤（← →）移到其他時段，上方即時顯示目前順序與理想比例的最大偏差，下方是各時段張數與容量。
 */
export interface ChptHeijunkaBoxProps {
  products: HeijunkaProduct[]
  /** 時段標籤（例如 ['08:00', '08:30', …]），數量就是時段數 */
  slots: string[]
  /** 各時段的產品順序（v-model）；沒給時依需求自動平準化 */
  modelValue?: string[][] | null
  /** 每個時段的容量（張） */
  capacity?: number
  /** 偏差超過這個值時標成紅色（件） */
  deviationLimit?: number
  readonly?: boolean
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.heijunka)
const uid = useId()

const props = withDefaults(defineProps<ChptHeijunkaBoxProps>(), {
  modelValue: null,
  capacity: undefined,
  deviationLimit: 1,
  readonly: false,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:modelValue', plan: string[][]): void
  /** 移動一張卡片 */
  (e: 'move', payload: { productId: string; from: number; to: number }): void
}>()
useKeepFocus()

const rootRef = ref<HTMLElement | null>(null)
const slotLabels = computed(() => (props.slots.length ? props.slots : ['']))
const activeProducts = computed(() => props.products.filter((p) => p.demand > 0))
const auto = computed(() => slotPlan(levelSequence(props.products), slotLabels.value.length))
/** 時段數和 v-model 不一致時補齊空時段 */
const plan = computed(() => {
  const src = props.modelValue ?? auto.value
  return slotLabels.value.map((_, i) => src[i] ?? [])
})
const flat = computed(() => plan.value.flat())
const total = computed(() => activeProducts.value.reduce((s, p) => s + Math.floor(p.demand), 0))
const deviation = computed(() => mixDeviation(flat.value, props.products))
const overSlots = computed(() => (props.capacity === undefined ? [] : plan.value.map((s, i) => (s.length > props.capacity! ? i : -1)).filter((i) => i >= 0)))
const countCache = computed(() => new Map(activeProducts.value.map((p) => [p.id, slotCounts(plan.value, p.id)])))
const counts = (id: string) => countCache.value.get(id) ?? []

const colorOf = (id: string) => {
  const i = props.products.findIndex((p) => p.id === id)
  return props.products[i]?.color ?? chartPalette.categorical[Math.max(0, i) % chartPalette.categorical.length]
}
const num = (v: number) => localeNumber(v, i18n.value.code, { maximumFractionDigits: 2 })

// ---- 移動 ----
const announcement = ref('')
function move(productId: string, from: number, to: number) {
  if (props.readonly || to < 0 || to >= plan.value.length || from === to) return false
  const next = moveCard(plan.value, productId, from, to)
  if (next === plan.value) return false
  emit('update:modelValue', next)
  emit('move', { productId, from, to })
  const p = props.products.find((x) => x.id === productId)
  announcement.value = t.value.moved(p?.name ?? productId, slotLabels.value[from], slotLabels.value[to])
  return true
}
function autoLevel() {
  emit('update:modelValue', auto.value)
  announcement.value = t.value.leveled
}
function onCardKey(e: KeyboardEvent, productId: string, slot: number) {
  if (isShortcut(e)) return
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!step) return
  e.preventDefault()
  if (move(productId, slot, slot + step)) {
    void nextTick(() => {
      const cards = rootRef.value?.querySelectorAll<HTMLButtonElement>(`[data-card="${productId}:${slot + step}"]`)
      cards?.[cards.length - 1]?.focus()
    })
  }
}

// ---- 拖曳（只能在同一列，也就是同一個產品內移動） ----
const dragging = ref<{ productId: string; slot: number } | null>(null)
const dropTarget = ref<string | null>(null)
function onDragStart(e: DragEvent, productId: string, slot: number) {
  if (props.readonly) {
    e.preventDefault()
    return
  }
  dragging.value = { productId, slot }
  e.dataTransfer?.setData('text/plain', `${productId}:${slot}`)
}
function onDragOver(e: DragEvent, productId: string, slot: number) {
  if (!dragging.value || dragging.value.productId !== productId) return
  e.preventDefault()
  dropTarget.value = `${productId}:${slot}`
}
function onDrop(e: DragEvent, productId: string, slot: number) {
  e.preventDefault()
  dropTarget.value = null
  const d = dragging.value
  dragging.value = null
  if (d && d.productId === productId) move(productId, d.slot, slot)
}

defineExpose({
  /** 目前各時段的順序 */
  plan: () => plan.value,
  /** 與理想比例的偏差 */
  deviation: () => deviation.value,
  autoLevel,
})
</script>
