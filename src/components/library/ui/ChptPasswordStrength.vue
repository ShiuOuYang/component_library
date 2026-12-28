<template>
  <div :id="rootId" class="text-sm sr-only-parent" data-password-strength :data-score="result.score">
    <div class="flex items-center gap-2">
      <div class="flex flex-1 gap-1" aria-hidden="true" data-strength-bar>
        <span
          v-for="i in 4"
          :key="i"
          class="h-1.5 flex-1 rounded-full transition-colors"
          :class="i <= filled ? barColor : 'bg-surface-tertiary'"
          data-strength-segment
        />
      </div>
      <span class="shrink-0 text-xs font-medium" :class="hasValue ? textColor : 'text-content-tertiary'" aria-hidden="true" data-strength-level>
        {{ hasValue ? levelText : t.title }}
      </span>
    </div>
    <!-- 只在強度「等級」改變時更新，打字時不會每個字都念一次 -->
    <p class="sr-only" aria-live="polite" data-strength-live>{{ liveText }}</p>

    <template v-if="props.showChecklist && checks.length">
      <p class="mt-2 text-xs text-content-secondary">{{ t.rulesTitle }}</p>
      <ul class="mt-1 space-y-0.5" role="list" data-strength-checks>
        <li
          v-for="c in checks"
          :key="c.key"
          class="flex items-start gap-1.5 text-xs"
          :class="c.met ? 'text-success-on-subtle' : 'text-content-secondary'"
          :data-met="c.met"
          data-strength-check
        >
          <svg class="mt-px h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path v-if="c.met" d="M3.5 8.5l3 3 6-7" />
            <path v-else d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
          </svg>
          <span class="sr-only-parent">{{ c.text }}<span class="sr-only">{{ c.met ? metText : unmetText }}</span></span>
        </li>
      </ul>
    </template>

    <ul v-if="props.showWarnings && warningTexts.length" class="mt-2 space-y-0.5" role="list" data-strength-warnings>
      <li v-for="w in warningTexts" :key="w" class="text-xs text-warning-on-subtle" data-strength-warning>{{ w }}</li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptPasswordStrength — 密碼強度
 *
 * 放在密碼欄位下方：四格強度條 + 等級文字 + 規則清單（✓ / ✗）+ 提醒（常見密碼、連續字元…）。
 * - 欄位以 aria-describedby 指向本元件的 id，報讀器在聚焦時會讀到規則
 * - 強度等級改變時以 aria-live="polite" 播報一次（不會每打一個字就念）
 * - 規則清單的 ✓ / ✗ 另有「已符合 / 未符合」文字，不只靠顏色
 * - v-model:valid 取得「規則都符合且強度足夠」，可直接拿來控制送出按鈕
 *
 * 只是給使用者的即時回饋；伺服器端仍要檢查密碼。
 */
import { computed, ref, useId, watch } from 'vue'
import { useLocale } from '../shared/config'
import {
  passwordStrength,
  type PasswordRequirement,
  type PasswordRule,
  type PasswordStrengthResult,
  type PasswordWarning,
} from '../shared/passwordStrength'
import { sameContent } from '../shared/sameRow'

defineOptions({ name: 'ChptPasswordStrength' })

const props = withDefaults(
  defineProps<{
    /** 要評估的密碼 */
    value?: string | null
    /** 元件根元素 id（給輸入框的 aria-describedby 用）；不設時自動產生 */
    id?: string
    /** 最短長度 */
    minLength?: number
    /** 必須包含的字元種類 */
    requirements?: PasswordRequirement[]
    /** 額外規則（例如不可包含帳號），label 會顯示在清單裡 */
    rules?: PasswordRule[]
    /** valid 需要的最低強度（0–4，預設 2：普通） */
    minScore?: number
    /** 額外的禁用字（例如公司名稱、帳號），包含就視為常見密碼 */
    blocklist?: string[]
    /** 顯示規則清單 */
    showChecklist?: boolean
    /** 顯示提醒 */
    showWarnings?: boolean
  }>(),
  {
    value: '',
    id: undefined,
    minLength: 8,
    requirements: () => ['lower', 'upper', 'digit'],
    rules: () => [],
    minScore: 2,
    blocklist: () => [],
    showChecklist: true,
    showWarnings: true,
  },
)

const emit = defineEmits<{
  /** 規則都符合且強度 ≥ minScore */
  'update:valid': [valid: boolean]
  /** 評估結果改變 */
  change: [result: PasswordStrengthResult]
}>()

const autoId = useId()
const rootId = computed(() => props.id || `chpt-password-strength-${autoId}`)

const i18n = useLocale()
const t = computed(() => i18n.value.passwordStrength)

const result = computed(() =>
  passwordStrength(props.value, {
    minLength: props.minLength,
    requirements: props.requirements,
    rules: props.rules,
    minScore: props.minScore,
    blocklist: props.blocklist,
  }),
)
const hasValue = computed(() => !!props.value)

/** 0 分但有輸入時仍亮一格，讓使用者知道有在評估 */
const filled = computed(() => (hasValue.value ? Math.max(1, result.value.score) : 0))
const BAR = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-info', 'bg-success']
const TEXT = ['text-danger-on-subtle', 'text-danger-on-subtle', 'text-warning-on-subtle', 'text-info-on-subtle', 'text-success-on-subtle']
const barColor = computed(() => BAR[result.value.score])
const textColor = computed(() => TEXT[result.value.score])
const levelText = computed(() => t.value.levels[result.value.score])

/** 播報文字：只依等級變化，空值時清空 */
const liveText = ref('')
watch(
  () => (hasValue.value ? t.value.summary(levelText.value) : ''),
  (text) => {
    liveText.value = text
  },
)

/** 前面的空白讓報讀器把「已符合」分開念（模板開頭空白會被編譯器去掉） */
const metText = computed(() => ` ${t.value.met}`)
const unmetText = computed(() => ` ${t.value.unmet}`)

const checks = computed(() =>
  result.value.checks.map((c) => {
    let text = c.label ?? c.key
    if (c.key === 'length') text = t.value.rules.length(props.minLength)
    else if (!c.label && c.key in t.value.rules) text = t.value.rules[c.key as PasswordRequirement]
    return { key: c.key, met: c.met, text }
  }),
)

/** 有規則清單時「太短」已由長度規則顯示，不重複提醒 */
const warningTexts = computed(() => {
  if (!hasValue.value) return []
  return result.value.warnings
    .filter((w: PasswordWarning) => !(w === 'short' && props.showChecklist))
    .map((w: PasswordWarning) => t.value.warnings[w])
})

watch(
  () => result.value.valid,
  (v) => emit('update:valid', v),
  { immediate: true },
)
// 規則直接寫在模板上時每次重畫都是新的陣列：評估出來一樣就不送
watch(result, (now, before) => sameContent(now, before) || emit('change', now))

defineExpose({
  /** 目前的評估結果 */
  result,
})
</script>
