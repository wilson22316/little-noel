<script setup>
// 傳送時的黑幕（spec 5）：濃淡由 world 每格更新（world store 的 fade）
// 一打開時要等全部區域載入完（spec 17.6），黑幕上顯示載入中
import { uiConfig } from '../config/ui.js'
import { useWorldStore } from '../stores/world.js'

const world = useWorldStore()
</script>

<template>
  <div v-show="world.fade > 0" class="fade" :style="{ opacity: world.fade }">
    <p v-if="world.loading && !world.failed" class="loading" role="status">{{ uiConfig.birdsEye.loading }}</p>
  </div>
</template>

<style scoped>
.fade {
  position: fixed;
  inset: 0;
  background: var(--ui-page);
  pointer-events: none;
  display: grid;
  place-items: center;
}

.loading {
  margin: 0;
  color: var(--ui-dim);
  font-size: 14px;
  letter-spacing: 0.05em;
}
</style>
