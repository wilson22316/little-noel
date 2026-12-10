<script setup>
// 鳥瞰按鈕（spec 17.1）：人物視角時「鳥瞰」（室內、傳送中等不能進鳥瞰時不顯示）；鳥瞰時「回到人物」；電腦也可以按 B
import { uiConfig } from '../config/ui.js'
import { usePlayerStore } from '../stores/player.js'
import { useWorldStore } from '../stores/world.js'
import { useTouchDevice } from './useTouchDevice.js'

const world = useWorldStore()
const player = usePlayerStore()
const isTouch = useTouchDevice()
</script>

<template>
  <button
    v-if="world.birdsEye === 'on' || world.birdsEye === 'rising'"
    type="button"
    class="ui-button leave"
    @click="player.leaveBirdsEye()"
  >
    <span class="content">
      <kbd v-if="!isTouch">B</kbd>
      {{ uiConfig.birdsEye.leave }}
    </span>
  </button>
  <button v-else-if="world.birdsEye === 'off' && world.canBirdsEye" type="button" class="ui-button" @click="player.enterBirdsEye()">
    {{ uiConfig.birdsEye.enter }}
  </button>
</template>

<style scoped>
.leave {
  min-height: 48px;
  padding: 0 20px;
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
