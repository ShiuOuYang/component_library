import { watchEffect, type DirectiveBinding, type ObjectDirective, type WatchStopHandle } from 'vue'
import { resolvePermission, type PermissionMode, type PermissionRequirement } from '../shared/usePermission'

/**
 * v-can - 依權限隱藏或停用元素
 *
 * ```vue
 * <ChptButton v-can="'order:delete'">刪除</ChptButton>                 <!-- 沒權限：隱藏 -->
 * <ChptButton v-can:disable="'order:edit'">編輯</ChptButton>           <!-- 沒權限：停用 -->
 * <div v-can.all="['order:edit', 'order:approve']">…</div>            <!-- 全部都要有 -->
 * ```
 * - 權限來自上層的 providePermission（和 usePermission / ChptCan 同一份），權限改變時即時更新
 * - 隱藏：display: none（不是移除元素，元素狀態會保留）；要完全不渲染改用 ChptCan 或 v-if="can(...)"
 * - 停用：button / input / select / textarea / fieldset 設 disabled；其他元素設 aria-disabled 和 inert
 * - 沒權限的元素會帶 data-can-denied，方便寫樣式或測試
 *
 * 全域註冊：app.directive('can', vCan)；在 <script setup> 裡 import { vCan } 即可直接用。
 */

export type CanBinding = PermissionRequirement

interface CanState {
  stop: WatchStopHandle
  binding: DirectiveBinding<CanBinding>
  /** 套用前的 inline display（還原用） */
  display: { value: string; priority: string } | null
  /** 是這個指令設成 disabled / inert 的 */
  disabled: boolean
  inert: boolean
  ariaDisabled: boolean
}

const states = new WeakMap<HTMLElement, CanState>()
const DISABLEABLE = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'FIELDSET', 'OPTGROUP', 'OPTION'])

function allowed(binding: DirectiveBinding<CanBinding>): boolean {
  const provides = (binding.instance?.$ as unknown as { provides?: Record<string | symbol, unknown> } | undefined)?.provides
  const checker = resolvePermission(provides ?? binding.instance?.$.appContext.provides)
  const mode: PermissionMode = binding.modifiers.all ? 'all' : 'any'
  return binding.value == null ? true : checker.can(binding.value, mode)
}

function hide(el: HTMLElement, state: CanState, denied: boolean): void {
  if (denied && !state.display) {
    state.display = { value: el.style.getPropertyValue('display'), priority: el.style.getPropertyPriority('display') }
    el.style.setProperty('display', 'none', 'important')
  } else if (!denied && state.display) {
    if (state.display.value) el.style.setProperty('display', state.display.value, state.display.priority)
    else el.style.removeProperty('display')
    state.display = null
  }
}

function disable(el: HTMLElement, state: CanState, denied: boolean): void {
  const formLike = DISABLEABLE.has(el.tagName)
  if (denied) {
    if (formLike) {
      if (!el.hasAttribute('disabled')) {
        el.setAttribute('disabled', '')
        state.disabled = true
      }
    } else if (!el.hasAttribute('inert')) {
      el.setAttribute('inert', '')
      state.inert = true
    }
    if (!el.hasAttribute('aria-disabled')) {
      el.setAttribute('aria-disabled', 'true')
      state.ariaDisabled = true
    }
    return
  }
  if (state.disabled) el.removeAttribute('disabled')
  if (state.inert) el.removeAttribute('inert')
  if (state.ariaDisabled) el.removeAttribute('aria-disabled')
  state.disabled = state.inert = state.ariaDisabled = false
}

function apply(el: HTMLElement, state: CanState): void {
  const denied = !allowed(state.binding)
  const asDisable = state.binding.arg === 'disable'
  // arg 切換時先把另一種效果還原
  hide(el, state, denied && !asDisable)
  disable(el, state, denied && asDisable)
  if (denied) el.setAttribute('data-can-denied', '')
  else el.removeAttribute('data-can-denied')
}

export const vCan: ObjectDirective<HTMLElement, CanBinding> = {
  mounted(el, binding) {
    const state: CanState = { binding, display: null, disabled: false, inert: false, ariaDisabled: false, stop: () => {} }
    states.set(el, state)
    // watchEffect 追蹤權限（ref / getter）和 binding 的變化
    state.stop = watchEffect(() => apply(el, state))
  },
  updated(el, binding) {
    const state = states.get(el)
    if (!state) return
    state.binding = binding
    // 需求可能換成另一個 getter：重新建立追蹤
    state.stop()
    state.stop = watchEffect(() => apply(el, state))
  },
  unmounted(el) {
    const state = states.get(el)
    if (!state) return
    state.stop()
    states.delete(el)
  },
}
