<template>
  <div class="sr-only"><slot /></div>
</template>

<script setup lang="ts">
/**
 * 給螢幕閱讀器的資料表外面那一層（圖表內部使用，沒有匯出）
 *
 * ✅ 表格寫在 slot 裡，由這個元件自己重畫：表格用到的資料變了才畫。
 * 直接寫在圖表的 template 裡時，滑鼠每動一下圖表就重畫一次，整張表的每一格也跟著重算，列數一多滑過就卡。
 */
</script>
