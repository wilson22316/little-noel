<script setup>
// 彈窗（地圖、設定共用）：用瀏覽器內建的 <dialog>，按 Esc 或點外面的暗處就關閉
// 關著的時候不畫內容（地圖才不會每格跟著玩家位置更新）
import { onMounted, ref, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, required: true },
  title: { type: String, required: true },
})
const emit = defineEmits(['close'])
const dialog = ref(null)

function sync() {
  if (props.open && !dialog.value.open) dialog.value.showModal()
  if (!props.open && dialog.value.open) dialog.value.close()
}
watch(() => props.open, sync, { flush: 'post' }) // 內容畫好之後才打開，焦點才會落在裡面的按鈕
onMounted(sync)

// 點在面板外面（背景暗處）就關閉
function onClick(event) {
  if (event.target === dialog.value) emit('close')
}
</script>

<template>
  <dialog ref="dialog" class="modal" :aria-label="title" @close="emit('close')" @click="onClick">
    <div v-if="open" class="panel">
      <header class="head">
        <h2>{{ title }}</h2>
        <button type="button" class="close" aria-label="關閉" @click="emit('close')">✕</button>
      </header>
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
.modal {
  padding: 0;
  border: none;
  background: none;
  color: var(--ui-ink);
  max-width: none;
  max-height: none;
}

.modal::backdrop {
  background: rgba(6, 10, 22, 0.55);
}

.panel {
  box-sizing: border-box;
  width: min(92vw, 520px);
  max-height: 90dvh;
  overflow: auto;
  padding: 12px 16px 18px;
  border-radius: 20px;
  background: var(--ui-glass);
  border: 1px solid var(--ui-border);
  backdrop-filter: blur(10px);
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.head h2 {
  margin: 0;
  font-size: 17px;
}

.close {
  all: unset;
  cursor: pointer;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  color: var(--ui-dim);
}

.close:hover {
  color: var(--ui-ink);
}

.close:focus-visible {
  outline: 2px solid var(--ui-ink);
  outline-offset: 2px;
}
</style>
