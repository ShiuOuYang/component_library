<template>
  <section class="flex flex-col gap-4 rounded-lg border border-stroke-light bg-surface-primary p-4" :aria-labelledby="titleId" data-chpt-dual-verify :data-step="step">
    <header class="flex flex-col gap-1">
      <h3 :id="titleId" class="text-lg font-semibold text-content-primary" data-dual-title>{{ title || t.title }}</h3>
      <p v-if="action" class="break-words text-sm text-content-secondary" data-dual-action>{{ action }}</p>
    </header>

    <ol class="grid grid-cols-3 gap-2 text-sm" :aria-label="t.steps">
      <li
        v-for="(s, i) in stepper"
        :key="s.key"
        class="flex min-w-0 flex-col gap-0.5 rounded-md border-t-4 px-2 pt-1"
        :class="s.state === 'done' ? 'border-success' : s.state === 'current' ? 'border-accent' : s.state === 'error' ? 'border-danger' : 'border-stroke-light'"
        :aria-current="s.state === 'current' ? 'step' : undefined"
        :data-dual-step="s.key"
      >
        <span class="font-medium" :class="s.state === 'pending' ? 'text-content-tertiary' : 'text-content-primary'">{{ i + 1 }}. {{ s.label }}</span>
        <span v-if="s.who" class="truncate text-xs text-content-secondary">{{ s.who }}</span>
      </li>
    </ol>

    <!-- 完成 -->
    <div v-if="step === 'done' && result" class="flex flex-col gap-3 rounded-lg border-2 border-success bg-success-subtle p-4" role="status" data-dual-done>
      <div class="flex items-center gap-2 text-lg font-bold text-success-on-subtle">
        <ChptIcon :size="28" color="current">verified</ChptIcon>
        {{ t.done }}
      </div>
      <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm text-success-on-subtle">
        <dt>{{ t.performer }}</dt>
        <dd class="min-w-0 break-words">{{ result.performer.name }}（{{ result.performer.id }}）{{ clock(result.performedAt) }}</dd>
        <dt>{{ t.checker }}</dt>
        <dd class="min-w-0 break-words">{{ result.checker.name }}（{{ result.checker.id }}）{{ clock(result.verifiedAt) }}</dd>
        <template v-for="f in fields" :key="f.id">
          <dt>{{ f.label }}</dt>
          <dd class="min-w-0 break-words font-mono">{{ [result.values[f.id]?.checker, f.unit].filter(Boolean).join(' ') }}</dd>
        </template>
      </dl>
      <div v-if="!disabled">
        <ChptButton size="sm" icon="restart_alt" data-dual-next @click="reset">{{ t.next }}</ChptButton>
      </div>
    </div>

    <!-- 不一致 -->
    <div v-else-if="step === 'mismatch'" class="flex flex-col gap-3 rounded-lg border-2 border-danger bg-danger-subtle p-4" role="alert" data-dual-mismatch>
      <div class="flex items-center gap-2 font-bold text-danger-on-subtle">
        <ChptIcon :size="24" color="current">error</ChptIcon>
        {{ t.mismatch }}
      </div>
      <table class="w-full text-sm text-danger-on-subtle">
        <thead>
          <tr class="text-left">
            <th class="py-1 pr-2 font-medium">{{ t.field }}</th>
            <th class="py-1 pr-2 font-medium">{{ t.performer }}</th>
            <th class="py-1 font-medium">{{ t.checker }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in mismatchFields" :key="f.id" :data-dual-diff="f.id">
            <td class="py-1 pr-2">{{ f.label }}</td>
            <td class="break-all py-1 pr-2 font-mono">{{ performerValues[f.id] }}</td>
            <td class="break-all py-1 font-mono">{{ checkerValues[f.id] }}</td>
          </tr>
        </tbody>
      </table>
      <p class="text-sm text-danger-on-subtle">{{ t.mismatchHint }}</p>
      <div v-if="!disabled" class="flex flex-wrap gap-2">
        <ChptButton size="sm" icon="fact_check" data-dual-recheck @click="recheck">{{ t.recheck }}</ChptButton>
        <ChptButton size="sm" is-outline color="danger" icon="restart_alt" data-dual-restart @click="reset">{{ t.restart }}</ChptButton>
      </div>
    </div>

    <!-- 作業 / 覆核 -->
    <form v-else class="flex flex-col gap-4" novalidate data-dual-form @submit.prevent="submit()">
      <div v-if="step === 'check' && signedPerformer" class="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-surface-secondary px-3 py-2 text-sm text-content-secondary" data-dual-performed>
        <ChptIcon :size="18" color="success">how_to_reg</ChptIcon>
        <span>{{ t.performedBy(signedPerformer.name, clock(performedAt)) }}</span>
        <span v-if="blind && fields.length" class="w-full text-xs text-content-tertiary">{{ t.blindHint }}</span>
      </div>

      <fieldset v-if="itemOptions.length" class="flex min-w-0 flex-col gap-2">
        <legend class="mb-1 text-sm font-medium text-content-primary">{{ step === 'check' ? t.checkItems : t.items }}</legend>
        <label
          v-for="item in itemOptions"
          :key="item.id"
          class="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-stroke-focus sr-only-parent"
          :class="ticked[item.id] ? 'border-success bg-success-subtle text-success-on-subtle' : 'border-stroke-default text-content-primary hover:bg-surface-secondary'"
          :data-dual-item="item.id"
        >
          <input v-model="ticked[item.id]" type="checkbox" class="sr-only" v-disabled="busy || disabled" />
          <ChptIcon :size="20" color="current" aria-hidden="true">{{ ticked[item.id] ? 'check_box' : 'check_box_outline_blank' }}</ChptIcon>
          <span class="min-w-0 break-words">{{ item.label }}</span>
        </label>
      </fieldset>

      <div v-if="fields.length" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div v-for="f in fields" :key="f.id" class="flex flex-col gap-1" :data-dual-field="f.id">
          <ChptInput
            v-model="entries[f.id]"
            :label="f.unit ? `${f.label}（${f.unit}）` : f.label"
            full-width
            :disabled="busy || disabled"
            :input-attrs="{ inputmode: (f.type ?? 'number') === 'number' ? 'decimal' : 'text', autocomplete: 'off', spellcheck: 'false' }"
          />
          <span v-if="step === 'check' && !blind" class="text-xs text-content-tertiary" data-dual-performer-value>{{ t.performerValue(performerValues[f.id] ?? '') }}</span>
        </div>
      </div>

      <div v-if="needCredential" class="flex flex-col gap-1.5 text-sm">
        <label :for="credentialId" class="font-medium text-content-primary">{{ step === 'check' ? t.checkerCredential : t.performerCredential }}</label>
        <input
          :id="credentialId"
          v-model="credential"
          type="password"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t.credentialPlaceholder"
          v-disabled="busy || disabled"
          :aria-invalid="!!error || undefined"
          :aria-describedby="`${credentialId}-hint`"
          class="h-11 rounded-md border bg-surface-primary px-3 font-mono text-base text-content-primary focus:outline-none focus:ring-1 disabled:opacity-60 aria-disabled:opacity-60"
          :class="error ? 'border-danger focus:border-danger focus:ring-danger' : 'border-stroke-default focus:border-stroke-focus focus:ring-stroke-focus'"
          data-dual-credential
        />
        <span :id="`${credentialId}-hint`" class="text-xs text-content-tertiary">{{ step === 'check' ? t.checkerHint : t.scanHint }}</span>
      </div>

      <p v-if="error" class="flex items-start gap-1.5 rounded-md border border-danger-subtle-border bg-danger-subtle px-3 py-2 text-sm text-danger-on-subtle" data-dual-error>
        <ChptIcon :size="18" color="current" class="mt-0.5 shrink-0" aria-hidden="true">error</ChptIcon>
        <span>{{ error }}</span>
      </p>

      <div v-if="!disabled" class="flex flex-wrap justify-end gap-2">
        <ChptButton v-if="step === 'check'" size="sm" is-outline color="secondary" :disabled="busy" data-dual-back @click="reset">{{ t.restart }}</ChptButton>
        <ChptButton type="submit" size="sm" :icon="step === 'check' ? 'verified_user' : 'draw'" :loading="busy" data-dual-submit>
          {{ busy ? t.verifying : step === 'check' ? t.signCheck : t.signPerform }}
        </ChptButton>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
/**
 * ChptDualVerify - 雙人覆核
 *
 * 關鍵作業（投料、參數變更、清線、管制品發放）要兩個人：作業員做完簽名，另一個人獨立覆核再簽名。
 * 覆核人不能是作業員本人；可以限定職稱。欄位採盲核：覆核人看不到作業員填的值，自己再讀一次，兩邊一致才通過。
 */
import { computed, reactive, ref, shallowRef, useId } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import type { Operator } from '../shared/useOperator'
import {
  checkerAllowed,
  compareEntries,
  missingEntries,
  type DualVerifyField,
  type DualVerifyItem,
  type DualVerifySignError,
  type DualVerifyValues,
} from '../shared/dualVerify'
import { useKeepFocus } from '../shared/useKeepFocus'

export interface DualVerifyContext {
  /** performer 作業員簽名、checker 覆核人簽名 */
  step: 'performer' | 'checker'
  action: string
  /** scan 刷卡、manual 輸入後按簽名 */
  method: 'scan' | 'manual'
}

export interface DualVerifyResult {
  action: string
  performer: Operator
  checker: Operator
  performedAt: Date
  verifiedAt: Date
  /** 勾選的檢查項目 id */
  items: string[]
  /** 每個欄位兩人填的值 */
  values: Record<string, { performer: string; checker: string }>
}

export interface DualVerifyPerformed {
  action: string
  performer: Operator
  at: Date
  values: DualVerifyValues
}

const props = withDefaults(
  defineProps<{
    /** 驗證工號或識別證：回傳人員，或 null（號碼錯誤）；丟錯算驗證失敗 */
    verify: (credential: string, context: DualVerifyContext) => Operator | null | undefined | Promise<Operator | null | undefined>
    /** 標題 */
    title?: string
    /** 要覆核的作業（顯示文字），例如「投料：工單 WO-1001 第 3 槽」 */
    action?: string
    /** 兩個人都要勾選的檢查項目 */
    items?: Array<string | DualVerifyItem>
    /** 兩個人都要填、而且要一致的欄位 */
    fields?: DualVerifyField[]
    /** 覆核時看不到作業員填的值 */
    blind?: boolean
    /** 覆核人的職稱限定（Operator.role） */
    checkerRoles?: string[]
    /** 作業員已經登入時直接帶入，不用再簽名 */
    performer?: Operator | null
    /** 刷卡格式；不符合的掃描不理會 */
    pattern?: RegExp
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    title: '',
    action: '',
    items: () => [],
    fields: () => [],
    blind: true,
    checkerRoles: () => [],
    performer: null,
    pattern: undefined,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  /** 作業員簽名完成，等待覆核 */
  (e: 'performed', info: DualVerifyPerformed): void
  /** 覆核通過 */
  (e: 'verified', result: DualVerifyResult): void
  /** 兩人填的值不一致（欄位 id） */
  (e: 'mismatch', fieldIds: string[], values: Record<string, { performer: string; checker: string }>): void
  /** 簽名失敗：denied 號碼錯誤、self 覆核自己、role 職稱不符、failed verify 丟錯 */
  (e: 'error', kind: DualVerifySignError, step: DualVerifyContext['step']): void
  /** 清空重來 */
  (e: 'reset'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.dualVerify)
useKeepFocus()
const uid = useId()
const titleId = `${uid}-title`
const credentialId = `${uid}-credential`
const beep = useBeep({ muted: () => !props.sound })

type Step = 'perform' | 'check' | 'mismatch' | 'done'
const step = ref<Step>('perform')
const signedPerformer = shallowRef<Operator | null>(null)
const performedAt = shallowRef<Date | null>(null)
const performerValues = ref<DualVerifyValues>({})
const performerItems = ref<string[]>([])
const checkerValues = ref<DualVerifyValues>({})
const mismatchIds = ref<string[]>([])
const result = shallowRef<DualVerifyResult | null>(null)

const entries = reactive<DualVerifyValues>({})
const ticked = reactive<Record<string, boolean>>({})
const credential = ref('')
const error = ref('')
const busy = ref(false)

const itemOptions = computed<DualVerifyItem[]>(() => props.items.map((i) => (typeof i === 'string' ? { id: i, label: i } : i)))
const mismatchFields = computed(() => props.fields.filter((f) => mismatchIds.value.includes(f.id)))
const needCredential = computed(() => step.value === 'check' || !props.performer)

const pad = (n: number) => String(n).padStart(2, '0')
function clock(d: Date | null): string {
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` : ''
}

const stepper = computed(() => {
  const s = step.value
  return [
    { key: 'perform', label: t.value.stepPerform, state: s === 'perform' ? 'current' : 'done', who: signedPerformer.value?.name ?? props.performer?.name ?? '' },
    {
      key: 'check',
      label: t.value.stepCheck,
      state: s === 'check' ? 'current' : s === 'mismatch' ? 'error' : s === 'done' ? 'done' : 'pending',
      who: result.value?.checker.name ?? '',
    },
    { key: 'done', label: t.value.stepDone, state: s === 'done' ? 'done' : 'pending', who: '' },
  ]
})

function clearForm(): void {
  for (const k of Object.keys(entries)) delete entries[k]
  for (const k of Object.keys(ticked)) delete ticked[k]
  credential.value = ''
  error.value = ''
}

function showError(text: string): void {
  error.value = text
  beep.play('ng')
  speak(text, { politeness: 'assertive' })
}

/** 送出前的檢查：檢查項目、欄位、工號 */
function missing(): string {
  const unticked = itemOptions.value.filter((i) => !ticked[i.id])
  if (unticked.length) return t.value.itemsRequired(unticked.length)
  const lack = missingEntries(props.fields, entries)
  if (lack.length) return t.value.fieldsRequired(props.fields.filter((f) => lack.includes(f.id)).map((f) => f.label).join('、'))
  if (needCredential.value && !credential.value.trim()) return t.value.credentialRequired
  return ''
}

function snapshot(): DualVerifyValues {
  const out: DualVerifyValues = {}
  for (const f of props.fields) out[f.id] = (entries[f.id] ?? '').trim()
  return out
}

async function signer(stepKey: DualVerifyContext['step'], method: DualVerifyContext['method']): Promise<Operator | null> {
  const code = credential.value.trim()
  busy.value = true
  error.value = ''
  let who: Operator | null | undefined
  try {
    who = await props.verify(code, { step: stepKey, action: props.action, method })
  } catch {
    busy.value = false
    credential.value = ''
    showError(t.value.failed)
    emit('error', 'failed', stepKey)
    return null
  }
  busy.value = false
  credential.value = ''
  if (!who) {
    showError(t.value.denied)
    emit('error', 'denied', stepKey)
    return null
  }
  return who
}

/** 簽名目前這一步；成功回傳 true */
async function submit(method: DualVerifyContext['method'] = 'manual'): Promise<boolean> {
  if (busy.value || props.disabled || (step.value !== 'perform' && step.value !== 'check')) return false
  const lack = missing()
  if (lack) {
    error.value = lack
    speak(lack, { politeness: 'assertive' })
    return false
  }
  if (step.value === 'perform') {
    const who = props.performer ?? (await signer('performer', method))
    if (!who) return false
    signedPerformer.value = who
    performedAt.value = new Date()
    performerValues.value = snapshot()
    performerItems.value = itemOptions.value.map((i) => i.id)
    clearForm()
    step.value = 'check'
    beep.play('ok')
    speak(t.value.waitingCheck(who.name))
    emit('performed', { action: props.action, performer: who, at: performedAt.value, values: { ...performerValues.value } })
    return true
  }
  const values = snapshot()
  const who = await signer('checker', method)
  if (!who) return false
  const allowed = checkerAllowed(signedPerformer.value, who, props.checkerRoles)
  if (allowed !== 'ok') {
    showError(allowed === 'self' ? t.value.self : t.value.role(props.checkerRoles.join('、')))
    emit('error', allowed, 'checker')
    return false
  }
  const pair: DualVerifyResult['values'] = {}
  for (const f of props.fields) pair[f.id] = { performer: performerValues.value[f.id] ?? '', checker: values[f.id] ?? '' }
  checkerValues.value = values
  const diff = compareEntries(props.fields, performerValues.value, values)
  if (diff.length) {
    mismatchIds.value = diff
    step.value = 'mismatch'
    clearForm()
    beep.play('ng')
    speak(t.value.mismatch, { politeness: 'assertive' })
    emit('mismatch', diff, pair)
    return false
  }
  const done: DualVerifyResult = {
    action: props.action,
    performer: signedPerformer.value!,
    checker: who,
    performedAt: performedAt.value!,
    verifiedAt: new Date(),
    items: [...performerItems.value],
    values: pair,
  }
  result.value = done
  step.value = 'done'
  clearForm()
  beep.play('done')
  speak(t.value.verifiedBy(who.name))
  emit('verified', done)
  return true
}

/** 不一致後讓覆核人重新讀一次 */
function recheck(): void {
  if (step.value !== 'mismatch') return
  clearForm()
  checkerValues.value = {}
  mismatchIds.value = []
  step.value = 'check'
}

function reset(): void {
  clearForm()
  signedPerformer.value = null
  performedAt.value = null
  performerValues.value = {}
  performerItems.value = []
  checkerValues.value = {}
  mismatchIds.value = []
  result.value = null
  step.value = 'perform'
  emit('reset')
}

// 刷識別證：焦點不在輸入框時也收得到
useScanListener({
  enabled: () => !props.disabled && !busy.value && needCredential.value && (step.value === 'perform' || step.value === 'check'),
  pattern: () => props.pattern,
  onScan: (code) => {
    credential.value = code
    void submit('scan')
  },
})

defineExpose({ submit, recheck, reset, step, result })
</script>
