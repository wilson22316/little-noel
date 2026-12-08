<script setup>
// 視角切換按鈕（spec 4.2、12）：第三人稱／第一人稱；電腦也可以按 V
import { usePlayerStore } from '../stores/player.js'

const player = usePlayerStore()
const views = [
  { id: 'third', label: '第三人稱' },
  { id: 'first', label: '第一人稱' },
]
</script>

<template>
  <div class="segmented" role="group" aria-label="視角">
    <button
      v-for="view in views"
      :key="view.id"
      type="button"
      :aria-pressed="player.view === view.id"
      @click="player.view = view.id"
    >
      {{ view.label }}
    </button>
  </div>
</template>
