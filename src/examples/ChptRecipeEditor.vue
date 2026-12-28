<template>
  <div class="recipe-editor flex flex-col gap-3 text-sm sr-only-parent">
    <div class="flex flex-wrap items-center gap-2">
      <h3 v-if="props.title" class="mr-auto text-base font-semibold text-content-primary">{{ props.title }}</h3>
      <div class="flex flex-wrap items-center gap-2" :class="{ 'ml-auto': !props.title }" data-summary>
        <span v-if="changes.length" :class="[BADGE, 'bg-accent-subtle text-accent-on-subtle']" data-count="changed">{{ t.recipe.summary.changed(changes.length) }}</span>
        <span v-if="errorCount" :class="[BADGE, 'bg-danger-subtle text-danger-on-subtle']" data-count="errors">{{ t.recipe.summary.errors(errorCount) }}</span>
        <span v-if="hasGolden && offCount" :class="[BADGE, 'bg-warning-subtle text-warning-on-subtle']" data-count="off">{{ t.recipe.summary.off(offCount) }}</span>
      </div>
    </div>

    <!-- 工具列 -->
    <div class="flex flex-wrap items-center gap-2">
      <label class="relative min-w-48 flex-1 sm:max-w-72">
        <span class="sr-only">{{ t.recipe.search }}</span>
        <span class="material-symbols-outlined pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-base text-content-tertiary" aria-hidden="true">search</span>
        <input v-live v-model="query" type="search" v-bind="AS_TYPED" :placeholder="t.recipe.search" :class="[CONTROL, 'w-full pl-8']" data-search />
      </label>
      <button type="button" :class="TOGGLE" :aria-pressed="onlyChanged" data-only-changed @click="onlyChanged = !onlyChanged">{{ t.recipe.onlyChanged }}</button>
      <button v-if="hasGolden" type="button" :class="TOGGLE" :aria-pressed="onlyOff" data-only-off @click="onlyOff = !onlyOff">{{ t.recipe.onlyOff }}</button>
      <ChptButton v-if="hasGolden && !props.readonly" class="ml-auto" size="xs" color="secondary" is-outline icon="verified" :disabled="!offCount" data-apply-all @click="applyAllGolden()">
        {{ t.recipe.applyAllGolden }}
      </ChptButton>
    </div>

    <div class="grid grid-cols-1 gap-3" :class="props.readonly ? '' : 'xl:grid-cols-[minmax(0,1fr)_20rem]'">
      <!-- 參數 -->
      <div class="flex min-w-0 flex-col gap-2">
        <p v-if="!visibleGroups.length" class="py-6 text-center text-content-tertiary">{{ t.recipe.empty }}</p>
        <section v-for="(g, gi) in visibleGroups" :key="g.group" class="rounded-lg border border-stroke-light bg-surface-primary" :data-group="g.group || '-'">
          <h4>
            <button
              type="button"
              class="flex w-full items-center gap-2 px-3 py-2 text-left font-semibold text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
              :aria-expanded="!collapsed.has(g.group)"
              :aria-controls="`${uid}-g${gi}`"
              data-group-toggle
              @click="toggleGroup(g.group)"
            >
              <span class="material-symbols-outlined text-content-secondary transition-transform" :class="{ '-rotate-90': collapsed.has(g.group) }" aria-hidden="true">expand_more</span>
              <span class="flex-1">{{ g.group || t.recipe.ungrouped }}</span>
              <span v-if="g.changed" class="text-xs font-medium text-accent">{{ t.recipe.groupChanged(g.changed) }}</span>
            </button>
          </h4>
          <ul v-show="!collapsed.has(g.group)" :id="`${uid}-g${gi}`" class="divide-y divide-stroke-light border-t border-stroke-light">
            <!-- key 帶配方名稱：打到一半換了配方，不把打的字帶過去 -->
            <li
              v-for="p in g.params"
              :key="`${props.target ?? ''}/${p.key}`"
              class="grid gap-x-3 gap-y-1.5 px-3 py-2 grid-cols-1 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)] sm:items-center"
              :class="{ 'bg-accent-subtle/40': isChanged(p) }"
              :data-param="p.key"
              :data-changed="isChanged(p) || undefined"
            >
              <!-- 名稱 -->
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5">
                  <label :for="`${uid}-${p.key}`" class="font-medium text-content-primary">{{ p.label }}</label>
                  <span v-if="p.critical" :class="[BADGE, 'bg-danger-subtle text-danger-on-subtle']" :title="t.recipe.criticalHint" data-critical>
                    <span class="material-symbols-outlined mr-0.5 text-sm" aria-hidden="true">lock</span>{{ t.recipe.critical }}
                  </span>
                </div>
                <p class="font-mono text-xs text-content-tertiary">{{ p.key }}</p>
                <p v-if="p.description" class="text-xs text-content-secondary">{{ p.description }}</p>
              </div>

              <!-- 值 -->
              <div class="flex flex-col gap-0.5">
                <div class="flex items-center gap-1.5">
                  <template v-if="typeOf(p) === 'boolean'">
                    <button
                      :id="`${uid}-${p.key}`"
                      type="button"
                      role="switch"
                      :aria-checked="!!draft[p.key]"
                      v-disabled="props.readonly"
                      class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-60 aria-disabled:opacity-60"
                      :class="draft[p.key] ? 'bg-accent-solid' : 'bg-surface-tertiary ring-1 ring-inset ring-stroke-default'"
                      data-input
                      @click="setValue(p, !draft[p.key])"
                    >
                      <span class="inline-block size-5 rounded-full bg-surface-primary shadow transition-transform" :class="draft[p.key] ? 'translate-x-5' : 'translate-x-0.5'"></span>
                    </button>
                    <span class="text-content-secondary">{{ draft[p.key] ? t.recipe.on : t.recipe.off }}</span>
                  </template>
                  <select
                    v-else-if="typeOf(p) === 'select'"
                    :id="`${uid}-${p.key}`"
                    :value="draft[p.key] ?? ''"
                    v-controlled
                    v-disabled="props.readonly"
                    :class="[CONTROL, 'min-w-32', { 'border-danger-solid': errors[p.key] }]"
                    :aria-invalid="!!errors[p.key] || undefined"
                    :aria-describedby="errors[p.key] ? `${uid}-${p.key}-err` : undefined"
                    data-input
                    @change="setValue(p, ($event.target as HTMLSelectElement).value)"
                  >
                    <option v-if="errors[p.key]" value="" disabled>—</option>
                    <option v-for="o in p.options ?? []" :key="o.value" :value="o.value">{{ o.label }}</option>
                  </select>
                  <input
                    v-else
                    :id="`${uid}-${p.key}`"
                    :type="typeOf(p) === 'number' ? 'number' : 'text'"
                    v-bind="AS_TYPED"
                    v-value.lazy="draft[p.key] ?? ''"
                    :inputmode="typeOf(p) === 'number' && (p.min ?? -1) >= 0 ? 'decimal' : undefined"
                    :min="p.min"
                    :max="p.max"
                    :step="p.step ?? 'any'"
                    :readonly="props.readonly"
                    :class="[CONTROL, typeOf(p) === 'number' ? 'w-28 text-right tabular-nums' : 'w-full min-w-32', { 'border-danger-solid': errors[p.key] }]"
                    :aria-invalid="!!errors[p.key] || undefined"
                    :aria-describedby="errors[p.key] ? `${uid}-${p.key}-err` : p.min !== undefined || p.max !== undefined ? `${uid}-${p.key}-range` : undefined"
                    data-input
                    @change="onInput(p, $event)"
                  />
                  <span v-if="p.unit" class="text-xs text-content-secondary">{{ p.unit }}</span>
                  <button v-if="isChanged(p) && !props.readonly" type="button" :class="ICON_BTN" :aria-label="t.recipe.undo(p.label)" data-undo @click="setValue(p, base[p.key])">
                    <span class="material-symbols-outlined text-lg" aria-hidden="true">undo</span>
                  </button>
                </div>
                <p v-if="errors[p.key]" :id="`${uid}-${p.key}-err`" class="text-xs text-danger" data-error>{{ issueText(p, errors[p.key]) }}</p>
                <p v-else-if="p.min !== undefined || p.max !== undefined" :id="`${uid}-${p.key}-range`" class="text-xs text-content-tertiary">
                  {{ t.recipe.range(p.min !== undefined ? fmtNum(p.min) : null, p.max !== undefined ? fmtNum(p.max) : null) }}
                </p>
                <p v-if="isChanged(p)" class="text-xs text-content-secondary" data-was>{{ t.recipe.was(fmt(p, base[p.key])) }}</p>
              </div>

              <!-- 標準值 -->
              <div v-if="hasGolden" class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sr-only-parent" :data-golden="golden(p).state">
                <template v-if="golden(p).state !== 'none'">
                  <span class="text-content-secondary">{{ t.recipe.golden }}</span>
                  <span class="tabular-nums text-content-primary">{{ withUnit(p, props.golden![p.key]) }}</span>
                  <span class="inline-flex items-center gap-0.5 font-medium" :style="{ color: role(GOLDEN_ROLE[golden(p).state as 'match']) }">
                    <span class="material-symbols-outlined text-sm" aria-hidden="true">{{ GOLDEN_ICON[golden(p).state as 'match'] }}</span>
                    {{ golden(p).delta !== null && golden(p).delta !== 0 ? t.recipe.delta(signed(golden(p).delta!)) : t.recipe.goldenState[golden(p).state as 'match'] }}
                  </span>
                  <span v-if="golden(p).delta !== null && golden(p).delta !== 0" class="sr-only">{{ t.recipe.goldenState[golden(p).state as 'match'] }}</span>
                  <button v-if="golden(p).state !== 'match' && !props.readonly" type="button" class="touch-target text-accent underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus" :aria-label="t.recipe.applyGolden(p.label)" data-apply @click="setValue(p, props.golden![p.key])">
                    <span class="material-symbols-outlined align-[-3px] text-sm" aria-hidden="true">verified</span>
                  </button>
                </template>
              </div>
            </li>
          </ul>
        </section>
      </div>

      <!-- 變更清單 -->
      <aside v-if="!props.readonly" class="flex flex-col gap-2 self-start rounded-lg border border-stroke-light bg-surface-primary p-3 xl:sticky xl:top-4" :aria-labelledby="`${uid}-changes`" data-changes>
        <h4 :id="`${uid}-changes`" class="font-semibold text-content-primary">{{ t.recipe.changes }}</h4>
        <p v-if="!changes.length" class="text-xs text-content-tertiary">{{ t.recipe.noChanges }}</p>
        <ul v-else class="flex flex-col gap-2">
          <li v-for="c in changes" :key="c.key" class="flex flex-col gap-1" :data-change="c.key">
            <div class="flex flex-wrap items-baseline gap-x-1.5 text-xs">
              <span class="font-medium text-content-primary">{{ c.label }}</span>
              <span v-if="c.critical" class="material-symbols-outlined text-sm text-danger" :title="t.recipe.criticalHint" aria-hidden="true">lock</span>
              <span class="tabular-nums text-content-secondary">{{ fmt(paramOf(c.key), c.from) }}</span>
              <span class="text-content-tertiary" aria-hidden="true">→</span>
              <span class="font-medium tabular-nums text-content-primary">{{ fmt(paramOf(c.key), c.to) }}</span>
            </div>
            <label v-if="c.critical" class="flex flex-col gap-0.5">
              <span class="sr-only">{{ t.recipe.reason(c.label) }}</span>
              <input
                v-live
                v-model="reasons[c.key]"
                :placeholder="t.recipe.reasonPlaceholder"
                :class="[CONTROL, 'w-full', { 'border-danger-solid': attempted && !reasons[c.key]?.trim() }]"
                :aria-invalid="(attempted && !reasons[c.key]?.trim()) || undefined"
                required
                data-reason
              />
            </label>
          </li>
        </ul>
        <label v-if="changes.length" class="flex flex-col gap-0.5 text-xs text-content-secondary">
          {{ t.recipe.note }}
          <textarea v-live v-model="note" rows="2" :placeholder="t.recipe.notePlaceholder" :class="[CONTROL, 'h-auto py-1']" data-note></textarea>
        </label>
        <p v-if="blocker" class="text-xs" :style="{ color: role(errorCount ? 'danger' : 'warning') }" data-blocker>{{ blocker }}</p>
        <div class="flex gap-2">
          <ChptButton size="sm" color="secondary" is-outline icon="undo" :disabled="!changes.length" data-reset @click="reset()">{{ t.recipe.reset }}</ChptButton>
          <ChptButton class="ml-auto" size="sm" color="primary" icon="save" :disabled="!changes.length" data-save @click="save()">{{ t.recipe.save }}</ChptButton>
        </div>
      </aside>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptRecipeEditor 配方參數編輯 —— 設備配方（recipe）的參數修改與送出。
 *
 * 參數依群組列出，帶單位與上下限檢查；可以和標準配方（golden）比較，標出偏離（數字可設容許差）並一鍵套用。
 * 修改在草稿上進行，右側列出變更（原值 → 新值）；關鍵參數（critical）要填原因才能儲存。
 * 儲存時送出新值、變更清單，以及一筆可直接放進 ChptAuditTrail 的紀錄。
 */
import { computed, reactive, ref, useId, watch } from 'vue'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import {
  diffRecipe,
  goldenDiff,
  groupRecipeParams,
  recipeAuditEntry,
  validateRecipe,
  type GoldenState,
  type RecipeChange,
  type RecipeIssue,
  type RecipeParam,
  type RecipeParamType,
  type RecipeValues,
} from '@/examples/utils/recipe'
import { vDisabled } from '@/components/library/shared/disabled'
import { AS_TYPED, vLive, vValue } from '@/components/library/shared/typing'
import type { AuditEntry } from '@/components/library/shared/auditTrail'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { sameContent } from '@/components/library/shared/sameRow'
import { vControlled } from '@/components/library/shared/controlled'

export interface RecipeSavePayload {
  /** 儲存後的完整參數值 */
  values: RecipeValues
  /** 這次的變更（含原因） */
  changes: RecipeChange[]
  /** 整體說明 */
  note: string
  /** 可直接加進 ChptAuditTrail 的紀錄 */
  entry: AuditEntry
}

export interface ChptRecipeEditorProps {
  /** 參數定義 */
  params: RecipeParam[]
  /** 目前（已儲存）的參數值（v-model）；儲存成功後更新 */
  modelValue?: RecipeValues
  /** 標準配方；給了才顯示比較欄 */
  golden?: RecipeValues | null
  /** 操作者（寫進變更紀錄） */
  user?: string
  /** 配方名稱（寫進變更紀錄的 target） */
  target?: string
  readonly?: boolean
  title?: string
}

const props = withDefaults(defineProps<ChptRecipeEditorProps>(), {
  modelValue: () => ({}),
  golden: null,
  user: '',
  target: '',
  readonly: false,
  title: '',
})

const emit = defineEmits<{
  'update:modelValue': [values: RecipeValues]
  /** 儲存：新值、變更（含原因）與變更紀錄 */
  save: [payload: RecipeSavePayload]
  /** 草稿改變（尚未儲存） */
  change: [draft: RecipeValues, changes: RecipeChange[]]
}>()

const t = useLocale()
useKeepFocus()
const uid = useId()
const role = (name: string) => `rgb(var(--t-${name}))`
const BADGE = 'inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-xs font-medium'
const CONTROL = 'h-control-sm rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const ICON_BTN = 'inline-flex size-7 items-center justify-center rounded-md text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const TOGGLE =
  'rounded-full border px-3 py-1 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:border-accent aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle border-stroke-default text-content-secondary hover:bg-surface-tertiary'
const GOLDEN_ROLE: Record<Exclude<GoldenState, 'none'>, string> = { match: 'success', within: 'info', off: 'warning' }
const GOLDEN_ICON: Record<Exclude<GoldenState, 'none'>, string> = { match: 'check_circle', within: 'done', off: 'error' }

const typeOf = (p: RecipeParam): RecipeParamType => p.type ?? 'number'
const paramOf = (key: string) => props.params.find((p) => p.key === key)!

// ---- 草稿：外部值變了就重新載入 ----
const base = computed(() => props.modelValue ?? {})
const draft = reactive<RecipeValues>({})
/** 上一次載入的內容 */
let loaded: RecipeValues | null = null
function load() {
  loaded = structuredClone({ ...base.value })
  for (const k of Object.keys(draft)) delete draft[k]
  Object.assign(draft, structuredClone({ ...base.value }))
  for (const k of Object.keys(reasons)) delete reasons[k]
  note.value = ''
  attempted.value = false
}
const reasons = reactive<Record<string, string>>({})
const note = ref('')
const attempted = ref(false)
// 🔧 內容真的變了才重新載入：同樣的配方又抓了一次，改到一半的值、原因、說明都要留著
watch(base, () => sameContent({ ...base.value }, loaded) || load(), { immediate: true, deep: true })

const changes = computed(() => diffRecipe(props.params, base.value, draft))
const errors = computed(() => validateRecipe(props.params, draft))
const errorCount = computed(() => Object.keys(errors.value).length)
const isChanged = (p: RecipeParam) => changes.value.some((c) => c.key === p.key)

const hasGolden = computed(() => !!props.golden)
const golden = (p: RecipeParam) => goldenDiff(p, draft[p.key], props.golden ? props.golden[p.key] : undefined)
const offCount = computed(() => props.params.filter((p) => golden(p).state === 'off').length)

// ---- 篩選與群組 ----
const query = ref('')
const onlyChanged = ref(false)
const onlyOff = ref(false)
const collapsed = reactive(new Set<string>())
function toggleGroup(g: string) {
  if (collapsed.has(g)) collapsed.delete(g)
  else collapsed.add(g)
}
const visibleGroups = computed(() => {
  const q = query.value.trim().toLowerCase()
  return groupRecipeParams(props.params)
    .map((g) => ({
      group: g.group,
      changed: g.params.filter(isChanged).length,
      params: g.params.filter(
        (p) =>
          (!q || p.label.toLowerCase().includes(q) || p.key.toLowerCase().includes(q) || (p.group ?? '').toLowerCase().includes(q)) &&
          (!onlyChanged.value || isChanged(p)) &&
          (!onlyOff.value || golden(p).state === 'off'),
      ),
    }))
    .filter((g) => g.params.length)
})

// ---- 顯示 ----
const fmtNum = (n: number) => String(n)
function fmt(p: RecipeParam, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  const type = typeOf(p)
  if (type === 'boolean') return v ? t.value.recipe.on : t.value.recipe.off
  if (type === 'select') return p.options?.find((o) => String(o.value) === String(v))?.label ?? String(v)
  return String(v)
}
const withUnit = (p: RecipeParam, v: unknown) => (p.unit && v !== null && v !== undefined && v !== '' ? `${fmt(p, v)} ${p.unit}` : fmt(p, v))
const signed = (d: number) => (d > 0 ? `+${d}` : String(d))
function issueText(p: RecipeParam, issue: RecipeIssue): string {
  const i = t.value.recipe.issues
  return issue === 'min' ? i.min(fmtNum(p.min!)) : issue === 'max' ? i.max(fmtNum(p.max!)) : i[issue]
}

// ---- 編輯 ----
const announcement = ref('')
function setValue(p: RecipeParam, v: unknown) {
  draft[p.key] = typeOf(p) === 'select' && typeof p.options?.[0]?.value === 'number' && v !== '' ? Number(v) : v
  emit('change', { ...draft }, changes.value)
}
function onInput(p: RecipeParam, e: Event) {
  const raw = (e.target as HTMLInputElement).value
  if (typeOf(p) !== 'number') return setValue(p, raw)
  const n = raw.trim() === '' ? NaN : Number(raw)
  setValue(p, raw.trim() === '' ? null : Number.isFinite(n) ? n : raw)
}
function applyAllGolden() {
  if (!props.golden) return
  const off = props.params.filter((p) => golden(p).state === 'off')
  for (const p of off) draft[p.key] = props.golden[p.key]
  emit('change', { ...draft }, changes.value)
  announcement.value = t.value.recipe.applied(off.length)
}

const missingReasons = computed(() => changes.value.filter((c) => c.critical && !reasons[c.key]?.trim()).length)
const blocker = computed(() => {
  if (!changes.value.length) return ''
  if (errorCount.value) return t.value.recipe.fixErrors(errorCount.value)
  if (attempted.value && missingReasons.value) return t.value.recipe.missingReasons(missingReasons.value)
  return ''
})

/** 儲存：有不合法的值或關鍵參數沒填原因時不送出，回傳 null */
function save(): RecipeSavePayload | null {
  if (!changes.value.length) return null
  attempted.value = true
  if (errorCount.value || missingReasons.value) return null
  const list = changes.value.map((c) => (c.critical ? { ...c, reason: reasons[c.key].trim() } : c))
  const values = structuredClone({ ...draft })
  const entry = recipeAuditEntry(list, { user: props.user, target: props.target || undefined, note: note.value }, (c) => t.value.recipe.reasonNote(c.label, c.reason!))
  const payload: RecipeSavePayload = { values, changes: list, note: note.value.trim(), entry }
  announcement.value = t.value.recipe.saved(list.length)
  emit('save', payload)
  emit('update:modelValue', values)
  return payload
}
function reset() {
  load()
  emit('change', { ...draft }, [])
}

defineExpose({
  /** 儲存（不合法或缺原因時回傳 null） */
  save,
  /** 放棄草稿，回到目前的值 */
  reset,
  /** 目前草稿的變更 */
  changes: () => changes.value,
  /** 不合法的參數 */
  errors: () => errors.value,
})
</script>
