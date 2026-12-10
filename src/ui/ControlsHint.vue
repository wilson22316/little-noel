<script setup>
// 操作提示：一開始顯示，幾秒後淡出；進出鳥瞰時換成那個模式的提示，再顯示一次（spec 17.1）
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { uiConfig } from '../config/ui.js'
import { useWorldStore } from '../stores/world.js'
import { useTouchDevice } from './useTouchDevice.js'

const MS_PER_SECOND = 1000

const world = useWorldStore()
const isTouch = useTouchDevice()
const visible = ref(true)
const birdsEye = computed(() => world.birdsEye === 'on' || world.birdsEye === 'rising')
const text = computed(() => {
  const hints = birdsEye.value ? uiConfig.hints.birdsEye : uiConfig.hints.person
  return isTouch.value ? hints.touch : hints.mouse
})

let timer = 0
function show() {
  visible.value = true
  clearTimeout(timer)
  timer = setTimeout(() => (visible.value = false), uiConfig.hintSeconds * MS_PER_SECOND)
}
show()
watch(birdsEye, show)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <Transition name="fade">
    <p v-if="visible" class="hint" role="status">{{ text }}</p>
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
