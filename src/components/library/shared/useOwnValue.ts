/**
 * 沒綁 v-model 也能用：自己記著使用者選的、打的
 *
 * 只接 @change、@search 的常常不綁 v-model。這時沒有人把值傳回來，按了像沒按、打的字畫面一更新就不見。
 * 有綁就完全聽外面的：外面沒收下（確認視窗按了取消、伺服器說不行），值就維持原本的。
 * 原生的勾選框、下拉要再加 v-controlled，打字的用 v-value，畫面上才會跟著回去
 *
 * ⚠️ 設了新的值之後馬上讀：沒綁的已經是新的，有綁的要等外面傳回來、還是舊的。後面要用的先算好再設
 */
import { computed, getCurrentInstance, nextTick, shallowRef, type WritableComputedRef } from 'vue'

/** 外面有沒有寫這個參數、有沒有接它的更新（modelValue、model-value 兩種寫法都算） */
export function useGiven(name: string): { bound: () => boolean; heard: () => boolean } {
  const instance = getCurrentInstance()
  const names = [name, name.replace(/\B([A-Z])/g, '-$1').toLowerCase()]
  const has = (before: string) => names.some((n) => before + n in (instance?.vnode.props ?? {}))
  return { bound: () => has(''), heard: () => has('onUpdate:') }
}

/**
 * @param given 外面傳進來的值，例如 () => props.modelValue
 * @param send 通知外面，例如 (v) => emit('update:modelValue', v)
 */
export function useOwnValue<T, S extends T = T>(given: () => T, send: (value: S) => void, name = 'modelValue'): WritableComputedRef<T, S> {
  const { bound } = useGiven(name)
  const own = shallowRef<{ value: T } | null>(null)
  return computed({
    get: () => {
      // 兩個都要讀：之後才綁上、或外面改了，都要重算
      const value = given()
      return own.value && !bound() ? own.value.value : value
    },
    set: (value) => {
      own.value = { value }
      send(value)
    },
  })
}

/**
 * 值記在自己這裡、外面改了再跟著改的（數字範圍、單位、時間長度）：送出去之後呼叫，外面沒收下就改回外面的
 *
 * 外面有接更新才做。只給一開始的值、沒接的，照舊自己記著
 *
 * @param back 改回外面的值，例如 () => { inner.value = props.modelValue }
 */
export function useGiveBack(back: () => void, name = 'modelValue'): () => void {
  const { bound, heard } = useGiven(name)
  return () => {
    if (bound() && heard()) void nextTick(back)
  }
}
