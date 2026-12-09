<script setup>
// 互動按鈕（spec 4.6）：world 寫入 stores.world.interaction 時出現，例如走到交通工具旁邊是「上車：復古小紅車」
// 點按鈕（手機）或按 E（電腦）都會做這個互動：透過 stores.player.interact() 交給 world
// 對象的名稱：world 給了 name 就用它，不然照 target 查 ui.js 的 interact.targets（world 不放介面文字）
import { computed } from 'vue'
import { uiConfig } from '../config/ui.js'
import { usePlayerStore } from '../stores/player.js'
import { useWorldStore } from '../stores/world.js'
import { useTouchDevice } from './useTouchDevice.js'

const world = useWorldStore()
const player = usePlayerStore()
const isTouch = useTouchDevice()

const label = computed(() => {
  const interaction = world.interaction
  if (!interaction) return ''
  const verb = uiConfig.interact.labels[interaction.kind] ?? interaction.kind
  const name = interaction.name ?? uiConfig.interact.targets[interaction.target]
  return name ? `${verb}：${name}` : verb
})
</script>

<template>
  <button v-if="world.interaction" type="button" class="ui-button interact" @click="player.interact()">
    <span class="content">
      <kbd v-if="!isTouch">E</kbd>
      {{ label }}
    </span>
  </button>
</template>

<style scoped>
.interact {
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
