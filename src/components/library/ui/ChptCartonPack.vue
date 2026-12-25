<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" :data-state="flash?.tone ?? 'idle'" data-chpt-carton-pack>
    <!-- 總計 -->
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <span class="text-sm text-content-secondary" data-carton-total>
        {{ t.packed }} <strong class="text-lg tabular-nums text-content-primary">{{ packed }}</strong><template v-if="total"> / {{ total }}</template>
        {{ unitLabel }}
      </span>
      <span class="text-sm text-content-secondary" data-carton-count>{{ t.cartonCount(modelValue.length, closedCount) }}</span>
    </div>
    <div v-if="total" class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
      <div class="h-full rounded-full bg-primary transition-[width]" :style="{ width: `${Math.min(100, (packed / total) * 100)}%` }" />
    </div>

    <!-- 目前的箱子 -->
    <div class="flex flex-col gap-2 rounded-lg border-2 p-3" :class="current ? 'border-primary bg-surface-primary' : 'border-dashed border-stroke-default bg-surface-secondary'" data-carton-current>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <ChptIcon :size="24" color="accent">package_2</ChptIcon>
          <span class="font-mono text-lg font-bold text-content-primary" data-carton-current-id>{{ current ? current.id : nextId }}</span>
          <span v-if="!current" class="text-xs text-content-secondary">{{ t.nextCarton }}</span>
        </div>
        <span class="text-2xl font-bold tabular-nums text-content-primary" data-carton-current-count>
          {{ current?.units.length ?? 0 }}<span class="text-base font-normal text-content-secondary"> / {{ capacity }}</span>
        </span>
      </div>
      <div class="flex flex-wrap gap-1" aria-hidden="true" data-carton-slots>
        <span
          v-for="i in slotCount"
          :key="i"
          class="size-3 rounded-sm"
          :class="i <= (current?.units.length ?? 0) ? 'bg-primary' : 'bg-surface-tertiary'"
        />
      </div>
      <ol v-if="current?.units.length" class="flex flex-col gap-0.5 text-sm" :aria-label="t.unitsIn(current.id)">
        <li v-for="(u, i) in recentUnits" :key="u" class="flex items-center justify-between gap-2">
          <span class="min-w-0 truncate font-mono text-content-primary"><span class="mr-2 tabular-nums text-content-tertiary">{{ current.units.length - i }}</span>{{ u }}</span>
          <ChptButton v-if="!disabled" size="xs" is-outline color="secondary" icon="close" :aria-label="t.removeUnit(u)" data-carton-remove-unit @click="removeUnit(u)" />
        </li>
      </ol>
      <div v-if="!disabled && current" class="flex flex-wrap gap-2">
        <ChptButton size="sm" icon="inventory" :disabled="!current.units.length" data-carton-close @click="closeCurrent">{{ t.closeNow }}</ChptButton>
      </div>
    </div>

    <!-- 訊息 -->
    <div v-if="flash" class="rounded-md px-3 py-2 text-sm font-medium" :class="flashClass" role="status" data-carton-message>{{ flash.text }}</div>

    <!-- 手動輸入 -->
    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-carton-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.add }}</ChptButton>
    </form>

    <!-- 箱子清單 -->
    <ul v-if="closedCartons.length" class="flex flex-col divide-y divide-stroke-light rounded-lg border border-stroke-light" :aria-label="t.listLabel(closedCartons.length)" data-carton-list>
      <li v-for="c in closedCartons" :key="c.id" class="flex flex-col gap-1 px-3 py-2" :data-carton="c.id">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button
            type="button"
            class="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-x-2 gap-y-0.5 text-left sm:basis-auto touch-target-y-sm"
            :aria-expanded="expanded === c.id"
            data-carton-toggle
            @click="expanded = expanded === c.id ? null : c.id"
          >
            <ChptIcon :size="18" color="content-tertiary">{{ expanded === c.id ? 'expand_more' : 'chevron_right' }}</ChptIcon>
            <span class="break-all font-mono font-medium text-content-primary">{{ c.id }}</span>
            <span class="whitespace-nowrap text-sm tabular-nums" :class="c.units.length < capacity ? 'text-warning' : 'text-content-secondary'">
              {{ c.units.length }} / {{ capacity }}<template v-if="c.units.length < capacity"> {{ t.partial }}</template>
            </span>
          </button>
          <span v-if="c.closedAt" class="ml-auto text-xs tabular-nums text-content-tertiary sm:ml-0">{{ timeText(c.closedAt) }}</span>
          <ChptButton v-if="!disabled" size="xs" is-outline color="secondary" icon="print" :aria-label="t.reprint(c.id)" data-carton-reprint @click="emit('print', c)" />
          <ChptButton
            v-if="!disabled"
            size="xs"
            is-outline
            color="secondary"
            icon="lock_open"
            :disabled="Boolean(current && current.units.length)"
            :aria-label="t.reopen(c.id)"
            data-carton-reopen
            @click="reopen(c.id)"
          />
        </div>
        <ol v-if="expanded === c.id" class="ml-6 grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-3 font-mono text-xs text-content-secondary">
          <li v-for="u in c.units" :key="u" class="truncate">{{ u }}</li>
        </ol>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { normalizeSerial } from '../shared/serials'
import { childLotId } from '../shared/lotSplit'
import { findUnitCarton, openCarton, packUnit, packedCount, type Carton } from '../shared/cartonPack'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptCartonPack（CHPT 主題） - 裝箱
 *
 * 包裝站逐一掃描產品序號裝箱：
 * - 一箱裝滿 `capacity` 個自動封箱並送出 `close`（接著列印箱標籤），下一個序號開新箱
 * - 箱號依 `id-pattern` 自動編（{parent} 為 `order-no`，{nnn} 為第幾箱）
 * - 檢查格式（`pattern`）、重複（標出在哪一箱）、`total` 數量到了不再收並送出 `complete`
 * - 尾箱不滿可以按「封箱」；已封的箱可以重開（例如要換一台）、補印標籤
 * - `v-model` 為箱子陣列，可存起來中斷後接續
 */

export type CartonRejectReason = 'empty' | 'pattern' | 'duplicate' | 'complete'

interface ChptCartonPackProps {
  /** 箱子（v-model） */
  modelValue?: Carton[]
  /** 每箱幾個 */
  capacity: number
  /** 這張單要裝的總數；到了不再收 */
  total?: number | null
  /** 工單 / 出貨單號（箱號的 {parent}） */
  orderNo?: string
  /** 箱號格式：{parent} 單號、{n} {nn} {nnn} 第幾箱 */
  idPattern?: string
  /** 序號格式（整串要符合） */
  pattern?: RegExp | null
  /** 轉大寫 */
  uppercase?: boolean
  /** 裝滿自動封箱 */
  autoClose?: boolean
  /** 數量單位（顯示用） */
  unitLabel?: string
  /** 整頁監聽掃描槍 */
  listen?: boolean
  /** 顯示手動輸入 */
  manual?: boolean
  /** 提示音 */
  sound?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptCartonPackProps>(), {
  modelValue: () => [],
  total: null,
  orderNo: '',
  idPattern: 'C{nnn}',
  pattern: null,
  uppercase: true,
  autoClose: true,
  unitLabel: 'pcs',
  listen: true,
  manual: true,
  sound: true,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', cartons: Carton[]): void
  /** 裝進一個序號 */
  (e: 'add', code: string, carton: Carton): void
  /** 拒收（空白、格式不符、重複、數量已滿） */
  (e: 'reject', code: string, reason: CartonRejectReason, carton: Carton | null): void
  /** 封箱（裝滿或手動）；在這裡列印箱標籤 */
  (e: 'close', carton: Carton): void
  /** 補印標籤 */
  (e: 'print', carton: Carton): void
  /** 重開已封的箱 */
  (e: 'reopen', carton: Carton): void
  /** 從箱子移除一個序號 */
  (e: 'remove', code: string, carton: Carton): void
  /** 總數到了 */
  (e: 'complete', cartons: Carton[]): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.cartonPack)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

// 掃描槍很快時同一個 tick 內會連續呼叫 add；props 要到下次渲染才更新，所以自己保留最新的清單
const list = shallowRef<Carton[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: Carton[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const current = computed(() => openCarton(list.value))
const closedCartons = computed(() => list.value.filter((c) => c.closed).slice().reverse())
const closedCount = computed(() => list.value.filter((c) => c.closed).length)
const packed = computed(() => packedCount(list.value))
const nextId = computed(() => childLotId(props.orderNo, list.value.length + 1, props.idPattern))
const slotCount = computed(() => Math.min(Math.max(props.capacity, 0), 200))
const recentUnits = computed(() => (current.value ? current.value.units.slice().reverse().slice(0, 5) : []))
const expanded = ref<string | null>(null)

const tf = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
const timeText = (at: number): string => tf.format(at)

// ---- 訊息
const flash = ref<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(tone: 'ok' | 'error' | 'info', text: string): void {
  flash.value = { tone, text }
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), tone === 'error' ? 6000 : 3000)
}
const flashClass = computed(() =>
  flash.value?.tone === 'error'
    ? 'bg-danger-subtle text-danger-on-subtle'
    : flash.value?.tone === 'ok'
      ? 'bg-success-subtle text-success-on-subtle'
      : 'bg-info-subtle text-info-on-subtle',
)

function reject(code: string, reason: CartonRejectReason, carton: Carton | null): false {
  const text =
    reason === 'duplicate' && carton ? t.value.duplicate(code, carton.id) : reason === 'pattern' ? t.value.badPattern(code) : reason === 'complete' ? t.value.full : t.value.empty
  beep.play('ng')
  show('error', text)
  speak(text, { politeness: 'assertive' })
  emit('reject', code, reason, carton)
  return false
}

/** 裝一個序號；成功回傳 true */
function add(raw: string): boolean {
  if (props.disabled) return false
  const code = normalizeSerial(raw, { uppercase: props.uppercase })
  if (!code) return reject(code, 'empty', null)
  if (props.total && packed.value >= props.total) return reject(code, 'complete', null)
  if (props.pattern) {
    const re = new RegExp(`^(?:${props.pattern.source})$`, props.pattern.flags.replace('g', ''))
    if (!re.test(code)) return reject(code, 'pattern', null)
  }
  const dup = findUnitCarton(list.value, code)
  if (dup) return reject(code, 'duplicate', dup.carton)

  const r = packUnit(list.value, code, {
    capacity: props.capacity,
    autoClose: props.autoClose,
    newId: (i) => childLotId(props.orderNo, i, props.idPattern),
  })
  commit(r.cartons)
  emit('add', code, r.carton)
  const done = Boolean(props.total) && packedCount(r.cartons) >= (props.total as number)
  if (r.closed) {
    beep.play('done')
    show('ok', t.value.closed(r.carton.id, r.carton.units.length))
    speak(t.value.closed(r.carton.id, r.carton.units.length))
    emit('close', r.carton)
  } else {
    beep.play('ok')
    show('ok', t.value.added(code, r.carton.id, r.carton.units.length))
    speak(t.value.addedShort(r.carton.units.length))
  }
  if (done) {
    show('ok', t.value.completeAnnounce(packedCount(r.cartons), r.cartons.length))
    speak(t.value.completeAnnounce(packedCount(r.cartons), r.cartons.length))
    emit('complete', r.cartons)
  }
  return true
}

/** 封目前的箱子（尾箱不滿時） */
function closeCurrent(): boolean {
  const c = current.value
  if (!c || !c.units.length || props.disabled) return false
  const closed: Carton = { ...c, units: [...c.units], closed: true, closedAt: Date.now() }
  commit(list.value.map((x) => (x === c ? closed : x)))
  beep.play('done')
  show('info', t.value.closed(closed.id, closed.units.length))
  speak(t.value.closed(closed.id, closed.units.length))
  emit('close', closed)
  return true
}

/** 重開已封的箱；目前開著的箱子有東西時不行 */
function reopen(id: string): boolean {
  if (props.disabled) return false
  const cur = current.value
  if (cur && cur.units.length) {
    show('error', t.value.reopenBlocked(cur.id))
    return false
  }
  const target = list.value.find((c) => c.id === id && c.closed)
  if (!target) return false
  const reopened: Carton = { id: target.id, units: [...target.units], closed: false }
  // 空的開著的箱子拿掉；重開的箱子移到最後成為目前的箱子
  const rest = list.value.filter((c) => c !== target && !(c === cur && !c.units.length))
  commit([...rest, reopened])
  emit('reopen', reopened)
  show('info', t.value.reopened(id))
  speak(t.value.reopened(id))
  return true
}

/** 從目前的箱子移除序號 */
function removeUnit(code: string): boolean {
  const c = current.value
  if (!c || props.disabled || !c.units.includes(code)) return false
  const next: Carton = { ...c, units: c.units.filter((u) => u !== code) }
  commit(list.value.map((x) => (x === c ? next : x)))
  emit('remove', code, next)
  show('info', t.value.removed(code))
  speak(t.value.removed(code))
  return true
}

const manualCode = ref('')
function submitManual(): void {
  if (add(manualCode.value)) manualCode.value = ''
}

useScanListener({
  onScan: (code) => void add(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ add, closeCurrent, reopen, removeUnit })
</script>
