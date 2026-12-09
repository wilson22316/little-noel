<script setup>
// 操作提示：一開始顯示，幾秒後淡出
import { onBeforeUnmount, ref } from 'vue'
import { uiConfig } from '../config/ui.js'
import { useTouchDevice } from './useTouchDevice.js'

const MS_PER_SECOND = 1000

const isTouch = useTouchDevice()
const visible = ref(true)
const timer = setTimeout(() => (visible.value = false), uiConfig.hintSeconds * MS_PER_SECOND)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <Transition name="fade">
    <p v-if="visible" class="hint" role="status">
      <template v-if="isTouch">左下搖桿移動・右半邊拖曳轉視角、雙指縮放</template>
      <template v-else>WASD／方向鍵移動・拖曳轉視角・滾輪縮放・V 切換視角・E 互動</template>
    </p>
  </Transition>
</template>

<style scoped>
.hint {
  position: fixed;
  left: 50%;
  top: calc(env(safe-area-inset-top) + var(--ui-edge) + var(--ui-bar-height) + var(--ui-gap));
  transform: translateX(-50%);
  margin: 0;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--ui-glass);
  color: var(--ui-ink);
  font-size: 13px;
  white-space: nowrap;
  pointer-events: none;
  backdrop-filter: blur(8px);
}

.fade-leave-active {
  transition: opacity var(--ui-fade);
}

.fade-leave-to {
  opacity: 0;
}
</style>
