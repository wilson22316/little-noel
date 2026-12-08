<script setup>
// 手機虛擬搖桿（spec 4.2）：推的方向與距離寫進 player store，world 讀取後移動角色
// 輕推是走、推到底是跑（門檻在 src/config/movement.js）
import { reactive, ref } from 'vue'
import { uiConfig } from '../config/ui.js'
import { usePlayerStore } from '../stores/player.js'
import { useTouchDevice } from './useTouchDevice.js'

const HALF = 0.5

const player = usePlayerStore()
const isTouch = useTouchDevice()
const { size, knobSize, margin, touchPadding } = uiConfig.joystick
const radius = size * HALF
const base = ref(null)
const knob = reactive({ x: 0, y: 0 }) // 搖桿頭的位移（像素）
let activePointer = null

function follow(event) {
  const rect = base.value.getBoundingClientRect()
  let dx = event.clientX - (rect.left + rect.width * HALF)
  let dy = event.clientY - (rect.top + rect.height * HALF)
  const length = Math.hypot(dx, dy)
  if (length > radius) {
    dx *= radius / length
    dy *= radius / length
  }
  knob.x = dx
  knob.y = dy
  player.stick.x = dx / radius
  player.stick.y = -dy / radius // 往上推是往前
}

function onDown(event) {
  if (activePointer !== null) return
  activePointer = event.pointerId
  event.currentTarget.setPointerCapture(event.pointerId)
  follow(event)
}

function onMove(event) {
  if (event.pointerId === activePointer) follow(event)
}

function onUp(event) {
  if (event.pointerId !== activePointer) return
  activePointer = null
  knob.x = 0
  knob.y = 0
  player.stick.x = 0
  player.stick.y = 0
}
</script>

<template>
  <div
    v-if="isTouch"
    class="joystick"
    :style="{
      '--size': `${size}px`,
      '--knob': `${knobSize}px`,
      '--margin': `${margin}px`,
      '--padding': `${touchPadding}px`,
    }"
    role="application"
    aria-label="移動搖桿"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
    @lostpointercapture="onUp"
  >
    <div ref="base" class="base">
      <div class="knob" :style="{ transform: `translate(${knob.x}px, ${knob.y}px)` }" />
    </div>
  </div>
</template>

<style scoped>
/* 外層比底座大一圈，比較好抓 */
.joystick {
  position: fixed;
  left: calc(env(safe-area-inset-left) + var(--margin) - var(--padding));
  bottom: calc(env(safe-area-inset-bottom) + var(--margin) - var(--padding));
  padding: var(--padding);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.base {
  width: var(--size);
  height: var(--size);
  border-radius: 50%;
  background: var(--ui-glass);
  border: 1px solid var(--ui-border);
  display: grid;
  place-items: center;
  backdrop-filter: blur(8px);
}

.knob {
  width: var(--knob);
  height: var(--knob);
  border-radius: 50%;
  background: var(--ui-ink);
  opacity: 0.9;
  pointer-events: none;
}
</style>
