<script setup>
// 送禮物的面板（spec 16）：送禮進行中出現在左上（頂部列下面），顯示進度、下一步的提示和「結束」（再按一次確定）
// 沒有失敗或懲罰：隨時可以結束，再找郵局的小精靈領禮物袋就重新開始
import { computed, ref, watch } from 'vue'
import { activityConfig } from '../config/activities.js'
import { uiConfig } from '../config/ui.js'
import { getVehicle } from '../data/vehicles.js'
import { useActivitiesStore } from '../stores/activities.js'
import { useWorldStore } from '../stores/world.js'

const activities = useActivitiesStore()
const world = useWorldStore()
const houses = activityConfig.delivery.houses
const total = houses + 1 // 鄰居再加上自己的家
const confirming = ref(false)

const delivery = computed(() => activities.delivery)
const done = computed(() => delivery.value.delivered.length)
const hint = computed(() => {
  const hints = uiConfig.delivery.hints
  if (delivery.value.homeGift) return hints.tree
  if (done.value >= houses) return hints.home
  const driving = world.driving ? getVehicle(world.driving) : null
  return driving?.kind === 'sleigh' ? hints.flying : hints.sleigh
})
watch(
  () => delivery.value.active,
  () => (confirming.value = false),
)

function end() {
  confirming.value = false
  activities.endDelivery()
}
</script>

<template>
  <section v-if="delivery.active" class="hud" aria-label="送禮物">
    <div class="head">
      <h2>送禮物 {{ done }}／{{ total }}</h2>
      <template v-if="confirming">
        <button type="button" class="small" @click="end">確定結束</button>
        <button type="button" class="small" @click="confirming = false">繼續送</button>
      </template>
      <button v-else type="button" class="small" @click="confirming = true">結束</button>
    </div>
    <div class="gifts" aria-hidden="true">
      <span v-for="i in total" :key="i" class="gift" :class="{ done: i <= done, home: i === total }" />
    </div>
    <p class="hint">{{ hint }}</p>
  </section>
</template>

<style scoped>
.hud {
  position: fixed;
  left: calc(env(safe-area-inset-left) + var(--ui-edge));
  top: calc(env(safe-area-inset-top) + var(--ui-edge) + var(--ui-bar-height) * 2 + var(--ui-gap) * 2);
  box-sizing: border-box;
  max-width: min(260px, calc(100vw - var(--ui-edge) * 2));
  max-height: var(--ui-hud-height);
  overflow: hidden;
  padding: 8px 12px 10px;
  border-radius: 16px;
  background: var(--ui-glass);
  border: 1px solid var(--ui-border);
  backdrop-filter: blur(8px);
}

.head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.head h2 {
  margin: 0 auto 0 0;
  font-size: 15px;
  color: var(--ui-gold);
  white-space: nowrap;
}

.small {
  all: unset;
  cursor: pointer;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid var(--ui-border);
  font-size: 12px;
  white-space: nowrap;
  touch-action: manipulation;
}

/* 每一份禮物一個小方塊：送到了是金色，最後一份（自己的家）是紅色框 */
.gifts {
  display: flex;
  gap: 5px;
  margin: 8px 0 6px;
}

.gift {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  border: 2px solid var(--ui-dim);
  box-sizing: border-box;
}

.gift.home {
  border-color: #e23b3b;
}

.gift.done {
  background: var(--ui-gold);
  border-color: var(--ui-gold);
}

.hint {
  margin: 0;
  color: var(--ui-ink);
  font-size: 12px;
  line-height: 1.45;
}
</style>
