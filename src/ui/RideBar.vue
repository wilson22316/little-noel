<script setup>
// 搭乘中（spec 18.1）：畫面底部顯示設施名稱和「下來」按鈕；按按鈕、E 或 Esc 都會下來（交給 world 的 store action）
// 坐完一趟 world 會自己讓角色下來，這條也跟著消失
import { computed } from 'vue'
import { uiConfig } from '../config/ui.js'
import { usePlayerStore } from '../stores/player.js'
import { useWorldStore } from '../stores/world.js'
import { useTouchDevice } from './useTouchDevice.js'

const world = useWorldStore()
const player = usePlayerStore()
const isTouch = useTouchDevice()
const text = uiConfig.rides
const name = computed(() => (world.ride ? (text.names[world.ride] ?? world.ride) : ''))
</script>

<template>
  <section v-if="world.ride" class="ride-bar" :aria-label="name">
    <span class="name">{{ name }}</span>
    <span class="hint">{{ text.lookHint }}</span>
    <button type="button" class="ui-button leave" @click="player.leaveRide()">
      <span class="content">
        <kbd v-if="!isTouch">E</kbd>
        {{ text.leave }}
      </span>
    </button>
  </section>
</template>

<style scoped>
/* 電腦：底部中間；手機（窄）：左下（右下角還有地圖按鈕） */
.ride-bar {
  position: fixed;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom) + var(--ui-edge));
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 6px 6px 18px;
  border-radius: 999px;
  background: var(--ui-glass);
  border: 1px solid var(--ui-border);
  backdrop-filter: blur(10px);
  white-space: nowrap;
}

@media (max-width: 600px) {
  .ride-bar {
    left: calc(env(safe-area-inset-left) + var(--ui-edge));
    transform: none;
  }

  .hint {
    display: none;
  }
}

.name {
  font-weight: 700;
}

.hint {
  font-size: 13px;
  color: var(--ui-dim);
}

.leave {
  min-height: 44px;
  padding: 0 18px;
  background: var(--ui-gold);
  color: var(--ui-gold-ink);
  font-weight: 700;
  border: none;
}

.content {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

kbd {
  min-width: 22px;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--ui-gold-ink);
  color: var(--ui-gold);
  font-family: inherit;
  font-size: 13px;
  text-align: center;
}
</style>
