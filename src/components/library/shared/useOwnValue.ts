/**
 * 沒綁 v-model 也打得進去：自己記著使用者打的內容
 *
 * 只接 @search、@change，或放在 <form> 裡用 FormData 收的，常常不綁 v-model。這時沒有人把值傳回來，
 * 畫面一更新就會變回空的。有綁就完全聽外面的 —— 外面沒收下（只收數字、超過上限），畫面也跟著改回去
 */
import { computed, getCurrentInstance, shallowRef, type WritableComputedRef } from 'vue'

/**
 * @param given 外面傳進來的值，例如 () => props.modelValue
 * @param send 通知外面，例如 (v) => emit('update:modelValue', v)
 */
export function useOwnValue<T, S extends T = T>(given: () => T, send: (value: S) => void, name = 'modelValue'): WritableComputedRef<T, S> {
  const instance = getCurrentInstance()
  const own = shallowRef<{ value: T } | null>(null)
  const dashed = name.replace(/\B([A-Z])/g, '-$1').toLowerCase()
  const bound = (): boolean => {
    const attrs = instance?.vnode.props
    return !!attrs && (name in attrs || dashed in attrs)
  }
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
