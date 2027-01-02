<template>
  <div ref="rootEl" class="rounded-lg border border-stroke-light bg-surface-primary text-content-primary" role="region" :aria-label="props.label ?? t.label" data-text-diff>
    <div v-if="props.toolbar" class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-stroke-light px-3 py-2">
      <p class="flex items-center gap-2 text-xs text-content-secondary sr-only-parent" data-text-diff-stats>
        <span class="font-medium text-success-on-subtle" aria-hidden="true">+{{ stats.added + stats.changed }}</span>
        <span class="font-medium text-danger-on-subtle" aria-hidden="true">−{{ stats.removed + stats.changed }}</span>
        <span class="sr-only sm:not-sr-only">{{ t.stats(stats.added, stats.removed, stats.changed) }}</span>
      </p>
      <ChptSegmented v-model="modeModel" :options="modeOptions" :aria-label="t.modeLabel" size="sm" data-text-diff-mode />
      <ChptSwitch v-model="ignoreWs" :label="t.ignoreWhitespace" size="sm" data-text-diff-ws />
      <span v-if="starts.length" class="ml-auto flex items-center gap-1">
        <span class="text-xs tabular-nums text-content-secondary" aria-live="polite" data-text-diff-position>{{ current >= 0 ? t.position(current + 1, starts.length) : '' }}</span>
        <ChptButton size="sm" is-outline color="secondary" icon="keyboard_arrow_up" :aria-label="t.prev" :title="t.prev" data-text-diff-prev @click="go(-1)" />
        <ChptButton size="sm" is-outline color="secondary" icon="keyboard_arrow_down" :aria-label="t.next" :title="t.next" data-text-diff-next @click="go(1)" />
      </span>
    </div>

    <p v-if="!starts.length" class="px-3 py-6 text-center text-sm text-content-secondary" data-text-diff-same>{{ t.same }}</p>

    <div v-else class="relative">
    <div
      v-uncover-focus
      class="overflow-auto focus:outline-none"
      :style="scrollStyle"
      tabindex="0"
      role="group"
      :aria-label="`${leftTitle} / ${rightTitle}`"
    >
      <table class="w-full border-collapse font-mono text-xs leading-5 sr-only-parent" :class="props.wrap ? 'table-fixed' : ''">
        <!-- 並排 -->
        <template v-if="mode === 'split'">
          <colgroup>
            <col class="w-12" />
            <col />
            <col class="w-12" />
            <col />
          </colgroup>
          <thead class="sticky top-0 z-[1] bg-surface-secondary font-sans">
            <tr>
              <th scope="colgroup" colspan="2" class="border-b border-stroke-light px-3 py-1.5 text-left text-xs font-medium text-content-secondary">{{ leftTitle }}</th>
              <th scope="colgroup" colspan="2" class="border-b border-l border-stroke-light px-3 py-1.5 text-left text-xs font-medium text-content-secondary">{{ rightTitle }}</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="item in items" :key="item.kind === 'gap' ? `g${item.from}` : `l${item.index}`">
              <tr v-if="item.kind === 'gap'">
                <td colspan="4" class="border-y border-stroke-light bg-surface-secondary p-0">
                  <button type="button" :class="gapClass" data-text-diff-expand @click="expand(item.from)">{{ t.expand(item.to - item.from) }}</button>
                </td>
              </tr>
              <tr v-else :id="rowId(item.index)" tabindex="-1" :class="rowClass" :data-text-diff-line="lines[item.index].type">
                <td :class="[numClass, leftBg(lines[item.index])]">{{ lines[item.index].leftNo ?? '' }}</td>
                <td class="sr-only-parent" :class="[textClass, leftBg(lines[item.index])]">
                  <template v-if="lines[item.index].left != null">
                    <span v-if="lines[item.index].type !== 'equal'" class="sr-only">{{ t.status[lines[item.index].type === 'changed' ? 'changed' : 'removed'] }}</span>
                    <template v-if="lines[item.index].leftParts">
                      <template v-for="(p, pi) in lines[item.index].leftParts" :key="pi"><del v-if="p.changed" :class="delClass">{{ p.text }}</del><template v-else>{{ p.text }}</template></template>
                    </template>
                    <template v-else>{{ lines[item.index].left }}</template>
                  </template>
                </td>
                <td :class="[numClass, 'border-l border-stroke-light', rightBg(lines[item.index])]">{{ lines[item.index].rightNo ?? '' }}</td>
                <td class="sr-only-parent" :class="[textClass, rightBg(lines[item.index])]">
                  <template v-if="lines[item.index].right != null">
                    <span v-if="lines[item.index].type !== 'equal'" class="sr-only">{{ t.status[lines[item.index].type === 'changed' ? 'changed' : 'added'] }}</span>
                    <template v-if="lines[item.index].rightParts">
                      <template v-for="(p, pi) in lines[item.index].rightParts" :key="pi"><ins v-if="p.changed" :class="insClass">{{ p.text }}</ins><template v-else>{{ p.text }}</template></template>
                    </template>
                    <template v-else>{{ lines[item.index].right }}</template>
                  </template>
                </td>
              </tr>
            </template>
          </tbody>
        </template>

        <!-- 合併 -->
        <template v-else>
          <colgroup>
            <col class="w-10" />
            <col class="w-10" />
            <col class="w-5" />
            <col />
          </colgroup>
          <thead class="sr-only">
            <tr>
              <th scope="col">{{ leftTitle }} {{ t.lineNo }}</th>
              <th scope="col">{{ rightTitle }} {{ t.lineNo }}</th>
              <th scope="col">{{ t.modeLabel }}</th>
              <th scope="col">{{ t.label }}</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="item in items" :key="item.kind === 'gap' ? `g${item.from}` : `l${item.index}`">
              <tr v-if="item.kind === 'gap'">
                <td colspan="4" class="border-y border-stroke-light bg-surface-secondary p-0">
                  <button type="button" :class="gapClass" data-text-diff-expand @click="expand(item.from)">{{ t.expand(item.to - item.from) }}</button>
                </td>
              </tr>
              <template v-else>
                <!-- 修改：先列修改前、再列修改後 -->
                <tr
                  v-if="lines[item.index].left != null && lines[item.index].type !== 'equal'"
                  :id="rowId(item.index)"
                  tabindex="-1"
                  :class="[rowClass, 'bg-danger-subtle']"
                  data-text-diff-line="removed"
                >
                  <td :class="numClass">{{ lines[item.index].leftNo }}</td>
                  <td :class="numClass" />
                  <td class="select-none text-center text-danger-on-subtle" aria-hidden="true">−</td>
                  <td class="sr-only-parent" :class="textClass">
                    <span class="sr-only">{{ t.status.removed }}</span>
                    <template v-if="lines[item.index].leftParts">
                      <template v-for="(p, pi) in lines[item.index].leftParts" :key="pi"><del v-if="p.changed" :class="delClass">{{ p.text }}</del><template v-else>{{ p.text }}</template></template>
                    </template>
                    <template v-else>{{ lines[item.index].left }}</template>
                  </td>
                </tr>
                <tr
                  v-if="lines[item.index].right != null"
                  :id="lines[item.index].type === 'changed' ? undefined : rowId(item.index)"
                  :tabindex="lines[item.index].type === 'changed' ? undefined : -1"
                  :class="[rowClass, lines[item.index].type === 'equal' ? '' : 'bg-success-subtle']"
                  :data-text-diff-line="lines[item.index].type === 'equal' ? 'equal' : 'added'"
                >
                  <td :class="numClass">{{ lines[item.index].type === 'equal' ? lines[item.index].leftNo : '' }}</td>
                  <td :class="numClass">{{ lines[item.index].rightNo }}</td>
                  <td class="select-none text-center text-success-on-subtle" aria-hidden="true">{{ lines[item.index].type === 'equal' ? '' : '+' }}</td>
                  <td class="sr-only-parent" :class="textClass">
                    <span v-if="lines[item.index].type !== 'equal'" class="sr-only">{{ t.status.added }}</span>
                    <template v-if="lines[item.index].rightParts">
                      <template v-for="(p, pi) in lines[item.index].rightParts" :key="pi"><ins v-if="p.changed" :class="insClass">{{ p.text }}</ins><template v-else>{{ p.text }}</template></template>
                    </template>
                    <template v-else>{{ lines[item.index].right }}</template>
                  </td>
                </tr>
              </template>
            </template>
          </tbody>
        </template>
      </table>
    </div>
    <span class="focus-cover" aria-hidden="true"></span>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptTextDiff — 文字比對
 *
 * ```vue
 * <ChptTextDiff :left="sopV3" :right="sopV4" left-title="V3（2024-03）" right-title="V4（2024-05）" />
 * ```
 * 用途：作業指導書、規格書、程式設定檔、Email 範本改版前後比對。
 * - 逐行比對；修改的行再逐字標出改了哪裡（中文以字為單位、英數字以單字為單位）
 * - 並排 / 合併兩種檢視；mode="auto" 時寬度不足 640px 自動用合併
 * - 只顯示變更與前後 context 行，其餘摺疊，點一下展開
 * - 上一處 / 下一處變更（焦點移到該列並捲動過去）
 * - 忽略空白（行首尾空白、空白多寡）
 * - 刪除 / 新增用 <del> / <ins> 標記，並附上只給螢幕閱讀器的狀態文字
 */
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSwitch from './ChptSwitch.vue'
import { useLocale } from '../shared/config'
import { changeStarts, diffHunks, diffStats, diffText, type TextDiffItem, type TextDiffLine } from '../shared/textDiff'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vUncoverFocus } from '../shared/uncoverFocus'

defineOptions({ name: 'ChptTextDiff' })

export type TextDiffMode = 'auto' | 'split' | 'unified'

const props = withDefaults(
  defineProps<{
    /** 修改前 */
    left: string
    /** 修改後 */
    right: string
    leftTitle?: string
    rightTitle?: string
    /** 檢視方式；auto：寬度 640px 以上並排，否則合併 */
    mode?: TextDiffMode
    /** 變更前後保留幾行，其餘摺疊；-1 不摺疊 */
    context?: number
    /** 預設是否忽略空白（工具列可切換） */
    ignoreWhitespace?: boolean
    ignoreCase?: boolean
    /** 長行自動換行；false 時水平捲動 */
    wrap?: boolean
    /** 內容區最大高度（超過時捲動），例如 400 或 '60vh' */
    maxHeight?: number | string
    /** 顯示工具列（統計、檢視方式、忽略空白、上一處 / 下一處） */
    toolbar?: boolean
    /** 整個區塊的無障礙名稱 */
    label?: string
  }>(),
  {
    leftTitle: undefined,
    rightTitle: undefined,
    mode: 'auto',
    context: 3,
    ignoreWhitespace: false,
    ignoreCase: false,
    wrap: true,
    maxHeight: undefined,
    toolbar: true,
    label: undefined,
  },
)

const i18n = useLocale()
const t = computed(() => i18n.value.textDiff)
useKeepFocus()
const uid = `chpt-text-diff-${useId()}`
const leftTitle = computed(() => props.leftTitle ?? t.value.left)
const rightTitle = computed(() => props.rightTitle ?? t.value.right)

const rootEl = ref<HTMLElement | null>(null)
const narrow = ref(false)
let ro: ResizeObserver | null = null
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !rootEl.value) return
  ro = new ResizeObserver(([e]) => {
    narrow.value = e.contentRect.width < 640
  })
  ro.observe(rootEl.value)
})
onBeforeUnmount(() => ro?.disconnect())

// 工具列切換的檢視方式；null = 依 props.mode
const modeChoice = ref<'split' | 'unified' | null>(null)
watch(
  () => props.mode,
  () => (modeChoice.value = null),
)
const mode = computed<'split' | 'unified'>(() => modeChoice.value ?? (props.mode === 'auto' ? (narrow.value ? 'unified' : 'split') : props.mode))
const modeOptions = computed(() => [
  { label: t.value.mode.split, value: 'split' },
  { label: t.value.mode.unified, value: 'unified' },
])
const modeModel = computed({
  get: () => mode.value,
  set: (v: string | number) => (modeChoice.value = v === 'unified' ? 'unified' : 'split'),
})

const ignoreWs = ref(props.ignoreWhitespace)
watch(
  () => props.ignoreWhitespace,
  (v) => (ignoreWs.value = v),
)

const lines = computed<TextDiffLine[]>(() => diffText(props.left ?? '', props.right ?? '', { ignoreWhitespace: ignoreWs.value, ignoreCase: props.ignoreCase }))
const stats = computed(() => diffStats(lines.value))
const starts = computed(() => changeStarts(lines.value))

// 展開過的摺疊區（以起點記）
const expanded = ref(new Set<number>())
watch(lines, () => {
  expanded.value = new Set()
  current.value = -1
})
const items = computed<TextDiffItem[]>(() => {
  if (props.context < 0) return lines.value.map((_, index) => ({ kind: 'line' as const, index }))
  const out: TextDiffItem[] = []
  for (const it of diffHunks(lines.value, props.context)) {
    if (it.kind === 'gap' && expanded.value.has(it.from)) for (let i = it.from; i < it.to; i++) out.push({ kind: 'line', index: i })
    else out.push(it)
  }
  return out
})

function expand(from: number): void {
  expanded.value = new Set(expanded.value).add(from)
}

// ---------- 上一處 / 下一處 ----------
const current = ref(-1)
const rowId = (index: number) => `${uid}-r${index}`

function go(dir: 1 | -1): void {
  const n = starts.value.length
  if (!n) return
  current.value = current.value < 0 ? (dir > 0 ? 0 : n - 1) : (current.value + dir + n) % n
  const el = document.getElementById(rowId(starts.value[current.value]))
  if (!el) return
  el.focus({ preventScroll: true })
  el.scrollIntoView?.({ block: 'center' })
}

const scrollStyle = computed(() => {
  const h = props.maxHeight
  if (h == null) return undefined
  return { maxHeight: typeof h === 'number' ? `${h}px` : h }
})

// ---------- 樣式 ----------
const rowClass = 'align-top focus:outline focus:outline-2 focus:-outline-offset-2 focus:outline-stroke-focus'
// 行號會疊在紅 / 綠底上：用 secondary 才有足夠對比
const numClass = 'select-none px-2 text-right tabular-nums text-content-secondary'
const textClass = computed(() => (props.wrap ? 'px-2 whitespace-pre-wrap break-words text-content-primary' : 'px-2 whitespace-pre text-content-primary'))
const delClass = 'rounded-sm bg-danger-subtle-hover text-danger-on-subtle no-underline'
const insClass = 'rounded-sm bg-success-subtle-hover text-success-on-subtle no-underline'
const gapClass =
  'block w-full px-3 py-1 text-left font-sans text-xs text-accent hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus'

function leftBg(l: TextDiffLine): string {
  if (l.type === 'removed' || l.type === 'changed') return 'bg-danger-subtle'
  if (l.type === 'added') return 'bg-surface-secondary'
  return ''
}
function rightBg(l: TextDiffLine): string {
  if (l.type === 'added' || l.type === 'changed') return 'bg-success-subtle'
  if (l.type === 'removed') return 'bg-surface-secondary'
  return ''
}

defineExpose({
  /** 跳到下一處變更 */
  next: () => go(1),
  /** 跳到上一處變更 */
  prev: () => go(-1),
})
</script>
