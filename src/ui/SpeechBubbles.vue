<script setup>
// 頭上的對話框（spec 18.5）：點路人時的聖誕問候；位置由 world 算好寫進 stores.world.bubbles（畫面座標，對話框底部中間）
import { useWorldStore } from '../stores/world.js'

const world = useWorldStore()
</script>

<template>
  <div class="bubbles" aria-live="polite">
    <p
      v-for="bubble in world.bubbles"
      :key="bubble.id"
      class="bubble"
      :style="{ transform: `translate(${bubble.x}px, ${bubble.y}px) translate(-50%, -100%)` }"
    >
      {{ bubble.text }}
    </p>
  </div>
</template>

<style scoped>
.bubbles {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.bubble {
  position: absolute;
  left: 0;
  top: 0;
  margin: 0;
  padding: 6px 12px;
  border-radius: 14px;
  background: var(--ui-glass);
  border: 1px solid var(--ui-border);
  font-size: 13px;
  line-height: 1.5;
  text-align: center;
  white-space: nowrap;
  backdrop-filter: blur(8px);
}

/* 下面的小尾巴（三角形，指向說話的人） */
.bubble::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 100%;
  transform: translateX(-50%);
  border: 6px solid transparent;
  border-top-color: var(--ui-glass);
}
</style>
