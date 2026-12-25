<template>
  <div class="flex flex-col gap-3" data-chpt-route-interlock :data-phase="phase">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ stationName(station) }}</span>
      <span class="text-sm text-content-secondary" data-route-counts>{{ t.counts(stats.pass, stats.fail) }}<template v-if="stats.firstPassYield !== null"> · {{ t.fpy(pct(stats.firstPassYield)) }}</template></span>
    </div>

    <ol class="flex flex-wrap items-center gap-1.5" :aria-label="t.route" data-route-stations>
      <li
        v-for="(p, i) in stationsView"
        :key="p.station.id"
        class="flex items-center gap-1.5"
        :data-route-station="p.station.id"
        :data-status="p.status"
      >
        <ChptIcon v-if="i > 0" :size="16" color="content-tertiary">chevron_right</ChptIcon>
        <span class="flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium" :class="stationClass(p)">
          <ChptIcon v-if="p.status !== 'pending'" :size="14" color="current">{{ p.status === 'pass' ? 'check' : 'close' }}</ChptIcon>
          {{ stationName(p.station.id) }}<template v-if="p.station.optional"> {{ t.optional }}</template>
        </span>
      </li>
    </ol>

    <div
      class="flex flex-col gap-3 rounded-lg border p-4"
      :class="panelClass"
      role="status"
      data-route-panel
    >
      <p class="flex items-start gap-2 text-lg font-semibold" :class="textClass" data-route-message>
        <ChptIcon :size="28" :color="iconColor">{{ icon }}</ChptIcon>
        <span class="min-w-0 flex-1">
          <span v-if="serial" class="block break-words font-mono text-base text-content-primary" data-route-serial>{{ serial }}</span>
          {{ message }}
        </span>
      </p>
      <div v-if="phase === 'result'" class="flex flex-wrap gap-2">
        <ChptButton color="success" icon="check_circle" size="lg" class="min-w-[8rem] flex-1" :disabled="disabled" data-route-pass @click="record('pass')">{{ t.pass }}</ChptButton>
        <ChptButton color="danger" icon="cancel" size="lg" class="min-w-[8rem] flex-1" :disabled="disabled" data-route-fail @click="record('fail')">{{ t.fail }}</ChptButton>
        <ChptButton is-outline color="secondary" icon="close" size="lg" data-route-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
      </div>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-route-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="showRecent && recent.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.recentTitle" data-route-recent>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.recentTitle }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="p in recent" :key="p.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5" :data-route-record="p.serial">
          <span class="font-mono text-xs text-content-tertiary">{{ time(p.at) }}</span>
          <span class="min-w-[6rem] flex-1 break-words font-mono text-content-primary">{{ p.serial }}</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="p.result === 'pass' ? 'bg-success-subtle text-success-on-subtle' : 'bg-danger-subtle text-danger-on-subtle'">
            {{ p.result === 'pass' ? t.pass : t.fail }}
          </span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptRouteInterlock - 過站檢查
 *
 * 在工站掃序號：依途程檢查前面的必經站都是良品、最後一次不是不良、這一站還沒過，
 * 不符合就擋下並說明原因（跳了哪幾站、哪一站不良）；通過後判定良品或不良並記錄。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkRoute,
  routeProgress,
  summarizeStation,
  type RouteBlockKind,
  type RouteCheck,
  type RoutePass,
  type RouteResult,
  type RouteStation,
} from '../shared/routeInterlock'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 過站紀錄（v-model；要包含掃描序號的歷史） */
    modelValue: RoutePass[]
    /** 途程：工站依序 */
    route: RouteStation[]
    /** 目前這一站的 id */
    station: string
    /** 'ask'：檢查通過後選良品或不良；'pass'：掃描通過直接記良品 */
    resultMode?: 'ask' | 'pass'
    /** 允許同一站重複過站 */
    allowRepeat?: boolean
    /** 統計起點（epoch ms，例如班別開始） */
    since?: number | null
    /** 記錄的人 */
    operator?: string
    /** 顯示本站最近紀錄 */
    showRecent?: boolean
    /** 最近紀錄最多幾筆 */
    recentMax?: number
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    resultMode: 'ask',
    allowRepeat: false,
    since: null,
    operator: '',
    showRecent: true,
    recentMax: 6,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', passes: RoutePass[]): void
  /** 掃描後的檢查結果 */
  (e: 'check', serial: string, check: RouteCheck): void
  /** 被擋下：工站不在途程、跳站、前面不良、重複過站 */
  (e: 'block', kind: RouteBlockKind, serial: string, check: RouteCheck): void
  /** 記錄本站結果 */
  (e: 'record', pass: RoutePass): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.routeInterlock)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<RoutePass[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

type Phase = 'idle' | 'result' | 'blocked' | 'recorded'
const phase = ref<Phase>('idle')
const serial = ref('')
const check = shallowRef<RouteCheck | null>(null)
const lastResult = ref<RouteResult | null>(null)

const stats = computed(() => summarizeStation(list.value, props.station, props.since ?? -Infinity))
const recent = computed(() =>
  list.value
    .filter((p) => p.station === props.station)
    .sort((a, b) => b.at - a.at)
    .slice(0, Math.max(0, props.recentMax)),
)
const stationsView = computed(() =>
  serial.value ? routeProgress(props.route, list.value, serial.value) : props.route.map((station) => ({ station, status: 'pending' as const, last: null })),
)

function stationName(id: string): string {
  return props.route.find((s) => s.id === id)?.name ?? id
}
function stationClass(p: { station: RouteStation; status: string }): string {
  const here = p.station.id === props.station
  const missing = check.value?.missing?.includes(p.station.id)
  if (missing) return 'border-danger bg-danger-subtle text-danger-on-subtle'
  if (p.status === 'fail') return 'border-danger bg-danger-subtle text-danger-on-subtle'
  if (p.status === 'pass') return 'border-success bg-success-subtle text-success-on-subtle'
  if (here) return 'border-accent bg-accent-subtle text-content-primary ring-2 ring-stroke-focus'
  return 'border-stroke-light bg-surface-primary text-content-secondary'
}

const pad = (n: number) => String(n).padStart(2, '0')
function time(at: number): string {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const pct = (r: number) => `${Math.round(r * 1000) / 10}%`

function blockText(c: RouteCheck): string {
  switch (c.kind) {
    case 'station':
      return t.value.notOnRoute(props.station)
    case 'skipped':
      return t.value.skipped((c.missing ?? []).map(stationName).join('、'))
    case 'failed':
      return t.value.failedAt(stationName(c.last!.station))
    case 'repeat':
      return t.value.repeat(time(c.last!.at))
    default:
      return ''
  }
}

const message = computed(() => {
  if (phase.value === 'idle') return t.value.scan
  if (phase.value === 'blocked' && check.value) return blockText(check.value)
  if (phase.value === 'result') return t.value.chooseResult
  return lastResult.value === 'pass' ? t.value.recordedPass : t.value.recordedFail
})
const icon = computed(() => {
  if (phase.value === 'blocked') return 'block'
  if (phase.value === 'result') return 'task_alt'
  if (phase.value === 'recorded') return lastResult.value === 'pass' ? 'check_circle' : 'cancel'
  return 'qr_code_scanner'
})
const tone = computed<'danger' | 'success' | 'info' | 'neutral'>(() => {
  if (phase.value === 'blocked') return 'danger'
  if (phase.value === 'result') return 'info'
  if (phase.value === 'recorded') return lastResult.value === 'pass' ? 'success' : 'danger'
  return 'neutral'
})
const panelClass = computed(
  () =>
    ({
      danger: 'border-danger bg-danger-subtle',
      success: 'border-success bg-success-subtle',
      info: 'border-info bg-info-subtle',
      neutral: 'border-stroke-light bg-surface-secondary',
    })[tone.value],
)
const textClass = computed(
  () =>
    ({
      danger: 'text-danger-on-subtle',
      success: 'text-success-on-subtle',
      info: 'text-info-on-subtle',
      neutral: 'text-content-secondary',
    })[tone.value],
)
const iconColor = computed(() => (tone.value === 'neutral' ? 'content-tertiary' : tone.value))

let seq = 0
function write(result: RouteResult): RoutePass {
  const at = Date.now()
  seq += 1
  const p: RoutePass = { id: `${serial.value}-${props.station}-${at}-${seq}`, serial: serial.value, station: props.station, result, at, ...(props.operator ? { by: props.operator } : {}) }
  const next = [...list.value, p]
  list.value = next
  emit('update:modelValue', next)
  emit('record', p)
  lastResult.value = result
  phase.value = 'recorded'
  return p
}

/** 掃描序號並檢查 */
function scan(raw: string): RouteCheck | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  serial.value = code
  const c = checkRoute(props.route, list.value, code, props.station, props.allowRepeat)
  check.value = c
  emit('check', code, c)
  if (!c.ok) {
    phase.value = 'blocked'
    beep.play('ng')
    speak(blockText(c), { politeness: 'assertive' })
    emit('block', c.kind!, code, c)
    return c
  }
  if (props.resultMode === 'pass') {
    write('pass')
    beep.play('ok')
    speak(t.value.recordedPass)
    return c
  }
  phase.value = 'result'
  beep.play('tap')
  speak(t.value.chooseResult)
  return c
}

/** 記錄本站結果（檢查通過後） */
function record(result: RouteResult): RoutePass | null {
  if (phase.value !== 'result' || props.disabled) return null
  const p = write(result)
  beep.play(result === 'pass' ? 'ok' : 'warn')
  speak(result === 'pass' ? t.value.recordedPass : t.value.recordedFail)
  return p
}

/** 取消這次掃描 */
function cancel(): void {
  phase.value = 'idle'
  serial.value = ''
  check.value = null
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

watch(
  () => props.station,
  () => cancel(),
)

onBeforeUnmount(() => cancel())

defineExpose({ scan, record, cancel, serial, check, phase })
</script>
