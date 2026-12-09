<script setup>
// 畫面中間偏上的短訊息（spec 16）：world 寫入 stores.world.notice（信寄出去了、禮物送到了…），顯示幾秒後淡出
// 位置在左上送禮物面板的下面（手機直的時候兩個才不會疊在一起）
// 文字在 ui.js 的 notices；{done} 這類的地方換成 notice.params 的值
import { onBeforeUnmount, ref, watch } from 'vue'
import { uiConfig } from '../config/ui.js'
import { useWorldStore } from '../stores/world.js'

const MS_PER_SECOND = 1000

const world = useWorldStore()
const text = ref('')
const visible = ref(false)
let timer = null

watch(
  () => world.notice?.id,
  () => {
    const notice = world.notice
    if (!notice) return
    const template = uiConfig.notices[notice.key] ?? notice.key
    text.value = template.replace(/\{(\w+)\}/g, (match, name) => String(notice.params?.[name] ?? match))
    visible.value = true
    clearTimeout(timer)
    timer = setTimeout(() => (visible.value = false), uiConfig.noticeSeconds * MS_PER_SECOND)
  },
)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <Transition name="notice">
    <p v-if="visible" class="notice" role="status" aria-live="polite">{{ text }}</p>
  </Transition>
</template>

<style scoped>
.notice {
  position: fixed;
  left: 50%;
  top: max(
    26%,
    calc(env(safe-area-inset-top) + var(--ui-edge) + var(--ui-bar-height) * 2 + var(--ui-gap) * 3 + var(--ui-hud-height))
  );
  transform: translateX(-50%);
  box-sizing: border-box;
  width: max-content;
  max-width: calc(100vw - var(--ui-edge) * 2);
  margin: 0;
  padding: 8px 18px;
  border-radius: 18px;
  background: var(--ui-glass);
  border: 1px solid var(--ui-border);
  color: var(--ui-gold);
  font-size: 15px;
  font-weight: 700;
  text-align: center;
  pointer-events: none;
  backdrop-filter: blur(8px);
}

.notice-enter-active,
.notice-leave-active {
  transition: opacity 0.3s;
}

.notice-enter-from,
.notice-leave-to {
  opacity: 0;
}
</style>
