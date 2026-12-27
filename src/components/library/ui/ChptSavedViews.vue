<template>
  <div ref="root" class="inline-flex flex-wrap items-center gap-2" v-bind="$attrs" data-saved-views>
    <ChptPopover
      :open="isOpen"
      :placement="props.placement"
      :width="props.width"
      :aria-label="t.title"
      :padded="false"
      @update:open="setOpen"
    >
      <template #default="{ attrs }">
        <button
          v-bind="attrs"
          type="button"
          class="inline-flex h-9 max-w-full items-center gap-2 rounded-md border border-stroke-default bg-surface-primary px-3 text-sm text-content-primary shadow-sm transition-colors hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus sr-only-parent"
          v-disabled="props.disabled"
          data-saved-views-trigger
        >
          <ChptIcon :size="18" color="current" class="shrink-0 text-content-secondary" aria-hidden="true">bookmarks</ChptIcon>
          <span class="sr-only">{{ t.title }}：</span>
          <span class="min-w-0 truncate font-medium">{{ active ? active.name : t.none }}</span>
          <span v-if="modified" class="shrink-0 text-xs text-warning-on-subtle" data-saved-views-modified>
            <span aria-hidden="true">● </span>{{ t.modified }}
          </span>
          <ChptIcon :size="18" color="current" class="shrink-0 text-content-tertiary" aria-hidden="true">expand_more</ChptIcon>
        </button>
      </template>

      <template #content>
        <div ref="panel" class="flex flex-col" data-fill data-saved-views-panel>
          <p class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.title }}</p>

          <ul v-if="list.length" class="max-h-72 overflow-y-auto py-1" data-saved-views-list>
            <li v-for="view in list" :key="view.id" class="relative" :data-saved-view="view.id">
              <!-- 重新命名：這一列換成輸入框 -->
              <form v-if="editing === view.id" class="flex flex-col gap-1 px-3 py-2" @submit.prevent="commitRename(view)">
                <div class="flex items-center gap-2">
                  <input
                    ref="renameInput"
                    v-live
                    v-model="draft"
                    type="text"
                    :aria-label="t.rename(view.name)"
                    :aria-invalid="draftError ? 'true' : undefined"
                    :aria-describedby="draftError ? errorId : undefined"
                    maxlength="60"
                    class="h-8 min-w-0 flex-1 rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary focus:border-stroke-focus focus:outline-none focus:ring-1 focus:ring-stroke-focus"
                    data-saved-views-rename-input
                  />
                  <ChptButton size="xs" type="submit">{{ t.ok }}</ChptButton>
                  <ChptButton size="xs" is-outline @click="cancelEdit()">{{ t.cancel }}</ChptButton>
                </div>
                <p v-if="draftError" :id="errorId" class="text-xs text-danger">{{ draftError }}</p>
              </form>

              <div v-else class="group flex items-center gap-1 pr-1 hover:bg-surface-secondary">
                <!-- 整列可點（套用）；右側動作鈕墊高在上面，各自是按鈕 -->
                <button
                  type="button"
                  class="flex min-w-0 flex-1 items-center gap-2 py-2 pl-3 text-left text-sm after:absolute after:inset-0 after:content-[''] focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-stroke-focus"
                  :aria-current="view.id === activeId ? 'true' : undefined"
                  data-saved-views-apply
                  @click="select(view)"
                >
                  <ChptIcon :size="16" color="current" class="shrink-0" :class="view.id === activeId ? 'text-accent' : 'invisible'" aria-hidden="true">check</ChptIcon>
                  <span class="min-w-0 truncate" :class="view.id === activeId ? 'font-medium text-content-primary' : 'text-content-primary'">{{ view.name }}</span>
                  <span v-if="view.isDefault" class="shrink-0 rounded bg-accent-subtle px-1.5 text-xs text-accent-on-subtle">{{ t.default }}</span>
                  <span v-if="view.builtin" class="shrink-0 rounded bg-surface-tertiary px-1.5 text-xs text-content-secondary">{{ t.builtin }}</span>
                </button>
                <button
                  type="button"
                  :class="ACTION"
                  :aria-label="view.isDefault ? t.unsetDefault(view.name) : t.setDefault(view.name)"
                  :aria-pressed="!!view.isDefault"
                  :title="view.isDefault ? t.unsetDefault(view.name) : t.setDefault(view.name)"
                  data-saved-views-default
                  @click="toggleDefault(view)"
                >
                  <ChptIcon :size="16" color="current" :fill="view.isDefault ? 1 : 0" :class="view.isDefault ? 'text-warning-on-subtle' : ''" aria-hidden="true">star</ChptIcon>
                </button>
                <template v-if="!view.builtin">
                  <button type="button" :class="ACTION" :aria-label="t.rename(view.name)" :title="t.rename(view.name)" data-saved-views-rename @click="startRename(view)">
                    <ChptIcon :size="16" color="current" aria-hidden="true">edit</ChptIcon>
                  </button>
                  <button type="button" :class="ACTION" :aria-label="t.remove(view.name)" :title="t.remove(view.name)" data-saved-views-remove @click="remove(view)">
                    <ChptIcon :size="16" color="current" aria-hidden="true">delete</ChptIcon>
                  </button>
                </template>
              </div>
            </li>
          </ul>
          <p v-else class="px-3 py-4 text-center text-sm text-content-secondary" data-saved-views-empty>{{ t.empty }}</p>

          <div class="border-t border-stroke-light px-3 py-2">
            <form v-if="editing === NEW" class="flex flex-col gap-1" @submit.prevent="commitCreate">
              <div class="flex items-center gap-2">
                <input
                  ref="createInput"
                  v-live
                  v-model="draft"
                  type="text"
                  :aria-label="t.namePlaceholder"
                  :placeholder="t.namePlaceholder"
                  :aria-invalid="draftError ? 'true' : undefined"
                  :aria-describedby="draftError ? errorId : undefined"
                  maxlength="60"
                  class="h-8 min-w-0 flex-1 rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary placeholder:text-content-tertiary focus:border-stroke-focus focus:outline-none focus:ring-1 focus:ring-stroke-focus"
                  data-saved-views-create-input
                />
                <ChptButton size="xs" type="submit">{{ t.ok }}</ChptButton>
                <ChptButton size="xs" is-outline @click="cancelEdit()">{{ t.cancel }}</ChptButton>
              </div>
              <p v-if="draftError" :id="errorId" class="text-xs text-danger">{{ draftError }}</p>
            </form>
            <button
              v-else
              ref="createButton"
              type="button"
              class="inline-flex items-center gap-1 rounded px-1 py-0.5 text-sm text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
              data-saved-views-save-as
              @click="startCreate"
            >
              <ChptIcon :size="16" color="current" aria-hidden="true">add</ChptIcon>{{ t.saveAs }}
            </button>
          </div>
        </div>
      </template>
    </ChptPopover>

    <template v-if="modified && active">
      <ChptButton v-if="!active.builtin" size="sm" data-saved-views-save @click="saveActive">{{ t.save }}</ChptButton>
      <ChptButton size="sm" is-outline data-saved-views-revert @click="revert">{{ t.revert }}</ChptButton>
    </template>
  </div>
  <span class="sr-only fixed" aria-live="polite" data-saved-views-live>{{ announcement }}</span>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId, useTemplateRef } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptButton from './ChptButton.vue'
import ChptPopover from './ChptPopover.vue'
import { vDisabled } from '../shared/disabled'
import { vLive } from '../shared/typing'
import { isSame, snapshot } from '../shared/useUnsavedChanges'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptSavedViews（CHPT 主題） - 已存檢視
 *
 * 把目前的篩選 / 排序 / 欄位設定存成有名字的「檢視」，下次一鍵套用：
 * - 選檢視 → 送 `apply(state, view)`，由父層把 state 套回篩選列與表格
 * - 目前的 state 與檢視存的不同時顯示「已修改」，可「儲存」覆寫或「還原」
 * - 另存新檢視、重新命名、刪除、設為預設（預設檢視在載入時自動套用）
 * - `builtin` 的檢視（例如「全部」「我的工單」）不能改名、刪除、覆寫，只能另存
 * - 本身是受控元件（v-model:views）；要存在瀏覽器裡用 `useSavedViews(key)`，要存到後端就自己接 update:views
 *
 * ```vue
 * <ChptSavedViews v-model="viewId" v-model:views="views" :state="filters" @apply="(s) => Object.assign(filters, s)" />
 * ```
 */

export interface SavedView<S = unknown> {
  id: string
  name: string
  /** 這個檢視存的狀態（篩選、排序、欄位…） */
  state: S
  /** 載入時自動套用 */
  isDefault?: boolean
  /** 內建檢視：不能改名、刪除、覆寫 */
  builtin?: boolean
}

defineOptions({ inheritAttrs: false })

interface ChptSavedViewsProps {
  /** 目前套用的檢視 id（v-model） */
  modelValue?: string | null
  /** 檢視清單（v-model:views） */
  views?: SavedView[]
  /** 目前的狀態（用來判斷「已修改」與另存） */
  state?: unknown
  /** 載入時套用檢視：有目前檢視（例如從儲存還原）就套用它，否則套用預設檢視。篩選另外存在網址時設 false */
  applyOnMount?: boolean
  placement?: 'bottom-start' | 'bottom' | 'bottom-end' | 'top-start' | 'top' | 'top-end'
  width?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptSavedViewsProps>(), {
  modelValue: null,
  views: () => [],
  state: undefined,
  applyOnMount: true,
  placement: 'bottom-start',
  width: 'min(20rem, calc(100vw - 1rem))',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', id: string | null): void
  (e: 'update:views', views: SavedView[]): void
  /** 要把這個狀態套用回畫面（選檢視、還原、載入預設檢視） */
  (e: 'apply', state: unknown, view: SavedView): void
  /** 新增 / 覆寫 / 刪除後送出（要存到後端時接這些） */
  (e: 'create', view: SavedView): void
  (e: 'update', view: SavedView): void
  (e: 'remove', view: SavedView): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const list = useOwnValue<SavedView[]>(() => props.views, (v) => emit('update:views', v), 'views')

const i18n = useLocale()
const t = computed(() => i18n.value.savedViews)
useKeepFocus()
const errorId = `${useId()}-error`
const NEW = '\u0000new'

const ACTION =
  'relative z-10 inline-flex size-7 shrink-0 items-center justify-center rounded text-content-secondary hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'

// ---- 狀態 ----
/** 目前的檢視；沒綁 v-model 時自己記著 */
const activeId = useOwnValue<string | null>(() => props.modelValue, (v) => emit('update:modelValue', v))
const active = computed(() => list.value.find((v) => v.id === activeId.value) ?? null)
const modified = computed(() => !!active.value && props.state !== undefined && !isSame(props.state, active.value.state))

const isOpen = ref(false)
const editing = ref<string | null>(null)
const draft = ref('')
const draftError = ref('')
const announcement = ref('')

function say(text: string): void {
  // 同一句話連續兩次也要報讀：先清空再設
  announcement.value = ''
  void nextTick(() => {
    announcement.value = text
  })
}

function setOpen(v: boolean): void {
  isOpen.value = v
  if (!v) cancelEdit(false)
}

function setActive(id: string | null): void {
  activeId.value = id
}

function setViews(next: SavedView[]): void {
  list.value = next
}

let seq = 0
function newId(): string {
  return `view-${Date.now().toString(36)}-${(seq++).toString(36)}`
}

// ---- 套用 ----
function select(view: SavedView): void {
  setActive(view.id)
  emit('apply', snapshot(view.state), view)
  isOpen.value = false
  say(t.value.applied(view.name))
  // 點的那一列會隨面板一起移除，焦點要明確回到觸發鈕
  void nextTick(() => root.value?.querySelector<HTMLElement>('[data-saved-views-trigger]')?.focus())
}

function revert(): void {
  if (!active.value) return
  emit('apply', snapshot(active.value.state), active.value)
  say(t.value.reverted(active.value.name))
}

function saveActive(): void {
  const view = active.value
  if (!view || view.builtin) return
  const updated = { ...view, state: snapshot(props.state) }
  setViews(list.value.map((v) => (v.id === view.id ? updated : v)))
  emit('update', updated)
  say(t.value.saved(view.name))
}

// ---- 新增 / 重新命名 ----
const panel = useTemplateRef<HTMLElement>('panel')
const root = useTemplateRef<HTMLElement>('root')
function focusIn(selector: string): void {
  void nextTick(() => panel.value?.querySelector<HTMLElement>(selector)?.focus())
}

function validate(name: string, exceptId?: string): string {
  if (!name) return t.value.required
  if (list.value.some((v) => v.id !== exceptId && v.name.trim().toLowerCase() === name.toLowerCase())) return t.value.duplicate
  return ''
}

function startCreate(): void {
  editing.value = NEW
  draft.value = ''
  draftError.value = ''
  focusIn('[data-saved-views-create-input]')
}

function startRename(view: SavedView): void {
  editing.value = view.id
  draft.value = view.name
  draftError.value = ''
  focusIn('[data-saved-views-rename-input]')
}

function cancelEdit(refocus = true): void {
  const was = editing.value
  editing.value = null
  draftError.value = ''
  if (!refocus || !was) return
  focusIn(was === NEW ? '[data-saved-views-save-as]' : `[data-saved-view="${CSS.escape(was)}"] [data-saved-views-rename]`)
}

function commitCreate(): void {
  const name = draft.value.trim()
  draftError.value = validate(name)
  if (draftError.value) return
  const view: SavedView = { id: newId(), name, state: snapshot(props.state) }
  setViews([...list.value, view])
  setActive(view.id)
  emit('create', view)
  editing.value = null
  say(t.value.created(name))
  focusIn(`[data-saved-view="${CSS.escape(view.id)}"] [data-saved-views-apply]`)
}

function commitRename(view: SavedView): void {
  const name = draft.value.trim()
  draftError.value = validate(name, view.id)
  if (draftError.value) return
  editing.value = null
  if (name !== view.name) {
    const updated = { ...view, name }
    setViews(list.value.map((v) => (v.id === view.id ? updated : v)))
    emit('update', updated)
    say(t.value.renamed(name))
  }
  focusIn(`[data-saved-view="${CSS.escape(view.id)}"] [data-saved-views-apply]`)
}

// ---- 刪除 / 預設 ----
function remove(view: SavedView): void {
  if (view.builtin) return
  const index = list.value.findIndex((v) => v.id === view.id)
  const next = list.value.filter((v) => v.id !== view.id)
  setViews(next)
  emit('remove', view)
  if (activeId.value === view.id) setActive(null)
  say(t.value.removed(view.name))
  // 焦點移到下一列（沒有就上一列，再沒有就「另存新檢視」）
  const target = next[index] ?? next[index - 1]
  focusIn(target ? `[data-saved-view="${CSS.escape(target.id)}"] [data-saved-views-apply]` : '[data-saved-views-save-as]')
}

function toggleDefault(view: SavedView): void {
  const makeDefault = !view.isDefault
  setViews(list.value.map((v) => ({ ...v, isDefault: makeDefault ? v.id === view.id : false })))
  say(makeDefault ? t.value.defaultSet(view.name) : t.value.defaultUnset(view.name))
}

// ---- 載入時套用目前檢視或預設檢視 ----
onMounted(() => {
  if (!props.applyOnMount) return
  const view = active.value ?? list.value.find((v) => v.isDefault)
  if (!view) return
  if (view.id !== activeId.value) setActive(view.id)
  if (!isSame(view.state, props.state)) emit('apply', snapshot(view.state), view)
})

defineExpose({ modified, active, open: () => setOpen(true) })
</script>
