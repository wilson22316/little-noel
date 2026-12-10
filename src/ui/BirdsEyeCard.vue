<script setup>
// 鳥瞰時左下的卡片（spec 17.2、17.4）：同一個位置只放一張
// - 地點介紹卡片：點了地名（標籤或地圖）時，world 打開（world.placeCard）；英文名、中文名、介紹、「傳送到這裡」
// - 歡迎卡片：一打開網站時；一句操作說明和「回到人物」，可以關掉；回到人物或打開地點卡片後就不再出現
// 階段 7（spec 18）：遊樂園的卡片多了三個搭乘按鈕（ui.js 的 rides.cardButtons，按了直接傳送過去坐好）；
// 人物視角點到有地點的建築也會打開地點卡片（spec 18.5），手機的左下有搖桿，這時卡片改放上面；搭乘中不顯示
import { computed, watch } from 'vue'
import { uiConfig } from '../config/ui.js'
import { getPlace } from '../data/places.js'
import { usePlayerStore } from '../stores/player.js'
import { useWorldStore } from '../stores/world.js'
import { useTouchDevice } from './useTouchDevice.js'

const world = useWorldStore()
const player = usePlayerStore()
const isTouch = useTouchDevice()
const text = uiConfig.birdsEye

watch(
  () => world.birdsEye,
  (mode) => {
    if (mode === 'returning' || mode === 'off') world.welcome = false
  },
)
watch(
  () => world.placeCard,
  (id) => {
    if (id) world.welcome = false
  },
)

const cardShown = computed(() => (world.birdsEye === 'on' || world.birdsEye === 'off') && !world.ride)
const place = computed(() => (cardShown.value && world.placeCard ? getPlace(world.placeCard) : null))
const atTop = computed(() => isTouch.value && world.birdsEye === 'off') // 人物視角的手機：左下是搖桿
const showWelcome = computed(() => !place.value && world.welcome && world.birdsEye === 'on' && !world.loading)

// 地點卡片的按鈕（主要的放第一個）
const actions = computed(() => {
  if (!place.value) return []
  const id = place.value.id
  const rides = (uiConfig.rides.cardButtons[id] ?? []).map(({ ride, label }) => ({ label, run: () => player.startRide(ride) }))
  return [{ label: text.teleport, run: () => player.teleport(id) }, ...rides]
})
</script>

<template>
  <section v-if="place" class="card" :class="{ top: atTop }" aria-live="polite" :aria-label="place.nameZh">
    <button type="button" class="close" aria-label="關閉" @click="world.closePlaceCard()">✕</button>
    <h2 class="en">{{ place.name }}</h2>
    <p class="zh">{{ place.nameZh }}</p>
    <p v-if="place.intro" class="intro">{{ place.intro }}</p>
    <div class="actions">
      <button v-for="(action, i) in actions" :key="action.label" type="button" class="ui-button" :class="{ primary: i === 0 }" @click="action.run()">
        {{ action.label }}
      </button>
    </div>
  </section>
  <section v-else-if="showWelcome" class="card" :aria-label="text.welcomeTitle">
    <button type="button" class="close" aria-label="關閉" @click="world.welcome = false">✕</button>
    <h2 class="title">{{ text.welcomeTitle }}</h2>
    <p class="intro">{{ isTouch ? text.welcome.touch : text.welcome.mouse }}</p>
    <div class="actions">
      <button type="button" class="ui-button primary" @click="player.leaveBirdsEye()">{{ text.leave }}</button>
    </div>
  </section>
</template>

<style scoped>
/* 電腦：左下；手機（窄）：底部整排，在右下角的按鈕（地圖、回到人物）上面 */
.card {
  position: fixed;
  left: calc(env(safe-area-inset-left) + var(--ui-edge));
  bottom: calc(env(safe-area-inset-bottom) + var(--ui-edge));
  box-sizing: border-box;
  width: min(360px, calc(100vw - var(--ui-edge) * 2));
  padding: 12px 16px 14px;
  border-radius: 18px;
  background: var(--ui-glass);
  border: 1px solid var(--ui-border);
  backdrop-filter: blur(10px);
}

@media (max-width: 600px) {
  .card {
    right: calc(env(safe-area-inset-right) + var(--ui-edge));
    width: auto;
    bottom: calc(env(safe-area-inset-bottom) + var(--ui-edge) + var(--ui-corner-height));
  }
}

/* 人物視角的手機：放在頂部列下面 */
.card.top {
  top: calc(env(safe-area-inset-top) + var(--ui-edge) + var(--ui-bar-height) + var(--ui-gap));
  bottom: auto;
}

h2,
p {
  margin: 0;
}

.close {
  all: unset;
  position: absolute;
  top: 6px;
  right: 6px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  color: var(--ui-dim);
  cursor: pointer;
}

.close:hover {
  color: var(--ui-ink);
}

.close:focus-visible {
  outline: 2px solid var(--ui-ink);
}

.title {
  padding-right: 32px;
  font-size: 16px;
}

/* 場景裡的名稱：英文、襯線字 */
.en {
  padding-right: 32px;
  font: 700 18px/1.25 Georgia, 'Times New Roman', serif;
  color: var(--ui-gold);
}

.zh {
  font-size: 13px;
  color: var(--ui-dim);
}

.intro {
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.6;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-gap);
  margin-top: 10px;
}

.primary {
  background: var(--ui-gold);
  color: var(--ui-gold-ink);
  font-weight: 700;
  border: none;
}
</style>
