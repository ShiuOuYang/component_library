<template>
  <ChptModal
    :model-value="open"
    :title="props.title ?? t.title"
    size="md"
    :draggable="false"
    :resizable="false"
    :minimizable="false"
    :maximizable="false"
    @update:model-value="setOpen"
  >
    <div class="space-y-4" data-shortcut-help>
      <div class="sr-only-parent" v-if="showSearch">
        <label :for="searchId" class="sr-only">{{ t.search }}</label>
        <input
          :id="searchId"
          ref="searchEl"
          v-live
          v-model="query"
          type="search"
          v-bind="AS_TYPED"
          :placeholder="t.search"
          class="h-control-md w-full rounded-md border border-stroke-default bg-surface-primary px-3 text-sm text-content-primary placeholder:text-content-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-shortcut-help-search
        />
      </div>

      <p v-if="!groups.length" class="py-6 text-center text-sm text-content-secondary" data-shortcut-help-empty>
        {{ query.trim() ? t.noMatch : t.empty }}
      </p>

      <section v-for="g in groups" :key="g.name" :aria-labelledby="`${searchId}-g-${g.index}`" data-shortcut-group>
        <h3 :id="`${searchId}-g-${g.index}`" class="mb-1 text-xs font-semibold uppercase tracking-wide text-content-tertiary">{{ g.name }}</h3>
        <dl class="divide-y divide-stroke-light">
          <div v-for="e in g.entries" :key="e.key" class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2" data-shortcut-entry>
            <dt class="min-w-0 text-sm text-content-primary">{{ e.description }}</dt>
            <dd class="flex flex-wrap items-center justify-end gap-1">
              <template v-for="(k, i) in e.hotkeys" :key="k">
                <span v-if="i > 0" class="text-xs text-content-tertiary">{{ t.or }}</span>
                <ChptKbd :hotkey="k" />
              </template>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  </ChptModal>
</template>

<script setup lang="ts">
/**
 * ChptShortcutHelp — 快捷鍵說明
 *
 * 按「?」開出目前畫面所有快捷鍵的清單：
 * ```vue
 * <ChptShortcutHelp />                       <!-- 放在 App 最外層一次就好 -->
 * useHotkey('mod+s', save, { description: '儲存', group: '編輯' })   // 有 description 的會自動列出
 * ```
 * - 清單來自 useHotkeyList()：有 description 的 useHotkey 都會列出，依 group 分組；元件卸載時自動消失
 * - 停用中的快捷鍵（enabled 為 false）預設不列出
 * - extra：補上不是用 useHotkey 註冊的按鍵（例如表格裡的方向鍵、瀏覽器的 Ctrl+F）
 * - 超過 searchThreshold 筆時顯示搜尋框（可搜說明文字與分組）
 * - hotkey 預設 '?'（輸入框裡不會觸發）；空字串關閉，改用 v-model 自己開
 */
import { computed, nextTick, ref, useId, watch } from 'vue'
import { AS_TYPED, vLive } from '../shared/typing'
import ChptModal from './ChptModal.vue'
import ChptKbd from './ChptKbd.vue'
import { useLocale } from '../shared/config'
import { useHotkey, useHotkeyList } from '../shared/useHotkey'
import { useKeepFocus } from '../shared/useKeepFocus'

defineOptions({ name: 'ChptShortcutHelp' })

export interface ShortcutHelpItem {
  hotkeys: string[]
  description: string
  group?: string
}

const props = withDefaults(
  defineProps<{
    /** 是否開啟（v-model）；不綁也可以，按 hotkey 自己開關 */
    modelValue?: boolean
    /** 開關說明的快捷鍵；空字串關閉 */
    hotkey?: string
    title?: string
    /** 補充的說明項目（不是 useHotkey 註冊的按鍵） */
    extra?: ShortcutHelpItem[]
    /** 也列出停用中的快捷鍵 */
    showDisabled?: boolean
    /** 分組順序；沒列到的依出現順序排在後面 */
    groupOrder?: string[]
    /** 超過幾筆時顯示搜尋框 */
    searchThreshold?: number
  }>(),
  {
    modelValue: undefined,
    hotkey: '?',
    title: undefined,
    extra: () => [],
    showDisabled: false,
    groupOrder: () => [],
    searchThreshold: 10,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.shortcutHelp)
useKeepFocus()
const searchId = `chpt-shortcut-help-${useId()}`

// 受控（有綁 v-model）或自己管理
const inner = ref(false)
const open = computed(() => props.modelValue ?? inner.value)
function setOpen(v: boolean): void {
  inner.value = v
  emit('update:modelValue', v)
}

useHotkey(
  () => props.hotkey,
  () => setOpen(!open.value),
  { enabled: () => !!props.hotkey, description: t.value.open, group: t.value.general },
)

const registered = useHotkeyList()
const query = ref('')
const searchEl = ref<HTMLInputElement | null>(null)

interface Row {
  key: string
  hotkeys: string[]
  description: string
  group: string
}

const rows = computed<Row[]>(() => {
  const out: Row[] = []
  const seen = new Set<string>()
  const push = (hotkeys: string[], description: string, group: string, key: string) => {
    // 同一個說明 + 同樣按鍵只列一次（同一個元件放了兩份）
    const sig = `${group}|${description}|${hotkeys.join(',')}`
    if (!hotkeys.length || seen.has(sig)) return
    seen.add(sig)
    out.push({ key, hotkeys, description, group })
  }
  for (const e of registered.value) {
    if (!e.enabled && !props.showDisabled) continue
    push(e.hotkeys, e.description, e.group || t.value.general, `r${e.id}`)
  }
  props.extra.forEach((e, i) => push(e.hotkeys, e.description, e.group || t.value.general, `x${i}`))
  return out
})

const showSearch = computed(() => rows.value.length > props.searchThreshold)

const groups = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = q ? rows.value.filter((r) => r.description.toLowerCase().includes(q) || r.group.toLowerCase().includes(q) || r.hotkeys.some((h) => h.toLowerCase().includes(q))) : rows.value
  const map = new Map<string, Row[]>()
  for (const r of list) {
    if (!map.has(r.group)) map.set(r.group, [])
    map.get(r.group)!.push(r)
  }
  const order = (name: string) => {
    const i = props.groupOrder.indexOf(name)
    return i === -1 ? props.groupOrder.length : i
  }
  return [...map.entries()]
    .map(([name, entries], index) => ({ name, entries, index }))
    .sort((a, b) => order(a.name) - order(b.name) || a.index - b.index)
})

watch(open, (v) => {
  if (!v) {
    query.value = ''
    return
  }
  // 有搜尋框時開啟就聚焦搜尋框，直接打字找
  if (showSearch.value) void nextTick(() => searchEl.value?.focus())
})
</script>
