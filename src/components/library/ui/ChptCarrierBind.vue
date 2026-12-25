<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-carrier-bind :data-mode="mode" :data-carrier="current ?? ''">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-stroke-light bg-surface-primary px-4 py-3">
      <span class="flex items-center gap-2 font-semibold text-content-primary">
        <ChptIcon :size="24" color="accent">{{ mode === 'bind' ? 'link' : 'link_off' }}</ChptIcon>
        {{ title || t.region }}
      </span>
      <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="mode === 'bind' ? 'bg-accent-subtle text-accent' : 'bg-warning-subtle text-warning-on-subtle'" data-carrier-mode>
        {{ mode === 'bind' ? t.modeBind : t.modeUnbind }}
      </span>
      <span class="text-sm text-content-secondary" data-carrier-summary>{{ t.summary(summary.carriers, summary.serials) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border-2 p-4" :class="current ? 'border-stroke-focus bg-surface-primary' : 'border-dashed border-stroke-default bg-surface-primary'" role="status" data-carrier-panel>
      <p v-if="!current" class="flex items-center gap-2 text-lg font-medium text-content-secondary">
        <ChptIcon :size="28" color="current">qr_code_scanner</ChptIcon>
        {{ mode === 'bind' ? t.scanCarrier : t.scanUnbind }}
      </p>

      <template v-else>
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <ChptIcon :size="26" color="accent" class="self-center">inventory_2</ChptIcon>
          <span class="text-xl font-bold text-content-primary" data-carrier-name>{{ carrierName(current) }}</span>
          <span v-if="carrierName(current) !== current" class="font-mono text-sm text-content-secondary">{{ current }}</span>
          <span class="ml-auto text-lg font-semibold tabular-nums" :class="isFull ? 'text-success' : 'text-content-primary'" data-carrier-count>
            {{ capacityOf(current) > 0 ? `${contents.length} / ${capacityOf(current)}` : contents.length }}
          </span>
        </div>
        <div v-if="capacityOf(current) > 0" class="h-2 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <div class="h-full rounded-full transition-all" :class="isFull ? 'bg-success' : 'bg-accent'" :style="{ width: `${Math.min(100, (contents.length / capacityOf(current)) * 100)}%` }" />
        </div>

        <p v-if="mode === 'bind'" class="text-base font-medium text-content-primary">{{ isFull ? t.full : t.scanSerial }}</p>
        <p v-else class="text-base font-medium text-content-primary" data-carrier-confirm>{{ t.confirmUnbind(contents.length) }}</p>

        <ul v-if="contents.length" class="flex flex-wrap gap-1.5" data-carrier-contents>
          <li v-for="b in contents" :key="b.id" class="flex items-center gap-1 rounded-md border border-stroke-light bg-surface-secondary py-0.5 pl-2 pr-0.5 font-mono text-sm text-content-primary" :data-carrier-serial="b.serial">
            <span class="break-all">{{ b.serial }}</span>
            <button
              v-if="mode === 'bind' && !disabled"
              type="button"
              class="flex size-6 shrink-0 items-center justify-center rounded text-content-tertiary hover:bg-surface-tertiary hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
              :aria-label="t.remove(b.serial)"
              :data-carrier-remove="b.serial"
              @click="unbindSerial(b.serial)"
            >
              <ChptIcon :size="16" color="current">close</ChptIcon>
            </button>
          </li>
        </ul>
        <p v-else class="text-sm text-content-tertiary">{{ t.empty }}</p>

        <div v-if="!disabled" class="flex flex-wrap gap-2">
          <template v-if="mode === 'unbind'">
            <ChptButton color="warning" icon="link_off" :disabled="!contents.length" data-carrier-unbind-all @click="unbindCarrier(current)">{{ t.unbindAll }}</ChptButton>
            <ChptButton is-outline color="secondary" icon="close" data-carrier-close @click="close">{{ t.cancel }}</ChptButton>
          </template>
          <ChptButton v-else size="sm" is-outline color="secondary" icon="check" data-carrier-close @click="close">{{ t.done }}</ChptButton>
        </div>
      </template>

      <p v-if="flash" class="flex items-center gap-1.5 text-sm font-medium" :class="flash.tone === 'danger' ? 'text-danger' : 'text-success'" data-carrier-message>
        <ChptIcon :size="18" :color="flash.tone === 'danger' ? 'danger' : 'success'">{{ flash.tone === 'danger' ? 'error' : 'check_circle' }}</ChptIcon>
        {{ flash.text }}
      </p>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-carrier-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptCarrierBind - 載具綁定
 *
 * 綁定：掃載具 → 連續掃序號綁上去，滿了提示；再掃另一個載具就換過去。
 * 解綁：掃載具 → 確認後整個載具解綁；或直接掃序號只解綁那一件。
 * 一個序號同時只能綁在一個載具上。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { matchPartPattern } from '../shared/partReplace'
import { carrierContents, carrierOfSerial, checkBind, summarizeCarriers, unbindWhere, type BindRejectKind, type Carrier, type CarrierBinding } from '../shared/carrierBind'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 綁定紀錄（v-model） */
    modelValue: CarrierBinding[]
    /** bind 綁定、unbind 解綁 */
    mode?: 'bind' | 'unbind'
    /** 已知的載具；掃到這些條碼就當作載具 */
    carriers?: Carrier[]
    /** 載具條碼規則（* 為萬用字元），例如 'TR-*' */
    carrierPattern?: string
    /** 預設容量；0 不限 */
    capacity?: number
    /** 序號已綁在別的載具時直接移過來 */
    allowMove?: boolean
    /** 標題 */
    title?: string
    /** 作業員（記在紀錄裡） */
    operator?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    mode: 'bind',
    carriers: () => [],
    carrierPattern: '',
    capacity: 0,
    allowMove: false,
    title: '',
    operator: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', bindings: CarrierBinding[]): void
  /** 開始處理一個載具 */
  (e: 'carrier', carrier: string): void
  /** 綁上一件 */
  (e: 'bind', binding: CarrierBinding, carrier: string): void
  /** 解綁（整個載具或一件） */
  (e: 'unbind', removed: CarrierBinding[], carrier: string | null): void
  /** 載具裝滿 */
  (e: 'full', carrier: string): void
  /** 被擋下：載具已滿、已在這個載具、已綁在別的載具 */
  (e: 'reject', kind: BindRejectKind, serial: string, carrier: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.carrierBind)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<CarrierBinding[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const current = ref<string | null>(null)
const contents = computed(() => (current.value ? carrierContents(list.value, current.value) : []))
const summary = computed(() => summarizeCarriers(list.value))
const isFull = computed(() => !!current.value && capacityOf(current.value) > 0 && contents.value.length >= capacityOf(current.value))

watch(
  () => props.mode,
  () => close(),
)

const norm = (s: string) => s.trim().toUpperCase()
function findCarrier(code: string): Carrier | null {
  return props.carriers.find((c) => norm(c.id) === norm(code)) ?? null
}
function carrierName(id: string): string {
  return findCarrier(id)?.label || id
}
function capacityOf(id: string): number {
  return findCarrier(id)?.capacity ?? props.capacity
}
function isCarrierCode(code: string): boolean {
  if (findCarrier(code)) return true
  if (props.carrierPattern) return matchPartPattern(code, props.carrierPattern)
  // 沒有設定載具清單與規則時：沒有目前載具，掃到的就當作載具
  return !props.carriers.length && current.value === null
}

const flash = shallowRef<{ text: string; tone: 'success' | 'danger' } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: 'success' | 'danger'): void {
  flash.value = { text, tone }
  speak(text, tone === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function open(id: string): void {
  const c = findCarrier(id)
  current.value = c ? c.id : id
  flash.value = null
  beep.play('tap')
  const n = carrierContents(list.value, current.value).length
  speak(props.mode === 'bind' ? `${carrierName(current.value)}: ${t.value.scanSerial}` : t.value.confirmUnbind(n))
  emit('carrier', current.value)
}

/** 結束目前的載具 */
function close(): void {
  current.value = null
}

let seq = 0
function bind(serial: string): CarrierBinding | null {
  const carrier = current.value!
  const cap = capacityOf(carrier)
  let kind = checkBind(list.value, carrier, serial, cap)
  let base = list.value
  if (kind === 'elsewhere' && props.allowMove) {
    const from = carrierOfSerial(list.value, serial)!
    if (cap > 0 && carrierContents(list.value, carrier).length >= cap) kind = 'full'
    else {
      const { next, removed } = unbindWhere(list.value, (b) => b.id === from.id, Date.now())
      base = next
      emit('unbind', removed, from.carrier)
      kind = null
    }
  }
  if (kind) {
    const other = kind === 'elsewhere' ? carrierOfSerial(list.value, serial)!.carrier : ''
    beep.play('ng')
    show(kind === 'full' ? t.value.rejectFull(carrierName(carrier)) : kind === 'duplicate' ? t.value.rejectDuplicate(serial) : t.value.rejectElsewhere(serial, carrierName(other)), 'danger')
    emit('reject', kind, serial, carrier)
    return null
  }
  const at = Date.now()
  seq += 1
  const b: CarrierBinding = { id: `${carrier}-${at}-${seq}`, carrier, serial, at, ...(props.operator ? { by: props.operator } : {}) }
  const next = [...base, b]
  list.value = next
  emit('update:modelValue', next)
  emit('bind', b, carrier)
  const count = carrierContents(next, carrier).length
  if (cap > 0 && count >= cap) {
    beep.play('done')
    show(t.value.fullNow(carrierName(carrier)), 'success')
    emit('full', carrier)
  } else {
    beep.play('ok')
    flash.value = null
    speak(cap > 0 ? `${serial} ${count} / ${cap}` : `${serial} ${count}`)
  }
  return b
}

function commitUnbind(match: (b: CarrierBinding) => boolean, carrier: string | null): CarrierBinding[] {
  const { next, removed } = unbindWhere(list.value, match, Date.now())
  if (!removed.length) return removed
  list.value = next
  emit('update:modelValue', next)
  emit('unbind', removed, carrier)
  return removed
}

/** 解綁單一序號 */
function unbindSerial(serial: string): CarrierBinding | null {
  if (props.disabled) return null
  const b = carrierOfSerial(list.value, serial)
  if (!b) return null
  const [removed] = commitUnbind((x) => x.id === b.id, b.carrier)
  beep.play('ok')
  show(t.value.unboundOne(b.serial, carrierName(b.carrier)), 'success')
  return removed ?? null
}

/** 整個載具解綁 */
function unbindCarrier(carrier: string): CarrierBinding[] {
  if (props.disabled) return []
  const removed = commitUnbind((b) => norm(b.carrier) === norm(carrier), carrier)
  if (removed.length) {
    beep.play('ok')
    show(t.value.unboundAll(carrierName(carrier), removed.length), 'success')
  }
  if (props.mode === 'unbind') close()
  return removed
}

/** 掃描：載具條碼 → 換到這個載具；其他 → 序號（綁定或解綁） */
function scan(raw: string): void {
  const code = raw.trim()
  if (!code || props.disabled) return
  if (isCarrierCode(code)) {
    open(code)
    return
  }
  if (props.mode === 'unbind') {
    if (!unbindSerial(code)) {
      beep.play('ng')
      show(t.value.notBound(code), 'danger')
    }
    return
  }
  if (!current.value) {
    beep.play('ng')
    show(t.value.needCarrier, 'danger')
    return
  }
  bind(code)
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, close, unbindSerial, unbindCarrier, current, contents, summary })
</script>
