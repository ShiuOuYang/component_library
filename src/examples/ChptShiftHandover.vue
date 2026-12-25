<template>
  <div class="shift-handover flex flex-col gap-3 text-sm sr-only-parent">
    <!-- 班次 -->
    <div class="flex flex-wrap items-center gap-2">
      <h3 v-if="props.title" class="mr-2 text-base font-semibold text-content-primary">
        {{ props.title }}
      </h3>
      <div class="flex items-center gap-1">
        <button
          type="button"
          :class="ICON_BTN"
          :aria-label="t.prev"
          v-disabled="!view || view.index === 0"
          data-prev
          @click="go(-1)"
        >
          <span class="material-symbols-outlined" aria-hidden="true">chevron_left</span>
        </button>
        <span
          class="min-w-28 text-center font-semibold text-content-primary"
          aria-live="polite"
          data-shift-label
        >
          {{ view?.shift.label
          }}<span v-if="isCurrent" class="ml-1 text-xs font-normal text-accent">{{
            t.current
          }}</span>
        </span>
        <button
          type="button"
          :class="ICON_BTN"
          :aria-label="t.next"
          v-disabled="!view || isCurrent"
          data-next
          @click="go(1)"
        >
          <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>
      </div>
      <span v-if="view?.shift.outgoing" class="text-xs text-content-secondary">{{
        t.outgoing(view.shift.outgoing)
      }}</span>
      <span
        v-if="view"
        class="ml-auto"
        :class="[
          BADGE,
          view.shift.ackBy
            ? 'bg-success-subtle text-success-on-subtle'
            : 'bg-warning-subtle text-warning-on-subtle',
        ]"
        data-ack-status
      >
        <span class="material-symbols-outlined mr-1 text-sm" aria-hidden="true">{{
          view.shift.ackBy ? 'task_alt' : 'pending'
        }}</span>
        {{ view.shift.ackBy ? t.acked(view.shift.ackBy, timeText(view.shift.ackAt)) : t.pending }}
      </span>
    </div>

    <template v-if="view">
      <!-- 分類篩選 -->
      <div class="flex flex-wrap gap-1.5" role="group" :aria-label="t.filter">
        <button
          v-for="c in FILTERS"
          :key="c"
          type="button"
          :class="CHIP"
          :aria-pressed="filter === c"
          :data-filter="c"
          @click="filter = c"
        >
          {{ c === 'all' ? t.all : t.categories[c] }}
          <span class="tabular-nums opacity-80">{{ filterCount(c) }}</span>
        </button>
      </div>

      <p
        v-if="locked && !props.readonly"
        class="rounded-md bg-surface-secondary px-3 py-1.5 text-xs text-content-secondary"
        data-locked
      >
        {{ t.lockedHint }}
      </p>

      <!-- 事項 -->
      <section
        v-for="sec in sections"
        :key="sec.key"
        class="flex flex-col gap-1.5"
        :aria-labelledby="`${uid}-${sec.key}`"
        :data-section="sec.key"
      >
        <h4
          :id="`${uid}-${sec.key}`"
          class="flex items-center gap-2 text-sm font-semibold text-content-primary"
        >
          {{ t.sections[sec.key] }}
          <span class="text-xs font-normal tabular-nums text-content-tertiary">{{
            sec.items.length
          }}</span>
        </h4>
        <p v-if="!sec.items.length" class="text-xs text-content-tertiary">{{ t.sectionEmpty }}</p>
        <ul v-else class="flex flex-col gap-1.5">
          <li
            v-for="it in sec.items"
            :key="it.id"
            class="rounded-lg border bg-surface-primary px-3 py-2"
            :class="
              it.priority === 'high' && !isClosedBy(it)
                ? 'border-danger-solid'
                : 'border-stroke-light'
            "
            :data-item="it.id"
          >
            <div class="flex flex-wrap items-start gap-2">
              <span :class="[BADGE, CATEGORY_CLASS[it.category]]">
                <span class="material-symbols-outlined mr-0.5 text-sm" aria-hidden="true">{{
                  CATEGORY_ICON[it.category]
                }}</span
                >{{ t.categories[it.category] }}
              </span>
              <span
                v-if="it.priority === 'high'"
                :class="[BADGE, 'bg-danger-subtle text-danger-on-subtle']"
                data-high
                >{{ t.high }}</span
              >
              <span class="min-w-40 flex-1 font-medium text-content-primary">{{ it.title }}</span>
              <span class="ml-auto flex items-center gap-2">
                <span
                  v-if="sec.key === 'carried' && !isClosedBy(it)"
                  class="text-xs font-medium"
                  :style="{ color: role(age(it) >= 3 ? 'danger' : 'warning') }"
                  data-age
                  >{{ t.age(age(it)) }}</span
                >
                <template v-if="canEdit">
                  <ChptButton
                    v-if="!isClosedBy(it) && closingId !== it.id"
                    size="xs"
                    color="success"
                    is-outline
                    icon="check"
                    data-close
                    @click="startClose(it)"
                    >{{ t.close }}</ChptButton
                  >
                  <ChptButton
                    v-else-if="isClosedBy(it)"
                    size="xs"
                    color="secondary"
                    is-outline
                    icon="undo"
                    data-reopen
                    @click="reopen(it)"
                    >{{ t.reopen }}</ChptButton
                  >
                </template>
              </span>
            </div>
            <p v-if="it.detail" class="mt-1 whitespace-pre-line text-xs text-content-secondary">
              {{ it.detail }}
            </p>
            <p class="mt-1 flex flex-wrap gap-x-3 text-xs text-content-tertiary">
              <span v-if="it.createdBy"
                >{{ t.createdBy(it.createdBy)
                }}<template v-if="it.shiftId !== view.shift.id">
                  · {{ shiftLabel(it.shiftId) }}</template
                ></span
              >
              <span v-if="it.closedShiftId && it.closedBy">{{ t.closedBy(it.closedBy) }}</span>
            </p>
            <p
              v-if="it.resolution && it.closedShiftId"
              class="mt-1 rounded bg-success-subtle px-2 py-1 text-xs text-success-on-subtle"
              data-resolution
            >
              {{ it.resolution }}
            </p>
            <!-- 結案 -->
            <form
              v-if="closingId === it.id"
              class="mt-2 flex flex-wrap items-end gap-2"
              @submit.prevent="confirmClose(it)"
            >
              <label class="flex min-w-48 flex-1 flex-col gap-0.5 text-xs text-content-secondary">
                {{ t.resolution }}
                <input v-live v-model="resolution" :class="CONTROL" data-resolution-input />
              </label>
              <ChptButton type="submit" size="xs" color="success" icon="check" data-confirm-close>{{
                t.confirmClose
              }}</ChptButton>
              <ChptButton size="xs" color="secondary" is-outline @click="closingId = null">{{
                t.cancel
              }}</ChptButton>
            </form>
          </li>
        </ul>
      </section>

      <!-- 新增 -->
      <form
        v-if="canEdit"
        class="flex flex-col gap-2 rounded-lg border border-dashed border-stroke-default p-3"
        :aria-label="t.addTitle"
        data-add-form
        @submit.prevent="add()"
      >
        <h4 class="text-sm font-semibold text-content-primary">{{ t.addTitle }}</h4>
        <div class="flex flex-wrap gap-2">
          <label class="flex flex-col gap-0.5 text-xs text-content-secondary">
            {{ t.category }}
            <select v-model="draft.category" :class="CONTROL" data-new-category>
              <option v-for="c in HANDOVER_CATEGORIES" :key="c" :value="c">
                {{ t.categories[c] }}
              </option>
            </select>
          </label>
          <label class="flex min-w-48 flex-1 flex-col gap-0.5 text-xs text-content-secondary">
            {{ t.itemTitle }}
            <input v-live v-model="draft.title" required :class="CONTROL" data-new-title />
          </label>
        </div>
        <label class="flex flex-col gap-0.5 text-xs text-content-secondary">
          {{ t.itemDetail }}
          <textarea
            v-live
            v-model="draft.detail"
            rows="2"
            :class="[CONTROL, 'h-auto py-1']"
            data-new-detail
          ></textarea>
        </label>
        <div class="flex flex-wrap items-center gap-3">
          <label class="touch-target inline-flex items-center gap-1.5 text-xs text-content-primary">
            <input
              v-model="draft.high"
              type="checkbox"
              class="size-4 accent-[rgb(var(--t-danger-solid))]"
              data-new-high
            />
            {{ t.highPriority }}
          </label>
          <ChptButton
            type="submit"
            class="ml-auto"
            size="sm"
            color="primary"
            icon="add"
            :disabled="!draft.title.trim()"
            data-add
            >{{ t.add }}</ChptButton
          >
        </div>
      </form>

      <!-- 交班說明 -->
      <label class="flex flex-col gap-0.5 text-xs text-content-secondary">
        {{ t.note }}
        <textarea
          :key="view.shift.id"
          v-value.lazy="view.shift.note ?? ''"
          rows="3"
          :readonly="!canEdit"
          :placeholder="canEdit ? t.notePlaceholder : ''"
          :class="[CONTROL, 'h-auto py-1.5 text-sm']"
          data-note
          @change="patchShift({ note: ($event.target as HTMLTextAreaElement).value })"
        ></textarea>
      </label>

      <!-- 簽收 -->
      <section
        v-if="canAck"
        class="flex flex-col gap-2 rounded-lg border border-stroke-default bg-surface-secondary p-3"
        :aria-labelledby="`${uid}-ack`"
        data-ack
      >
        <div class="flex flex-wrap items-baseline gap-2">
          <h4 :id="`${uid}-ack`" class="text-sm font-semibold text-content-primary">
            {{ t.ackTitle }}
          </h4>
          <span class="text-xs text-content-secondary" data-open-at-end>{{
            t.openAtEnd(view.openAtEnd)
          }}</span>
        </div>
        <p
          v-if="view.openHigh.length"
          role="note"
          class="rounded-md bg-danger-subtle px-2 py-1 text-xs text-danger-on-subtle"
          data-ack-warn
        >
          {{ t.ackWarn(view.openHigh.map((i) => i.title).join(t.listSep)) }}
        </p>
        <form class="flex flex-wrap items-end gap-2" @submit.prevent="acknowledge()">
          <label class="flex flex-col gap-0.5 text-xs text-content-secondary">
            {{ t.ackName }}
            <input
              v-live
              v-model="ackName"
              required
              autocomplete="name"
              :class="[CONTROL, 'w-40']"
              data-ack-name
            />
          </label>
          <ChptButton
            type="submit"
            size="sm"
            color="primary"
            icon="how_to_reg"
            :disabled="!ackName.trim()"
            data-ack-button
            >{{ t.ack }}</ChptButton
          >
        </form>
      </section>
    </template>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptShiftHandover 交接班紀錄 —— 交班人寫下交接事項與說明，接班人簽收。
 *
 * 事項分安全、品質、設備、物料、其他；未結案的事項會自動帶入之後的每一班，標出已經跨了幾班，直到結案。
 * 每一班看到：上一班帶入的未結事項、本班新增、本班結案。簽收後那一班就不能再修改；可以切換到之前的班次查歷史。
 */
import { computed, reactive, ref, useId } from 'vue'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { toTime } from '@/examples/utils/storage'
import {
  HANDOVER_CATEGORIES,
  handoverAge,
  handoverId,
  handoverView,
  type HandoverCategory,
  type HandoverItem,
  type HandoverShift,
} from '@/examples/utils/handover'
import { vDisabled } from '@/components/library/shared/disabled'
import { vLive, vValue } from '@/components/library/shared/typing'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'

export interface ChptShiftHandoverProps {
  /** 所有交接事項（v-model） */
  modelValue?: HandoverItem[]
  /** 班次，依時間排列；最後一班是目前這一班（v-model:shifts，簽收與交班說明會寫回） */
  shifts: HandoverShift[]
  /** 正在看的班次（v-model:shiftId）；不給時為目前這一班 */
  shiftId?: string | null
  /** 目前的使用者（登錄、結案時記錄） */
  user?: string
  /** 簽收時間；不給時用系統時間 */
  now?: number | string | Date
  readonly?: boolean
  title?: string
}

const props = withDefaults(defineProps<ChptShiftHandoverProps>(), {
  modelValue: () => [],
  shiftId: undefined,
  user: '',
  now: undefined,
  readonly: false,
  title: '',
})

const emit = defineEmits<{
  'update:modelValue': [items: HandoverItem[]]
  'update:shifts': [shifts: HandoverShift[]]
  'update:shiftId': [id: string]
  /** 新增事項 */
  add: [item: HandoverItem]
  /** 結案 */
  close: [item: HandoverItem]
  /** 接班人簽收 */
  acknowledge: [shift: HandoverShift]
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.handover)
useKeepFocus()
const uid = useId()
const role = (name: string) => `rgb(var(--t-${name}))`
const BADGE = 'inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-xs font-medium'
const CONTROL =
  'h-control-sm rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const ICON_BTN =
  'inline-flex size-8 items-center justify-center rounded-md text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-40 aria-disabled:opacity-40'
const CHIP =
  'touch-target inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus border-stroke-default text-content-secondary hover:bg-surface-tertiary aria-pressed:border-accent aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle'
const CATEGORY_CLASS: Record<HandoverCategory, string> = {
  safety: 'bg-danger-subtle text-danger-on-subtle',
  quality: 'bg-warning-subtle text-warning-on-subtle',
  equipment: 'bg-info-subtle text-info-on-subtle',
  material: 'bg-success-subtle text-success-on-subtle',
  other: 'bg-surface-tertiary text-content-secondary',
}
const CATEGORY_ICON: Record<HandoverCategory, string> = {
  safety: 'health_and_safety',
  quality: 'verified',
  equipment: 'build',
  material: 'inventory_2',
  other: 'more_horiz',
}
type Filter = HandoverCategory | 'all'
const FILTERS: Filter[] = ['all', ...HANDOVER_CATEGORIES]

const items = computed(() => props.modelValue ?? [])
const lastId = computed(() => props.shifts[props.shifts.length - 1]?.id ?? null)
const innerShift = ref<string | null>(null)
const viewId = computed(() => props.shiftId ?? innerShift.value ?? lastId.value)
const view = computed(() =>
  viewId.value ? handoverView(items.value, props.shifts, viewId.value) : null
)
const isCurrent = computed(() => !!view.value && viewId.value === lastId.value)
const locked = computed(() => props.readonly || !!view.value?.shift.ackBy)
const canEdit = computed(() => isCurrent.value && !locked.value)
const canAck = computed(() => canEdit.value)

function go(delta: number) {
  const i = (view.value?.index ?? 0) + delta
  const s = props.shifts[i]
  if (!s) return
  innerShift.value = s.id
  emit('update:shiftId', s.id)
  closingId.value = null
}
const shiftLabel = (id: string) => props.shifts.find((s) => s.id === id)?.label ?? id
const isClosedBy = (it: HandoverItem) => !!it.closedShiftId && it.closedShiftId === viewId.value
const age = (it: HandoverItem) => handoverAge(it, props.shifts, viewId.value!)
const pad = (n: number) => String(n).padStart(2, '0')
function timeText(v: HandoverShift['ackAt']): string {
  const ms = toTime(v ?? null)
  if (ms === null) return ''
  const d = new Date(ms)
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// ---- 篩選 ----
const filter = ref<Filter>('all')
const matches = (it: HandoverItem) => filter.value === 'all' || it.category === filter.value
const filterCount = (c: Filter) => {
  const v = view.value
  if (!v) return 0
  const list = [...new Set([...v.carried, ...v.added, ...v.closed])]
  return c === 'all' ? list.length : list.filter((it) => it.category === c).length
}
const sections = computed(() => {
  const v = view.value!
  return [
    // 本班結案的事項從「帶入」與「新增」移到「本班結案」
    { key: 'carried' as const, items: v.carried.filter((it) => !isClosedBy(it)).filter(matches) },
    { key: 'added' as const, items: v.added.filter((it) => !isClosedBy(it)).filter(matches) },
    { key: 'closed' as const, items: v.closed.filter(matches) },
  ]
})

// ---- 寫回 ----
const announcement = ref('')
function commit(next: HandoverItem[]) {
  emit('update:modelValue', next)
}
function patchItem(id: string, p: Partial<HandoverItem>) {
  const next = items.value.map((it) => (it.id === id ? { ...it, ...p } : it))
  commit(next)
  return next.find((it) => it.id === id)!
}
function patchShift(p: Partial<HandoverShift>) {
  if (!canEdit.value || !view.value) return
  emit(
    'update:shifts',
    props.shifts.map((s) => (s.id === view.value!.shift.id ? { ...s, ...p } : s))
  )
}

const draft = reactive<{
  category: HandoverCategory
  title: string
  detail: string
  high: boolean
}>({ category: 'equipment', title: '', detail: '', high: false })
function add(): HandoverItem | null {
  if (!canEdit.value || !draft.title.trim()) return null
  const item: HandoverItem = {
    id: handoverId(),
    category: draft.category,
    title: draft.title.trim(),
    shiftId: viewId.value!,
    priority: draft.high ? 'high' : 'normal',
  }
  if (draft.detail.trim()) item.detail = draft.detail.trim()
  if (props.user) item.createdBy = props.user
  commit([...items.value, item])
  emit('add', item)
  announcement.value = t.value.announce.added(item.title)
  draft.title = ''
  draft.detail = ''
  draft.high = false
  return item
}

const closingId = ref<string | null>(null)
const resolution = ref('')
function startClose(it: HandoverItem) {
  closingId.value = it.id
  resolution.value = ''
}
function confirmClose(it: HandoverItem) {
  if (!canEdit.value) return
  const p: Partial<HandoverItem> = { closedShiftId: viewId.value }
  if (props.user) p.closedBy = props.user
  if (resolution.value.trim()) p.resolution = resolution.value.trim()
  const closed = patchItem(it.id, p)
  emit('close', closed)
  announcement.value = t.value.announce.closed(it.title)
  closingId.value = null
}
function reopen(it: HandoverItem) {
  if (!canEdit.value) return
  patchItem(it.id, { closedShiftId: null, closedBy: undefined, resolution: undefined })
  announcement.value = t.value.announce.reopened(it.title)
}

const ackName = ref('')
function acknowledge() {
  if (!canAck.value || !ackName.value.trim() || !view.value) return
  const at = props.now !== undefined ? (toTime(props.now) ?? Date.now()) : Date.now()
  const shift = { ...view.value.shift, ackBy: ackName.value.trim(), ackAt: at }
  emit(
    'update:shifts',
    props.shifts.map((s) => (s.id === shift.id ? shift : s))
  )
  emit('acknowledge', shift)
  announcement.value = t.value.announce.acked(shift.ackBy)
  ackName.value = ''
}

defineExpose({
  /** 新增事項（用目前表單的內容） */
  add,
  /** 目前這一班的檢視（帶入 / 新增 / 結案） */
  view: () => view.value,
})
</script>
