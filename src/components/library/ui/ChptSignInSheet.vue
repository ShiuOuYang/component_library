<template>
  <div class="flex flex-col gap-3" data-chpt-sign-in-sheet :data-present="status.present">
    <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-signin-summary>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
        <span class="text-sm tabular-nums text-content-secondary" data-signin-start>{{ t.startAt(clock(startAt), graceMinutes) }}</span>
      </div>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
        <span class="text-2xl font-semibold tabular-nums text-content-primary" data-signin-count>{{ status.present }} / {{ status.expected }}</span>
        <span class="tabular-nums text-content-secondary" data-signin-rate>{{ t.rate(Math.round(status.rate * 100)) }}</span>
        <span v-if="status.late" class="font-medium text-warning-on-subtle" data-signin-late>{{ t.lateCount(status.late) }}</span>
        <span v-if="status.walkIns" class="text-content-secondary" data-signin-walkins>{{ t.walkInCount(status.walkIns) }}</span>
      </div>
      <div class="h-2 overflow-hidden rounded-full bg-surface-tertiary" role="progressbar" :aria-valuenow="status.present" aria-valuemin="0" :aria-valuemax="status.expected" :aria-label="t.progressLabel">
        <div class="h-full rounded-full transition-all" :class="status.absent.length ? 'bg-accent-solid' : 'bg-success-solid'" :style="{ width: `${status.rate * 100}%` }" />
      </div>
    </div>

    <div class="flex flex-col gap-1" role="status" data-signin-panel>
      <p v-if="flash" class="flex items-center gap-1.5 text-lg font-semibold" :class="flash.tone === 'danger' ? 'text-danger' : flash.tone === 'warning' ? 'text-warning-on-subtle' : 'text-success'" data-signin-message>
        <ChptIcon :size="24" :color="flash.tone">{{ flash.tone === 'danger' ? 'error' : flash.tone === 'warning' ? 'schedule' : 'check_circle' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash.text }}</span>
      </p>
      <p v-else class="flex items-center gap-2 text-base text-content-secondary">
        <ChptIcon :size="22" color="content-tertiary">badge</ChptIcon>{{ status.absent.length ? t.scan : t.allPresent }}
      </p>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="badge" :placeholder="t.manual" :aria-label="t.manual" data-signin-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="status.absent.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.absent" data-signin-absent>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.absent }}（{{ status.absent.length }}）</h4>
      <!-- ✅ 名單沒變就不重畫：輸入工號時，每打一個字都把上千個人比一遍會卡 -->
      <ul v-memo="[status.absent, disabled, allowManualSign, t]" class="flex flex-wrap gap-2 p-3">
        <li v-for="a in status.absent" :key="a.id">
          <button
            type="button"
            class="flex items-center gap-1.5 rounded-full border border-stroke-light bg-surface-secondary px-3 py-1 text-sm text-content-primary hover:border-accent hover:bg-accent-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:opacity-60"
            v-disabled="disabled || !allowManualSign"
            :aria-label="t.signFor(a.name)"
            :data-signin-absent-id="a.id"
            @click="signIn(a.id, true)"
          >
            <span>{{ a.name }}</span>
            <span v-if="a.dept" class="text-xs text-content-tertiary">{{ a.dept }}</span>
          </button>
        </li>
      </ul>
    </section>

    <section v-if="list.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.present" data-signin-present>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.present }}（{{ list.length }}）</h4>
      <ul ref="listEl" class="max-h-72 divide-y divide-stroke-light overflow-y-auto text-sm">
        <template v-for="{ key, gap, row: r, index } in shown.items" :key="key">
          <li v-if="gap" v-bind="gap"></li>
          <li
            v-else
            class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5"
            :data-signin-record="r.id"
            :data-late="r.late || undefined"
            :data-window-row="shown.long ? index : undefined"
            :aria-setsize="shown.long ? reversed.length : undefined"
            :aria-posinset="shown.long ? index + 1 : undefined"
          >
            <span class="font-mono text-xs tabular-nums text-content-tertiary">{{ clock(r.at) }}</span>
            <span class="min-w-[4rem] flex-1 break-words text-content-primary">{{ r.name }}</span>
            <span v-if="r.late" class="rounded-full bg-warning-subtle px-2 py-0.5 text-xs font-medium text-warning-on-subtle">{{ t.late }}</span>
            <span v-if="r.walkIn" class="rounded-full bg-surface-tertiary px-2 py-0.5 text-xs text-content-secondary">{{ t.walkIn }}</span>
            <span v-if="r.manual" class="text-xs text-content-tertiary">{{ t.manualMark }}</span>
            <button
              v-if="!disabled"
              type="button"
              class="flex size-7 shrink-0 items-center justify-center rounded text-content-tertiary hover:bg-surface-tertiary hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
              :aria-label="t.removeLabel(r.name)"
              :data-signin-remove="r.id"
              @click="remove(r.id)"
            >
              <ChptIcon :size="18" color="current">close</ChptIcon>
            </button>
          </li>
        </template>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptSignInSheet - 訓練／會議簽到
 *
 * 依應到名單刷卡（或輸入工號）簽到；超過開始時間加寬限分鐘才到的標為遲到，
 * 不在名單上的人列為名單外。未到的人可以由主持人點名代簽，出席率即時更新。
 */
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { checkSignIn, findAttendee, isLate, signInStatus, type Attendee, type SignInRecord, type SignInRejectKind } from '../shared/signInSheet'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowWindow } from '../shared/useRowWindow'

const props = withDefaults(
  defineProps<{
    /** 簽到紀錄（v-model） */
    modelValue: SignInRecord[]
    /** 應到名單 */
    roster: Attendee[]
    /** 開始時間（epoch 毫秒） */
    startAt: number
    /** 寬限分鐘，超過算遲到 */
    graceMinutes?: number
    /** 名單外的人也可以簽到 */
    allowWalkIn?: boolean
    /** 名單外的人的姓名；沒給時顯示工號 */
    resolveName?: (id: string) => string | null | undefined
    /** 可以點未到的人代簽 */
    allowManualSign?: boolean
    /** 標題 */
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    graceMinutes: 5,
    allowWalkIn: true,
    resolveName: undefined,
    allowManualSign: true,
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: SignInRecord[]): void
  /** 簽到一人 */
  (e: 'sign-in', record: SignInRecord): void
  /** 取消一人的簽到 */
  (e: 'remove', record: SignInRecord): void
  /** 被擋下：重複簽到、不在名單上（不允許名單外時） */
  (e: 'reject', kind: SignInRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.signInSheet)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<SignInRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: SignInRecord[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const status = computed(() => signInStatus(props.roster, list.value))
const reversed = computed(() => [...list.value].reverse())
const listEl = useTemplateRef<HTMLElement>('listEl')
const shown = useRowWindow({ rows: () => reversed.value, keyOf: (r) => r.id, box: () => listEl.value, estimate: () => 41 })
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const flash = shallowRef<{ tone: 'success' | 'warning' | 'danger'; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: 'success' | 'warning' | 'danger'): void {
  flash.value = { text, tone }
  speak(text, tone === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

/** 簽到；manual 為主持人代簽 */
function signIn(raw: string, manual = false): SignInRecord | null {
  const id = raw.trim()
  if (!id || props.disabled) return null
  const kind = checkSignIn(props.roster, list.value, id, props.allowWalkIn)
  const person = findAttendee(props.roster, id)
  if (kind) {
    beep.play('ng')
    const name = person?.name ?? list.value.find((r) => r.id.toUpperCase() === id.toUpperCase())?.name ?? id
    show(kind === 'duplicate' ? t.value.duplicate(name) : t.value.notOnRoster(id), 'danger')
    emit('reject', kind, id)
    return null
  }
  const at = Date.now()
  const late = isLate(at, props.startAt, props.graceMinutes)
  const record: SignInRecord = {
    id: person?.id ?? id,
    name: person?.name ?? props.resolveName?.(id) ?? id,
    at,
    ...(late ? { late: true } : {}),
    ...(person ? {} : { walkIn: true }),
    ...(manual ? { manual: true } : {}),
  }
  commit([...list.value, record])
  emit('sign-in', record)
  beep.play(status.value.absent.length ? 'ok' : 'done')
  show(late ? t.value.signedLate(record.name, Math.ceil((at - props.startAt) / 60_000)) : person ? t.value.signed(record.name) : t.value.signedWalkIn(record.name), late ? 'warning' : 'success')
  return record
}

/** 掃一張卡 */
function scan(code: string): SignInRecord | null {
  return signIn(code)
}

/** 取消一人的簽到 */
function remove(id: string): SignInRecord | null {
  if (props.disabled) return null
  const r = list.value.find((x) => x.id === id)
  if (!r) return null
  commit(list.value.filter((x) => x !== r))
  emit('remove', r)
  show(t.value.removed(r.name), 'success')
  return r
}

const manualCode = ref('')
function submitManual(): void {
  signIn(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, signIn, remove, status })
</script>
