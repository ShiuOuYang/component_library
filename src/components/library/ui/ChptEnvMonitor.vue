<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-env-monitor>
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" data-env-summary>
      <span v-if="summary.alarm" class="font-medium text-danger">{{ t.countAlarm(summary.alarm) }}</span>
      <span v-if="summary.stale" class="font-medium text-warning">{{ t.countStale(summary.stale) }}</span>
      <span v-if="summary.warn" class="text-warning">{{ t.countWarn(summary.warn) }}</span>
      <span class="text-content-secondary">{{ t.countOk(summary.ok) }}</span>
      <span v-if="summary.nodata" class="text-content-tertiary">{{ t.countNoData(summary.nodata) }}</span>
      <ChptButton
        v-if="unacknowledged.length > 1"
        class="ml-auto"
        size="sm"
        is-outline
        color="secondary"
        icon="notifications_off"
        data-env-ack-all
        @click="acknowledgeAll"
      >{{ t.muteAll }}</ChptButton>
    </div>

    <ul ref="listEl" class="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3" data-env-list>
      <template v-for="{ key, gap, row: v, index } in shown.items" :key="key">
        <li v-if="gap" v-bind="gap"></li>
        <li
          v-else
          class="relative flex flex-col gap-1.5 rounded-lg border-2 bg-surface-primary p-3"
          :class="cardClass(v)"
          :data-sensor="v.sensor.id"
          :data-level="v.level"
          :data-window-row="shown.long ? index : undefined"
          :aria-setsize="shown.long ? views.length : undefined"
          :aria-posinset="shown.long ? index + 1 : undefined"
        >
          <span
            v-if="v.alarming && !v.acknowledged"
            class="pointer-events-none absolute -inset-0.5 rounded-lg ring-4 motion-safe:animate-pulse"
            :class="v.level === 'stale' ? 'ring-warning/40' : 'ring-danger/40'"
            aria-hidden="true"
          />
          <div class="flex items-start gap-2">
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm font-bold text-content-primary">{{ v.sensor.label }}</div>
              <div v-if="v.sensor.group" class="truncate text-xs text-content-tertiary">{{ v.sensor.group }}</div>
            </div>
            <span class="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium" :class="chipClass(v.level)" data-env-level>
              <ChptIcon :size="14" color="current">{{ levelIcon(v.level) }}</ChptIcon>{{ t.level[v.level] }}
            </span>
          </div>

          <div class="flex items-baseline gap-1">
            <span
              class="font-mono text-3xl font-bold tabular-nums"
              :class="valueClass(v.level)"
              :aria-label="valueLabel(v)"
              data-env-value
            >{{ formatEnvValue(v.sensor.value, v.sensor.decimals ?? 1) }}</span>
            <span v-if="v.sensor.unit" class="text-sm text-content-secondary">{{ v.sensor.unit }}</span>
            <span v-if="v.deviation !== 0 && v.level !== 'stale'" class="ml-auto text-xs font-medium text-danger" data-env-deviation>{{ deviationText(v) }}</span>
          </div>

          <svg
            v-if="showTrend && v.trend.points"
            class="h-10 w-full"
            :viewBox="`0 0 ${TREND_W} ${TREND_H}`"
            preserveAspectRatio="none"
            aria-hidden="true"
            data-env-trend
          >
            <rect v-if="v.trend.band" class="text-success" fill="currentColor" fill-opacity="0.1" x="0" :y="v.trend.band.y" :width="TREND_W" :height="v.trend.band.height" />
            <line v-if="v.trend.band && v.sensor.max !== undefined" class="text-danger" stroke="currentColor" stroke-opacity="0.5" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" x1="0" :x2="TREND_W" :y1="v.trend.band.y" :y2="v.trend.band.y" />
            <line v-if="v.trend.band && v.sensor.min !== undefined" class="text-danger" stroke="currentColor" stroke-opacity="0.5" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" x1="0" :x2="TREND_W" :y1="v.trend.band.y + v.trend.band.height" :y2="v.trend.band.y + v.trend.band.height" />
            <polyline :class="v.level === 'stale' ? 'text-content-tertiary' : 'text-accent'" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" :points="v.trend.points" />
          </svg>

          <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-content-tertiary">
            <span v-if="rangeText(v.sensor)" data-env-range>{{ rangeText(v.sensor) }}</span>
            <span v-if="v.age !== null" class="ml-auto tabular-nums" :class="v.level === 'stale' ? 'font-medium text-warning' : ''" data-env-age>{{ t.updated(t.ago(Math.floor(v.age / 1000))) }}</span>
          </div>

          <ChptButton
            v-if="v.alarming && !v.acknowledged"
            size="sm"
            is-outline
            color="danger"
            icon="notifications_off"
            :aria-label="t.muteOne(v.sensor.label)"
            data-env-ack
            @click="acknowledge(v.sensor.id)"
          >{{ t.mute }}</ChptButton>
        </li>
      </template>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptEnvMonitor - 溫溼度監控
 *
 * 無塵室、倉庫、冰箱、乾燥箱等多個感測點：大字讀值、上下限、預警範圍、最近走勢。
 * 超限或太久沒更新（斷線）會警報並重複提醒，直到有人按靜音；回到範圍內自動解除。
 */
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import {
  ENV_LEVEL_RANK,
  envDeviation,
  envLevel,
  envTrend,
  formatEnvValue,
  isEnvAlarm,
  type EnvLevel,
  type EnvSensor,
  type EnvTrendGeometry,
} from '../shared/envMonitor'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowWindow } from '../shared/useRowWindow'

const props = withDefaults(
  defineProps<{
    /** 感測點 */
    sensors: EnvSensor[]
    /** 多久沒更新視為斷線（毫秒）；0 不判斷 */
    staleAfter?: number
    /** 警報中每隔多久再響一次（毫秒）；0 不重複 */
    alarmInterval?: number
    /** 依嚴重程度排序（超限、斷線、預警在前） */
    sortBySeverity?: boolean
    /** 顯示走勢 */
    showTrend?: boolean
    sound?: boolean
  }>(),
  {
    staleAfter: 300_000,
    alarmInterval: 30_000,
    sortBySeverity: false,
    showTrend: true,
    sound: true,
  },
)

const emit = defineEmits<{
  /** 進入超限或斷線；level 為 'alarm' 或 'stale' */
  (e: 'alarm', sensor: EnvSensor, level: EnvLevel): void
  /** 進入預警 */
  (e: 'warn', sensor: EnvSensor): void
  /** 從超限或斷線恢復；from 為原本的狀態 */
  (e: 'recover', sensor: EnvSensor, from: EnvLevel): void
  /** 靜音（確認收到警報） */
  (e: 'acknowledge', sensor: EnvSensor): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.envMonitor)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const TREND_W = 100
const TREND_H = 40

const now = ref(Date.now())
const ticker = setInterval(() => (now.value = Date.now()), 1000)
onBeforeUnmount(() => clearInterval(ticker))

// 已靜音的感測點：回到正常或換成另一種警報時清掉
const acked = shallowRef<ReadonlySet<string>>(new Set())

interface SensorView {
  sensor: EnvSensor
  level: EnvLevel
  alarming: boolean
  acknowledged: boolean
  deviation: number
  age: number | null
  trend: EnvTrendGeometry
}
const levels = computed(() => {
  const map = new Map<string, EnvLevel>()
  for (const s of props.sensors) map.set(s.id, envLevel(s, now.value, props.staleAfter))
  return map
})
const NO_TREND: EnvTrendGeometry = { points: '', band: null, dots: [] }
/** ✅ 走勢只跟讀值有關：不用跟著時鐘每秒、每按一次靜音就全部重算 */
const trends = computed(() => props.sensors.map((sensor) => (props.showTrend ? envTrend(sensor, TREND_W, TREND_H) : NO_TREND)))
const views = computed<SensorView[]>(() => {
  const out = props.sensors.map((sensor, i) => {
    const level = levels.value.get(sensor.id) ?? 'nodata'
    return {
      sensor,
      level,
      alarming: isEnvAlarm(level),
      acknowledged: acked.value.has(sensor.id),
      deviation: envDeviation(sensor),
      age: sensor.updatedAt !== null && sensor.updatedAt !== undefined ? Math.max(0, now.value - sensor.updatedAt) : null,
      trend: trends.value[i],
    }
  })
  if (props.sortBySeverity) out.sort((a, b) => ENV_LEVEL_RANK[a.level] - ENV_LEVEL_RANK[b.level])
  return out
})
const listEl = useTemplateRef<HTMLElement>('listEl')
const shown = useRowWindow({ rows: () => views.value, keyOf: (v) => v.sensor.id, box: () => listEl.value, estimate: () => 170 })
const summary = computed(() => {
  const c: Record<EnvLevel, number> = { ok: 0, warn: 0, alarm: 0, stale: 0, nodata: 0 }
  for (const v of views.value) c[v.level]++
  return c
})
const unacknowledged = computed(() => views.value.filter((v) => v.alarming && !v.acknowledged))

// ---- 狀態變化：警報、預警、恢復
let lastBeep = 0
watch(
  levels,
  (cur, prev) => {
    let fresh = false
    const nextAcked = new Set(acked.value)
    for (const sensor of props.sensors) {
      const level = cur.get(sensor.id) ?? 'nodata'
      const before = prev?.get(sensor.id)
      if (level === before) continue
      if (isEnvAlarm(level)) {
        nextAcked.delete(sensor.id)
        fresh = true
        const value = `${formatEnvValue(sensor.value, sensor.decimals ?? 1)}${sensor.unit ? ` ${sensor.unit}` : ''}`
        speak(level === 'stale' ? t.value.staleAnnounce(sensor.label) : t.value.alarmAnnounce(sensor.label, value), { politeness: 'assertive' })
        emit('alarm', sensor, level)
      } else {
        nextAcked.delete(sensor.id)
        if (before && isEnvAlarm(before)) {
          speak(t.value.recovered(sensor.label))
          emit('recover', sensor, before)
        }
        if (level === 'warn') {
          if (before !== undefined) beep.play('warn')
          speak(t.value.warnAnnounce(sensor.label))
          emit('warn', sensor)
        }
      }
    }
    if (nextAcked.size !== acked.value.size) acked.value = nextAcked
    if (fresh) {
      beep.play('ng')
      lastBeep = now.value
    } else if (props.alarmInterval > 0 && unacknowledged.value.length && now.value - lastBeep >= props.alarmInterval) {
      beep.play('ng')
      lastBeep = now.value
    }
  },
  { immediate: true },
)

/** 一次記完再通知；全部靜音時一個一個來的話，每一個都要把全部的感測點重算一次 */
function mute(pending: SensorView[]): number {
  if (!pending.length) return 0
  acked.value = new Set([...acked.value, ...pending.map((v) => v.sensor.id)])
  for (const v of pending) emit('acknowledge', v.sensor)
  return pending.length
}
const acknowledge = (id: string): boolean => mute(unacknowledged.value.filter((v) => v.sensor.id === id)) > 0
const acknowledgeAll = (): number => mute(unacknowledged.value)

// ---- 顯示
function levelIcon(level: EnvLevel): string {
  if (level === 'alarm') return 'error'
  if (level === 'stale') return 'wifi_off'
  if (level === 'warn') return 'warning'
  if (level === 'nodata') return 'hourglass_empty'
  return 'check_circle'
}
function chipClass(level: EnvLevel): string {
  if (level === 'alarm') return 'bg-danger-subtle text-danger-on-subtle'
  if (level === 'stale' || level === 'warn') return 'bg-warning-subtle text-warning-on-subtle'
  if (level === 'ok') return 'bg-success-subtle text-success-on-subtle'
  return 'bg-surface-tertiary text-content-secondary'
}
function cardClass(v: SensorView): string {
  if (v.level === 'alarm') return v.acknowledged ? 'border-danger-subtle-border' : 'border-danger'
  if (v.level === 'stale') return v.acknowledged ? 'border-dashed border-warning-subtle-border' : 'border-dashed border-warning'
  if (v.level === 'warn') return 'border-warning-subtle-border'
  return 'border-stroke-light'
}
function valueClass(level: EnvLevel): string {
  if (level === 'alarm') return 'text-danger'
  if (level === 'warn') return 'text-warning'
  if (level === 'stale' || level === 'nodata') return 'text-content-tertiary'
  return 'text-content-primary'
}
function rangeText(s: EnvSensor): string {
  const unit = s.unit ? ` ${s.unit}` : ''
  const d = s.decimals ?? 1
  if (s.min !== undefined && s.max !== undefined) return t.value.range(formatEnvValue(s.min, d), formatEnvValue(s.max, d), unit)
  if (s.max !== undefined) return t.value.atMost(formatEnvValue(s.max, d), unit)
  if (s.min !== undefined) return t.value.atLeast(formatEnvValue(s.min, d), unit)
  return ''
}
function deviationText(v: SensorView): string {
  const amount = `${formatEnvValue(Math.abs(v.deviation), v.sensor.decimals ?? 1)}${v.sensor.unit ? ` ${v.sensor.unit}` : ''}`
  return v.deviation > 0 ? t.value.above(amount) : t.value.below(amount)
}
function valueLabel(v: SensorView): string {
  const value = `${formatEnvValue(v.sensor.value, v.sensor.decimals ?? 1)}${v.sensor.unit ? ` ${v.sensor.unit}` : ''}`
  return `${v.sensor.label} ${value}, ${t.value.level[v.level]}`
}

defineExpose({ acknowledge, acknowledgeAll, levels })
</script>
