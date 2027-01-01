<template>
  <div class="chpt-slider flex flex-col gap-1" :class="props.fullWidth ? 'w-full' : 'w-64'">
    <div v-if="props.label || props.showValue" class="flex items-center justify-between gap-2">
      <label v-if="props.label" :id="labelId" :for="id" class="text-sm text-content-secondary">
        {{ props.label }}
      </label>
      <span v-if="props.showValue" class="whitespace-nowrap text-sm font-medium tabular-nums text-content-primary">
        {{ displayValue }}
      </span>
    </div>

    <!-- 區間：兩個原生 range 疊在同一條軌道上，只有把手接收指標事件 -->
    <div
      v-if="props.range"
      class="relative"
      :class="hasMarks ? 'pb-5' : ''"
      role="group"
      :aria-labelledby="props.label ? labelId : undefined"
      @pointerdown="onTrackPointerdown"
      @click="onTrackClick"
    >
      <div class="relative h-6">
        <div class="chpt-slider__track" :class="props.disabled ? 'is-disabled' : ''" aria-hidden="true">
          <div class="chpt-slider__fill" :style="rangeFillStyle"></div>
        </div>
        <input
          :id="id"
          ref="lowRef"
          type="range"
          class="chpt-slider__input chpt-slider__input--range w-full"
          :min="props.min"
          :max="props.max"
          :step="props.step"
          :value="pair[0]"
          v-controlled
          v-disabled="props.disabled"
          :aria-label="thumbLabel(t.rangeStart)"
          :aria-valuetext="format(pair[0])"
          :style="{ zIndex: lowOnTop ? 3 : 2 }"
          data-thumb="low"
          @input="onRangeInput(0, $event)"
          @change="onRangeChange(0, $event)"
        />
        <input
          ref="highRef"
          type="range"
          class="chpt-slider__input chpt-slider__input--range w-full"
          :min="props.min"
          :max="props.max"
          :step="props.step"
          :value="pair[1]"
          v-controlled
          v-disabled="props.disabled"
          :aria-label="thumbLabel(t.rangeEnd)"
          :aria-valuetext="format(pair[1])"
          :style="{ zIndex: lowOnTop ? 2 : 3 }"
          data-thumb="high"
          @input="onRangeInput(1, $event)"
          @change="onRangeChange(1, $event)"
        />
      </div>

      <div v-if="hasMarks" class="absolute inset-x-0 bottom-0 h-4" aria-hidden="true">
        <span
          v-for="mark in normalizedMarks"
          :key="mark.value"
          class="absolute -translate-x-1/2 text-xs whitespace-nowrap"
          :class="mark.value >= pair[0] && mark.value <= pair[1] ? 'text-content-secondary' : 'text-content-tertiary'"
          :style="{ left: percentOf(mark.value) + '%' }"
        >{{ mark.label }}</span>
      </div>
    </div>

    <div v-else class="relative flex items-center" :class="hasMarks ? 'pb-5' : ''">
      <input
        :id="id"
        type="range"
        class="chpt-slider__input w-full"
        :min="props.min"
        :max="props.max"
        :step="props.step"
        :value="clamped"
        v-controlled
        v-disabled="props.disabled"
        :aria-valuetext="displayValue"
        :style="{ '--fill': fillPercent + '%' }"
        @input="onInput"
        @change="onChange"
      />

      <!-- 刻度：放在軌道下方，依百分比定位 -->
      <div v-if="hasMarks" class="absolute inset-x-0 bottom-0 h-4" aria-hidden="true">
        <span
          v-for="mark in normalizedMarks"
          :key="mark.value"
          class="absolute -translate-x-1/2 text-xs whitespace-nowrap"
          :class="mark.value <= clamped ? 'text-content-secondary' : 'text-content-tertiary'"
          :style="{ left: percentOf(mark.value) + '%' }"
        >{{ mark.label }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { isTouch } from '../shared/touchDrag'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'
import { vControlled } from '../shared/controlled'

/**
 * ChptSlider（CHPT 主題） - 滑桿
 *
 * 用途：在一個範圍內挑一個數值（門檻、透明度、音量這類「大概位置」比精確數字重要的值）。
 * 需要精確輸入時請用 ChptInputNumber，或兩者並用。
 *
 * 以原生 <input type="range"> 為基礎：方向鍵、PageUp/PageDown、Home/End、
 * 觸控拖曳與螢幕閱讀器都由瀏覽器處理，不需要自己重做一遍（自己畫的滑桿最常漏掉這些）。
 * 外觀全部走主題變數，深色模式自動翻轉。
 *
 * range：選一段區間（例如溫度上下限、價格區間），v-model 是 [下限, 上限]。
 * 兩個原生 range 疊在同一條軌道上（各自有鍵盤操作與 aria 名稱），把手不會交叉；
 * minGap 限制兩者至少差多少。點軌道時移動比較近的那一個把手。
 */

export interface SliderMark {
  value: number
  label: string
}

export type SliderValue = number | [number, number]

interface ChptSliderProps {
  /** v-model 值；range 時是 [下限, 上限] */
  modelValue?: SliderValue
  /** 最小值 */
  min?: number
  /** 最大值 */
  max?: number
  /** 步長 */
  step?: number
  /** 標籤 */
  label?: string
  /** 是否在右上角顯示目前的值 */
  showValue?: boolean
  /** 顯示值的格式（例如 v => `${v}%`）；也用於螢幕閱讀器的 aria-valuetext */
  formatter?: (value: number) => string
  /** 刻度：陣列或 { 值: 標籤 } */
  marks?: SliderMark[] | Record<number, string>
  /** 是否禁用 */
  disabled?: boolean
  /** 是否全寬（預設 16rem） */
  fullWidth?: boolean
  /** 區間模式：兩個把手，v-model 是 [下限, 上限] */
  range?: boolean
  /** 區間模式下兩個把手至少相差多少 */
  minGap?: number
}

const props = withDefaults(defineProps<ChptSliderProps>(), {
  modelValue: 0,
  min: 0,
  max: 100,
  step: 1,
  label: '',
  showValue: false,
  formatter: undefined,
  marks: undefined,
  disabled: false,
  fullWidth: false,
  range: false,
  minGap: 0,
})

const emit = defineEmits<{
  /** 拖曳過程中持續觸發 */
  (e: 'update:modelValue', value: SliderValue): void
  /** 放開（或鍵盤操作完成）時觸發一次 */
  (e: 'change', value: SliderValue): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<SliderValue>(() => props.modelValue, (v) => emit('update:modelValue', v))

const id = useId()
const labelId = `${id}-label`
const i18n = useLocale()
const t = computed(() => i18n.value.slider)
useKeepFocus()

const clamp = (v: number) => Math.min(props.max, Math.max(props.min, v))
const clamped = computed(() => clamp(Array.isArray(model.value) ? model.value[0] : model.value))

function percentOf(v: number): number {
  const span = props.max - props.min
  return span === 0 ? 0 : ((v - props.min) / span) * 100
}

const fillPercent = computed(() => percentOf(clamped.value))

const format = (v: number) => (props.formatter ? props.formatter(v) : String(v))
const displayValue = computed(() =>
  props.range ? `${format(pair.value[0])}${t.value.rangeSep}${format(pair.value[1])}` : format(clamped.value),
)

const normalizedMarks = computed<SliderMark[]>(() => {
  if (!props.marks) return []
  if (Array.isArray(props.marks)) return props.marks
  return Object.entries(props.marks).map(([value, label]) => ({ value: Number(value), label }))
})

const hasMarks = computed(() => normalizedMarks.value.length > 0)

// ============ 區間 ============

/** 目前的 [下限, 上限]：限制在範圍內並排好順序；傳單一數字時視為從最小值開始 */
const pair = computed<[number, number]>(() => {
  const v = model.value
  const [a, b] = Array.isArray(v) ? v : [props.min, v]
  const lo = clamp(Math.min(a, b))
  const hi = clamp(Math.max(a, b))
  return [lo, hi]
})

/**
 * 兩個把手疊在一起時，上面那個才拿得到：
 * 都在右半邊時把下限放上面（才能往左拉開），否則上限在上面（才能往右拉開）。
 */
const lowOnTop = computed(() => pair.value[0] > (props.min + props.max) / 2)

/** 填色的位置要扣掉把手半徑，才會對準把手中心（把手大小見樣式的 --thumb） */
const rangeFillStyle = computed(() => {
  const a = percentOf(pair.value[0]) / 100
  const b = percentOf(pair.value[1]) / 100
  return { left: `calc(var(--thumb) / 2 + (100% - var(--thumb)) * ${a})`, width: `calc((100% - var(--thumb)) * ${b - a})` }
})

const thumbLabel = (which: string) => (props.label ? `${props.label} ${which}` : which)

const lowRef = ref<HTMLInputElement | null>(null)
const highRef = ref<HTMLInputElement | null>(null)

function setThumb(which: 0 | 1, raw: number): [number, number] {
  const [lo, hi] = pair.value
  const gap = Math.max(0, props.minGap)
  const next: [number, number] = which === 0 ? [Math.min(clamp(raw), hi - gap), hi] : [lo, Math.max(clamp(raw), lo + gap)]
  // minGap 比範圍還大時，維持在範圍內
  next[0] = clamp(next[0])
  next[1] = clamp(next[1])
  return next
}

function onRangeInput(which: 0 | 1, event: Event): void {
  const input = event.target as HTMLInputElement
  const next = setThumb(which, Number(input.value))
  // 不讓原生把手越過另一個：把值拉回來
  const own = next[which]
  if (Number(input.value) !== own) input.value = String(own)
  model.value = next
}

/** 用這次的原生值算，不依賴父層是否已經把 v-model 傳回來 */
function onRangeChange(which: 0 | 1, event: Event): void {
  emit('change', setThumb(which, Number((event.target as HTMLInputElement).value)))
}

/** 點軌道（不是點在把手上）：移動比較近的把手到點擊位置 */
function onTrackPointerdown(event: PointerEvent): void {
  // 手指按下可能是要捲動頁面：放開（點一下）才算
  touched = isTouch(event)
  if (!touched) jumpTo(event)
}

let touched = false
function onTrackClick(event: MouseEvent): void {
  if (touched) jumpTo(event)
  touched = false
}

function jumpTo(event: MouseEvent): void {
  if (props.disabled || (event.target as HTMLElement).tagName === 'INPUT') return
  const track = (event.currentTarget as HTMLElement).querySelector('.chpt-slider__track')
  const box = track?.getBoundingClientRect()
  const thumb = parseFloat((track && getComputedStyle(track).getPropertyValue('--thumb')) || '18')
  if (!box || box.width <= thumb) return
  const ratio = Math.min(1, Math.max(0, (event.clientX - box.left - thumb / 2) / (box.width - thumb)))
  const step = props.step > 0 ? props.step : 1
  const raw = props.min + Math.round((ratio * (props.max - props.min)) / step) * step
  const [lo, hi] = pair.value
  const which: 0 | 1 = Math.abs(raw - lo) <= Math.abs(raw - hi) && !(raw > hi) ? 0 : 1
  const next = setThumb(which, raw)
  // 擋掉接著的 mousedown，否則焦點會被移到 body
  event.preventDefault()
  model.value = next
  emit('change', next)
  ;(which === 0 ? lowRef : highRef).value?.focus()
}

function onInput(event: Event): void {
  model.value = Number((event.target as HTMLInputElement).value)
}

function onChange(event: Event): void {
  emit('change', Number((event.target as HTMLInputElement).value))
}
</script>

<style scoped>
/* 把手的直徑；用手指時大一點 */
.chpt-slider {
  --thumb: 18px;
}
@media (pointer: coarse) {
  .chpt-slider {
    --thumb: 24px;
  }
}

/* 軌道只有 6px，輸入框本身 24px 高（WCAG 2.5.8）：按偏一點也拖得到。原本靠上下外距撐開，外距是按不到的 */
.chpt-slider__input {
  -webkit-appearance: none;
  appearance: none;
  height: 24px;
  margin: 0;
  background: transparent;
  cursor: pointer;
}

/*
 * 軌道：已填滿的部分用品牌實心色，其餘用軌道色。
 * 用 --fill（百分比）畫漸層，而不是另外疊一個 div —— 這樣點擊軌道任何位置都是原生行為。
 */
.chpt-slider__input::-webkit-slider-runnable-track {
  height: 6px;
  border-radius: 9999px;
  background: linear-gradient(to right, rgb(var(--t-accent-solid)) 0 var(--fill), rgb(var(--t-surface-muted)) var(--fill) 100%);
}
.chpt-slider__input::-moz-range-track {
  height: 6px;
  border-radius: 9999px;
  background: linear-gradient(to right, rgb(var(--t-accent-solid)) 0 var(--fill), rgb(var(--t-surface-muted)) var(--fill) 100%);
}

.chpt-slider__input:is(:disabled, [aria-disabled='true']) {
  cursor: not-allowed;
  /* 軌道與滑塊自己畫，不用 library.css 給原生滑桿的灰色 */
  opacity: 1;
  filter: none;
}
.chpt-slider__input:is(:disabled, [aria-disabled='true'])::-webkit-slider-runnable-track {
  background: rgb(var(--t-surface-muted));
}
.chpt-slider__input:is(:disabled, [aria-disabled='true'])::-moz-range-track {
  background: rgb(var(--t-surface-muted));
}

.chpt-slider__input:focus {
  outline: none;
}

.chpt-slider__input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: var(--thumb);
  height: var(--thumb);
  margin-top: calc((6px - var(--thumb)) / 2);
  border-radius: 9999px;
  background: rgb(var(--t-surface-primary));
  border: 2px solid rgb(var(--t-accent-solid));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transition: transform 0.15s;
}

.chpt-slider__input::-moz-range-thumb {
  box-sizing: border-box;
  width: var(--thumb);
  height: var(--thumb);
  border-radius: 9999px;
  background: rgb(var(--t-surface-primary));
  border: 2px solid rgb(var(--t-accent-solid));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

@media (hover: hover) and (pointer: fine) {
  .chpt-slider__input:hover:not(:disabled, [aria-disabled='true'])::-webkit-slider-thumb {
    transform: scale(1.1);
  }
}

/* 區間：軌道與填色另外畫，兩個 input 透明疊上去，只有把手接收指標事件 */
.chpt-slider__track {
  position: absolute;
  inset-inline: 0;
  top: 50%;
  height: 6px;
  margin-top: -3px;
  border-radius: 9999px;
  background: rgb(var(--t-surface-muted));
}
.chpt-slider__fill {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 9999px;
  background: rgb(var(--t-accent-solid));
}
.chpt-slider__track.is-disabled .chpt-slider__fill {
  background: rgb(var(--t-stroke-medium));
}
.chpt-slider__input--range {
  position: absolute;
  inset-inline: 0;
  top: 50%;
  margin: -12px 0 0;
  pointer-events: none;
}
.chpt-slider__input--range.chpt-slider__input--range::-webkit-slider-runnable-track {
  background: transparent;
}
.chpt-slider__input--range.chpt-slider__input--range::-moz-range-track {
  background: transparent;
}
.chpt-slider__input--range::-webkit-slider-thumb {
  pointer-events: auto;
}
.chpt-slider__input--range::-moz-range-thumb {
  pointer-events: auto;
}

/* 鍵盤焦點：焦點框畫在把手上 */
.chpt-slider__input:focus-visible::-webkit-slider-thumb {
  box-shadow: 0 0 0 3px rgb(var(--t-stroke-focus) / 0.5);
}

.chpt-slider__input:focus-visible::-moz-range-thumb {
  box-shadow: 0 0 0 3px rgb(var(--t-stroke-focus) / 0.5);
}

.chpt-slider__input:is(:disabled, [aria-disabled='true'])::-webkit-slider-thumb {
  border-color: rgb(var(--t-stroke-medium));
}

.chpt-slider__input:is(:disabled, [aria-disabled='true'])::-moz-range-thumb {
  border-color: rgb(var(--t-stroke-medium));
}
</style>
