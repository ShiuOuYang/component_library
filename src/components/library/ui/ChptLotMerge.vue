<template>
  <div class="flex flex-col gap-3" data-chpt-lot-merge :data-count="list.length">
    <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-merge-summary>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
        <span v-if="part" class="font-mono text-sm text-content-secondary" data-merge-part>{{ part }}</span>
        <span class="text-sm text-content-secondary" data-merge-total>{{ t.total(list.length, fmt(total), unit) }}</span>
        <span v-if="span > 0" class="text-sm text-content-secondary" data-merge-span>{{ t.span(span) }}<template v-if="maxSpanDays !== null"> / {{ maxSpanDays }}</template></span>
      </div>
      <div v-if="maxQty" class="flex items-center gap-2">
        <div class="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-tertiary" role="progressbar" :aria-valuenow="total" aria-valuemin="0" :aria-valuemax="maxQty" :aria-label="t.capacity">
          <div class="h-full rounded-full bg-accent-solid transition-all" :style="{ width: `${Math.min(100, (total / maxQty) * 100)}%` }" />
        </div>
        <span class="whitespace-nowrap text-xs tabular-nums text-content-secondary">{{ fmt(total) }} / {{ fmt(maxQty) }}</span>
      </div>
    </div>

    <div class="flex flex-col gap-1" role="status" data-merge-panel>
      <p v-if="busy" class="flex items-center gap-2 text-base text-content-secondary" data-merge-busy>
        <ChptIcon :size="22" color="content-tertiary">hourglass_top</ChptIcon>{{ t.looking }}
      </p>
      <p v-else-if="flash" class="flex items-center gap-1.5 text-base font-medium" :class="flash.ok ? 'text-success' : 'text-danger'" data-merge-message>
        <ChptIcon :size="22" :color="flash.ok ? 'success' : 'danger'">{{ flash.ok ? 'check_circle' : 'error' }}</ChptIcon>
        {{ flash.text }}
      </p>
      <p v-else class="flex items-center gap-2 text-base text-content-secondary">
        <ChptIcon :size="22" color="content-tertiary">qr_code_scanner</ChptIcon>{{ list.length ? t.scanMore : t.scanFirst }}
      </p>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-merge-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim() || busy">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="list.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.sources" data-merge-sources>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.sources }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="l in list" :key="l.lot" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5" :data-merge-lot="l.lot">
          <span class="min-w-[7rem] flex-1 break-words font-mono text-content-primary">{{ l.lot }}</span>
          <span v-if="l.date" class="font-mono text-xs text-content-secondary" :class="l.date === merged.date ? 'font-semibold text-content-primary' : ''">{{ l.date }}</span>
          <span class="whitespace-nowrap font-medium tabular-nums text-content-primary">{{ fmt(l.qty) }}{{ unit ? ` ${unit}` : '' }}</span>
          <button
            v-if="!disabled"
            type="button"
            class="flex size-7 shrink-0 items-center justify-center rounded text-content-tertiary hover:bg-surface-tertiary hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            :aria-label="t.removeLabel(l.lot)"
            :data-merge-remove="l.lot"
            @click="remove(l.lot)"
          >
            <ChptIcon :size="18" color="current">close</ChptIcon>
          </button>
        </li>
      </ul>
    </section>

    <section v-if="list.length >= minLots" class="flex flex-col gap-3 rounded-lg border border-accent bg-accent-subtle p-3" :aria-label="t.result" data-merge-result>
      <dl class="grid gap-x-4 gap-y-1 text-sm" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 10rem), 1fr))' }">
        <div class="flex flex-col">
          <dt class="text-xs text-content-secondary">{{ t.newLot }}</dt>
          <dd class="break-words font-mono font-semibold text-content-primary" data-merge-new-lot>{{ merged.lot }}</dd>
        </div>
        <div class="flex flex-col">
          <dt class="text-xs text-content-secondary">{{ t.qty }}</dt>
          <dd class="font-semibold tabular-nums text-content-primary">{{ fmt(merged.qty) }}{{ unit ? ` ${unit}` : '' }}</dd>
        </div>
        <div v-if="merged.date" class="flex flex-col">
          <dt class="text-xs text-content-secondary">{{ t.date }}</dt>
          <dd class="font-mono text-content-primary" data-merge-date>{{ merged.date }}</dd>
        </div>
        <div v-if="merged.expiry" class="flex flex-col">
          <dt class="text-xs text-content-secondary">{{ t.expiry }}</dt>
          <dd class="font-mono text-content-primary" data-merge-expiry>{{ merged.expiry }}</dd>
        </div>
      </dl>
      <p class="text-xs text-content-secondary">{{ t.earliestNote }}</p>
      <div class="flex flex-wrap gap-2">
        <ChptButton color="primary" icon="merge" :disabled="disabled || busy" data-merge-confirm @click="merge()">{{ t.confirm(list.length) }}</ChptButton>
        <ChptButton is-outline color="secondary" icon="close" :disabled="disabled" data-merge-clear @click="clear()">{{ t.clear }}</ChptButton>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptLotMerge - 併批
 *
 * 掃幾個零星批合成一批：每掃一批由 lookup 查批號資料，檢查料號相同、沒有凍結、日期差距、總量上限。
 * 預覽合併結果（日期與有效期限取最早的），確認後送出 merge（含來源批追溯）。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { checkMergeLot, dateSpanDays, mergeLots, totalQty, type LotMergeRejectKind, type MergedLot, type MergeLot } from '../shared/lotMerge'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 要合併的批（v-model） */
    modelValue: MergeLot[]
    /** 查批號資料；找不到回傳 null */
    lookup: (code: string) => MergeLot | null | Promise<MergeLot | null>
    /** 指定料號；沒給時以第一批為準 */
    part?: string
    /** 日期最多相差幾天；null 不檢查 */
    maxSpanDays?: number | null
    /** 合併後總量上限；null 不檢查 */
    maxQty?: number | null
    /** 最多幾批；null 不限 */
    maxLots?: number | null
    /** 至少幾批才能合併 */
    minLots?: number
    /** 新批號 */
    mergeId?: (lots: MergeLot[]) => string
    /** 數量單位 */
    unit?: string
    /** 標題 */
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    part: undefined,
    maxSpanDays: null,
    maxQty: null,
    maxLots: null,
    minLots: 2,
    mergeId: (lots: MergeLot[]) => `${lots[0]?.lot ?? 'LOT'}-M`,
    unit: '',
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', lots: MergeLot[]): void
  /** 加入一批 */
  (e: 'add', lot: MergeLot): void
  /** 移除一批 */
  (e: 'remove', lot: MergeLot): void
  /** 被擋下：查無批號、重複、凍結、料號不同、日期差太多、超過總量、超過批數 */
  (e: 'reject', kind: LotMergeRejectKind | 'notFound', code: string): void
  /** 確認合併 */
  (e: 'merge', result: MergedLot): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.lotMerge)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<MergeLot[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const total = computed(() => totalQty(list.value))
const span = computed(() => dateSpanDays(list.value.map((l) => l.date)))
const part = computed(() => props.part ?? list.value[0]?.part ?? '')
const merged = computed(() => mergeLots(list.value, props.mergeId(list.value)))
const fmt = (n: number) => String(Math.round(n * 1000) / 1000)

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function rejectText(kind: LotMergeRejectKind | 'notFound', code: string, lot: MergeLot | null): string {
  switch (kind) {
    case 'notFound':
      return t.value.notFound(code)
    case 'duplicate':
      return t.value.duplicate(lot!.lot)
    case 'held':
      return t.value.held(lot!.lot)
    case 'part':
      return t.value.wrongPart(lot!.lot, lot!.part, part.value)
    case 'span':
      return t.value.tooFar(lot!.lot, props.maxSpanDays ?? 0)
    case 'qty':
      return t.value.overQty(lot!.lot, fmt(Math.max(0, (props.maxQty ?? 0) - total.value)))
    case 'count':
      return t.value.tooMany(props.maxLots ?? 0)
  }
}

function commit(next: MergeLot[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const busy = ref(false)
let token = 0
/** 掃一個批號 */
async function scan(raw: string): Promise<MergeLot | null> {
  const code = raw.trim()
  if (!code || props.disabled) return null
  const my = ++token
  busy.value = true
  let lot: MergeLot | null
  try {
    lot = await props.lookup(code)
  } finally {
    if (my === token) busy.value = false
  }
  if (my !== token) return null
  const kind = lot ? checkMergeLot(list.value, lot, { part: props.part, maxSpanDays: props.maxSpanDays, maxQty: props.maxQty, maxLots: props.maxLots }) : 'notFound'
  if (kind) {
    beep.play('ng')
    show(rejectText(kind, code, lot), false)
    emit('reject', kind, code)
    return null
  }
  commit([...list.value, lot!])
  beep.play('ok')
  show(t.value.added(lot!.lot, fmt(lot!.qty)), true)
  emit('add', lot!)
  return lot
}

/** 移除一批 */
function remove(lotId: string): MergeLot | null {
  if (props.disabled) return null
  const lot = list.value.find((l) => l.lot === lotId)
  if (!lot) return null
  commit(list.value.filter((l) => l !== lot))
  emit('remove', lot)
  show(t.value.removed(lot.lot), true)
  return lot
}

/** 清空 */
function clear(): void {
  if (props.disabled) return
  token += 1
  busy.value = false
  commit([])
  flash.value = null
}

/** 確認合併；批數不足回傳 null */
function merge(): MergedLot | null {
  if (props.disabled || busy.value || list.value.length < Math.max(2, props.minLots)) return null
  const result = merged.value
  emit('merge', result)
  beep.play('done')
  show(t.value.merged(result.lot, list.value.length), true)
  commit([])
  return result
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
  token += 1
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, remove, clear, merge, merged })
</script>
