/**
 * 沒綁 v-model 也能用：自己記著使用者選的、打的
 *
 * 只接 @change、@search 的常常不綁 v-model。這時沒有人把值傳回來，按了像沒按、打的字畫面一更新就不見。
 * 有綁就完全聽外面的：外面沒收下（確認視窗按了取消、伺服器說不行），值就維持原本的。
 * 原生的勾選框、下拉要再加 v-controlled，打字的用 v-value，畫面上才會跟著回去
 *
 * ⚠️ 設了新的值之後馬上讀：沒綁的已經是新的，有綁的要等外面傳回來、還是舊的。後面要用的先算好再設
 */
import { type WritableComputedRef } from 'vue';
/** 外面有沒有寫這個參數、有沒有接它的更新（modelValue、model-value 兩種寫法都算） */
export declare function useGiven(name: string): {
    bound: () => boolean;
    heard: () => boolean;
};
/**
 * @param given 外面傳進來的值，例如 () => props.modelValue
 * @param send 通知外面，例如 (v) => emit('update:modelValue', v)
 */
export declare function useOwnValue<T, S extends T = T>(given: () => T, send: (value: S) => void, name?: string): WritableComputedRef<T, S>;
/**
 * 值記在自己這裡、外面改了再跟著改的（數字範圍、單位、時間長度）：送出去之後呼叫，外面沒收下就改回外面的
 *
 * 外面有接更新才做。只給一開始的值、沒接的，照舊自己記著
 *
 * @param back 改回外面的值，例如 () => { inner.value = props.modelValue }
 */
export declare function useGiveBack(back: () => void, name?: string): () => void;
