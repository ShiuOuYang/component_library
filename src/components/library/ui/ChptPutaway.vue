<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="mode === 'pick' ? t.regionPick : t.regionPutaway" :data-step="step" data-chpt-putaway>
    <!-- 進度 -->
    <div class="flex flex-wrap items-baseline justify-between gap-2 text-sm text-content-secondary">
      <span data-putaway-progress>{{ t.progress(doneCount, list.length) }}</span>
      <span v-if="doneCount === list.length && list.length" class="font-medium text-success">{{ t.allDone }}</span>
    </div>
    <div class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
      <div class="h-full rounded-full bg-success-solid transition-[width] duration-300" :style="{ width: `${list.length ? (doneCount / list.length) * 100 : 0}%` }" />
    </div>

    <!-- 目前步驟 -->
    <div class="flex flex-col gap-2 rounded-lg border-2 p-4" :class="stepClass" role="status" data-putaway-step>
      <template v-if="step === 'location' && active">
        <div class="text-sm opacity-80">{{ redirecting ? t.scanAnyLocation : t.scanLocation }}</div>
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <ChptIcon :size="28" color="current" class="self-center">{{ redirecting ? 'move_down' : 'shelves' }}</ChptIcon>
          <span class="break-all font-mono text-3xl font-bold" :class="redirecting ? 'line-through opacity-50' : ''" data-putaway-target>{{ active.location }}</span>
        </div>
        <div class="text-sm" data-putaway-active>{{ taskText(active) }}</div>
      </template>
      <template v-else-if="step === 'item' && activeLocation">
        <div class="text-sm opacity-80">{{ t.scanItemAt(activeLocation) }}</div>
        <ul class="flex flex-col gap-1" data-putaway-here>
          <li v-for="task in here" :key="task.id" class="flex flex-wrap items-baseline gap-x-2">
            <ChptIcon :size="20" color="current" class="self-center">inventory_2</ChptIcon>
            <span class="break-all font-mono text-xl font-bold">{{ task.item }}</span>
            <span class="text-sm">{{ taskMeta(task) }}</span>
          </li>
        </ul>
      </template>
      <template v-else>
        <div class="flex items-center gap-2 text-lg font-medium">
          <ChptIcon :size="28" color="current">qr_code_scanner</ChptIcon>
          {{ mode === 'pick' ? t.scanLocationFirst : t.scanItemFirst }}
        </div>
      </template>
      <div v-if="(active || activeLocation) && !disabled" class="flex flex-wrap gap-2">
        <ChptButton
          v-if="allowRedirect && step === 'location' && !redirecting"
          size="sm"
          is-outline
          color="warning"
          icon="move_down"
          data-putaway-redirect
          @click="startRedirect"
        >{{ t.redirect }}</ChptButton>
        <ChptButton size="sm" is-outline color="secondary" icon="close" data-putaway-cancel @click="cancel">{{ t.cancel }}</ChptButton>
      </div>
    </div>

    <p v-if="flash" class="rounded-md px-3 py-2 text-sm font-medium" :class="flash.tone === 'error' ? 'bg-danger-subtle text-danger-on-subtle' : 'bg-success-subtle text-success-on-subtle'" data-putaway-message>
      {{ flash.text }}
    </p>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-putaway-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <!-- 清單 -->
    <ol v-if="showList && list.length" class="flex flex-col divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm" :aria-label="t.listLabel" data-putaway-list>
      <li
        v-for="task in ordered"
        :key="task.id"
        class="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-2 px-3 py-1.5"
        :class="[task.done ? 'text-content-tertiary' : 'text-content-primary', isCurrent(task) ? 'bg-accent-subtle' : '']"
        :data-putaway-task="task.id"
        :data-done="task.done || undefined"
      >
        <ChptIcon :size="18" :color="task.done ? 'success' : 'content-tertiary'">{{ task.done ? 'check_circle' : 'radio_button_unchecked' }}</ChptIcon>
        <span class="min-w-0">
          <span class="break-all font-mono font-medium" :class="task.done ? 'line-through' : ''">{{ task.item }}</span>
          <span v-if="taskMeta(task)" class="ml-2 text-xs text-content-secondary">{{ taskMeta(task) }}</span>
        </span>
        <span class="text-right font-mono text-xs">
          <template v-if="task.done && task.actualLocation && !sameCode(task.actualLocation, task.location)">
            <span class="line-through">{{ task.location }}</span> → <span class="font-medium text-warning">{{ task.actualLocation }}</span>
          </template>
          <template v-else>{{ task.location }}</template>
          <button v-if="task.done && !disabled" type="button" class="ml-2 align-middle text-content-tertiary hover:text-content-primary touch-target-sm" :aria-label="t.undo(task.item)" data-putaway-undo @click="undo(task.id)">
            <ChptIcon :size="16" color="current">undo</ChptIcon>
          </button>
        </span>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptPutaway - 上架 / 揀貨確認
 *
 * 倉庫、線邊料架：上架時先掃物品、顯示該放的儲位、再掃儲位確認；揀貨時先掃儲位、再掃要拿的物品。
 * 兩次掃描對上才算完成，放錯、拿錯當場擋下並大字提示該去哪裡。儲位滿了可以改放別處（留下實際儲位）。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { completeTask, findTaskByItem, normalizeCode, openTasksAt, reopenTask, sameCode, sortByLocation, type PutawayTask } from '../shared/putaway'
import { useKeepFocus } from '../shared/useKeepFocus'

export type PutawayRejectReason = 'unknown' | 'done' | 'wrong-location' | 'wrong-item' | 'empty-location'

const props = withDefaults(
  defineProps<{
    /** 任務清單 */
    modelValue: PutawayTask[]
    /** putaway：先掃物品再掃儲位；pick：先掃儲位再掃物品 */
    mode?: 'putaway' | 'pick'
    /** 儲位滿了可以改放別處（上架時） */
    allowRedirect?: boolean
    /** 顯示任務清單 */
    showList?: boolean
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    mode: 'putaway',
    allowRedirect: false,
    showList: true,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', tasks: PutawayTask[]): void
  /** 選到一個任務（上架掃到物品）或一個儲位（揀貨掃到儲位） */
  (e: 'select', tasks: PutawayTask[]): void
  /** 完成一個任務；redirected 表示改放別處 */
  (e: 'confirm', task: PutawayTask, location: string, redirected: boolean): void
  /** 拒絕；expected 為該去的儲位或該拿的物品 */
  (e: 'reject', code: string, reason: PutawayRejectReason, expected: string | null): void
  /** 取消完成 */
  (e: 'undo', task: PutawayTask): void
  /** 全部完成 */
  (e: 'complete', tasks: PutawayTask[]): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.putaway)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

// 掃描很快時同一個 tick 內會連續處理，所以自己保留最新的清單
const list = shallowRef<PutawayTask[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: PutawayTask[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const activeId = ref<string | null>(null)
const activeLocation = ref<string | null>(null)
const redirecting = ref(false)
const active = computed(() => (activeId.value ? list.value.find((x) => x.id === activeId.value) ?? null : null))
const here = computed(() => (activeLocation.value ? openTasksAt(list.value, activeLocation.value) : []))
const step = computed<'idle' | 'location' | 'item'>(() => (active.value ? 'location' : activeLocation.value ? 'item' : 'idle'))
const doneCount = computed(() => list.value.filter((x) => x.done).length)
const ordered = computed(() => {
  const sorted = props.mode === 'pick' ? sortByLocation(list.value) : list.value
  return [...sorted.filter((x) => !x.done), ...sorted.filter((x) => x.done)]
})
const isCurrent = (task: PutawayTask): boolean => task.id === activeId.value || (!!activeLocation.value && !task.done && sameCode(task.location, activeLocation.value))

const stepClass = computed(() =>
  step.value === 'idle'
    ? 'border-stroke-light bg-surface-secondary text-content-secondary'
    : redirecting.value
      ? 'border-warning-subtle-border bg-warning-subtle text-warning-on-subtle'
      : 'border-stroke-focus bg-accent-subtle text-accent-on-subtle',
)

function taskMeta(task: PutawayTask): string {
  const parts: string[] = []
  if (task.name) parts.push(task.name)
  if (task.qty !== undefined) parts.push(`${task.qty}${task.unit ? ` ${task.unit}` : ''}`)
  return parts.join(' · ')
}
function taskText(task: PutawayTask): string {
  const meta = taskMeta(task)
  return meta ? `${task.item} · ${meta}` : task.item
}

// ---- 訊息
const flash = ref<{ tone: 'ok' | 'error'; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(tone: 'ok' | 'error', text: string): void {
  flash.value = { tone, text }
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), tone === 'error' ? 6000 : 3000)
}
onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

function reject(code: string, reason: PutawayRejectReason, expected: string | null, text: string): false {
  beep.play('ng')
  show('error', text)
  speak(text, { politeness: 'assertive' })
  emit('reject', code, reason, expected)
  return false
}

function finish(task: PutawayTask, location: string, redirected: boolean): true {
  const next = completeTask(list.value, task.id, location)
  commit(next)
  const done = next.find((x) => x.id === task.id) as PutawayTask
  activeId.value = null
  redirecting.value = false
  if (props.mode === 'pick' && activeLocation.value && !openTasksAt(next, activeLocation.value).length) activeLocation.value = null
  const text = redirected ? t.value.redirected(task.item, location) : t.value.confirmed(task.item, location)
  show('ok', text)
  speak(text)
  emit('confirm', done, location, redirected)
  if (next.every((x) => x.done)) {
    beep.play('done')
    speak(t.value.allDone)
    emit('complete', next)
  } else {
    beep.play('ok')
  }
  return true
}

/** 處理一個掃描（物品或儲位）；完成一個任務時回傳 true */
function scan(raw: string): boolean {
  if (props.disabled) return false
  const code = normalizeCode(raw)
  if (!code) return false
  return props.mode === 'pick' ? scanPick(code) : scanPutaway(code)
}

function scanPutaway(code: string): boolean {
  const cur = active.value
  if (cur) {
    if (redirecting.value) {
      // 改放別處：掃到另一個物品時當成換物品
      const other = findTaskByItem(list.value, code)
      if (!other) return finish(cur, code, !sameCode(code, cur.location))
    } else if (sameCode(code, cur.location)) {
      return finish(cur, code, false)
    } else {
      const other = findTaskByItem(list.value, code)
      if (!other) return reject(code, 'wrong-location', cur.location, t.value.wrongLocation(code, cur.location))
    }
  }
  const task = findTaskByItem(list.value, code)
  if (!task) return reject(code, 'unknown', null, t.value.unknownItem(code))
  if (task.done) return reject(code, 'done', task.actualLocation ?? task.location, t.value.alreadyDone(task.item, task.actualLocation ?? task.location))
  activeId.value = task.id
  redirecting.value = false
  beep.play('tap')
  speak(t.value.goTo(task.location))
  emit('select', [task])
  return false
}

function scanPick(code: string): boolean {
  const loc = activeLocation.value
  if (loc) {
    const task = here.value.find((x) => sameCode(x.item, code))
    if (task) return finish(task, loc, false)
    const elsewhere = findTaskByItem(list.value, code)
    if (elsewhere && !elsewhere.done) return reject(code, 'wrong-item', elsewhere.location, t.value.itemElsewhere(code, elsewhere.location))
    // 掃到另一個有任務的儲位：換儲位
    if (!openTasksAt(list.value, code).length) return reject(code, 'wrong-item', here.value[0]?.item ?? null, t.value.wrongItem(code, loc))
  }
  const tasks = openTasksAt(list.value, code)
  if (!tasks.length) {
    const item = findTaskByItem(list.value, code)
    if (item && !item.done) return reject(code, 'empty-location', item.location, t.value.scanLocationOf(item.item, item.location))
    return reject(code, 'empty-location', null, t.value.nothingHere(code))
  }
  activeLocation.value = code
  activeId.value = null
  beep.play('tap')
  speak(t.value.pickHere(tasks.length))
  emit('select', tasks)
  return false
}

function startRedirect(): void {
  redirecting.value = true
  speak(t.value.scanAnyLocation)
}
function cancel(): void {
  activeId.value = null
  activeLocation.value = null
  redirecting.value = false
}
function undo(id: string): void {
  const task = list.value.find((x) => x.id === id)
  if (!task || !task.done || props.disabled) return
  commit(reopenTask(list.value, id))
  show('ok', t.value.undone(task.item))
  speak(t.value.undone(task.item))
  emit('undo', task)
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

defineExpose({ scan, cancel, undo, active, activeLocation })
</script>
