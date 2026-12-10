<script setup>
// 全島地圖（spec 6）：玩家的位置與面向、已蓋好的地點（英文名＋中文小字），點地名傳送
// 鳥瞰時（spec 17.4）：點地名和點 3D 標籤一樣，鏡頭飛過去、打開地點卡片，不傳送
// 示意比例：世界的半徑在環狀路、海岸線之間分段換算（ui.js 的 map），市區放大，地名才不會擠在一起
import { computed } from 'vue'
import { outerConfig } from '../config/outer.js'
import { uiConfig } from '../config/ui.js'
import { worldConfig } from '../config/world.js'
import { places } from '../data/places.js'
import { usePlayerStore } from '../stores/player.js'
import { useWorldStore } from '../stores/world.js'
import ModalDialog from './ModalDialog.vue'

defineProps({ open: { type: Boolean, required: true } })
const emit = defineEmits(['close'])
const player = usePlayerStore()
const world = useWorldStore()
const birdsEye = computed(() => world.birdsEye === 'on')

const MAP_RADIUS = 100 // 地圖座標：島的半徑
const DEGREES_TO_RADIANS = Math.PI / 180
const PLAYER_ARROW = 'M0 -6 L4.5 4.5 L0 2 L-4.5 4.5 Z' // 玩家箭頭（尖端朝北，再依面向旋轉）
const { map } = uiConfig
const viewSize = MAP_RADIUS + map.seaMargin
const viewBox = `${-viewSize} ${-viewSize} ${viewSize * 2} ${viewSize * 2}`

// 世界的半徑（公尺）→ 地圖的半徑：中心、3 圈環狀路、海岸線之間線性換算
const worldStops = [0, ...worldConfig.ringRoads.map((road) => road.radius), worldConfig.islandRadius]
const mapStops = [0, ...map.ringScale.map((scale) => scale * MAP_RADIUS)]
function mapRadius(radius) {
  let i = 1
  while (i < worldStops.length - 1 && radius > worldStops[i]) i++
  const t = (radius - worldStops[i - 1]) / (worldStops[i] - worldStops[i - 1])
  return mapStops[i - 1] + t * (mapStops[i] - mapStops[i - 1])
}

// 方位角（度，0 = 北、順時針）＋地圖半徑 → 地圖座標（北在上）
function toMap(bearing, radius) {
  const a = bearing * DEGREES_TO_RADIANS
  return { x: radius * Math.sin(a), y: -radius * Math.cos(a) }
}

// 地圖座標 → 在地圖方框裡的位置（百分比），給地名按鈕用
function percent(value) {
  return `${((value + viewSize) / (viewSize * 2)) * 100}%`
}

const { radialRoads } = worldConfig
const ringRoads = worldConfig.ringRoads.map((road) => mapRadius(road.radius))
const townRadius = ringRoads[ringRoads.length - 1] // 第 3 圈以內是市區，外面是樹林與小丘
const spokes = radialRoads.bearings.map((bearing) => ({
  from: toMap(bearing, mapRadius(radialRoads.from)),
  to: toMap(bearing, mapRadius(radialRoads.to)),
}))
const plazaRadius = mapRadius(worldConfig.plazaRadius)

// 已經蓋好的地點（phase 不超過 builtPhase）；離中心的距離：places.js 有寫 radius 就用它，不然用所在圈的半徑
const built = places.filter((place) => place.phase <= worldConfig.builtPhase)
const placeRadius = (place) => place.radius ?? worldConfig.ringRadius[place.ring]
// 外圈區域的支路：從第 3 圈接到區域
const outerSpurs = built
  .filter((place) => place.ring === 'outer')
  .map((place) => ({
    from: toMap(place.angle, mapRadius(outerConfig.spur.from)),
    to: toMap(place.angle, mapRadius(placeRadius(place))),
  }))

const labels = built
  .map((place) => {
    const at = toMap(place.angle, mapRadius(placeRadius(place)))
    const side = map.labelSide[place.id] ?? 'below'
    return { id: place.id, name: place.name, nameZh: place.nameZh, side, ...at, left: percent(at.x), top: percent(at.y) }
  })

// 玩家：世界座標（北 = -Z）→ 方位角與半徑 → 地圖座標
const playerTransform = computed(() => {
  const bearing = Math.atan2(player.x, -player.z) / DEGREES_TO_RADIANS
  const at = toMap(bearing, mapRadius(Math.hypot(player.x, player.z)))
  return `translate(${at.x} ${at.y}) rotate(${player.heading})`
})

function choose(placeId) {
  if (birdsEye.value) player.focusPlace(placeId)
  else player.teleport(placeId)
  emit('close')
}
</script>

<template>
  <ModalDialog :open="open" title="全島地圖" @close="emit('close')">
    <p class="hint">{{ birdsEye ? uiConfig.birdsEye.mapHint : '點地名就能傳送過去' }}</p>
    <div class="map">
      <svg :viewBox="viewBox" aria-hidden="true">
        <circle class="sea" :r="viewSize" />
        <circle class="outskirts" :r="MAP_RADIUS" />
        <circle class="town" :r="townRadius" />
        <circle v-for="(radius, i) in ringRoads" :key="i" class="road" :r="radius" :stroke-width="map.roadWidth" />
        <line
          v-for="(spoke, i) in spokes"
          :key="i"
          class="road"
          :x1="spoke.from.x"
          :y1="spoke.from.y"
          :x2="spoke.to.x"
          :y2="spoke.to.y"
          :stroke-width="map.roadWidth"
        />
        <line
          v-for="(spur, i) in outerSpurs"
          :key="`spur-${i}`"
          class="road"
          :x1="spur.from.x"
          :y1="spur.from.y"
          :x2="spur.to.x"
          :y2="spur.to.y"
          :stroke-width="map.spurWidth"
        />
        <circle class="plaza" :r="plazaRadius" />
        <circle v-for="label in labels" :key="label.id" class="marker" :cx="label.x" :cy="label.y" :r="map.markerRadius" />
      </svg>
      <button
        v-for="label in labels"
        :key="label.id"
        type="button"
        :class="['place', label.side]"
        :style="{ left: label.left, top: label.top }"
        @click="choose(label.id)"
      >
        <span class="en">{{ label.name }}</span>
        <span class="zh">{{ label.nameZh }}</span>
      </button>
      <!-- 玩家箭頭畫在地名上面，才不會被擋住 -->
      <svg class="overlay" :viewBox="viewBox" role="img" aria-label="你的位置">
        <path class="player" :d="PLAYER_ARROW" :transform="playerTransform" />
      </svg>
    </div>
  </ModalDialog>
</template>

<style scoped>
.hint {
  margin: 0 0 10px;
  color: var(--ui-dim);
  font-size: 13px;
}

.map {
  position: relative;
  width: min(100%, 70dvh);
  margin: 0 auto;
  aspect-ratio: 1;
  container-type: inline-size; /* 地名的字跟著地圖大小縮放 */
}

.map svg {
  display: block;
  width: 100%;
  height: 100%;
}

.overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/* 紙上地圖的配色在 style.css 的 --map-* */
.sea {
  fill: var(--map-sea);
}

.outskirts {
  fill: var(--map-outskirts);
}

.town {
  fill: var(--map-town);
}

.road {
  fill: none;
  stroke: var(--map-road);
  stroke-linecap: round;
}

.plaza {
  fill: var(--map-plaza);
}

.marker {
  fill: var(--map-marker);
  stroke: var(--map-town);
  stroke-width: 0.8;
}

.player {
  fill: var(--map-player);
  stroke: var(--map-ink);
  stroke-width: 1.2;
  stroke-linejoin: round;
}

/* 地名：英文為主，下方一行中文小字；放在圓點的哪一邊看 ui.js 的 labelSide */
.place {
  --gap: 3px;
  all: unset;
  position: absolute;
  display: grid;
  justify-items: center;
  padding: 2px 6px;
  border-radius: 8px;
  cursor: pointer;
  text-align: center;
  white-space: nowrap;
  color: var(--map-ink);
  text-shadow:
    0 0 3px var(--map-town),
    0 0 3px var(--map-town);
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

.place:hover,
.place:focus-visible {
  background: var(--map-highlight);
  text-shadow: none;
}

.place:focus-visible {
  outline: 2px solid var(--map-ink);
}

.below {
  transform: translate(-50%, var(--gap));
}
.above {
  transform: translate(-50%, calc(-100% - var(--gap)));
}
.left,
.upper-left,
.lower-left {
  justify-items: end;
  text-align: right;
}
.right,
.upper-right,
.lower-right {
  justify-items: start;
  text-align: left;
}
.left {
  transform: translate(calc(-100% - var(--gap)), -50%);
}
.right {
  transform: translate(var(--gap), -50%);
}
.upper-left {
  transform: translate(calc(-100% - var(--gap)), calc(-100% - var(--gap)));
}
.upper-right {
  transform: translate(var(--gap), calc(-100% - var(--gap)));
}
.lower-left {
  transform: translate(calc(-100% - var(--gap)), var(--gap));
}
.lower-right {
  transform: translate(var(--gap), var(--gap));
}

.en {
  font: 700 clamp(10px, 3.2cqw, 13px) / 1.2 Georgia, 'Times New Roman', serif;
}

.zh {
  font-size: clamp(9px, 2.9cqw, 11px);
  line-height: 1.3;
}
</style>
