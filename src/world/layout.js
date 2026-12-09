// 世界的座標約定與地點位置
// 方位角：度數，0 = 北、順時針；場景座標：北 = -Z、東 = +X
import { interiorConfig } from '../config/interiors.js'
import { outerConfig } from '../config/outer.js'
import { townConfig } from '../config/town.js'
import { worldConfig } from '../config/world.js'
import { getPlace, places } from '../data/places.js'

const DEGREES_PER_TURN = 360
const HALF_TURN = 180
const DEGREES_TO_RADIANS = Math.PI / 180
const RADIANS_TO_DEGREES = 180 / Math.PI
// 蓋在放射路上的建築（spec 2.2：郵局在北、薑餅屋在南）：地點 id → town.js 裡這棟建築的設定
const ROAD_BUILDINGS = { 'post-office': 'postOffice', gingerbread: 'gingerbread' }
// 外圈區域（spec 2.2）：地點 id → outer.js 裡這一區的設定
const OUTER_ZONES = { ski: 'ski', park: 'park', 'tree-farm': 'treeFarm', 'lake-cabin': 'lakeCabin', harbor: 'harbor' }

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

/** 地點離中心多遠：places.js 有寫 radius 就用它（例如靠海的港口），不然用所在圈的半徑 */
export function placeRadius(place) {
  return place.radius ?? worldConfig.ringRadius[place.ring]
}

/** 地點（places.js 的一筆）在場景裡的位置：離中心的距離＋方位角 */
export function placePosition(place) {
  return polarToXZ(placeRadius(place), place.angle)
}

/** 已經蓋好的地點（phase 不超過 builtPhase） */
export function isBuilt(place) {
  return place.phase <= worldConfig.builtPhase
}

/**
 * 外圈區域自己的座標系 { x, z, ry }：原點在地點的位置，+Z 朝向中心（同 facingCenter，深度 0）
 * 區域裡的東西用這個座標放（builder.begin(frame)、placeColliders(…, frame)）
 */
export function placeFrame(place) {
  return facingCenter(placeRadius(place), place.angle, 0)
}

/** 座標系（{ x, z, ry }）裡的一點 → 世界座標 { x, z }（同 three.js 繞 Y 軸旋轉） */
export function frameToWorld(frame, x, z) {
  const cos = Math.cos(frame.ry)
  const sin = Math.sin(frame.ry)
  return { x: frame.x + x * cos + z * sin, z: frame.z - x * sin + z * cos }
}

/** facing（度，0 = 朝座標系的 +Z、90 = 朝 +X）→ 繞 Y 軸的弧度（同 three.js 的 rotation.y） */
export function facingToRy(facing) {
  return facing * DEGREES_TO_RADIANS
}

/** 已經蓋好的外圈區域：[{ place, settings（outer.js 裡這一區）, frame }] */
export function builtOuterZones() {
  return places
    .filter((place) => OUTER_ZONES[place.id] && isBuilt(place))
    .map((place) => ({ place, settings: outerConfig[OUTER_ZONES[place.id]], frame: placeFrame(place) }))
}

/**
 * 從第 3 圈接到外圈各區的支路：[{ bearing, from, to }]（from、to 是離中心的距離，終點在區域的原點）
 * 只算已經蓋好的地點
 */
export function outerSpurs() {
  return builtOuterZones().map(({ place }) => ({ bearing: place.angle, from: outerConfig.spur.from, to: placeRadius(place) }))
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
  const { radialRoads, ringRadius } = worldConfig
  const breaks = []
  for (const [id, key] of Object.entries(ROAD_BUILDINGS)) {
    const place = getPlace(id)
    const building = townConfig[key]
    if (!building || !isBuilt(place) || !radialRoads.bearings.includes(place.angle)) continue
    const front = ringRadius[place.ring]
    breaks.push({ bearing: place.angle, from: front, to: front + building.depth })
  }
  return breaks
}

/** 住宅區被放射路切開的地方（方位角，度，由小到大） */
export function residentialRoads() {
  const r = townConfig.residential
  return worldConfig.radialRoads.bearings.filter((b) => b > r.from && b < r.to).sort((a, b) => a - b)
}

/**
 * 住宅區的 brownstone 排屋（spec 2.2、2.3）：沿第 2 圈外側排成弧形、面向中心，放射路兩側空出來；
 * 最靠近「自己的家」方位的那一棟就是自己的家
 * @returns {{ at: { x: number, z: number, ry: number }, bearing: number, home: boolean, chimney: { x: number, z: number } }[]}
 *   at：建築的位置與旋轉；chimney：屋頂煙囪的世界座標（階段 5 送禮物）
 */
export function brownstoneRow() {
  const r = townConfig.residential
  const front = worldConfig.ringRadius.middle
  const step = ((r.house.width + r.gap) / front) * RADIANS_TO_DEGREES // 一棟佔幾度
  const bearings = houseBearings(r.from, r.to, residentialRoads(), r.roadGap, step)
  const homeAngle = getPlace('home').angle
  const offHome = (bearing) => Math.abs(((bearing - homeAngle + DEGREES_PER_TURN + HALF_TURN) % DEGREES_PER_TURN) - HALF_TURN)
  let homeIndex = 0
  bearings.forEach((bearing, i) => {
    if (offHome(bearing) < offHome(bearings[homeIndex])) homeIndex = i
  })
  const chimney = brownstoneChimney()
  return bearings.map((bearing, i) => {
    const at = facingCenter(front, bearing, r.house.depth)
    return { at, bearing, home: i === homeIndex, chimney: frameToWorld(at, chimney.x, chimney.z) }
  })
}

/** brownstone 屋頂的煙囪（建築自己的座標 { x, z }）：在自己家壁爐的正上方，貼著右邊的側牆 */
export function brownstoneChimney() {
  const h = townConfig.residential.house
  return { x: h.width / 2 - h.chimney.inset - h.chimney.width / 2, z: interiorConfig.home.fireplace.z }
}

// from～to 被放射路切成幾段（路的兩側各空出 gap 度），每段放得下幾棟就放幾棟、置中排列
function houseBearings(from, to, roads, gap, step) {
  const segments = []
  let start = from
  for (const road of roads) {
    segments.push([start, road - gap])
    start = road + gap
  }
  segments.push([start, to])
  const bearings = []
  for (const [a, b] of segments) {
    const count = Math.floor((b - a) / step)
    const margin = (b - a - count * step) / 2
    for (let i = 0; i < count; i++) bearings.push(a + margin + (i + 1 / 2) * step)
  }
  return bearings
}

/** 起點與傳送落點：{ x, z, heading }（heading 為方位角，度） */
export function spawnPoint(place) {
  const { spawn } = worldConfig
  if (place.ring === 'center') {
    // 站在中心地點的 angle 方向，面向中心
    return { ...polarToXZ(spawn.centerRadius, place.angle), heading: (place.angle + DEGREES_PER_TURN / 2) % DEGREES_PER_TURN }
  }
  // 站在建築正面（外圈：區域的原點）往中心 inset 公尺，面向建築
  return { ...polarToXZ(placeRadius(place) - spawn.inset, place.angle), heading: place.angle }
}
