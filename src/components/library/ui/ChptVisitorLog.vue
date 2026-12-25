<template>
  <div class="flex flex-col gap-3" data-chpt-visitor-log>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-visitor-summary>{{ t.summary(summary.onSite, summary.left) }}</span>
      <span v-if="summary.overstay" class="text-sm font-medium text-danger" data-visitor-overstay-count>{{ t.overstayCount(summary.overstay) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-visitor-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-visitor-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : 'badge' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : t.prompt }}</span>
      </p>
      <form v-if="!disabled" class="flex flex-col gap-3" data-visitor-form @submit.prevent="submit">
        <div class="grid gap-2" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 11rem), 1fr))' }">
          <ChptInput v-model="form.name" size="sm" full-width :label="t.name" data-visitor-name />
          <ChptInput v-model="form.company" size="sm" full-width :label="t.company" data-visitor-company />
          <ChptInput v-model="form.host" size="sm" full-width :label="t.host" data-visitor-host />
          <ChptInput v-model="form.badge" code size="sm" full-width :label="t.badge" prefix-icon="badge" data-visitor-badge />
          <ChptInput v-model="form.purpose" size="sm" full-width :label="t.purpose" data-visitor-purpose />
        </div>
        <div v-if="requireBriefing" class="flex flex-col gap-1 rounded-md border border-stroke-light bg-surface-primary p-2" data-visitor-briefing>
          <ul v-if="briefing.length" class="list-disc pl-5 text-sm text-content-secondary">
            <li v-for="(line, i) in briefing" :key="i" class="break-words">{{ line }}</li>
          </ul>
          <ChptCheckbox v-model="briefedModel" :items="[{ label: t.briefed, value: 'ok' }]" data-visitor-briefed />
        </div>
        <div class="flex flex-wrap gap-2">
          <ChptButton type="submit" size="sm" color="primary" icon="login" data-visitor-submit>{{ t.checkIn }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-visitor-clear @click="clear()">{{ t.clear }}</ChptButton>
        </div>
      </form>
    </div>

    <section class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.onSite" data-visitor-on-site>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.onSiteCount(here.length) }}</h4>
      <p v-if="!here.length" class="px-3 py-3 text-sm text-content-tertiary">{{ t.nobody }}</p>
      <ul v-else class="divide-y divide-stroke-light text-sm">
        <li v-for="v in here" :key="v.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2" :data-visitor="v.badge" :data-overstay="over(v) || undefined">
          <span class="min-w-[12rem] flex-1">
            <span class="block break-words font-medium text-content-primary">{{ v.name }}<template v-if="v.company"> · {{ v.company }}</template></span>
            <span class="block break-words text-xs text-content-secondary">{{ t.visiting(v.host) }}<template v-if="v.purpose"> · {{ v.purpose }}</template></span>
          </span>
          <span class="ml-auto flex shrink-0 flex-col items-end">
            <span class="font-mono text-xs text-content-secondary">{{ v.badge }}</span>
            <span class="whitespace-nowrap text-xs tabular-nums" :class="over(v) ? 'font-medium text-danger' : 'text-content-tertiary'" :data-visitor-stay="v.badge">{{ t.since(clock(v.inAt), stayMinutes(v, now)) }}</span>
          </span>
          <ChptButton v-if="!disabled" size="sm" is-outline color="secondary" icon="logout" :aria-label="t.checkOutLabel(v.name)" :data-visitor-out="v.badge" @click="checkOut(v.badge)">{{ t.checkOut }}</ChptButton>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptVisitorLog - 訪客登記
 *
 * 訪客入廠時填姓名、公司、受訪人與訪客證號並確認安全須知；離廠時刷訪客證（或按離廠）歸還。
 * 擋下證號重複使用與沒確認安全須知；列出在廠訪客與停留時間，超過 max-stay 的標紅。
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptCheckbox from './ChptCheckbox.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkVisitorIn,
  findVisitorByBadge,
  isOverstay,
  onSiteVisitors,
  stayMinutes,
  visitorSummary,
  type VisitorForm,
  type VisitorRejectKind,
  type VisitorVisit,
} from '../shared/visitorLog'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 訪客紀錄（v-model） */
    modelValue: VisitorVisit[]
    /** 安全須知（每行一條）；顯示在確認勾選上方 */
    briefing?: string[]
    /** 入廠前必須勾選已確認安全須知 */
    requireBriefing?: boolean
    /** 停留超過幾分鐘標為逾時（0 不標） */
    maxStay?: number
    title?: string
    listen?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    briefing: () => [],
    requireBriefing: true,
    maxStay: 480,
    title: '',
    listen: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', visits: VisitorVisit[]): void
  /** 入廠登記 */
  (e: 'check-in', visit: VisitorVisit): void
  /** 離廠 */
  (e: 'check-out', visit: VisitorVisit): void
  /** 被擋下 */
  (e: 'reject', kind: VisitorRejectKind, detail: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.visitorLog)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<VisitorVisit[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: VisitorVisit[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  tick = setInterval(() => (now.value = Date.now()), 30_000)
})
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const here = computed(() => onSiteVisitors(list.value))
const summary = computed(() => visitorSummary(list.value, now.value, props.maxStay))
const over = (v: VisitorVisit) => isOverstay(v, now.value, props.maxStay)

const empty = () => ({ name: '', company: '', host: '', badge: '', purpose: '' })
const form = reactive(empty())
const briefedModel = ref<Array<string | number | boolean>>([])
function clear(): void {
  Object.assign(form, empty())
  briefedModel.value = []
}

const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const
const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
const tone = computed<keyof typeof TONE>(() => (flash.value ? (flash.value.ok ? 'success' : 'danger') : 'neutral'))

function reject(kind: VisitorRejectKind, detail: string): null {
  beep.play('ng')
  const text =
    kind === 'noName' ? t.value.noName
    : kind === 'noHost' ? t.value.noHost
    : kind === 'noBadge' ? t.value.noBadge
    : kind === 'badgeInUse' ? t.value.badgeInUse(detail)
    : kind === 'notBriefed' ? t.value.notBriefed
    : t.value.unknownBadge(detail)
  show(text, false)
  emit('reject', kind, detail)
  return null
}

let seq = 0
/** 入廠登記 */
function checkIn(input: VisitorForm): VisitorVisit | null {
  if (props.disabled) return null
  const kind = checkVisitorIn(list.value, input, props.requireBriefing)
  if (kind) return reject(kind, kind === 'badgeInUse' ? input.badge.trim() : '')
  const at = Date.now()
  now.value = at
  seq += 1
  const company = input.company?.trim()
  const purpose = input.purpose?.trim()
  const visit: VisitorVisit = {
    id: `VIS${at}-${seq}`,
    name: input.name.trim(),
    ...(company ? { company } : {}),
    host: input.host.trim(),
    badge: input.badge.trim(),
    ...(purpose ? { purpose } : {}),
    briefed: !!input.briefed,
    inAt: at,
  }
  commit([...list.value, visit])
  emit('check-in', visit)
  beep.play('ok')
  show(t.value.checkedIn(visit.name, visit.badge), true)
  return visit
}

/** 離廠（依訪客證號） */
function checkOut(badge: string): VisitorVisit | null {
  if (props.disabled) return null
  const old = findVisitorByBadge(list.value, badge)
  if (!old) return reject('unknownBadge', badge.trim())
  const at = Date.now()
  now.value = at
  const visit: VisitorVisit = { ...old, outAt: at }
  commit(list.value.map((v) => (v === old ? visit : v)))
  emit('check-out', visit)
  beep.play('done')
  show(t.value.checkedOut(visit.name, stayMinutes(visit, at)), true)
  return visit
}

/** 掃描訪客證：在廠的就離廠，否則填進證號欄位 */
function scan(raw: string): VisitorVisit | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  if (findVisitorByBadge(list.value, code)) return checkOut(code)
  form.badge = code
  beep.play('ok')
  return null
}

function submit(): void {
  if (checkIn({ ...form, briefed: briefedModel.value.includes('ok') })) clear()
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
  if (tick) clearInterval(tick)
})

defineExpose({ checkIn, checkOut, scan, clear, summary })
</script>
