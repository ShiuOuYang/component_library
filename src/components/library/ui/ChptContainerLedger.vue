<template>
  <div class="flex flex-col gap-3" data-chpt-container-ledger :data-kind="kind">
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <ChptSegmented :model-value="kind" :options="kindOptions" size="sm" :aria-label="t.kindLabel" :disabled="disabled" data-ledger-kind @update:model-value="(v) => (kind = v as ContainerMoveKind)" />
    </div>

    <div class="flex flex-wrap items-end gap-2">
      <div class="min-w-[10rem] flex-1">
        <ChptSelect v-model="partnerId" :options="partnerOptions" :label="t.partner" :placeholder="t.choosePartner" size="sm" full-width :disabled="disabled" data-ledger-partner />
      </div>
      <div class="min-w-[10rem] flex-1">
        <ChptInput v-model="doc" code size="sm" full-width :label="t.doc" :placeholder="t.docPlaceholder" :disabled="disabled" data-ledger-doc />
      </div>
    </div>

    <div class="flex flex-col gap-1" role="status" data-ledger-panel>
      <p v-if="flash" class="flex items-center gap-1.5 text-base font-medium" :class="flash.ok ? 'text-success' : 'text-danger'" data-ledger-message>
        <ChptIcon :size="22" :color="flash.ok ? 'success' : 'danger'">{{ flash.ok ? 'check_circle' : 'error' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash.text }}</span>
      </p>
      <p v-else class="flex items-center gap-2 text-base text-content-secondary">
        <ChptIcon :size="22" color="content-tertiary">{{ partnerId ? 'qr_code_scanner' : 'handshake' }}</ChptIcon>{{ partnerId ? t.scan(kind === 'out') : t.choosePartnerFirst }}
      </p>
    </div>

    <ul class="grid gap-2" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 13rem), 1fr))' }" :aria-label="t.draft" data-ledger-draft>
      <li v-for="row in rows" :key="row.type.code" class="flex flex-col gap-2 rounded-lg border p-3" :class="row.qty ? 'border-accent bg-accent-subtle' : 'border-stroke-light bg-surface-primary'" :data-ledger-type="row.type.code" :data-qty="row.qty">
        <div class="flex items-baseline gap-2">
          <span class="min-w-0 flex-1 break-words font-medium text-content-primary">{{ row.type.name }}</span>
          <span class="break-all font-mono text-xs text-content-tertiary">{{ row.type.code }}</span>
        </div>
        <div class="flex items-center gap-2">
          <ChptButton size="sm" is-outline color="secondary" icon="remove" :aria-label="t.minus(row.type.name)" :disabled="disabled || !row.qty" :data-ledger-minus="row.type.code" @click="add(row.type.code, -1)" />
          <span class="min-w-[3rem] text-center text-2xl font-semibold tabular-nums text-content-primary" :data-ledger-qty="row.type.code">{{ row.qty }}</span>
          <ChptButton size="sm" is-outline color="secondary" icon="add" :aria-label="t.plus(row.type.name)" :disabled="disabled || !partnerId" :data-ledger-plus="row.type.code" @click="add(row.type.code, 1)" />
        </div>
        <span v-if="partnerId" class="text-xs" :class="kind === 'in' && row.qty > row.balance ? 'font-medium text-danger' : 'text-content-secondary'" :data-ledger-held="row.type.code">{{ t.held(row.balance) }}</span>
      </li>
    </ul>

    <div class="flex flex-wrap gap-2">
      <ChptButton color="primary" :icon="kind === 'out' ? 'local_shipping' : 'move_to_inbox'" :disabled="disabled || !partnerId || !draftTotal" data-ledger-post @click="post()">
        {{ kind === 'out' ? t.postOut(draftTotal) : t.postIn(draftTotal) }}
      </ChptButton>
      <ChptButton is-outline color="secondary" icon="close" :disabled="disabled || !draftTotal" data-ledger-clear @click="clear()">{{ t.clear }}</ChptButton>
    </div>

    <section v-if="outstanding.length" class="overflow-x-auto rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.balances" data-ledger-balances>
      <table class="w-full min-w-max text-sm">
        <caption class="border-b border-stroke-light px-3 py-2 text-left text-sm font-semibold text-content-primary">{{ t.balances }}</caption>
        <thead>
          <tr class="border-b border-stroke-light text-xs text-content-secondary">
            <th scope="col" class="px-3 py-2 text-left font-medium">{{ t.partner }}</th>
            <th v-for="ty in types" :key="ty.code" scope="col" class="px-3 py-2 text-right font-medium">{{ ty.name }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-stroke-light">
          <tr v-for="p in outstanding" :key="p.id" :class="p.id === partnerId ? 'bg-accent-subtle' : ''" :data-ledger-row="p.id">
            <th scope="row" class="px-3 py-1.5 text-left font-medium text-content-primary">{{ p.name }}</th>
            <td v-for="ty in types" :key="ty.code" class="px-3 py-1.5 text-right tabular-nums" :class="p.byType[ty.code] < 0 ? 'font-medium text-danger' : 'text-content-primary'" :data-ledger-cell="`${p.id}:${ty.code}`">{{ p.byType[ty.code] || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptContainerLedger - 周轉箱收發
 *
 * 選往來對象與發出 / 收回，掃容器條碼（或按 +／−）點數量，確認後記錄；
 * 下方列出每個往來對象手上還有幾個容器。收回超過結餘時擋下（allowOverReturn 時只提醒）。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { containerBalances, findContainerType, partnerBalance, type ContainerMove, type ContainerMoveKind, type ContainerPartner, type ContainerType } from '../shared/containerLedger'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 收發紀錄（v-model） */
    modelValue: ContainerMove[]
    /** 容器種類 */
    types: ContainerType[]
    /** 往來對象 */
    partners: ContainerPartner[]
    /** 目前的往來對象 id（v-model:partner） */
    partner?: string
    /** 收回可以超過對方手上的結餘 */
    allowOverReturn?: boolean
    /** 經手人 */
    operator?: string
    /** 標題 */
    title?: string
    listen?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    partner: '',
    allowOverReturn: false,
    operator: '',
    title: '',
    listen: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', moves: ContainerMove[]): void
  (e: 'update:partner', partner: string): void
  /** 確認發出或收回（一種容器一筆） */
  (e: 'post', moves: ContainerMove[]): void
  /** 被擋下：不認得的條碼、沒選往來對象、收回超過結餘 */
  (e: 'reject', kind: 'unknown' | 'partner' | 'over', code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.containerLedger)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<ContainerMove[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: ContainerMove[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const partnerId = computed({
  get: () => localPartner.value,
  set: (v: string) => {
    localPartner.value = v ?? ''
    emit('update:partner', localPartner.value)
  },
})
const localPartner = ref(props.partner)
watch(
  () => props.partner,
  (v) => (localPartner.value = v),
)

const kind = ref<ContainerMoveKind>('out')
const draft = ref<Record<string, number>>({})
const doc = ref('')
watch([localPartner, kind], () => {
  draft.value = {}
  flash.value = null
})

const kindOptions = computed(() => [
  { label: t.value.out, value: 'out' },
  { label: t.value.in, value: 'in' },
])
const partnerOptions = computed(() => props.partners.map((p) => ({ label: p.name, value: p.id })))
const rows = computed(() =>
  props.types.map((type) => ({
    type,
    qty: draft.value[type.code] ?? 0,
    balance: localPartner.value ? partnerBalance(list.value, localPartner.value, type.code) : 0,
  })),
)
const draftTotal = computed(() => rows.value.reduce((n, r) => n + r.qty, 0))
const outstanding = computed(() => {
  const byPartner = new Map<string, Record<string, number>>()
  for (const b of containerBalances(list.value)) {
    const type = findContainerType(props.types, b.type)?.code ?? b.type
    const rec = byPartner.get(b.partner) ?? {}
    rec[type] = (rec[type] ?? 0) + b.balance
    byPartner.set(b.partner, rec)
  }
  return props.partners
    .filter((p) => Object.values(byPartner.get(p.id) ?? {}).some((n) => n !== 0))
    .map((p) => ({ id: p.id, name: p.name, byType: byPartner.get(p.id)! }))
})
const nameOf = (code: string) => findContainerType(props.types, code)?.name ?? code
const partnerName = computed(() => props.partners.find((p) => p.id === localPartner.value)?.name ?? localPartner.value)

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
function reject(k: 'unknown' | 'partner' | 'over', code: string, text: string): null {
  beep.play('ng')
  show(text, false)
  emit('reject', k, code)
  return null
}

/** 加減某種容器的數量 */
function add(code: string, n = 1): number | null {
  if (props.disabled) return null
  if (!localPartner.value) return reject('partner', code, t.value.choosePartnerFirst)
  const type = findContainerType(props.types, code)
  if (!type) return reject('unknown', code, t.value.unknown(code))
  const qty = Math.max(0, (draft.value[type.code] ?? 0) + n)
  draft.value = { ...draft.value, [type.code]: qty }
  return qty
}

/** 掃一個容器條碼：數量 +1 */
function scan(raw: string): number | null {
  const code = raw.trim()
  if (!code) return null
  const qty = add(code, 1)
  if (qty !== null) {
    beep.play('ok')
    flash.value = null
  }
  return qty
}

let seq = 0
/** 確認發出或收回 */
function post(): ContainerMove[] | null {
  if (props.disabled || !localPartner.value || !draftTotal.value) return null
  const items = rows.value.filter((r) => r.qty > 0)
  if (kind.value === 'in' && !props.allowOverReturn) {
    const over = items.find((r) => r.qty > r.balance)
    if (over) return reject('over', over.type.code, t.value.over(over.type.name, partnerName.value, over.balance))
  }
  const at = Date.now()
  const moves: ContainerMove[] = items.map((r) => {
    seq += 1
    return {
      id: `${localPartner.value}-${at}-${seq}`,
      type: r.type.code,
      partner: localPartner.value,
      kind: kind.value,
      qty: r.qty,
      at,
      ...(doc.value.trim() ? { doc: doc.value.trim() } : {}),
      ...(props.operator ? { by: props.operator } : {}),
    }
  })
  commit([...list.value, ...moves])
  emit('post', moves)
  draft.value = {}
  doc.value = ''
  beep.play('done')
  const summary = moves.map((m) => `${nameOf(m.type)} ${m.qty}`).join('、')
  show(kind.value === 'out' ? t.value.postedOut(partnerName.value, summary) : t.value.postedIn(partnerName.value, summary), true)
  return moves
}

/** 清除這次的數量 */
function clear(): void {
  draft.value = {}
  flash.value = null
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, add, post, clear, kind })
</script>
