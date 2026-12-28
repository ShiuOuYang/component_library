<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" :data-state="operator ? result.status : 'idle'" data-chpt-qualification-gate>
    <!-- 作業員 / 工站 -->
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <ChptIcon :size="28" color="accent" class="shrink-0">badge</ChptIcon>
      <div class="min-w-0 flex-1">
        <template v-if="operator">
          <div class="truncate text-lg font-bold text-content-primary" data-qual-operator>{{ operator.name }}</div>
          <div class="font-mono text-xs text-content-secondary">{{ operator.id }}</div>
        </template>
        <div v-else class="text-base text-content-secondary" data-qual-empty>{{ t.noOperator }}</div>
      </div>
      <span v-if="station" class="rounded-full bg-surface-tertiary px-2 py-0.5 text-sm text-content-secondary" data-qual-station>{{ t.station(station) }}</span>
    </div>

    <!-- 結果 -->
    <div v-if="operator" class="flex items-start gap-2 rounded-lg border-2 p-3" :class="bannerClass" role="status" data-qual-banner>
      <ChptIcon :size="24" color="current" class="shrink-0">{{ result.status === 'ok' ? 'verified_user' : result.status === 'warn' ? 'warning' : 'gpp_bad' }}</ChptIcon>
      <div class="min-w-0 text-base font-bold" data-qual-message>{{ message }}</div>
    </div>

    <!-- 各項要求 -->
    <ul v-if="requirements.length" class="flex flex-col divide-y divide-stroke-light rounded-lg border border-stroke-light" :aria-label="t.requirements(requirements.length)" data-qual-list>
      <li
        v-for="item in result.items"
        :key="item.requirement.skill"
        class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
        :data-qual-item="item.requirement.skill"
        :data-status="operator ? item.status : undefined"
      >
        <ChptIcon :size="20" class="shrink-0" :color="operator ? statusRole(item) : 'content-tertiary'">{{ operator ? statusIcon[item.status] : 'radio_button_unchecked' }}</ChptIcon>
        <div class="min-w-0 flex-1 basis-40">
          <div class="text-sm font-medium text-content-primary">
            {{ item.requirement.name || item.requirement.skill }}
            <span v-if="item.requirement.required === false" class="ml-1 text-xs font-normal text-content-tertiary">{{ t.optional }}</span>
          </div>
          <div v-if="operator && detail(item)" class="text-xs" :class="item.status === 'ok' ? 'text-content-secondary' : statusColor(item)">{{ detail(item) }}</div>
        </div>
        <div class="flex items-center gap-1 sr-only-parent" :title="t.level(item.level, item.needed)" data-qual-level>
          <span class="sr-only">{{ t.level(item.level, item.needed) }}</span>
          <span
            v-for="n in maxLevel"
            :key="n"
            class="h-2.5 w-2.5 rounded-sm border"
            :class="[
              operator && n <= item.level ? (item.level >= item.needed ? 'border-success bg-success' : 'border-warning bg-warning') : 'border-stroke-dark',
              n === item.needed ? 'ring-1 ring-content-secondary ring-offset-1 ring-offset-surface-primary' : '',
            ]"
            aria-hidden="true"
          />
        </div>
        <span v-if="operator" class="w-16 text-right text-xs font-medium" :class="statusColor(item)">{{ t.statusLabel[item.status] }}</span>
      </li>
    </ul>

    <!-- 動作 -->
    <div v-if="operator && !disabled && (confirmable || (allowOverride && result.status === 'blocked'))" class="flex flex-wrap justify-end gap-2">
      <ChptButton v-if="allowOverride && result.status === 'blocked'" size="sm" is-outline color="warning" icon="admin_panel_settings" data-qual-override @click="emit('override', result)">
        {{ t.override }}
      </ChptButton>
      <ChptButton v-if="confirmable" size="sm" icon="play_arrow" :disabled="result.status === 'blocked'" data-qual-confirm @click="confirm">{{ t.confirm }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptQualificationGate - 上崗資格檢查
 *
 * 作業員刷卡後對照工站要求的技能 / 證照：沒有、等級不夠、證照過期就不能開始作業；快到期提醒。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkQualification,
  type OperatorSkills,
  type QualificationItem,
  type QualificationItemStatus,
  type QualificationRequirement,
  type QualificationResult,
} from '../shared/qualification'
import { useKeepFocus } from '../shared/useKeepFocus'
import { sameContent } from '../shared/sameRow'

export interface ChptQualificationGateProps {
  /** 目前作業員（例如 useOperator 的 operator）；null 時顯示請刷卡 */
  operator?: { id: string; name: string } | null
  /** 作業員的技能：技能代碼 → { level, expiresAt? } 或直接寫等級 */
  skills?: OperatorSkills
  /** 工站要求 */
  requirements: QualificationRequirement[]
  /** 工站名稱 */
  station?: string
  /** 幾天內到期提醒（預設 30） */
  warnDays?: number
  /** 要求沒寫等級時要幾級（預設 3） */
  defaultLevel?: number
  /** 等級最高幾級（顯示用，預設 4） */
  maxLevel?: number
  /** 現在時間（測試或回放用）；null 用系統時間 */
  now?: number | Date | null
  /** 顯示「開始作業」按鈕 */
  confirmable?: boolean
  /** 不合格時顯示「主管放行」按鈕（送出 override，由你接 ChptAuthorize） */
  allowOverride?: boolean
  sound?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptQualificationGateProps>(), {
  operator: null,
  skills: () => ({}),
  station: '',
  warnDays: 30,
  defaultLevel: 3,
  maxLevel: 4,
  now: null,
  confirmable: true,
  allowOverride: false,
  sound: true,
  disabled: false,
})

const emit = defineEmits<{
  /** 作業員或檢查結果改變 */
  (e: 'change', result: QualificationResult): void
  /** 按「開始作業」（沒有擋下的項目時） */
  (e: 'confirm', result: QualificationResult): void
  /** 按「主管放行」 */
  (e: 'override', result: QualificationResult): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.qualificationGate)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

// 沒給 now 時每分鐘更新，證照在畫面開著時到期也會反映
const tick = ref(Date.now())
const timer = setInterval(() => (tick.value = Date.now()), 60_000)
onBeforeUnmount(() => clearInterval(timer))
const nowMs = computed(() => (props.now === null ? tick.value : props.now instanceof Date ? props.now.getTime() : props.now))

const result = computed(() =>
  checkQualification(props.operator ? props.skills : {}, props.requirements, {
    now: nowMs.value,
    warnDays: props.warnDays,
    defaultLevel: props.defaultLevel,
  }),
)

const df = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' })
const dateText = (ms: number): string => df.format(ms)

const statusIcon: Record<QualificationItemStatus, string> = {
  ok: 'check_circle',
  expiring: 'schedule',
  missing: 'cancel',
  low: 'trending_down',
  expired: 'event_busy',
}
function statusRole(item: QualificationItem): 'success' | 'warning' | 'danger' {
  if (item.status === 'ok') return 'success'
  return item.status === 'expiring' || !item.blocking ? 'warning' : 'danger'
}
function statusColor(item: QualificationItem): string {
  if (item.status === 'ok') return 'text-success'
  if (item.status === 'expiring' || !item.blocking) return 'text-warning'
  return 'text-danger'
}
function detail(item: QualificationItem): string {
  if (item.status === 'low') return t.value.level(item.level, item.needed)
  if (item.expiresAt === null) return ''
  if (item.status === 'expired') return t.value.expiredOn(dateText(item.expiresAt))
  if (item.status === 'expiring') return t.value.expiresIn(Math.max(item.daysLeft ?? 0, 0), dateText(item.expiresAt))
  return t.value.validUntil(dateText(item.expiresAt))
}
const names = (items: QualificationItem[]): string => items.map((i) => i.requirement.name || i.requirement.skill).join(t.value.separator)

const message = computed(() => {
  const r = result.value
  if (r.status === 'blocked') return t.value.blocked(names(r.blocking))
  if (r.status === 'warn') return t.value.warn(names(r.warnings))
  return t.value.ok
})
const bannerClass = computed(() =>
  result.value.status === 'ok'
    ? 'border-success-subtle-border bg-success-subtle text-success-on-subtle'
    : result.value.status === 'warn'
      ? 'border-warning-subtle-border bg-warning-subtle text-warning-on-subtle'
      : 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle',
)

// 換人時提示；同一個人結果改變（例如證照到期）也送出 change
watch(
  [() => props.operator?.id ?? null, result] as const,
  ([id, now], [before, was]) => {
    // 🔧 時間走了一分鐘、同樣的證照又抓了一次：結果沒變就不送
    if (id === before && sameContent(now, was)) return
    emit('change', now)
    if (!id || !props.operator || before === id) return
    const name = props.operator.name
    if (result.value.status === 'blocked') {
      beep.play('ng')
      speak(t.value.announceBlocked(name, names(result.value.blocking)), { politeness: 'assertive' })
    } else {
      beep.play('ok')
      speak(result.value.status === 'warn' ? t.value.announceWarn(name, names(result.value.warnings)) : t.value.announceOk(name))
    }
  },
  { immediate: true },
)

function confirm(): void {
  if (props.disabled || !props.operator || result.value.status === 'blocked') return
  emit('confirm', result.value)
}

defineExpose({ result, confirm })
</script>
