<template>
  <div class="flex flex-col gap-3" data-chpt-pallet-build :data-count="summary.count" :data-full="summary.full || undefined">
    <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-pallet-summary>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
        <span v-if="palletId" class="break-all font-mono text-sm text-content-secondary" data-pallet-id>{{ palletId }}</span>
        <span class="text-sm text-content-secondary" data-pallet-count>{{ t.count(summary.count, summary.capacity) }}</span>
        <span v-if="list[0]?.order || list[0]?.dest" class="break-words text-sm text-content-secondary" data-pallet-target>{{ [list[0]?.order, list[0]?.dest].filter(Boolean).join(' · ') }}</span>
      </div>
      <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-content-secondary">
        <span data-pallet-layer>{{ t.layer(summary.layer, layers, summary.inLayer, perLayer) }}</span>
        <span v-if="hasWeight" :class="nearWeight ? 'font-semibold text-warning-on-subtle' : ''" data-pallet-weight>{{ t.weight(fmt(summary.weight)) }}<template v-if="maxWeight !== null"> / {{ fmt(maxWeight) }}</template></span>
        <span v-if="summary.qty" data-pallet-qty>{{ t.qty(fmt(summary.qty)) }}</span>
      </div>
    </div>

    <div class="flex flex-col gap-1 rounded-lg border border-stroke-light bg-surface-secondary p-3" role="img" :aria-label="t.stackLabel(summary.count, summary.capacity)" data-pallet-stack>
      <div v-for="row in rows" :key="row.layer" class="flex items-center gap-2" :data-pallet-row="row.layer" :data-current="row.current || undefined">
        <span class="w-6 shrink-0 text-right text-xs tabular-nums" :class="row.current ? 'font-semibold text-content-primary' : 'text-content-tertiary'">{{ row.layer }}</span>
        <div class="grid min-w-0 flex-1 gap-1" :style="{ gridTemplateColumns: `repeat(${perLayer}, minmax(0, 1fr))` }">
          <span
            v-for="(c, i) in row.cells"
            :key="i"
            class="h-5 rounded-sm border"
            :class="c ? (c === lastCarton ? 'border-success bg-success-solid' : 'border-accent bg-accent-subtle') : row.current ? 'border-dashed border-stroke-dark' : 'border-stroke-light'"
            :title="c?.carton"
            :data-pallet-cell="c?.carton"
          />
        </div>
      </div>
      <div class="ml-8 h-2 rounded-sm bg-surface-tertiary" />
    </div>

    <div class="flex flex-col gap-1" role="status" data-pallet-panel>
      <p v-if="busy" class="flex items-center gap-2 text-base text-content-secondary" data-pallet-busy>
        <ChptIcon :size="22" color="content-tertiary">hourglass_top</ChptIcon>{{ t.looking }}
      </p>
      <p v-else-if="flash" class="flex items-center gap-1.5 text-base font-medium" :class="flash.ok ? 'text-success' : 'text-danger'" data-pallet-message>
        <ChptIcon :size="22" :color="flash.ok ? 'success' : 'danger'">{{ flash.ok ? 'check_circle' : 'error' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash.text }}</span>
      </p>
      <p v-else class="flex items-center gap-2 text-base text-content-secondary">
        <ChptIcon :size="22" color="content-tertiary">{{ summary.full ? 'pallet' : 'qr_code_scanner' }}</ChptIcon>{{ summary.full ? t.fullPrompt : t.scan }}
      </p>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-pallet-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim() || busy">{{ t.submit }}</ChptButton>
    </form>

    <div v-if="list.length && !disabled" class="flex flex-wrap gap-2">
      <ChptButton :color="summary.full ? 'primary' : 'secondary'" :is-outline="!summary.full" icon="inventory" :disabled="busy || (!summary.full && !allowPartial)" data-pallet-close @click="close()">
        {{ summary.full ? t.close : t.closePartial(summary.count) }}
      </ChptButton>
      <ChptButton is-outline color="secondary" icon="undo" :disabled="busy" data-pallet-undo @click="remove(lastCarton!.carton)">{{ t.undo }}</ChptButton>
    </div>

    <section v-if="list.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.cartons" data-pallet-cartons>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.cartons }}</h4>
      <ul class="max-h-64 divide-y divide-stroke-light overflow-y-auto text-sm">
        <li v-for="(c, i) in reversed" :key="c.carton" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5" :data-pallet-carton="c.carton">
          <span class="w-6 shrink-0 text-right text-xs tabular-nums text-content-tertiary">{{ list.length - i }}</span>
          <span class="min-w-[7rem] flex-1 break-words font-mono text-content-primary">{{ c.carton }}</span>
          <span v-if="c.part" class="font-mono text-xs text-content-secondary">{{ c.part }}</span>
          <span v-if="c.qty !== undefined" class="whitespace-nowrap tabular-nums text-content-primary">{{ fmt(c.qty) }}</span>
          <span v-if="c.weight !== undefined" class="whitespace-nowrap text-xs tabular-nums text-content-secondary">{{ fmt(c.weight) }} kg</span>
          <button
            v-if="!disabled"
            type="button"
            class="flex size-7 shrink-0 items-center justify-center rounded text-content-tertiary hover:bg-surface-tertiary hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            :aria-label="t.removeLabel(c.carton)"
            :data-pallet-remove="c.carton"
            @click="remove(c.carton)"
          >
            <ChptIcon :size="18" color="current">close</ChptIcon>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptPalletBuild - 棧板堆疊
 *
 * 一箱一箱掃上棧板：lookup 查箱子資料（訂單、目的地、料號、數量、重量），
 * 檢查同訂單、同目的地、混料號、總重與滿板，畫出每層的堆疊情形；滿板或手動封板時送出 close。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { checkPalletCarton, palletSummary, type PalletCarton, type PalletRejectKind, type PalletRules, type PalletSummary } from '../shared/palletBuild'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 目前棧板上的箱子（v-model，依放上去的順序） */
    modelValue: PalletCarton[]
    /** 查箱子資料；找不到回傳 null */
    lookup: (code: string) => PalletCarton | null | Promise<PalletCarton | null>
    /** 每層幾箱 */
    perLayer: number
    /** 疊幾層 */
    layers: number
    /** 同一板要同訂單 */
    sameOrder?: boolean
    /** 同一板要同目的地 */
    sameDest?: boolean
    /** 可以混料號 */
    mixedParts?: boolean
    /** 總重上限（kg，含棧板重）；null 不檢查 */
    maxWeight?: number | null
    /** 棧板本身重量（kg） */
    tare?: number
    /** 未滿板也可以封板 */
    allowPartial?: boolean
    /** 棧板號 */
    palletId?: string
    /** 標題 */
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    sameOrder: true,
    sameDest: true,
    mixedParts: true,
    maxWeight: null,
    tare: 0,
    allowPartial: true,
    palletId: '',
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', cartons: PalletCarton[]): void
  /** 放上一箱 */
  (e: 'add', carton: PalletCarton): void
  /** 拿下一箱 */
  (e: 'remove', carton: PalletCarton): void
  /** 一層放滿 */
  (e: 'layer', layer: number): void
  /** 被擋下：查無箱號、重複、滿板、訂單不同、目的地不同、料號不同、超重 */
  (e: 'reject', kind: PalletRejectKind | 'notFound', code: string): void
  /** 封板 */
  (e: 'close', result: { palletId: string; cartons: PalletCarton[]; summary: PalletSummary }): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.palletBuild)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<PalletCarton[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: PalletCarton[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const rules = computed<PalletRules>(() => ({
  perLayer: props.perLayer,
  layers: props.layers,
  sameOrder: props.sameOrder,
  sameDest: props.sameDest,
  mixedParts: props.mixedParts,
  maxWeight: props.maxWeight,
  tare: props.tare,
}))
const summary = computed(() => palletSummary(list.value, rules.value))
const lastCarton = computed(() => list.value[list.value.length - 1] ?? null)
const reversed = computed(() => [...list.value].reverse())
const hasWeight = computed(() => props.maxWeight !== null || list.value.some((c) => c.weight !== undefined))
const nearWeight = computed(() => props.maxWeight !== null && summary.value.weight >= props.maxWeight * 0.9)
const fmt = (n: number) => String(Math.round(n * 1000) / 1000)

/** 由上往下畫：最上層在最前 */
const rows = computed(() => {
  const per = Math.max(1, Math.floor(props.perLayer))
  const out: { layer: number; current: boolean; cells: (PalletCarton | null)[] }[] = []
  for (let layer = Math.max(1, Math.floor(props.layers)); layer >= 1; layer--) {
    const cells: (PalletCarton | null)[] = []
    for (let i = 0; i < per; i++) cells.push(list.value[(layer - 1) * per + i] ?? null)
    out.push({ layer, current: !summary.value.full && layer === summary.value.layer, cells })
  }
  return out
})

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function rejectText(kind: PalletRejectKind | 'notFound', code: string, c: PalletCarton | null): string {
  const first = list.value[0]
  switch (kind) {
    case 'notFound':
      return t.value.notFound(code)
    case 'duplicate':
      return t.value.duplicate(c!.carton)
    case 'full':
      return t.value.full
    case 'order':
      return t.value.wrongOrder(c!.carton, c!.order ?? '—', first?.order ?? '—')
    case 'dest':
      return t.value.wrongDest(c!.carton, c!.dest ?? '—', first?.dest ?? '—')
    case 'part':
      return t.value.wrongPart(c!.carton, c!.part ?? '—', first?.part ?? '—')
    case 'weight':
      return t.value.overWeight(c!.carton, fmt(Math.max(0, (props.maxWeight ?? 0) - summary.value.weight)))
  }
}

const busy = ref(false)
let token = 0
/** 掃一個箱號 */
async function scan(raw: string): Promise<PalletCarton | null> {
  const code = raw.trim()
  if (!code || props.disabled) return null
  const my = ++token
  busy.value = true
  let c: PalletCarton | null
  try {
    c = await props.lookup(code)
  } finally {
    if (my === token) busy.value = false
  }
  if (my !== token) return null
  const kind = c ? checkPalletCarton(list.value, c, rules.value) : 'notFound'
  if (kind) {
    beep.play('ng')
    show(rejectText(kind, code, c), false)
    emit('reject', kind, code)
    return null
  }
  commit([...list.value, c!])
  emit('add', c!)
  const s = summary.value
  if (s.full) {
    beep.play('done')
    show(t.value.nowFull(s.count), true)
    emit('layer', s.layer)
  } else if (s.inLayer === 0) {
    beep.play('done')
    show(t.value.layerDone(s.layer - 1), true)
    emit('layer', s.layer - 1)
  } else {
    beep.play('ok')
    show(t.value.added(c!.carton, s.count, s.capacity), true)
  }
  return c
}

/** 拿下一箱 */
function remove(carton: string): PalletCarton | null {
  if (props.disabled) return null
  const c = list.value.find((x) => x.carton === carton)
  if (!c) return null
  commit(list.value.filter((x) => x !== c))
  emit('remove', c)
  show(t.value.removed(c.carton), true)
  return c
}

/** 封板；空板或不允許未滿封板時回傳 null */
function close(): { palletId: string; cartons: PalletCarton[]; summary: PalletSummary } | null {
  if (props.disabled || busy.value || !list.value.length) return null
  if (!summary.value.full && !props.allowPartial) return null
  const result = { palletId: props.palletId, cartons: list.value, summary: summary.value }
  emit('close', result)
  beep.play('done')
  show(t.value.closed(props.palletId, result.summary.count), true)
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

defineExpose({ scan, remove, close, summary })
</script>
