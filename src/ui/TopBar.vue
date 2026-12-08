<script setup>
// 頂部列（spec 12）：小鎮名稱、日夜切換、設定按鈕
import { useSettingsStore } from '../stores/settings.js'

const emit = defineEmits(['open-settings'])
const settings = useSettingsStore()
const times = [
  { id: 'day', label: '白天' },
  { id: 'night', label: '夜晚' },
]
</script>

<template>
  <header class="top-bar">
    <h1 class="title">Little Noel</h1>
    <div class="actions">
      <div class="segmented" role="group" aria-label="白天或夜晚">
        <button
          v-for="time in times"
          :key="time.id"
          type="button"
          :aria-pressed="settings.timeOfDay === time.id"
          @click="settings.timeOfDay = time.id"
        >
          {{ time.label }}
        </button>
      </div>
      <button type="button" class="ui-button" @click="emit('open-settings')">設定</button>
    </div>
  </header>
</template>

<style scoped>
.top-bar {
  position: fixed;
  top: calc(env(safe-area-inset-top) + var(--ui-edge));
  left: calc(env(safe-area-inset-left) + var(--ui-edge));
  right: calc(env(safe-area-inset-right) + var(--ui-edge));
  height: var(--ui-bar-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-gap);
  pointer-events: none; /* 列的空白處不擋住拖曳轉視角 */
}

.top-bar > * {
  pointer-events: auto;
}

.actions {
  display: flex;
  align-items: center;
  gap: var(--ui-gap);
}

/* 小鎮名稱：場景裡的名稱用英文、襯線字 */
.title {
  margin: 0;
  height: 100%;
  display: grid;
  place-items: center;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--ui-glass);
  border: 1px solid var(--ui-border);
  backdrop-filter: blur(8px);
  font: 700 18px/1 Georgia, 'Times New Roman', serif;
  letter-spacing: 0.02em;
  color: var(--ui-gold);
  white-space: nowrap;
}
</style>
