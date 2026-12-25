<template>
  <div class="flex flex-col gap-3" data-chpt-dock-queue>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-dock-stats>
        {{ t.statsLine(stats.waiting, stats.atDock, stats.done) }}
      </span>
      <span v-if="stats.avgWait !== null" class="text-sm text-content-secondary" data-dock-avg-wait>{{ t.avgWait(stats.avgWait) }}</span>
      <span v-if="stats.avgService !== null" class="text-sm text-content-secondary" data-dock-avg-service>{{ t.avgService(stats.avgService) }}</span>
    </div>

    <div class="flex flex-col gap-2 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-dock-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-dock-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : 'local_shipping' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : t.scan }}</span>
      </p>
      <form v-if="!disabled" class="flex flex-wrap items-center gap-2" data-dock-checkin @submit.prevent="submitCheckIn">
        <ChptSegmented v-model="kind" :options="kindOptions" size="sm" :aria-label="t.kind" data-dock-kind />
        <div class="min-w-[8rem] flex-1">
          <ChptInput v-model="plateInput" code size="sm" full-width prefix-icon="local_shipping" :placeholder="t.plate" :aria-label="t.plate" data-dock-plate />
        </div>
        <div class="w-36">
          <ChptInput v-model="refInput" code size="sm" full-width :placeholder="t.ref" :aria-label="t.ref" data-dock-ref />
        </div>
        <ChptButton size="sm" type="submit" icon="login" :disabled="!plateInput.trim()" data-dock-checkin-submit>{{ t.checkIn }}</ChptButton>
      </form>
    </div>

    <ul class="grid gap-2" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 13rem), 1fr))' }" :aria-label="t.docks" data-dock-slots>
      <li
        v-for="s in slots"
        :key="s.dock.id"
        class="flex flex-col gap-2 rounded-lg border p-3"
        :class="SLOT[slotState(s)].card"
        :data-dock="s.dock.id"
        :data-state="slotState(s)"
      >
        <div class="flex items-center gap-2">
          <ChptIcon :size="20" :color="SLOT[slotState(s)].icon">{{ SLOT[slotState(s)].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words font-semibold text-content-primary">{{ s.dock.name }}</span>
          <span class="whitespace-nowrap text-xs text-content-secondary">{{ dockKindsText(s.dock) }}</span>
        </div>
        <template v-if="s.visit">
          <div class="flex flex-wrap items-baseline gap-x-2">
            <span class="break-all font-mono text-lg font-bold text-content-primary" :data-dock-plate-at="s.dock.id">{{ s.visit.plate }}</span>
            <span class="text-xs text-content-secondary">{{ kindText(s.visit.kind) }}<template v-if="s.visit.ref"> · {{ s.visit.ref }}</template></span>
          </div>
          <span class="text-sm tabular-nums text-content-secondary">
            {{ s.visit.status === 'called' ? t.calledFor(mins(s.visit.calledAt)) : t.dockedFor(mins(s.visit.dockedAt)) }}
          </span>
          <div v-if="!disabled" class="flex flex-wrap gap-2">
            <ChptButton v-if="s.visit.status === 'called'" size="sm" color="primary" icon="where_to_vote" :data-dock-arrive="s.dock.id" @click="arrive(s.visit.id)">{{ t.arrive }}</ChptButton>
            <ChptButton v-else size="sm" color="primary" icon="logout" :data-dock-release="s.dock.id" @click="release(s.visit.id)">{{ t.release }}</ChptButton>
            <ChptButton v-if="s.visit.status === 'called'" size="sm" is-outline color="secondary" icon="undo" :data-dock-requeue="s.dock.id" @click="requeue(s.visit.id)">{{ t.requeue }}</ChptButton>
          </div>
        </template>
        <template v-else-if="!s.dock.closed">
          <span class="text-sm text-content-secondary">{{ nextFor(s.dock) ? t.nextIs(nextFor(s.dock)?.plate ?? '') : t.noneWaiting }}</span>
          <ChptButton v-if="!disabled" size="sm" :is-outline="!nextFor(s.dock)" :color="nextFor(s.dock) ? 'primary' : 'secondary'" icon="campaign" :disabled="!nextFor(s.dock)" :data-dock-call="s.dock.id" @click="callNext(s.dock.id)">{{ t.callNext }}</ChptButton>
        </template>
        <span v-else class="text-sm text-content-tertiary">{{ t.closed }}</span>
      </li>
    </ul>

    <section class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.queue" data-dock-queue>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.queueCount(queue.length) }}</h4>
      <p v-if="!queue.length" class="px-3 py-3 text-sm text-content-tertiary">{{ t.noneWaiting }}</p>
      <ol v-else class="divide-y divide-stroke-light text-sm">
        <li v-for="(v, i) in queue" :key="v.id" class="flex items-center gap-3 px-3 py-1.5" :data-dock-waiting="v.plate" :data-long="isLong(v) || undefined">
          <span class="w-5 shrink-0 text-right font-mono text-xs tabular-nums text-content-tertiary">{{ i + 1 }}</span>
          <span class="min-w-0 flex-1">
            <span class="block break-all font-mono font-semibold text-content-primary">{{ v.plate }}</span>
            <span class="block break-words text-xs text-content-secondary">{{ kindText(v.kind) }}<template v-if="v.ref"> · {{ v.ref }}</template><template v-if="v.carrier"> · {{ v.carrier }}</template></span>
          </span>
          <span class="whitespace-nowrap tabular-nums" :class="isLong(v) ? 'font-medium text-danger' : 'text-content-secondary'" :data-dock-wait="v.plate">{{ t.waited(mins(v.arrivedAt)) }}</span>
          <ChptButton v-if="!disabled" size="xs" is-outline color="secondary" icon="close" :aria-label="t.cancelLabel(v.plate)" :data-dock-cancel="v.plate" @click="cancelVisit(v.id)" />
        </li>
      </ol>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptDockQueue - 月台排隊
 *
 * 貨車報到後依到廠順序排隊；月台空出時叫下一台車種相符的車，車到位後開始裝卸、完成後離開。
 * 掃描車牌可以報到，已叫號的車再掃一次就是到位，作業中的車再掃一次就是離開。顯示等候與作業時間。
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSegmented from './ChptSegmented.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkCheckIn,
  dockSlots,
  dockStats,
  findActiveVisit,
  nextForDock,
  waitingQueue,
  type Dock,
  type DockKind,
  type DockRejectKind,
  type DockSlot,
  type DockVisit,
} from '../shared/dockQueue'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 車輛紀錄（v-model） */
    modelValue: DockVisit[]
    /** 月台 */
    docks: Dock[]
    /** 報到時預設的車種 */
    defaultKind?: DockKind
    /** 等候超過幾分鐘標為過久（0 不標） */
    longWait?: number
    title?: string
    listen?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    defaultKind: 'inbound',
    longWait: 30,
    title: '',
    listen: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', visits: DockVisit[]): void
  /** 報到 */
  (e: 'check-in', visit: DockVisit): void
  /** 叫號到月台 */
  (e: 'call', visit: DockVisit, dock: Dock): void
  /** 車到位，開始裝卸 */
  (e: 'arrive', visit: DockVisit): void
  /** 作業完成離開 */
  (e: 'release', visit: DockVisit): void
  /** 取消（車離開沒有作業，或叫號後退回隊伍） */
  (e: 'cancel', visit: DockVisit): void
  /** 被擋下 */
  (e: 'reject', kind: DockRejectKind, plate: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.dockQueue)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<DockVisit[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: DockVisit[]): void {
  list.value = next
  emit('update:modelValue', next)
}
function patch(id: string, changes: Partial<DockVisit>): DockVisit | null {
  const old = list.value.find((v) => v.id === id)
  if (!old) return null
  const next = { ...old, ...changes }
  commit(list.value.map((v) => (v === old ? next : v)))
  return next
}

const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  tick = setInterval(() => (now.value = Date.now()), 15_000)
})
const mins = (at?: number) => (at === undefined ? 0 : Math.max(0, Math.floor((now.value - at) / 60_000)))

const queue = computed(() => waitingQueue(list.value))
const slots = computed(() => dockSlots(props.docks, list.value))
const stats = computed(() => dockStats(list.value, now.value))
const nextFor = (dock: Dock) => nextForDock(dock, list.value)
const isLong = (v: DockVisit) => props.longWait > 0 && mins(v.arrivedAt) >= props.longWait

const kind = ref<DockKind>(props.defaultKind)
const kindOptions = computed(() => [
  { label: t.value.inbound, value: 'inbound' },
  { label: t.value.outbound, value: 'outbound' },
])
const kindText = (k: DockKind) => (k === 'inbound' ? t.value.inbound : t.value.outbound)
function dockKindsText(dock: Dock): string {
  if (!dock.kinds || dock.kinds.length !== 1) return t.value.anyKind
  return kindText(dock.kinds[0])
}

type SlotState = 'free' | 'called' | 'docked' | 'closed'
function slotState(s: DockSlot): SlotState {
  if (s.visit) return s.visit.status === 'called' ? 'called' : 'docked'
  return s.dock.closed ? 'closed' : 'free'
}
const SLOT: Record<SlotState, { card: string; icon: string; glyph: string }> = {
  free: { card: 'border-stroke-light bg-surface-primary', icon: 'success', glyph: 'check_circle' },
  called: { card: 'border-warning bg-warning-subtle', icon: 'warning', glyph: 'campaign' },
  docked: { card: 'border-info bg-info-subtle', icon: 'info', glyph: 'local_shipping' },
  closed: { card: 'border-stroke-light bg-surface-secondary', icon: 'content-tertiary', glyph: 'block' },
}

const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const
const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean, politeness?: 'assertive'): void {
  flash.value = { text, ok }
  speak(text, ok && !politeness ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
const tone = computed<keyof typeof TONE>(() => (flash.value ? (flash.value.ok ? 'success' : 'danger') : 'neutral'))

function reject(kind: DockRejectKind, plate: string): null {
  beep.play('ng')
  const text =
    kind === 'noPlate' ? t.value.noPlate
    : kind === 'duplicate' ? t.value.duplicate(plate)
    : kind === 'noTruck' ? t.value.noTruck
    : t.value.dockBusy
  show(text, false)
  emit('reject', kind, plate)
  return null
}

let seq = 0
/** 報到 */
function checkIn(plate: string, visitKind: DockKind = kind.value, refNo = '', carrier = ''): DockVisit | null {
  if (props.disabled) return null
  const p = plate.trim().replace(/\s+/g, ' ').toUpperCase()
  const bad = checkCheckIn(list.value, p)
  if (bad) return reject(bad, p)
  const at = Date.now()
  now.value = at
  seq += 1
  const visit: DockVisit = {
    id: `V${at}-${seq}`,
    plate: p,
    kind: visitKind,
    ...(refNo.trim() ? { ref: refNo.trim() } : {}),
    ...(carrier ? { carrier } : {}),
    status: 'waiting',
    arrivedAt: at,
  }
  commit([...list.value, visit])
  emit('check-in', visit)
  beep.play('ok')
  show(t.value.checkedIn(p, queue.value.length), true)
  return visit
}

/** 叫下一台車到這個月台 */
function callNext(dockId: string): DockVisit | null {
  if (props.disabled) return null
  const slot = slots.value.find((s) => s.dock.id === dockId)
  if (!slot || slot.dock.closed) return null
  if (slot.visit) return reject('dockBusy', slot.visit.plate)
  const next = nextForDock(slot.dock, list.value)
  if (!next) return reject('noTruck', '')
  const at = Date.now()
  now.value = at
  const visit = patch(next.id, { status: 'called', dock: slot.dock.id, calledAt: at })!
  emit('call', visit, slot.dock)
  beep.play('done')
  show(t.value.called(visit.plate, slot.dock.name), true, 'assertive')
  return visit
}

/** 車到位 */
function arrive(id: string): DockVisit | null {
  if (props.disabled) return null
  const old = list.value.find((v) => v.id === id)
  if (!old || old.status !== 'called') return null
  const visit = patch(id, { status: 'docked', dockedAt: Date.now() })!
  emit('arrive', visit)
  beep.play('ok')
  show(t.value.arrived(visit.plate), true)
  return visit
}

/** 作業完成離開 */
function release(id: string): DockVisit | null {
  if (props.disabled) return null
  const old = list.value.find((v) => v.id === id)
  if (!old || old.status !== 'docked') return null
  const visit = patch(id, { status: 'done', doneAt: Date.now() })!
  emit('release', visit)
  beep.play('ok')
  show(t.value.released(visit.plate, mins(visit.dockedAt)), true)
  return visit
}

/** 叫號後車沒來：退回隊伍（保留原本報到時間） */
function requeue(id: string): DockVisit | null {
  if (props.disabled) return null
  const old = list.value.find((v) => v.id === id)
  if (!old || old.status !== 'called') return null
  const rest = { ...old }
  delete rest.dock
  delete rest.calledAt
  const visit: DockVisit = { ...rest, status: 'waiting' }
  commit(list.value.map((v) => (v === old ? visit : v)))
  emit('cancel', old)
  show(t.value.requeued(visit.plate), true)
  return visit
}

/** 取消排隊中的車 */
function cancelVisit(id: string): DockVisit | null {
  if (props.disabled) return null
  const old = list.value.find((v) => v.id === id)
  if (!old || old.status !== 'waiting') return null
  const visit = patch(id, { status: 'cancelled', doneAt: Date.now() })!
  emit('cancel', visit)
  show(t.value.cancelled(visit.plate), true)
  return visit
}

/** 掃描車牌：沒報到就報到；已叫號就到位；作業中就離開 */
function scan(raw: string): DockVisit | null {
  const plate = raw.trim()
  if (!plate || props.disabled) return null
  const active = findActiveVisit(list.value, plate)
  if (active?.status === 'called') return arrive(active.id)
  if (active?.status === 'docked') return release(active.id)
  return checkIn(plate)
}

const plateInput = ref('')
const refInput = ref('')
function submitCheckIn(): void {
  if (checkIn(plateInput.value, kind.value, refInput.value)) {
    plateInput.value = ''
    refInput.value = ''
  }
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
  if (tick) clearInterval(tick)
})

defineExpose({ scan, checkIn, callNext, arrive, release, requeue, cancel: cancelVisit, stats })
</script>
