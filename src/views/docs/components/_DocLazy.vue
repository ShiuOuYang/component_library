<template>
  <div ref="root" :style="shown ? undefined : { minHeight: `${minHeight}px` }" :data-doc-lazy="shown ? 'shown' : 'pending'">
    <slot v-if="shown" />
  </div>
</template>

<script setup>
/**
 * 文件頁段落的延遲渲染：捲到附近（上下 800px 內）才掛上內容，之後不再卸載。
 * 未渲染時只留一塊最小高度的空白，讓捲軸長度大致正確。
 *
 * 以下情況會提前渲染：
 * - 收到 revealUntil(id)：本段在目標之前或就是目標（側邊欄、搜尋、網址 #錨點跳轉）
 * - revealUntil()（不帶 id）：全部渲染（無障礙掃描）
 * - 列印前
 */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { DOC_REVEAL_EVENT } from './docLazy.js';

const props = defineProps({
  /** 一開始就渲染（頁面第一段，避免首屏閃一下空白） */
  eager: { type: Boolean, default: false },
  /** 未渲染時的佔位高度（px） */
  minHeight: { type: Number, default: 800 },
});

const root = ref(null);
const shown = ref(props.eager);
let observer = null;

function show() {
  if (shown.value) return;
  shown.value = true;
  cleanup();
}

function onReveal(e) {
  const detail = e.detail ?? {};
  const el = root.value;
  if (!el) return;
  if (detail.all) return show();
  const target = detail.id ? document.getElementById(detail.id) : null;
  if (!target) return;
  // 目標在本段之後、本段在目標裡面（目標是外層 section），或本段包住目標
  const pos = el.compareDocumentPosition(target);
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING || target.contains(el) || el.contains(target)) show();
}

function cleanup() {
  observer?.disconnect();
  observer = null;
  window.removeEventListener(DOC_REVEAL_EVENT, onReveal);
  window.removeEventListener('beforeprint', show);
}

onMounted(() => {
  if (shown.value) return;
  window.addEventListener(DOC_REVEAL_EVENT, onReveal);
  window.addEventListener('beforeprint', show);
  if (typeof IntersectionObserver === 'undefined') return show();
  observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) show();
  }, { rootMargin: '800px 0px' });
  observer.observe(root.value);
});

onBeforeUnmount(cleanup);
</script>
