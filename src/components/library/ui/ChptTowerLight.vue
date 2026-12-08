<template>
  <div
    ref="root"
    role="img"
    :aria-label="summary"
    class="chpt-tower-light inline-flex gap-3"
    :class="[props.orientation === 'horizontal' ? 'items-center' : 'items-start', `chpt-tower-light--${props.size}`]"
    data-tower-light
  >
    <div v-if="props.orientation === 'vertical'" class="flex flex-col items-center" aria-hidden="true">
      <span
        class="chpt-tower-light__cap"
        :class="props.buzzer ? 'chpt-tower-light__cap--buzz' : ''"
        :style="{ '--lamp': COLORS.red }"
        data-tower-buzzer :data-active="props.buzzer || undefined"></span>
      <span
        v-for="lamp in lamps"
        :key="lamp.color"
        class="chpt-tower-light__lamp"
        :class="lamp.mode === 'off' ? '' : `is-${lamp.mode}`"
        :style="lamp.style"
        :data-lamp="lamp.color"
        :data-mode="lamp.mode"
      ></span>
      <span class="chpt-tower-light__base"></span>
      <span class="chpt-tower-light__pole"></span>
    </div>
    <div v-else class="flex items-center gap-1" aria-hidden="true">
      <span
        v-for="lamp in lamps"
        :key="lamp.color"
        class="chpt-tower-light__dot"
        :class="lamp.mode === 'off' ? '' : `is-${lamp.mode}`"
        :style="lamp.style"
        :data-lamp="lamp.color"
        :data-mode="lamp.mode"
      ></span>
      <span v-if="props.buzzer" class="ml-0.5 inline-flex text-danger" data-tower-buzzer data-active="true">
        <ChptIcon :size="dotIcon" color="current" class="chpt-tower-light__buzz-icon">volume_up</ChptIcon>
      </span>
    </div>

    <ul v-if="legendRows.length" class="flex min-w-0 flex-col gap-0.5 text-sm" aria-hidden="true" data-tower-legend>
      <li v-for="row in legendRows" :key="row.color" class="flex items-center gap-1.5" :class="row.mode === 'off' ? 'text-content-tertiary' : 'text-content-primary'">
        <span class="chpt-tower-light__swatch" :style="{ '--lamp': COLORS[row.color] }" :class="row.mode === 'off' ? '' : 'is-on'"></span>
        <span class="truncate">{{ row.meaning || t.colors[row.color] }}</span>
        <span v-if="row.mode === 'blink' || row.mode === 'fast'" class="shrink-0 text-xs text-content-secondary">{{ t.modes[row.mode] }}</span>
      </li>
      <li v-if="props.buzzer" class="flex items-center gap-1.5 text-danger">
        <ChptIcon :size="14" color="current">volume_up</ChptIcon>
        <span>{{ t.buzzer }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { TOWER_LIGHT_PERIOD, towerLightMode, type TowerLightColor, type TowerLightMode, type TowerLightState } from '../shared/towerLight'

/**
 * ChptTowerLight（CHPT 主題） - 三色燈號（塔燈 / 安東燈）
 *
 * 設備牆、產線看板、清單裡的機台狀態：照現場塔燈的樣子顯示紅黃綠（可加藍、白），每一盞可亮、閃爍、快閃。
 * - 燈的顏色照實體硬體（不跟主題變），熄滅的燈仍看得到外框；深色模式一樣清楚
 * - 全頁的閃爍同步（動畫對齊文件時間軸），一面牆幾十台不會亂閃；快閃 2.5 Hz，低於 WCAG 每秒三次的上限
 * - 減少動態效果時不閃，改用虛線外框表示「閃爍」
 * - 整個元件是一張圖（role="img"），名稱是狀態的文字：「SMT-1：紅燈閃爍（異常停機）、蜂鳴器響」
 * - meanings 定義每盞燈的意義，legend 顯示圖例；towerLightPreset('alarm') 取得常用狀態
 */

interface ChptTowerLightProps {
  /** 各燈狀態：{ red: 'blink', green: true } */
  state?: TowerLightState
  /** 由上而下有哪些燈 */
  lamps?: TowerLightColor[]
  /** 每盞燈代表什麼（圖例與報讀用） */
  meanings?: Partial<Record<TowerLightColor, string>>
  /** 蜂鳴器響 */
  buzzer?: boolean
  /** 圖例：none 不顯示、active 只列亮著的、all 全部 */
  legend?: 'none' | 'active' | 'all'
  size?: 'sm' | 'md' | 'lg'
  /** vertical 塔燈；horizontal 一排圓點（放表格、清單） */
  orientation?: 'vertical' | 'horizontal'
  /** 設備名稱（放進無障礙名稱） */
  label?: string
  /** 狀態改變時報讀（整面牆很多台時請只開重要的） */
  announce?: boolean
}

const props = withDefaults(defineProps<ChptTowerLightProps>(), {
  state: () => ({}),
  lamps: () => ['red', 'yellow', 'green'],
  meanings: () => ({}),
  buzzer: false,
  legend: 'none',
  size: 'md',
  orientation: 'vertical',
  label: '',
  announce: false,
})

const i18n = useLocale()
const t = computed(() => i18n.value.towerLight)

/** 實體燈的顏色（不隨主題變） */
const COLORS: Record<TowerLightColor, string> = {
  red: '239 68 68',
  yellow: '245 158 11',
  green: '34 197 94',
  blue: '59 130 246',
  white: '226 232 240',
}

const lamps = computed(() =>
  props.lamps.map((color) => {
    const mode: TowerLightMode = towerLightMode(props.state, color)
    const style: Record<string, string> = { '--lamp': COLORS[color] }
    if (mode === 'blink' || mode === 'fast') style.animationDuration = `${TOWER_LIGHT_PERIOD[mode]}ms`
    return { color, mode, style }
  }),
)

/**
 * 全頁同步閃：CSS 動畫從元素套上樣式那一刻起算，不同時間變成閃爍的燈會錯開。
 * 把每個動畫的 startTime 設成文件時間軸的 0，週期相同的就一定同相位。
 */
const root = useTemplateRef<HTMLElement>('root')
function syncPhase(): void {
  const el = root.value
  if (!el) return
  for (const lamp of el.querySelectorAll<HTMLElement>('.is-blink, .is-fast, .chpt-tower-light__cap--buzz, .chpt-tower-light__buzz-icon')) {
    for (const anim of lamp.getAnimations?.() ?? []) {
      try {
        anim.startTime = 0
      } catch {
        /* 動畫已取消 */
      }
    }
  }
}
onMounted(syncPhase)
watch([lamps, () => props.buzzer], syncPhase, { flush: 'post' })

const legendRows = computed(() => {
  if (props.legend === 'none') return []
  return lamps.value
    .filter((l) => props.legend === 'all' || l.mode !== 'off')
    .map((l) => ({ color: l.color, mode: l.mode, meaning: props.meanings[l.color] }))
})

const summary = computed(() => {
  const parts = lamps.value
    .filter((l) => l.mode !== 'off')
    .map((l) => t.value.lamp(t.value.colors[l.color], t.value.modes[l.mode], props.meanings[l.color]))
  if (props.buzzer) parts.push(t.value.buzzer)
  if (!parts.length) parts.push(t.value.allOff)
  return t.value.summary(props.label || t.value.region, parts)
})

const dotIcon = computed(() => (props.size === 'lg' ? 22 : props.size === 'sm' ? 14 : 18))

watch(summary, (text, old) => {
  if (!props.announce || text === old) return
  const urgent = props.buzzer || lamps.value.some((l) => l.color === 'red' && l.mode !== 'off')
  speak(text, { politeness: urgent ? 'assertive' : 'polite' })
})
</script>

<style scoped>
.chpt-tower-light {
  --tl-w: 1.5rem;
  --tl-h: 1.125rem;
  --tl-dot: 0.875rem;
}
.chpt-tower-light--sm {
  --tl-w: 1rem;
  --tl-h: 0.75rem;
  --tl-dot: 0.625rem;
}
.chpt-tower-light--lg {
  --tl-w: 2.25rem;
  --tl-h: 1.625rem;
  --tl-dot: 1.25rem;
}

/* 燈：熄滅時是暗的有色玻璃，亮時發光 */
.chpt-tower-light__lamp,
.chpt-tower-light__dot {
  display: block;
  background: rgb(var(--lamp) / 0.16);
  box-shadow: inset 0 0 0 1px rgb(var(--lamp) / 0.45);
}
.chpt-tower-light__lamp {
  width: var(--tl-w);
  height: var(--tl-h);
  margin-top: 1px;
  border-radius: 2px;
}
.chpt-tower-light__dot {
  width: var(--tl-dot);
  height: var(--tl-dot);
  border-radius: 9999px;
}
.is-on,
.is-blink,
.is-fast {
  background: rgb(var(--lamp));
  box-shadow:
    inset 0 0 0 1px rgb(var(--lamp)),
    inset 0 -0.25rem 0.375rem rgb(0 0 0 / 0.18),
    0 0 0.625rem 0.125rem rgb(var(--lamp) / 0.55);
}
@media (prefers-reduced-motion: no-preference) {
  .is-blink,
  .is-fast {
    animation-name: chpt-tower-blink;
    animation-timing-function: steps(1, end);
    animation-iteration-count: infinite;
  }
  .chpt-tower-light__cap--buzz,
  .chpt-tower-light__buzz-icon {
    animation: chpt-tower-buzz 0.5s ease-in-out infinite alternate;
  }
}
/* 減少動態效果：不閃，以虛線外框表示閃爍 */
@media (prefers-reduced-motion: reduce) {
  .is-blink,
  .is-fast {
    outline: 2px dashed rgb(var(--lamp));
    outline-offset: 2px;
  }
}
@keyframes chpt-tower-blink {
  50% {
    background: rgb(var(--lamp) / 0.16);
    box-shadow: inset 0 0 0 1px rgb(var(--lamp) / 0.45);
  }
}
@keyframes chpt-tower-buzz {
  to {
    opacity: 0.45;
  }
}

/* 塔燈的頂蓋（蜂鳴器）、底座、立柱 */
.chpt-tower-light__cap {
  display: block;
  width: calc(var(--tl-w) * 0.7);
  height: calc(var(--tl-h) * 0.45);
  border-radius: 9999px 9999px 2px 2px;
  background: rgb(var(--t-content-tertiary, 148 163 184));
}
.chpt-tower-light__cap--buzz {
  background: rgb(var(--lamp));
}
.chpt-tower-light__base {
  display: block;
  width: calc(var(--tl-w) + 4px);
  height: calc(var(--tl-h) * 0.4);
  margin-top: 1px;
  border-radius: 2px;
  background: rgb(var(--t-content-secondary, 100 116 139));
}
.chpt-tower-light__pole {
  display: block;
  width: calc(var(--tl-w) * 0.3);
  height: calc(var(--tl-h) * 0.8);
  background: rgb(var(--t-content-tertiary, 148 163 184));
}
.chpt-tower-light__swatch {
  display: inline-block;
  flex-shrink: 0;
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 9999px;
  background: rgb(var(--lamp) / 0.2);
  box-shadow: inset 0 0 0 1px rgb(var(--lamp) / 0.6);
}
.chpt-tower-light__swatch.is-on {
  background: rgb(var(--lamp));
}
</style>
