import { h, render, type ObjectDirective, type VNode } from 'vue'
import ChptSpinner from './ChptSpinner.vue'

/**
 * v-loading - 區塊載入遮罩指令
 *
 * 不想多包一層元素時用：<div v-loading="loading">、<div v-loading="{ loading, text: '讀取中', delay: 300 }">。
 * 和 ChptLoading 相同：元素 aria-busy、半透明遮罩加 Spinner、delay 之後才顯示遮罩、遮罩出現時原本的子元素 inert。
 *
 * 元素是 position: static 時會改成 relative（遮罩要靠它定位）。
 * 遮罩出現後才加進去的子元素不會被 inert —— 內容會在載入中變動時改用 ChptLoading。
 *
 * 全域註冊：app.directive('loading', vLoading)；在 <script setup> 裡 import { vLoading } 即可直接用。
 */

export interface LoadingOptions {
  loading: boolean
  /** 遮罩上的文字 */
  text?: string
  /** 載入超過幾毫秒才顯示遮罩 */
  delay?: number
}

export type LoadingBinding = boolean | LoadingOptions

interface LoadingState {
  options: LoadingOptions
  container: HTMLElement | null
  timer?: ReturnType<typeof setTimeout>
  /** 被這個指令設成 inert 的子元素（隱藏時只還原這些） */
  inerted: Element[]
  /** 原本是 static、被改成 relative */
  positioned: boolean
  /** 讓遮罩裡的 Spinner 拿得到 ChptConfigProvider 的語系 */
  context: VNode['appContext']
}

const states = new WeakMap<HTMLElement, LoadingState>()

function normalize(value: LoadingBinding | null | undefined): LoadingOptions {
  if (value && typeof value === 'object') return { loading: !!value.loading, text: value.text, delay: value.delay }
  return { loading: !!value }
}

function renderOverlay(el: HTMLElement, state: LoadingState): void {
  if (!state.container) {
    const container = document.createElement('div')
    container.className = 'absolute inset-0 z-10 flex items-center justify-center rounded-[inherit] bg-surface-primary/80'
    container.setAttribute('data-loading-overlay', '')
    // 先把現有的子元素設成 inert，再放遮罩（遮罩本身要讓螢幕閱讀器讀得到）
    for (const child of Array.from(el.children)) {
      if (!child.hasAttribute('inert')) {
        child.setAttribute('inert', '')
        state.inerted.push(child)
      }
    }
    el.appendChild(container)
    state.container = container
  }
  const vnode = h(ChptSpinner, { loading: true, center: true, size: 32, text: state.options.text ?? '', class: 'text-accent' })
  if (state.context) vnode.appContext = state.context
  render(vnode, state.container)
}

function removeOverlay(state: LoadingState): void {
  clearTimeout(state.timer)
  state.timer = undefined
  if (state.container) {
    render(null, state.container)
    state.container.remove()
    state.container = null
  }
  for (const child of state.inerted) child.removeAttribute('inert')
  state.inerted = []
}

function apply(el: HTMLElement, state: LoadingState): void {
  const { loading, delay = 0 } = state.options
  if (loading) el.setAttribute('aria-busy', 'true')
  else el.removeAttribute('aria-busy')

  if (!loading) {
    removeOverlay(state)
    return
  }
  if (state.container) {
    renderOverlay(el, state) // 已顯示：只更新文字
    return
  }
  if (state.timer) return // 等待 delay 中
  const show = () => {
    state.timer = undefined
    if (!state.positioned && getComputedStyle(el).position === 'static') {
      el.style.position = 'relative'
      state.positioned = true
    }
    renderOverlay(el, state)
  }
  if (delay > 0) state.timer = setTimeout(show, delay)
  else show()
}

/** 讓遮罩繼承使用指令的元件所在的 provide（ChptConfigProvider 的語系） */
function contextOf(binding: { instance: unknown }): VNode['appContext'] {
  const internal = (binding.instance as { $?: { appContext: NonNullable<VNode['appContext']>; provides?: Record<string | symbol, unknown> } } | null)?.$
  if (!internal) return null
  return { ...internal.appContext, provides: internal.provides ?? internal.appContext.provides }
}

export const vLoading: ObjectDirective<HTMLElement, LoadingBinding> = {
  mounted(el, binding) {
    const state: LoadingState = { options: normalize(binding.value), container: null, inerted: [], positioned: false, context: contextOf(binding) }
    states.set(el, state)
    apply(el, state)
  },
  updated(el, binding) {
    const state = states.get(el)
    if (!state) return
    state.options = normalize(binding.value)
    apply(el, state)
  },
  beforeUnmount(el) {
    const state = states.get(el)
    if (!state) return
    removeOverlay(state)
    if (state.positioned) el.style.position = ''
    el.removeAttribute('aria-busy')
    states.delete(el)
  },
}
