import { defineAsyncComponent, nextTick } from 'vue';

/**
 * 文件頁延遲渲染（搭配 _DocLazy.vue）
 *
 * 大頁面（互動元件、資料呈現…）一次掛上全部示範會有數千個節點；
 * 段落改成捲到附近才渲染。要跳到某個段落時，先用 revealUntil 把「目標以上」的段落都渲染出來，
 * 上方版面定案後再捲動，位置才會準。
 *
 * 只在下方段落用到的元件用 lazyDemo 非同步載入：段落渲染時才下載程式碼。
 * revealAndScroll 會等這些下載完成再捲動，避免元件載入後撐高版面、目標跑位。
 */
export const DOC_REVEAL_EVENT = 'chpt-docs:reveal';

/** 渲染目標 id 以上（含目標本身）的延遲段落；不給 id 就全部渲染 */
export function revealUntil(id) {
  window.dispatchEvent(new CustomEvent(DOC_REVEAL_EVENT, { detail: id ? { id } : { all: true } }));
}

/** 下載中的 lazyDemo 元件 */
const pending = new Set();

/**
 * 段落裡的示範元件改成非同步載入（段落渲染時才下載）
 * @param {() => Promise<any>} loader 例如 () => import('@/examples/ChptFmeaTable.vue')
 */
export function lazyDemo(loader) {
  return defineAsyncComponent({
    loader: () => {
      const p = loader();
      pending.add(p);
      const done = () => pending.delete(p);
      p.then(done, done);
      return p;
    },
    delay: 0,
  });
}

/** 等目前下載中的 lazyDemo 元件（最多 timeout 毫秒） */
async function waitPending(timeout = 4000) {
  if (!pending.size) return;
  await Promise.race([Promise.allSettled([...pending]), new Promise((resolve) => setTimeout(resolve, timeout))]);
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
  // 剛渲染的段落若有非同步元件，等下載、掛上後版面才定案
  if (pending.size) {
    await waitPending();
    await settle();
  }
  const el = document.getElementById(id);
  el?.scrollIntoView(options);
  return el ?? null;
}
