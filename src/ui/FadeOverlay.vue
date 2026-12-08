<script setup>
// 傳送時的黑幕（spec 5）：濃淡由 world 每格更新（world store 的 fade）
import { useWorldStore } from '../stores/world.js'

const world = useWorldStore()
</script>

<template>
  <div v-show="world.fade > 0" class="fade" :style="{ opacity: world.fade }" aria-hidden="true" />
</template>

<style scoped>
.fade {
  position: fixed;
  inset: 0;
  background: var(--ui-page);
  pointer-events: none;
}
</style>
