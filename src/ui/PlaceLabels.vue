<script setup>
// 3D 地名標籤（spec 17.3）：鳥瞰時，world 每格把地點在畫面上的位置寫進 world.labels，這裡照著畫
// 英文名加中文小字（和地圖一樣）；點標籤：鏡頭飛過去、打開地點介紹卡片（player.focusPlace）
// 標籤疊在一起時只留優先的：打開卡片的地點 → 大地點（places.js 的 major）→ 沒被地形擋住的 → places.js 的順序
import { computed } from 'vue'
import { getPlace, places } from '../data/places.js'
import { usePlayerStore } from '../stores/player.js'
import { useWorldStore } from '../stores/world.js'

const GAP = 4 // 兩個標籤之間至少留幾像素
// 還沒量到大小的標籤：照字數估（像素）
const ESTIMATE = { enChar: 8, zhChar: 12, padding: 22, height: 40 }

const world = useWorldStore()
const player = usePlayerStore()
const sizes = new Map() // id → { width, height }：畫出來之後量的標籤大小（字不會變，量一次就好）

function measure(id, element) {
  if (element && !sizes.has(id) && element.offsetWidth > 0) sizes.set(id, { width: element.offsetWidth, height: element.offsetHeight })
}

function sizeOf(id) {
  if (sizes.has(id)) return sizes.get(id)
  const place = getPlace(id)
  const width = Math.max(place.name.length * ESTIMATE.enChar, place.nameZh.length * ESTIMATE.zhChar) + ESTIMATE.padding
  return { width, height: ESTIMATE.height }
}

function rank(label) {
  if (label.id === world.placeCard) return -1
  const place = getPlace(label.id)
  return (place.major ? 0 : places.length * 2) + (label.opacity < 1 ? places.length : 0) + places.indexOf(place)
}

// 被擋住（疊在優先的標籤上）的地點
const crowded = computed(() => {
  const placed = []
  const hidden = new Set()
  const order = world.labels.filter((label) => label.shown).sort((a, b) => rank(a) - rank(b))
  for (const label of order) {
    const { width, height } = sizeOf(label.id)
    const box = { left: label.x - width / 2 - GAP, right: label.x + width / 2 + GAP, top: label.y - height - GAP, bottom: label.y + GAP }
    const overlaps = placed.some((b) => box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top)
    if (overlaps) hidden.add(label.id)
    else placed.push(box)
  }
  return hidden
})
</script>

<template>
  <div v-if="world.birdsEye === 'on'" class="labels">
    <button
      v-for="label in world.labels"
      v-show="label.shown && !crowded.has(label.id)"
      :key="label.id"
      :ref="(element) => measure(label.id, element)"
      type="button"
      class="label"
      :class="{ selected: world.placeCard === label.id }"
      :style="{ transform: `translate(${label.x}px, ${label.y}px) translate(-50%, -100%)`, opacity: label.opacity }"
      @click="player.focusPlace(label.id)"
    >
      <span class="en">{{ getPlace(label.id).name }}</span>
      <span class="zh">{{ getPlace(label.id).nameZh }}</span>
    </button>
  </div>
</template>

<style scoped>
/* 整層不擋拖曳，只有標籤本身可以點 */
.labels {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.label {
  all: unset;
  position: absolute;
  left: 0;
  top: 0;
  display: grid;
  justify-items: center;
  padding: 3px 10px 4px;
  border-radius: 12px;
  background: var(--ui-glass);
  border: 1px solid var(--ui-border);
  white-space: nowrap;
  text-align: center;
  cursor: pointer;
  pointer-events: auto;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: opacity 0.3s;
}

/* 下面的小尖角指著地點 */
.label::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -5px;
  width: 8px;
  height: 8px;
  transform: translateX(-50%) rotate(45deg);
  background: inherit;
  border-right: 1px solid var(--ui-border);
  border-bottom: 1px solid var(--ui-border);
}

.label:hover,
.label:focus-visible,
.label.selected {
  background: var(--ui-gold);
  border-color: var(--ui-gold);
}

.label:hover .en,
.label:hover .zh,
.label:focus-visible .en,
.label:focus-visible .zh,
.label.selected .en,
.label.selected .zh {
  color: var(--ui-gold-ink);
}

.en {
  font: 700 13px/1.2 Georgia, 'Times New Roman', serif;
  color: var(--ui-gold);
}

.zh {
  font-size: 11px;
  line-height: 1.3;
  color: var(--ui-ink);
}
</style>
