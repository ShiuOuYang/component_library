import { nextTick } from 'vue';

/**
 * 文件頁延遲渲染（搭配 _DocLazy.vue）
 *
 * 大頁面（互動元件、資料呈現…）一次掛上全部示範會有數千個節點；
 * 段落改成捲到附近才渲染。要跳到某個段落時，先用 revealUntil 把「目標以上」的段落都渲染出來，
 * 上方版面定案後再捲動，位置才會準。
 */
export const DOC_REVEAL_EVENT = 'chpt-docs:reveal';

/** 渲染目標 id 以上（含目標本身）的延遲段落；不給 id 就全部渲染 */
export function revealUntil(id) {
  window.dispatchEvent(new CustomEvent(DOC_REVEAL_EVENT, { detail: id ? { id } : { all: true } }));
}

/** 等 Vue 更新並排版兩個影格 */
async function settle() {
  await nextTick();
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

/** 先渲染目標以上的段落，再捲到目標 */
export async function revealAndScroll(id, options = { behavior: 'smooth', block: 'start' }) {
  revealUntil(id);
  await settle();
  const el = document.getElementById(id);
  el?.scrollIntoView(options);
  return el ?? null;
}
