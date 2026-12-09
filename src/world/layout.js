// 世界的座標約定與地點位置
// 方位角：度數，0 = 北、順時針；場景座標：北 = -Z、東 = +X
import { townConfig } from '../config/town.js'
import { worldConfig } from '../config/world.js'
import { getPlace } from '../data/places.js'

const DEGREES_PER_TURN = 360
// 蓋在放射路上的建築（spec 2.2：郵局在北、薑餅屋在南）：地點 id → town.js 裡這棟建築的設定
const ROAD_BUILDINGS = { 'post-office': 'postOffice', gingerbread: 'gingerbread' }

/** 方位角（度）＋半徑 → 場景座標 { x, z } */
export function polarToXZ(radius, bearingDeg) {
  const a = (bearingDeg / DEGREES_PER_TURN) * Math.PI * 2
  return { x: radius * Math.sin(a), z: -radius * Math.cos(a) }
}

/** 場景座標上的方向 → 方位角（度，0～360） */
export function bearingOf(x, z) {
  const deg = (Math.atan2(x, -z) / (Math.PI * 2)) * DEGREES_PER_TURN
  return (deg + DEGREES_PER_TURN) % DEGREES_PER_TURN
}

/** 地點（places.js 的一筆）在場景裡的位置：所在圈的半徑＋方位角 */
export function placePosition(place) {
  return polarToXZ(worldConfig.ringRadius[place.ring], place.angle)
}

/**
 * 正面在 frontRadius、面向中心的建築：中心的位置與旋轉 { x, z, ry }
 * 建築模型的正面朝 +Z；depth 是建築的深度（往外延伸）
 */
export function facingCenter(frontRadius, bearingDeg, depth) {
  return { ...polarToXZ(frontRadius + depth / 2, bearingDeg), ry: (-bearingDeg / DEGREES_PER_TURN) * Math.PI * 2 }
}

/**
 * 放射路被建築擋住的範圍：放射路在這段斷開（大街直通建築正門，建築後面再接上），路燈也避開
 * 只算已經蓋好的地點（phase 不超過 builtPhase）
 * @returns {{ bearing: number, from: number, to: number }[]} from、to 是離中心的距離
 */
export function radialRoadBreaks() {
  const { radialRoads, ringRadius, builtPhase } = worldConfig
  const breaks = []
  for (const [id, key] of Object.entries(ROAD_BUILDINGS)) {
    const place = getPlace(id)
    const building = townConfig[key]
    if (!building || place.phase > builtPhase || !radialRoads.bearings.includes(place.angle)) continue
    const front = ringRadius[place.ring]
    breaks.push({ bearing: place.angle, from: front, to: front + building.depth })
  }
  return breaks
}

/** 起點與傳送落點：{ x, z, heading }（heading 為方位角，度） */
export function spawnPoint(place) {
  const { spawn, ringRadius } = worldConfig
  if (place.ring === 'center') {
    // 站在中心地點的 angle 方向，面向中心
    return { ...polarToXZ(spawn.centerRadius, place.angle), heading: (place.angle + DEGREES_PER_TURN / 2) % DEGREES_PER_TURN }
  }
  // 站在建築正面往中心 inset 公尺，面向建築
  return { ...polarToXZ(ringRadius[place.ring] - spawn.inset, place.angle), heading: place.angle }
}
